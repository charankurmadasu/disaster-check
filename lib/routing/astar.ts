import { HAZARD_BLOCK_THRESHOLD, HAZARD_PENALTY_FACTOR } from '../core/config';
import { GraphNode, RoadEdge, VehicleType } from '../core/types';
import { buildAdjacency, haversineKm } from './graph';

export interface RouteResult {
  nodeIds: string[];
  totalDistanceKm: number;
  totalCost: number;
  estimatedTicks: number;
  mode: 'road' | 'water' | 'air';
}

const VEHICLE_SPEED_KM_PER_TICK: Record<VehicleType, number> = {
  truck: 1.4,
  van: 1.8,
  boat: 1.2,
  drone: 3.0,
};

export function isEdgeTraversable(edge: RoadEdge, vehicleType: VehicleType): boolean {
  if (vehicleType === 'drone') {
    // Drones fly over road blockages and floods; only extreme storm severity >= 0.95 grounds them
    return edge.hazardSeverity < 0.95;
  }

  if (edge.blockedByOperator) {
    return false;
  }

  if (vehicleType === 'boat') {
    // Boats use waterways or flooded coastal/arterial roads
    if (edge.roadType === 'waterway') return edge.hazardSeverity < 0.92;
    return edge.floodProne && edge.hazardSeverity >= 0.35 && edge.hazardSeverity < 0.92;
  }

  // Ground vehicles (truck, van) cannot use waterways or severely hazardous roads
  if (edge.roadType === 'waterway') return false;
  return edge.hazardSeverity < HAZARD_BLOCK_THRESHOLD;
}

export function computeEdgeCost(edge: RoadEdge, vehicleType: VehicleType): number {
  if (vehicleType === 'drone') {
    return edge.distanceKm * (1 + edge.hazardSeverity * 0.5);
  }
  if (vehicleType === 'boat' && edge.roadType === 'waterway') {
    return edge.distanceKm * (1 + edge.hazardSeverity * 0.4);
  }
  return edge.distanceKm * (1 + edge.hazardSeverity * HAZARD_PENALTY_FACTOR);
}

export function findRoute(
  nodes: GraphNode[],
  edges: RoadEdge[],
  startNodeId: string,
  goalNodeId: string,
  vehicleType: VehicleType
): RouteResult | null {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const startNode = nodeMap.get(startNodeId);
  const goalNode = nodeMap.get(goalNodeId);
  if (!startNode || !goalNode) return null;

  if (startNodeId === goalNodeId) {
    return {
      nodeIds: [startNodeId],
      totalDistanceKm: 0,
      totalCost: 0,
      estimatedTicks: 1,
      mode: vehicleType === 'drone' ? 'air' : vehicleType === 'boat' ? 'water' : 'road',
    };
  }

  // Drones can fly direct if needed, or follow graph ignoring ground blocks
  if (vehicleType === 'drone') {
    const directKm = Number(haversineKm(startNode, goalNode).toFixed(2));
    return {
      nodeIds: [startNodeId, goalNodeId],
      totalDistanceKm: directKm,
      totalCost: directKm,
      estimatedTicks: Math.max(1, Math.ceil(directKm / VEHICLE_SPEED_KM_PER_TICK.drone)),
      mode: 'air',
    };
  }

  const adj = buildAdjacency(edges);
  const openSet = new Set<string>([startNodeId]);
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[startNodeId, 0]]);
  const distScore = new Map<string, number>([[startNodeId, 0]]);
  const fScore = new Map<string, number>([[startNodeId, haversineKm(startNode, goalNode)]]);

  while (openSet.size > 0) {
    let current = '';
    let lowestF = Infinity;
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        current = id;
      }
    }

    if (!current) break;
    if (current === goalNodeId) {
      const path: string[] = [current];
      let cur = current;
      while (cameFrom.has(cur)) {
        cur = cameFrom.get(cur)!;
        path.unshift(cur);
      }
      const totalDistanceKm = Number((distScore.get(goalNodeId) ?? 0).toFixed(2));
      const totalCost = Number((gScore.get(goalNodeId) ?? 0).toFixed(2));
      const speed = VEHICLE_SPEED_KM_PER_TICK[vehicleType];
      return {
        nodeIds: path,
        totalDistanceKm,
        totalCost,
        estimatedTicks: Math.max(1, Math.ceil(totalDistanceKm / speed)),
        mode: vehicleType === 'boat' ? 'water' : 'road',
      };
    }

    openSet.delete(current);
    const neighbors = adj.get(current) ?? [];

    for (const { neighborId, edge } of neighbors) {
      if (!isEdgeTraversable(edge, vehicleType)) continue;
      const stepCost = computeEdgeCost(edge, vehicleType);
      const tentativeG = (gScore.get(current) ?? Infinity) + stepCost;

      if (tentativeG < (gScore.get(neighborId) ?? Infinity)) {
        cameFrom.set(neighborId, current);
        gScore.set(neighborId, tentativeG);
        distScore.set(neighborId, (distScore.get(current) ?? 0) + edge.distanceKm);
        const neighborNode = nodeMap.get(neighborId);
        const h = neighborNode ? haversineKm(neighborNode, goalNode) : 0;
        fScore.set(neighborId, tentativeG + h);
        openSet.add(neighborId);
      }
    }
  }

  return null;
}
