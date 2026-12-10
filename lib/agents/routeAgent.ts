import { SwarmMessage } from '../core/types';
import { findRoute, isEdgeTraversable } from '../routing/astar';
import { AgentContext, BaseAgent } from './baseAgent';

export class RoutePlannerAgent extends BaseAgent {
  readonly id = 'route' as const;
  readonly name = 'Route Planner';
  readonly role = 'A* hazard-weighted pathfinding';

  onTick(ctx: AgentContext): void {
    const state = ctx.getState();
    if (!state.agents[this.id].enabled) return;

    this.replanImpactedVehicles(ctx);
  }

  onMessage(message: SwarmMessage, ctx: AgentContext): void {
    if (!ctx.getState().agents[this.id].enabled) return;
    if (message.type === 'HAZARD_UPDATE' || message.type === 'OPERATOR_ACTION') {
      this.replanImpactedVehicles(ctx);
    }
  }

  private replanImpactedVehicles(ctx: AgentContext): void {
    const state = ctx.getState();

    for (const vehicle of state.vehicles) {
      if (vehicle.status !== 'en_route' || vehicle.routeNodeIds.length < 2) continue;

      // Check remaining edges on the vehicle's current route
      let needsReplan = false;
      for (let i = vehicle.routeIndex; i < vehicle.routeNodeIds.length - 1; i++) {
        const u = vehicle.routeNodeIds[i];
        const v = vehicle.routeNodeIds[i + 1];
        const edge = state.edges.find(
          (e) => (e.from === u && e.to === v) || (e.from === v && e.to === u)
        );
        if (edge && !isEdgeTraversable(edge, vehicle.type)) {
          needsReplan = true;
          break;
        }
      }

      if (!needsReplan) continue;

      const goalNodeId = vehicle.routeNodeIds[vehicle.routeNodeIds.length - 1];
      const nextAnchorNode = vehicle.routeNodeIds[Math.min(vehicle.routeIndex + 1, vehicle.routeNodeIds.length - 1)];
      const newRoute = findRoute(state.nodes, state.edges, nextAnchorNode, goalNodeId, vehicle.type);

      if (newRoute) {
        const mergedNodes = [vehicle.currentNodeId, ...newRoute.nodeIds];
        state.updateVehicle(vehicle.id, {
          routeNodeIds: mergedNodes,
          routeIndex: 0,
          segmentProgress: 0,
          etaTicks: newRoute.estimatedTicks,
        });
        if (vehicle.assignedOrderId) {
          state.updateOrder(vehicle.assignedOrderId, { routeNodeIds: mergedNodes });
        }
        this.emit(
          ctx,
          'ROUTE_CHANGED',
          ['fleet', 'dispatch', 'reporting'],
          { vehicleId: vehicle.id, callsign: vehicle.callsign, mode: newRoute.mode },
          `Re-routed ${vehicle.callsign} (${newRoute.mode}) around blocked/hazardous segment; new ETA ~${newRoute.estimatedTicks} ticks.`
        );
      } else {
        // No safe route exists -> pause vehicle and escalate order
        state.updateVehicle(vehicle.id, {
          status: 'unavailable',
          inHazard: true,
        });
        if (vehicle.assignedOrderId) {
          const order = state.orders.find((o) => o.id === vehicle.assignedOrderId);
          if (order?.assignedWarehouseId) {
            state.releaseWarehouseStock(order.assignedWarehouseId, order.items);
          }
          state.updateOrder(vehicle.assignedOrderId, {
            status: 'pending',
            assignedVehicleId: undefined,
            assignedWarehouseId: undefined,
            escalatedReason: `No safe ${vehicle.type} route available for ${vehicle.callsign}.`,
          });
        }
        this.emit(
          ctx,
          'VEHICLE_ALERT',
          ['dispatch', 'operator'],
          { vehicleId: vehicle.id, callsign: vehicle.callsign, reason: 'route_blocked' },
          `ALERT: No safe route for ${vehicle.callsign}; order returned to queue for alternate mode.`
        );
      }
    }
  }
}
