export type AgentId =
  | 'weather'
  | 'fleet'
  | 'inventory'
  | 'needs'
  | 'route'
  | 'dispatch'
  | 'reporting'
  | 'operator'
  | 'system';

export type SwarmAgentId = Exclude<AgentId, 'operator' | 'system'>;

export type MessageType =
  | 'HAZARD_UPDATE'
  | 'FLEET_UPDATE'
  | 'VEHICLE_ALERT'
  | 'LOW_STOCK'
  | 'STOCK_RESERVED'
  | 'STOCK_RELEASED'
  | 'REBALANCE_PROPOSED'
  | 'NEW_ORDER'
  | 'ROUTE_CHANGED'
  | 'DISPATCH_DECISION'
  | 'ORDER_STATUS'
  | 'SITREP_READY'
  | 'OPERATOR_ACTION';

export interface SwarmMessage<T = unknown> {
  id: string;
  type: MessageType;
  sender: AgentId;
  recipients: AgentId[] | ['all'];
  payload: T;
  timestamp: number;
  correlationId: string;
  reasoning?: string;
}

export type SupplyType =
  | 'food'
  | 'water'
  | 'medicine'
  | 'blankets'
  | 'tents'
  | 'fuel'
  | 'first_aid';

export type InventoryMap = Record<SupplyType, number>;

export type VehicleType = 'truck' | 'van' | 'boat' | 'drone';

export type VehicleStatus =
  | 'idle'
  | 'loading'
  | 'en_route'
  | 'delivering'
  | 'returning'
  | 'unavailable';

export type OrderStatus =
  | 'pending'
  | 'awaiting_approval'
  | 'assigned'
  | 'in_transit'
  | 'delivered'
  | 'failed';

export type UrgencyLevel = 'critical' | 'high' | 'medium' | 'low';

export type HazardType = 'cyclone' | 'flood' | 'landslide' | 'road_blockage';

export type ScenarioId = 'none' | 'cyclone' | 'flash_flood' | 'bridge_collapse';

export type AutonomyMode = 'autonomous' | 'approval_required';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface GraphNode {
  id: string;
  name: string;
  lat: number;
  lng: number;
  elevationM: number;
  kind: 'junction' | 'warehouse' | 'shelter' | 'hospital' | 'port';
}

export interface RoadEdge {
  id: string;
  from: string;
  to: string;
  distanceKm: number;
  roadType: 'highway' | 'arterial' | 'coastal' | 'bridge' | 'waterway';
  floodProne: boolean;
  blockedByOperator: boolean;
  hazardSeverity: number; // 0 to 1
}

export interface Warehouse {
  id: string;
  name: string;
  nodeId: string;
  lat: number;
  lng: number;
  inventory: InventoryMap;
  reserved: InventoryMap;
}

export interface Shelter {
  id: string;
  name: string;
  nodeId: string;
  lat: number;
  lng: number;
  kind: 'shelter' | 'hospital';
  population: number;
  medicalPriority: number; // 1 to 10
}

export interface Vehicle {
  id: string;
  callsign: string;
  type: VehicleType;
  capacityUnits: number;
  fuelPct: number;
  homeWarehouseId: string;
  currentNodeId: string;
  lat: number;
  lng: number;
  status: VehicleStatus;
  assignedOrderId: string | null;
  routeNodeIds: string[];
  routeIndex: number;
  segmentProgress: number; // 0 to 1 between routeNodeIds[routeIndex] and [routeIndex + 1]
  etaTicks: number;
  cargo: Partial<InventoryMap>;
  inHazard: boolean;
}

export interface HazardZone {
  id: string;
  type: HazardType;
  label: string;
  lat: number;
  lng: number;
  radiusKm: number;
  severity: number; // 0 to 1
  active: boolean;
  velocityLat?: number;
  velocityLng?: number;
}

export interface ReliefOrder {
  id: string;
  shelterId: string;
  shelterName: string;
  items: Partial<InventoryMap>;
  urgency: UrgencyLevel;
  priorityScore: number;
  status: OrderStatus;
  createdAtTick: number;
  assignedAtTick?: number;
  deliveredAtTick?: number;
  assignedVehicleId?: string;
  assignedWarehouseId?: string;
  routeNodeIds?: string[];
  explanation?: string;
  explanationMode?: 'gemini' | 'fallback';
  rawRequestText?: string;
  escalatedReason?: string;
}

export interface WeatherSnapshot {
  temperatureC: number;
  windSpeedKmh: number;
  precipitationMm: number;
  condition: string;
  source: 'open-meteo' | 'simulated-fallback';
  updatedAt: number;
}

export interface SitrepReport {
  id: string;
  markdown: string;
  generatedAt: number;
  mode: 'gemini' | 'fallback';
}

export interface AgentMeta {
  id: SwarmAgentId;
  name: string;
  role: string;
  enabled: boolean;
  lastAction: string;
  messagesSent: number;
}
