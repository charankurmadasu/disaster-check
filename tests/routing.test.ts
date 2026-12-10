import { describe, expect, it } from 'vitest';
import { SEED_EDGES, SEED_NODES } from '@/lib/data/seed';
import { findRoute } from '@/lib/routing/astar';
import { computeEdgeHazards } from '@/lib/routing/graph';

describe('A* Routing with Hazard Avoidance', () => {
  it('finds a valid road route from Central Hub to St. Jude Hospital', () => {
    const route = findRoute(SEED_NODES, SEED_EDGES, 'N-WH1', 'N-SH3', 'truck');
    expect(route).not.toBeNull();
    expect(route!.nodeIds[0]).toBe('N-WH1');
    expect(route!.nodeIds[route!.nodeIds.length - 1]).toBe('N-SH3');
    expect(route!.mode).toBe('road');
  });

  it('avoids operator-blocked edges and re-routes via alternative path', () => {
    // Block E-18 (N-J4 -> N-SH3) and E-02 (N-WH1 -> N-J4)
    const edges = SEED_EDGES.map((e) =>
      e.id === 'E-18' || e.id === 'E-02' ? { ...e, blockedByOperator: true } : { ...e }
    );
    const route = findRoute(SEED_NODES, edges, 'N-WH1', 'N-SH3', 'truck');
    expect(route).not.toBeNull();
    expect(route!.nodeIds).not.toContain('N-J4');
    expect(route!.nodeIds[route!.nodeIds.length - 1]).toBe('N-SH3');
  });

  it('avoids edges with hazardSeverity above block threshold', () => {
    const edges = computeEdgeHazards(SEED_NODES, SEED_EDGES, [
      {
        id: 'HZ-TEST',
        type: 'landslide',
        label: 'Test Blockade',
        lat: 16.518,
        lng: 80.662, // Right on N-J4
        radiusKm: 2.0,
        severity: 0.95,
        active: true,
      },
    ]);
    const route = findRoute(SEED_NODES, edges, 'N-WH1', 'N-SH3', 'van');
    expect(route).not.toBeNull();
    expect(route!.nodeIds).not.toContain('N-J4');
  });

  it('routes boats through waterways when coastal roads are flooded', () => {
    const route = findRoute(SEED_NODES, SEED_EDGES, 'N-WH3', 'N-SH1', 'boat');
    expect(route).not.toBeNull();
    expect(route!.mode).toBe('water');
    expect(route!.nodeIds).toEqual(['N-WH3', 'N-SH1']);
  });

  it('allows drones to fly direct even when all ground edges are blocked', () => {
    const blockedEdges = SEED_EDGES.map((e) => ({ ...e, blockedByOperator: true }));
    const groundRoute = findRoute(SEED_NODES, blockedEdges, 'N-WH4', 'N-SH3', 'truck');
    const droneRoute = findRoute(SEED_NODES, blockedEdges, 'N-WH4', 'N-SH3', 'drone');
    expect(groundRoute).toBeNull();
    expect(droneRoute).not.toBeNull();
    expect(droneRoute!.mode).toBe('air');
  });
});
