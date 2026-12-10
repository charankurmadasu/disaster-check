import { haversineKm } from '../routing/graph';
import { AgentContext, BaseAgent } from './baseAgent';

const STEP_PROGRESS_BY_TYPE = {
  truck: 0.34,
  van: 0.45,
  boat: 0.32,
  drone: 0.75,
};

export class FleetTrackerAgent extends BaseAgent {
  readonly id = 'fleet' as const;
  readonly name = 'Fleet Tracker';
  readonly role = 'Interpolates vehicles & detects alerts';

  onTick(ctx: AgentContext): void {
    const state = ctx.getState();
    if (!state.agents[this.id].enabled) return;

    const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
    const activeHazards = state.hazards.filter((h) => h.active);

    for (const vehicle of state.vehicles) {
      if (vehicle.status === 'unavailable' || vehicle.status === 'idle') {
        continue;
      }

      if (vehicle.status === 'loading') {
        state.updateVehicle(vehicle.id, { status: 'en_route' });
        continue;
      }

      if (vehicle.status === 'delivering') {
        // Complete delivery and head back to home warehouse
        if (vehicle.assignedOrderId) {
          const order = state.orders.find((o) => o.id === vehicle.assignedOrderId);
          if (order) {
            if (order.assignedWarehouseId) {
              state.consumeReservedStock(order.assignedWarehouseId, order.items);
            }
            const duration = Math.max(1, ctx.tick - order.createdAtTick);
            state.updateOrder(order.id, {
              status: 'delivered',
              deliveredAtTick: ctx.tick,
            });
            const shelter = state.shelters.find((s) => s.id === order.shelterId);
            state.recordDelivery(shelter?.population ?? 200, duration);

            this.emit(
              ctx,
              'ORDER_STATUS',
              ['dispatch', 'reporting', 'inventory'],
              { orderId: order.id, status: 'delivered', vehicleId: vehicle.id },
              `${vehicle.callsign} completed delivery for ${order.shelterName} in ${duration} ticks.`
            );
          }
        }

        const reversedRoute = [...vehicle.routeNodeIds].reverse();
        if (reversedRoute.length > 1) {
          state.updateVehicle(vehicle.id, {
            status: 'returning',
            assignedOrderId: null,
            cargo: {},
            routeNodeIds: reversedRoute,
            routeIndex: 0,
            segmentProgress: 0,
            etaTicks: Math.max(1, reversedRoute.length - 1),
          });
        } else {
          state.updateVehicle(vehicle.id, {
            status: 'idle',
            assignedOrderId: null,
            cargo: {},
            routeNodeIds: [],
            routeIndex: 0,
            segmentProgress: 0,
            etaTicks: 0,
          });
        }
        continue;
      }

      // Interpolate movement along routeNodeIds for 'en_route' or 'returning'
      if (vehicle.routeNodeIds.length < 2) {
        state.updateVehicle(vehicle.id, { status: 'idle', etaTicks: 0 });
        continue;
      }

      const step = STEP_PROGRESS_BY_TYPE[vehicle.type];
      let nextIndex = vehicle.routeIndex;
      let nextProgress = vehicle.segmentProgress + step;

      while (nextProgress >= 1 && nextIndex < vehicle.routeNodeIds.length - 1) {
        nextProgress -= 1;
        nextIndex += 1;
      }

      if (nextIndex >= vehicle.routeNodeIds.length - 1) {
        const finalNode = nodeMap.get(vehicle.routeNodeIds[vehicle.routeNodeIds.length - 1]);
        if (vehicle.status === 'en_route') {
          state.updateVehicle(vehicle.id, {
            currentNodeId: finalNode?.id ?? vehicle.currentNodeId,
            lat: finalNode?.lat ?? vehicle.lat,
            lng: finalNode?.lng ?? vehicle.lng,
            routeIndex: vehicle.routeNodeIds.length - 1,
            segmentProgress: 0,
            etaTicks: 0,
            status: 'delivering',
            inHazard: false,
          });
        } else {
          // Returned to depot
          state.updateVehicle(vehicle.id, {
            currentNodeId: finalNode?.id ?? vehicle.currentNodeId,
            lat: finalNode?.lat ?? vehicle.lat,
            lng: finalNode?.lng ?? vehicle.lng,
            routeNodeIds: [],
            routeIndex: 0,
            segmentProgress: 0,
            etaTicks: 0,
            status: 'idle',
            fuelPct: Math.min(100, vehicle.fuelPct + 15),
            inHazard: false,
          });
        }
        continue;
      }

      const fromNode = nodeMap.get(vehicle.routeNodeIds[nextIndex]);
      const toNode = nodeMap.get(vehicle.routeNodeIds[nextIndex + 1]);
      if (!fromNode || !toNode) continue;

      const lat = fromNode.lat + (toNode.lat - fromNode.lat) * nextProgress;
      const lng = fromNode.lng + (toNode.lng - fromNode.lng) * nextProgress;
      const inHazard = activeHazards.some(
        (h) => h.severity >= 0.5 && haversineKm({ lat, lng }, h) <= h.radiusKm
      );

      if (inHazard && !vehicle.inHazard) {
        this.emit(
          ctx,
          'VEHICLE_ALERT',
          ['dispatch', 'route', 'reporting'],
          { vehicleId: vehicle.id, callsign: vehicle.callsign, reason: 'entered_hazard' },
          `${vehicle.callsign} entered an active hazard zone near ${toNode.name}.`
        );
      }

      const remainingSegments = vehicle.routeNodeIds.length - 1 - nextIndex - nextProgress;
      const etaTicks = Math.max(1, Math.ceil(remainingSegments / step));

      state.updateVehicle(vehicle.id, {
        currentNodeId: fromNode.id,
        lat: Number(lat.toFixed(5)),
        lng: Number(lng.toFixed(5)),
        routeIndex: nextIndex,
        segmentProgress: Number(nextProgress.toFixed(2)),
        etaTicks,
        fuelPct: Math.max(5, Number((vehicle.fuelPct - 0.35).toFixed(1))),
        inHazard,
      });
    }
  }

  onMessage(): void {
    // Handled via store updates
  }
}
