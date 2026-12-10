import { GraphNode, HazardZone, LatLng, RoadEdge } from '../core/types';

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function pointToSegmentDistanceKm(p: LatLng, a: LatLng, b: LatLng): number {
  const dx = b.lng - a.lng;
  const dy = b.lat - a.lat;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return haversineKm(p, a);
  let t = ((p.lng - a.lng) * dx + (p.lat - a.lat) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return haversineKm(p, { lat: a.lat + t * dy, lng: a.lng + t * dx });
}

export function computeEdgeHazards(
  nodes: GraphNode[],
  edges: RoadEdge[],
  hazards: HazardZone[]
): RoadEdge[] {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const activeHazards = hazards.filter((h) => h.active);

  return edges.map((edge) => {
    const fromNode = nodeMap.get(edge.from);
    const toNode = nodeMap.get(edge.to);
    if (!fromNode || !toNode) return edge;

    let maxSeverity = 0;
    for (const hazard of activeHazards) {
      const dist = pointToSegmentDistanceKm(
        { lat: hazard.lat, lng: hazard.lng },
        fromNode,
        toNode
      );
      if (dist <= hazard.radiusKm) {
        const falloff = 1 - (dist / Math.max(hazard.radiusKm, 0.1)) * 0.35;
        let effective = hazard.severity * falloff;
        if (hazard.type === 'flood' && edge.floodProne) {
          effective = Math.min(1, effective * 1.25);
        }
        if (edge.roadType === 'waterway' && hazard.type === 'flood') {
          effective *= 0.25; // Waterways remain navigable in floods
        }
        maxSeverity = Math.max(maxSeverity, effective);
      }
    }

    return {
      ...edge,
      hazardSeverity: Number(Math.min(1, maxSeverity).toFixed(2)),
    };
  });
}

export function buildAdjacency(edges: RoadEdge[]): Map<string, Array<{ neighborId: string; edge: RoadEdge }>> {
  const adj = new Map<string, Array<{ neighborId: string; edge: RoadEdge }>>();
  for (const edge of edges) {
    if (!adj.has(edge.from)) adj.set(edge.from, []);
    if (!adj.has(edge.to)) adj.set(edge.to, []);
    adj.get(edge.from)!.push({ neighborId: edge.to, edge });
    adj.get(edge.to)!.push({ neighborId: edge.from, edge });
  }
  return adj;
}
