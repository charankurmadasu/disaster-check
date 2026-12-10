import {
  AgentMeta,
  GraphNode,
  HazardZone,
  ReliefOrder,
  RoadEdge,
  Shelter,
  SwarmAgentId,
  Vehicle,
  Warehouse,
} from '../core/types';

export const SEED_NODES: GraphNode[] = [
  // Warehouses & Port (4)
  { id: 'N-WH1', name: 'Central Relief Hub', lat: 16.512, lng: 80.635, elevationM: 18, kind: 'warehouse' },
  { id: 'N-WH2', name: 'North Highlands Depot', lat: 16.588, lng: 80.662, elevationM: 28, kind: 'warehouse' },
  { id: 'N-WH3', name: 'Port Coastal Logistics', lat: 16.458, lng: 80.745, elevationM: 4, kind: 'port' },
  { id: 'N-WH4', name: 'West Medical Annex', lat: 16.495, lng: 80.545, elevationM: 22, kind: 'warehouse' },

  // Shelters & Hospitals (7)
  { id: 'N-SH1', name: 'Marina Relief Shelter', lat: 16.442, lng: 80.768, elevationM: 3, kind: 'shelter' },
  { id: 'N-SH2', name: 'East Estuary Camp', lat: 16.486, lng: 80.785, elevationM: 3, kind: 'shelter' },
  { id: 'N-SH3', name: 'St. Jude General Hospital', lat: 16.526, lng: 80.692, elevationM: 12, kind: 'hospital' },
  { id: 'N-SH4', name: 'Riverbend Community Shelter', lat: 16.462, lng: 80.625, elevationM: 6, kind: 'shelter' },
  { id: 'N-SH5', name: 'Northgate Trauma Center', lat: 16.572, lng: 80.728, elevationM: 14, kind: 'hospital' },
  { id: 'N-SH6', name: 'South Delta Camp', lat: 16.405, lng: 80.695, elevationM: 4, kind: 'shelter' },
  { id: 'N-SH7', name: 'Westridge High School Shelter', lat: 16.548, lng: 80.562, elevationM: 25, kind: 'shelter' },

  // Junctions (13) -> Total 24 nodes
  { id: 'N-J1', name: 'Highway 16 North', lat: 16.555, lng: 80.642, elevationM: 19, kind: 'junction' },
  { id: 'N-J2', name: 'River Bridge West', lat: 16.488, lng: 80.618, elevationM: 9, kind: 'junction' },
  { id: 'N-J3', name: 'River Bridge East', lat: 16.486, lng: 80.678, elevationM: 8, kind: 'junction' },
  { id: 'N-J4', name: 'Midtown Interchange', lat: 16.518, lng: 80.662, elevationM: 14, kind: 'junction' },
  { id: 'N-J5', name: 'Coastal Causeway North', lat: 16.528, lng: 80.742, elevationM: 6, kind: 'junction' },
  { id: 'N-J6', name: 'Coastal Causeway South', lat: 16.472, lng: 80.752, elevationM: 4, kind: 'junction' },
  { id: 'N-J7', name: 'Delta Crossing', lat: 16.435, lng: 80.665, elevationM: 5, kind: 'junction' },
  { id: 'N-J8', name: 'Estuary Pier', lat: 16.468, lng: 80.778, elevationM: 2, kind: 'junction' },
  { id: 'N-J9', name: 'Ridgeway Fork', lat: 16.552, lng: 80.598, elevationM: 23, kind: 'junction' },
  { id: 'N-J10', name: 'West Bypass', lat: 16.522, lng: 80.578, elevationM: 20, kind: 'junction' },
  { id: 'N-J11', name: 'Northeast Ring', lat: 16.582, lng: 80.702, elevationM: 17, kind: 'junction' },
  { id: 'N-J12', name: 'South Canal Junction', lat: 16.432, lng: 80.722, elevationM: 4, kind: 'junction' },
  { id: 'N-J13', name: 'Hospital Access Gate', lat: 16.544, lng: 80.708, elevationM: 13, kind: 'junction' },
];

function distKm(a: GraphNode, b: GraphNode): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return Number((2 * R * Math.asin(Math.sqrt(h))).toFixed(2));
}

const nodeMap = new Map(SEED_NODES.map((n) => [n.id, n]));

function makeEdge(
  id: string,
  from: string,
  to: string,
  roadType: RoadEdge['roadType'],
  floodProne: boolean
): RoadEdge {
  const a = nodeMap.get(from)!;
  const b = nodeMap.get(to)!;
  return {
    id,
    from,
    to,
    distanceKm: distKm(a, b),
    roadType,
    floodProne,
    blockedByOperator: false,
    hazardSeverity: 0,
  };
}

export const SEED_EDGES: RoadEdge[] = [
  makeEdge('E-01', 'N-WH1', 'N-J1', 'highway', false),
  makeEdge('E-02', 'N-WH1', 'N-J4', 'arterial', false),
  makeEdge('E-03', 'N-WH1', 'N-J2', 'arterial', false),
  makeEdge('E-04', 'N-WH1', 'N-J10', 'highway', false),
  makeEdge('E-05', 'N-WH2', 'N-J1', 'highway', false),
  makeEdge('E-06', 'N-WH2', 'N-J11', 'arterial', false),
  makeEdge('E-07', 'N-WH2', 'N-J9', 'arterial', false),
  makeEdge('E-08', 'N-WH4', 'N-J10', 'arterial', false),
  makeEdge('E-09', 'N-WH4', 'N-J2', 'arterial', false),
  makeEdge('E-10', 'N-WH4', 'N-SH7', 'arterial', false),
  makeEdge('E-11', 'N-J9', 'N-SH7', 'arterial', false),
  makeEdge('E-12', 'N-J9', 'N-J1', 'highway', false),
  makeEdge('E-13', 'N-J9', 'N-J10', 'arterial', false),
  makeEdge('E-14', 'N-J1', 'N-J4', 'highway', false),
  makeEdge('E-15', 'N-J1', 'N-J11', 'highway', false),
  makeEdge('E-16', 'N-J11', 'N-SH5', 'arterial', false),
  makeEdge('E-17', 'N-J11', 'N-J13', 'arterial', false),
  makeEdge('E-18', 'N-J4', 'N-SH3', 'arterial', false),
  makeEdge('E-19', 'N-J4', 'N-J3', 'arterial', true),
  makeEdge('E-20', 'N-J2', 'N-J3', 'bridge', true),
  makeEdge('E-21', 'N-J2', 'N-SH4', 'arterial', true),
  makeEdge('E-22', 'N-SH4', 'N-J7', 'coastal', true),
  makeEdge('E-23', 'N-J3', 'N-J7', 'arterial', true),
  makeEdge('E-24', 'N-J3', 'N-WH3', 'arterial', true),
  makeEdge('E-25', 'N-SH3', 'N-J13', 'arterial', false),
  makeEdge('E-26', 'N-SH3', 'N-J5', 'arterial', true),
  makeEdge('E-27', 'N-J13', 'N-SH5', 'arterial', false),
  makeEdge('E-28', 'N-J13', 'N-J5', 'arterial', false),
  makeEdge('E-29', 'N-SH5', 'N-J5', 'coastal', true),
  makeEdge('E-30', 'N-J5', 'N-J6', 'coastal', true),
  makeEdge('E-31', 'N-J5', 'N-SH2', 'coastal', true),
  makeEdge('E-32', 'N-J6', 'N-WH3', 'coastal', true),
  makeEdge('E-33', 'N-J6', 'N-J8', 'coastal', true),
  makeEdge('E-34', 'N-J8', 'N-SH2', 'coastal', true),
  makeEdge('E-35', 'N-J8', 'N-SH1', 'coastal', true),
  makeEdge('E-36', 'N-WH3', 'N-SH1', 'coastal', true),
  makeEdge('E-37', 'N-WH3', 'N-J12', 'coastal', true),
  makeEdge('E-38', 'N-J12', 'N-SH1', 'coastal', true),
  makeEdge('E-39', 'N-J12', 'N-SH6', 'coastal', true),
  makeEdge('E-40', 'N-J12', 'N-J7', 'arterial', true),
  makeEdge('E-41', 'N-J7', 'N-SH6', 'coastal', true),
  makeEdge('E-42', 'N-SH4', 'N-J3', 'bridge', true),
  // Waterways for boats (accessible even when coastal roads flood)
  makeEdge('E-43', 'N-WH3', 'N-SH1', 'waterway', false),
  makeEdge('E-44', 'N-WH3', 'N-SH2', 'waterway', false),
  makeEdge('E-45', 'N-WH3', 'N-SH6', 'waterway', false),
  makeEdge('E-46', 'N-SH4', 'N-SH6', 'waterway', false),
];

export const SEED_WAREHOUSES: Warehouse[] = [
  {
    id: 'WH-1',
    name: 'Central Relief Hub',
    nodeId: 'N-WH1',
    lat: 16.512,
    lng: 80.635,
    inventory: { food: 420, water: 520, medicine: 180, blankets: 260, tents: 110, fuel: 300, first_aid: 210 },
    reserved: { food: 0, water: 0, medicine: 0, blankets: 0, tents: 0, fuel: 0, first_aid: 0 },
  },
  {
    id: 'WH-2',
    name: 'North Highlands Depot',
    nodeId: 'N-WH2',
    lat: 16.588,
    lng: 80.662,
    inventory: { food: 310, water: 390, medicine: 95, blankets: 220, tents: 140, fuel: 240, first_aid: 130 },
    reserved: { food: 0, water: 0, medicine: 0, blankets: 0, tents: 0, fuel: 0, first_aid: 0 },
  },
  {
    id: 'WH-3',
    name: 'Port Coastal Logistics',
    nodeId: 'N-WH3',
    lat: 16.458,
    lng: 80.745,
    inventory: { food: 280, water: 360, medicine: 70, blankets: 180, tents: 90, fuel: 340, first_aid: 110 },
    reserved: { food: 0, water: 0, medicine: 0, blankets: 0, tents: 0, fuel: 0, first_aid: 0 },
  },
  {
    id: 'WH-4',
    name: 'West Medical Annex',
    nodeId: 'N-WH4',
    lat: 16.495,
    lng: 80.545,
    inventory: { food: 120, water: 190, medicine: 320, blankets: 90, tents: 40, fuel: 150, first_aid: 340 },
    reserved: { food: 0, water: 0, medicine: 0, blankets: 0, tents: 0, fuel: 0, first_aid: 0 },
  },
];

export const SEED_SHELTERS: Shelter[] = [
  { id: 'SH-1', name: 'Marina Relief Shelter', nodeId: 'N-SH1', lat: 16.442, lng: 80.768, kind: 'shelter', population: 620, medicalPriority: 6 },
  { id: 'SH-2', name: 'East Estuary Camp', nodeId: 'N-SH2', lat: 16.486, lng: 80.785, kind: 'shelter', population: 440, medicalPriority: 5 },
  { id: 'SH-3', name: 'St. Jude General Hospital', nodeId: 'N-SH3', lat: 16.526, lng: 80.692, kind: 'hospital', population: 310, medicalPriority: 10 },
  { id: 'SH-4', name: 'Riverbend Community Shelter', nodeId: 'N-SH4', lat: 16.462, lng: 80.625, kind: 'shelter', population: 510, medicalPriority: 6 },
  { id: 'SH-5', name: 'Northgate Trauma Center', nodeId: 'N-SH5', lat: 16.572, lng: 80.728, kind: 'hospital', population: 240, medicalPriority: 9 },
  { id: 'SH-6', name: 'South Delta Camp', nodeId: 'N-SH6', lat: 16.405, lng: 80.695, kind: 'shelter', population: 380, medicalPriority: 7 },
  { id: 'SH-7', name: 'Westridge High School Shelter', nodeId: 'N-SH7', lat: 16.548, lng: 80.562, kind: 'shelter', population: 290, medicalPriority: 4 },
];

export const SEED_VEHICLES: Vehicle[] = [
  { id: 'V-01', callsign: 'TITAN-1', type: 'truck', capacityUnits: 180, fuelPct: 94, homeWarehouseId: 'WH-1', currentNodeId: 'N-WH1', lat: 16.512, lng: 80.635, status: 'idle', assignedOrderId: null, routeNodeIds: [], routeIndex: 0, segmentProgress: 0, etaTicks: 0, cargo: {}, inHazard: false },
  { id: 'V-02', callsign: 'TITAN-2', type: 'truck', capacityUnits: 180, fuelPct: 89, homeWarehouseId: 'WH-1', currentNodeId: 'N-WH1', lat: 16.512, lng: 80.635, status: 'idle', assignedOrderId: null, routeNodeIds: [], routeIndex: 0, segmentProgress: 0, etaTicks: 0, cargo: {}, inHazard: false },
  { id: 'V-03', callsign: 'ATLAS-3', type: 'truck', capacityUnits: 160, fuelPct: 91, homeWarehouseId: 'WH-2', currentNodeId: 'N-WH2', lat: 16.588, lng: 80.662, status: 'idle', assignedOrderId: null, routeNodeIds: [], routeIndex: 0, segmentProgress: 0, etaTicks: 0, cargo: {}, inHazard: false },
  { id: 'V-04', callsign: 'ATLAS-4', type: 'truck', capacityUnits: 160, fuelPct: 85, homeWarehouseId: 'WH-3', currentNodeId: 'N-WH3', lat: 16.458, lng: 80.745, status: 'idle', assignedOrderId: null, routeNodeIds: [], routeIndex: 0, segmentProgress: 0, etaTicks: 0, cargo: {}, inHazard: false },
  { id: 'V-05', callsign: 'SWIFT-1', type: 'van', capacityUnits: 85, fuelPct: 92, homeWarehouseId: 'WH-1', currentNodeId: 'N-WH1', lat: 16.512, lng: 80.635, status: 'idle', assignedOrderId: null, routeNodeIds: [], routeIndex: 0, segmentProgress: 0, etaTicks: 0, cargo: {}, inHazard: false },
  { id: 'V-06', callsign: 'SWIFT-2', type: 'van', capacityUnits: 85, fuelPct: 88, homeWarehouseId: 'WH-4', currentNodeId: 'N-WH4', lat: 16.495, lng: 80.545, status: 'idle', assignedOrderId: null, routeNodeIds: [], routeIndex: 0, segmentProgress: 0, etaTicks: 0, cargo: {}, inHazard: false },
  { id: 'V-07', callsign: 'SWIFT-3', type: 'van', capacityUnits: 85, fuelPct: 95, homeWarehouseId: 'WH-2', currentNodeId: 'N-WH2', lat: 16.588, lng: 80.662, status: 'idle', assignedOrderId: null, routeNodeIds: [], routeIndex: 0, segmentProgress: 0, etaTicks: 0, cargo: {}, inHazard: false },
  { id: 'V-08', callsign: 'MARINER-1', type: 'boat', capacityUnits: 120, fuelPct: 96, homeWarehouseId: 'WH-3', currentNodeId: 'N-WH3', lat: 16.458, lng: 80.745, status: 'idle', assignedOrderId: null, routeNodeIds: [], routeIndex: 0, segmentProgress: 0, etaTicks: 0, cargo: {}, inHazard: false },
  { id: 'V-09', callsign: 'MARINER-2', type: 'boat', capacityUnits: 120, fuelPct: 90, homeWarehouseId: 'WH-3', currentNodeId: 'N-WH3', lat: 16.458, lng: 80.745, status: 'idle', assignedOrderId: null, routeNodeIds: [], routeIndex: 0, segmentProgress: 0, etaTicks: 0, cargo: {}, inHazard: false },
  { id: 'V-10', callsign: 'MARINER-3', type: 'boat', capacityUnits: 110, fuelPct: 87, homeWarehouseId: 'WH-3', currentNodeId: 'N-SH4', lat: 16.462, lng: 80.625, status: 'idle', assignedOrderId: null, routeNodeIds: [], routeIndex: 0, segmentProgress: 0, etaTicks: 0, cargo: {}, inHazard: false },
  { id: 'V-11', callsign: 'FALCON-1', type: 'drone', capacityUnits: 25, fuelPct: 98, homeWarehouseId: 'WH-4', currentNodeId: 'N-WH4', lat: 16.495, lng: 80.545, status: 'idle', assignedOrderId: null, routeNodeIds: [], routeIndex: 0, segmentProgress: 0, etaTicks: 0, cargo: {}, inHazard: false },
  { id: 'V-12', callsign: 'FALCON-2', type: 'drone', capacityUnits: 25, fuelPct: 97, homeWarehouseId: 'WH-1', currentNodeId: 'N-WH1', lat: 16.512, lng: 80.635, status: 'idle', assignedOrderId: null, routeNodeIds: [], routeIndex: 0, segmentProgress: 0, etaTicks: 0, cargo: {}, inHazard: false },
];

export const SEED_HAZARDS: HazardZone[] = [
  {
    id: 'HZ-INITIAL',
    type: 'flood',
    label: 'Coastal Tide Advisory',
    lat: 16.45,
    lng: 80.775,
    radiusKm: 2.2,
    severity: 0.42,
    active: true,
  },
];

export const SEED_ORDERS: ReliefOrder[] = [
  {
    id: 'ORD-1001',
    shelterId: 'SH-3',
    shelterName: 'St. Jude General Hospital',
    items: { medicine: 20, first_aid: 15 },
    urgency: 'critical',
    priorityScore: 92,
    status: 'pending',
    createdAtTick: 0,
    rawRequestText: 'St. Jude General Hospital needs 20 medicine kits and 15 first-aid packs urgently.',
  },
  {
    id: 'ORD-1002',
    shelterId: 'SH-1',
    shelterName: 'Marina Relief Shelter',
    items: { water: 60, food: 50, blankets: 30 },
    urgency: 'high',
    priorityScore: 76,
    status: 'pending',
    createdAtTick: 0,
    rawRequestText: 'Marina Relief Shelter requests 60 water, 50 food rations, and 30 blankets.',
  },
];

export const SEED_AGENTS: Record<SwarmAgentId, AgentMeta> = {
  weather: {
    id: 'weather',
    name: 'Weather Sentinel',
    role: 'Monitors Open-Meteo & hazard zones',
    enabled: true,
    lastAction: 'Initialized coastal telemetry',
    messagesSent: 0,
  },
  fleet: {
    id: 'fleet',
    name: 'Fleet Tracker',
    role: 'Interpolates vehicles & detects alerts',
    enabled: true,
    lastAction: '12 units standing by',
    messagesSent: 0,
  },
  inventory: {
    id: 'inventory',
    name: 'Inventory Agent',
    role: 'Tracks stock, reserves & rebalancing',
    enabled: true,
    lastAction: '4 warehouses audited',
    messagesSent: 0,
  },
  needs: {
    id: 'needs',
    name: 'Needs Assessment',
    role: 'Parses requests & scores priority',
    enabled: true,
    lastAction: '2 initial orders queued',
    messagesSent: 0,
  },
  route: {
    id: 'route',
    name: 'Route Planner',
    role: 'A* hazard-weighted pathfinding',
    enabled: true,
    lastAction: '46 graph edges ready',
    messagesSent: 0,
  },
  dispatch: {
    id: 'dispatch',
    name: 'Dispatch Coordinator',
    role: 'Matches orders, fleet & explains',
    enabled: true,
    lastAction: 'Awaiting tick cycle',
    messagesSent: 0,
  },
  reporting: {
    id: 'reporting',
    name: 'Reporting Agent',
    role: 'Generates live SITREP briefings',
    enabled: true,
    lastAction: 'Telemetry stream active',
    messagesSent: 0,
  },
};
