import { ScenarioId } from '../core/types';
import { SwarmState } from '../core/store';

export function applyScenarioPreset(scenario: ScenarioId, state: SwarmState): void {
  state.setScenario(scenario);

  if (scenario === 'none') {
    return;
  }

  if (scenario === 'cyclone') {
    state.upsertHazard({
      id: 'HZ-CYCLONE-EYE',
      type: 'cyclone',
      label: 'Cyclone Vardah Landfall',
      lat: 16.43,
      lng: 80.78,
      radiusKm: 4.8,
      severity: 0.88,
      active: true,
      velocityLat: 0.0022,
      velocityLng: -0.0026,
    });
    state.addOrder({
      id: `ORD-${Math.floor(2000 + Math.random() * 7000)}`,
      shelterId: 'SH-2',
      shelterName: 'East Estuary Camp',
      items: { food: 65, water: 80, tents: 25 },
      urgency: 'critical',
      priorityScore: 94,
      status: 'pending',
      createdAtTick: state.tick,
      rawRequestText: 'Cyclone landfall imminent at East Estuary Camp: 65 food, 80 water, 25 tents needed.',
    });
  } else if (scenario === 'flash_flood') {
    state.upsertHazard({
      id: 'HZ-FLASH-FLOOD',
      type: 'flood',
      label: 'Estuary Flash Flood Surge',
      lat: 16.455,
      lng: 80.74,
      radiusKm: 5.5,
      severity: 0.86,
      active: true,
    });
    state.addOrder({
      id: `ORD-${Math.floor(2000 + Math.random() * 7000)}`,
      shelterId: 'SH-6',
      shelterName: 'South Delta Camp',
      items: { water: 70, food: 50, first_aid: 20 },
      urgency: 'critical',
      priorityScore: 91,
      status: 'pending',
      createdAtTick: state.tick,
      rawRequestText: 'Roads flooded around South Delta Camp; boat delivery required for water, food, first-aid.',
    });
  } else if (scenario === 'bridge_collapse') {
    state.setEdges(
      state.edges.map((e) =>
        e.id === 'E-20' || e.id === 'E-42' ? { ...e, blockedByOperator: true } : e
      )
    );
    state.upsertHazard({
      id: 'HZ-BRIDGE',
      type: 'road_blockage',
      label: 'River Bridge Structural Collapse',
      lat: 16.487,
      lng: 80.648,
      radiusKm: 2.2,
      severity: 0.96,
      active: true,
    });
    // Simulate a truck breakdown if one is en_route or idle
    const truck = state.vehicles.find((v) => v.type === 'truck' && v.status !== 'unavailable');
    if (truck) {
      state.setVehicleStatus(truck.id, 'unavailable');
    }
    state.addOrder({
      id: `ORD-${Math.floor(2000 + Math.random() * 7000)}`,
      shelterId: 'SH-4',
      shelterName: 'Riverbend Community Shelter',
      items: { medicine: 20, blankets: 40, water: 50 },
      urgency: 'high',
      priorityScore: 84,
      status: 'pending',
      createdAtTick: state.tick,
      rawRequestText: 'Bridge collapsed near Riverbend Shelter; reroute medicine, blankets, and water.',
    });
  }
}
