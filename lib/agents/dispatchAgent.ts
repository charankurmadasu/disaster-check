import { explainDispatchFallback } from '../ai/fallbacks';
import {
  InventoryMap,
  ReliefOrder,
  SupplyType,
  SwarmMessage,
  Vehicle,
  Warehouse,
} from '../core/types';
import { findRoute, RouteResult } from '../routing/astar';
import { canFulfillItems } from './inventoryAgent';
import { AgentContext, BaseAgent } from './baseAgent';

export interface DispatchCandidate {
  warehouse: Warehouse;
  vehicle: Vehicle;
  route: RouteResult;
  score: number;
}

export function totalItemUnits(items: Partial<InventoryMap>): number {
  return Object.values(items).reduce((sum, n) => sum + (n ?? 0), 0);
}

export function scoreCandidateDispatch(params: {
  order: ReliefOrder;
  vehicle: Vehicle;
  route: RouteResult;
  units: number;
}): number {
  const etaPenalty = params.route.estimatedTicks * 3.5;
  const safetyPenalty = (params.route.totalCost - params.route.totalDistanceKm) * 2;
  const capacityFitBonus =
    params.vehicle.type === 'drone' && params.units <= 25 && params.order.urgency === 'critical'
      ? 28
      : params.vehicle.type === 'boat' && params.route.mode === 'water'
        ? 22
        : params.units <= params.vehicle.capacityUnits
          ? 12
          : -50;
  const fuelBonus = params.vehicle.fuelPct * 0.15;
  return Number((100 + capacityFitBonus + fuelBonus - etaPenalty - safetyPenalty).toFixed(2));
}

export class DispatchCoordinatorAgent extends BaseAgent {
  readonly id = 'dispatch' as const;
  readonly name = 'Dispatch Coordinator';
  readonly role = 'Matches orders, fleet & explains';

  private explainCache = new Map<string, { text: string; mode: 'gemini' | 'fallback' }>();
  private explainInFlight = new Set<string>();

  onTick(ctx: AgentContext): void {
    const state = ctx.getState();
    if (!state.agents[this.id].enabled) return;

    const pendingOrders = state.orders
      .filter((o) => o.status === 'pending')
      .sort((a, b) => b.priorityScore - a.priorityScore);

    if (pendingOrders.length === 0) return;

    for (const order of pendingOrders) {
      const shelter = state.shelters.find((s) => s.id === order.shelterId);
      if (!shelter) continue;

      const units = totalItemUnits(order.items);
      const idleVehicles = state.vehicles.filter((v) => v.status === 'idle');
      if (idleVehicles.length === 0) {
        if (!order.escalatedReason) {
          state.updateOrder(order.id, {
            escalatedReason: 'All fleet units currently deployed; awaiting return.',
          });
        }
        break;
      }

      // If order exceeds max idle vehicle capacity, split it into a deliverable batch
      const maxCap = Math.max(...idleVehicles.map((v) => v.capacityUnits));
      if (units > maxCap && maxCap >= 20) {
        const splitResult = this.splitOrder(order, maxCap, state.tick);
        if (splitResult) {
          state.updateOrder(order.id, { items: splitResult.headItems });
          state.addOrder(splitResult.tailOrder);
          this.emit(
            ctx,
            'DISPATCH_DECISION',
            ['needs', 'reporting'],
            { orderId: order.id, splitInto: splitResult.tailOrder.id },
            `Split oversized order ${order.id} (${units} units) to fit max available capacity (${maxCap} units); remainder queued as ${splitResult.tailOrder.id}.`
          );
        }
      }

      const freshOrder = ctx.getState().orders.find((o) => o.id === order.id) ?? order;
      const freshUnits = totalItemUnits(freshOrder.items);
      const candidate = this.findBestCandidate(ctx, freshOrder, shelter.nodeId, freshUnits);

      if (!candidate) {
        if (!freshOrder.escalatedReason) {
          state.updateOrder(freshOrder.id, {
            escalatedReason: 'No safe route or stocked warehouse currently available.',
          });
          this.emit(
            ctx,
            'ORDER_STATUS',
            ['operator', 'reporting'],
            { orderId: freshOrder.id, status: 'escalated' },
            `ESCALATION: Order ${freshOrder.id} for ${freshOrder.shelterName} has no safe route or sufficient stock.`
          );
        }
        continue;
      }

      if (state.autonomyMode === 'approval_required') {
        state.updateOrder(freshOrder.id, {
          status: 'awaiting_approval',
          assignedVehicleId: candidate.vehicle.id,
          assignedWarehouseId: candidate.warehouse.id,
          routeNodeIds: candidate.route.nodeIds,
          escalatedReason: undefined,
        });
        this.emit(
          ctx,
          'DISPATCH_DECISION',
          ['operator', 'reporting'],
          {
            orderId: freshOrder.id,
            vehicleId: candidate.vehicle.id,
            warehouseId: candidate.warehouse.id,
            awaitingApproval: true,
          },
          `Proposed ${candidate.vehicle.callsign} from ${candidate.warehouse.name} for ${freshOrder.shelterName} (awaiting operator approval).`
        );
        continue;
      }

      this.executeDispatch(ctx, freshOrder, candidate);
    }
  }

  onMessage(message: SwarmMessage, ctx: AgentContext): void {
    if (!ctx.getState().agents[this.id].enabled) return;

    if (message.type === 'VEHICLE_ALERT') {
      const payload = message.payload as { vehicleId?: string; reason?: string };
      if (!payload.vehicleId) return;
      const state = ctx.getState();
      const vehicle = state.vehicles.find((v) => v.id === payload.vehicleId);
      if (vehicle && vehicle.status === 'unavailable' && vehicle.assignedOrderId) {
        const order = state.orders.find((o) => o.id === vehicle.assignedOrderId);
        if (order && order.status === 'in_transit') {
          if (order.assignedWarehouseId) {
            state.releaseWarehouseStock(order.assignedWarehouseId, order.items);
          }
          state.updateOrder(order.id, {
            status: 'pending',
            assignedVehicleId: undefined,
            assignedWarehouseId: undefined,
            escalatedReason: `Re-queued after ${vehicle.callsign} became unavailable.`,
          });
          state.updateVehicle(vehicle.id, { assignedOrderId: null, routeNodeIds: [] });
          this.emit(
            ctx,
            'DISPATCH_DECISION',
            ['reporting', 'operator'],
            { orderId: order.id, reassignedFrom: vehicle.callsign },
            `Re-queued order ${order.id} after ${vehicle.callsign} went offline.`
          );
        }
      }
    }
  }

  approveOrder(ctx: AgentContext, orderId: string): boolean {
    const state = ctx.getState();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order || order.status !== 'awaiting_approval') return false;
    const shelter = state.shelters.find((s) => s.id === order.shelterId);
    if (!shelter) return false;
    const candidate = this.findBestCandidate(ctx, order, shelter.nodeId, totalItemUnits(order.items));
    if (!candidate) {
      state.updateOrder(order.id, { status: 'pending' });
      return false;
    }
    this.executeDispatch(ctx, order, candidate);
    return true;
  }

  private findBestCandidate(
    ctx: AgentContext,
    order: ReliefOrder,
    shelterNodeId: string,
    units: number
  ): DispatchCandidate | null {
    const state = ctx.getState();
    const idleVehicles = state.vehicles.filter(
      (v) => v.status === 'idle' && v.capacityUnits >= units
    );

    let best: DispatchCandidate | null = null;

    for (const wh of state.warehouses) {
      if (!canFulfillItems(wh, order.items)) continue;

      for (const vehicle of idleVehicles) {
        if (vehicle.homeWarehouseId !== wh.id && vehicle.currentNodeId !== wh.nodeId) {
          // Prefer vehicles already at the warehouse to keep dispatch crisp and realistic
          continue;
        }
        const route = findRoute(state.nodes, state.edges, wh.nodeId, shelterNodeId, vehicle.type);
        if (!route) continue;

        const score = scoreCandidateDispatch({ order, vehicle, route, units });
        if (!best || score > best.score) {
          best = { warehouse: wh, vehicle, route, score };
        }
      }
    }

    // Fallback: allow any idle vehicle to route to warehouse -> shelter if none at stocked warehouse
    if (!best) {
      for (const wh of state.warehouses) {
        if (!canFulfillItems(wh, order.items)) continue;
        for (const vehicle of idleVehicles) {
          const route = findRoute(state.nodes, state.edges, wh.nodeId, shelterNodeId, vehicle.type);
          if (!route) continue;
          const score = scoreCandidateDispatch({ order, vehicle, route, units }) - 25;
          if (!best || score > best.score) {
            best = { warehouse: wh, vehicle, route, score };
          }
        }
      }
    }

    return best;
  }

  private executeDispatch(
    ctx: AgentContext,
    order: ReliefOrder,
    candidate: DispatchCandidate
  ): void {
    const state = ctx.getState();
    const reserved = state.reserveWarehouseStock(candidate.warehouse.id, order.items);
    if (!reserved) return;

    const fallbackText = explainDispatchFallback({
      order,
      vehicleCallsign: candidate.vehicle.callsign,
      vehicleType: candidate.vehicle.type,
      warehouseName: candidate.warehouse.name,
      etaTicks: candidate.route.estimatedTicks,
    });

    state.updateVehicle(candidate.vehicle.id, {
      status: 'en_route',
      assignedOrderId: order.id,
      cargo: order.items,
      currentNodeId: candidate.warehouse.nodeId,
      lat: candidate.warehouse.lat,
      lng: candidate.warehouse.lng,
      routeNodeIds: candidate.route.nodeIds,
      routeIndex: 0,
      segmentProgress: 0,
      etaTicks: candidate.route.estimatedTicks,
    });

    state.updateOrder(order.id, {
      status: 'in_transit',
      assignedAtTick: state.tick,
      assignedVehicleId: candidate.vehicle.id,
      assignedWarehouseId: candidate.warehouse.id,
      routeNodeIds: candidate.route.nodeIds,
      explanation: fallbackText,
      explanationMode: 'fallback',
      escalatedReason: undefined,
    });

    this.emit(
      ctx,
      'DISPATCH_DECISION',
      ['fleet', 'inventory', 'route', 'reporting'],
      {
        orderId: order.id,
        vehicleId: candidate.vehicle.id,
        warehouseId: candidate.warehouse.id,
        etaTicks: candidate.route.estimatedTicks,
        mode: candidate.route.mode,
      },
      fallbackText
    );

    void this.fetchExplanation(ctx, order, candidate);
  }

  private async fetchExplanation(
    ctx: AgentContext,
    order: ReliefOrder,
    candidate: DispatchCandidate
  ): Promise<void> {
    if (typeof window === 'undefined') return;
    const cacheKey = `${order.id}-${candidate.vehicle.id}-${candidate.warehouse.id}`;
    const cached = this.explainCache.get(cacheKey);
    if (cached) {
      ctx.getState().updateOrder(order.id, {
        explanation: cached.text,
        explanationMode: cached.mode,
      });
      return;
    }
    if (this.explainInFlight.has(cacheKey)) return;
    this.explainInFlight.add(cacheKey);

    try {
      const res = await fetch('/api/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.id,
          shelterName: order.shelterName,
          urgency: order.urgency,
          items: order.items,
          vehicleCallsign: candidate.vehicle.callsign,
          vehicleType: candidate.vehicle.type,
          warehouseName: candidate.warehouse.name,
          etaTicks: candidate.route.estimatedTicks,
          routeMode: candidate.route.mode,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { explanation: string; mode: 'gemini' | 'fallback' };
      this.explainCache.set(cacheKey, { text: data.explanation, mode: data.mode });
      ctx.getState().updateOrder(order.id, {
        explanation: data.explanation,
        explanationMode: data.mode,
      });
      ctx.getState().setAiMode(data.mode);
    } catch {
      // keep fallback explanation
    } finally {
      this.explainInFlight.delete(cacheKey);
    }
  }

  private splitOrder(
    order: ReliefOrder,
    maxCap: number,
    tick: number
  ): { headItems: Partial<InventoryMap>; tailOrder: ReliefOrder } | null {
    const headItems: Partial<InventoryMap> = {};
    const tailItems: Partial<InventoryMap> = {};
    let remainingCap = maxCap;

    for (const [k, qty] of Object.entries(order.items) as [SupplyType, number][]) {
      if (!qty || qty <= 0) continue;
      if (remainingCap >= qty) {
        headItems[k] = qty;
        remainingCap -= qty;
      } else if (remainingCap > 0) {
        headItems[k] = remainingCap;
        tailItems[k] = qty - remainingCap;
        remainingCap = 0;
      } else {
        tailItems[k] = qty;
      }
    }

    if (Object.keys(tailItems).length === 0) return null;

    return {
      headItems,
      tailOrder: {
        ...order,
        id: `${order.id}-B`,
        items: tailItems,
        status: 'pending',
        createdAtTick: tick,
      },
    };
  }
}
