'use client';

import { create } from 'zustand';
import { LOCAL_STORAGE_KEY, MAX_MESSAGE_LOG } from './config';
import {
  AgentMeta,
  AutonomyMode,
  GraphNode,
  HazardZone,
  InventoryMap,
  ReliefOrder,
  RoadEdge,
  ScenarioId,
  Shelter,
  SitrepReport,
  SupplyType,
  SwarmAgentId,
  SwarmMessage,
  Vehicle,
  VehicleStatus,
  Warehouse,
  WeatherSnapshot,
} from './types';
import {
  SEED_AGENTS,
  SEED_EDGES,
  SEED_HAZARDS,
  SEED_NODES,
  SEED_ORDERS,
  SEED_SHELTERS,
  SEED_VEHICLES,
  SEED_WAREHOUSES,
} from '../data/seed';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface SwarmKPIs {
  deliveriesCompleted: number;
  peopleServed: number;
  totalDeliveryTicks: number;
  avgDeliveryTicks: number;
}

export interface SwarmState {
  tick: number;
  running: boolean;
  speed: 1 | 5 | 20;
  scenario: ScenarioId;
  demoActive: boolean;
  demoStep: number;
  autonomyMode: AutonomyMode;
  aiMode: 'gemini' | 'fallback';

  nodes: GraphNode[];
  edges: RoadEdge[];
  warehouses: Warehouse[];
  shelters: Shelter[];
  vehicles: Vehicle[];
  hazards: HazardZone[];
  orders: ReliefOrder[];
  weather: WeatherSnapshot;
  sitrep: SitrepReport | null;
  messages: SwarmMessage[];
  agents: Record<SwarmAgentId, AgentMeta>;
  kpis: SwarmKPIs;

  // Actions
  setRunning: (running: boolean) => void;
  setSpeed: (speed: 1 | 5 | 20) => void;
  setScenario: (scenario: ScenarioId) => void;
  setDemoActive: (active: boolean) => void;
  setDemoStep: (step: number) => void;
  setAutonomyMode: (mode: AutonomyMode) => void;
  setAiMode: (mode: 'gemini' | 'fallback') => void;
  incrementTick: () => void;

  toggleAgent: (id: SwarmAgentId) => void;
  recordAgentActivity: (id: SwarmAgentId, action: string, message?: SwarmMessage) => void;
  pushMessage: (message: SwarmMessage) => void;

  setWeather: (weather: WeatherSnapshot) => void;
  setHazards: (hazards: HazardZone[]) => void;
  upsertHazard: (hazard: HazardZone) => void;
  setEdges: (edges: RoadEdge[]) => void;
  toggleRoadBlocked: (edgeId: string) => void;

  updateVehicle: (vehicleId: string, patch: Partial<Vehicle>) => void;
  setVehicleStatus: (vehicleId: string, status: VehicleStatus) => void;

  addWarehouseStock: (warehouseId: string, item: SupplyType, amount: number) => void;
  reserveWarehouseStock: (warehouseId: string, items: Partial<InventoryMap>) => boolean;
  releaseWarehouseStock: (warehouseId: string, items: Partial<InventoryMap>) => void;
  consumeReservedStock: (warehouseId: string, items: Partial<InventoryMap>) => void;

  addOrder: (order: ReliefOrder) => void;
  updateOrder: (orderId: string, patch: Partial<ReliefOrder>) => void;
  recordDelivery: (shelterPopulation: number, durationTicks: number) => void;

  setSitrep: (sitrep: SitrepReport) => void;
  resetSimulation: () => void;
  hydrateFromStorage: () => void;
  persistToStorage: () => void;
}

const DEFAULT_WEATHER: WeatherSnapshot = {
  temperatureC: 29.4,
  windSpeedKmh: 26,
  precipitationMm: 2.1,
  condition: 'Coastal Squall',
  source: 'simulated-fallback',
  updatedAt: 0,
};

function createInitialData() {
  return {
    tick: 0,
    running: false,
    speed: 1 as const,
    scenario: 'none' as ScenarioId,
    demoActive: false,
    demoStep: 0,
    autonomyMode: 'autonomous' as AutonomyMode,
    aiMode: 'fallback' as const,
    nodes: clone(SEED_NODES),
    edges: clone(SEED_EDGES),
    warehouses: clone(SEED_WAREHOUSES),
    shelters: clone(SEED_SHELTERS),
    vehicles: clone(SEED_VEHICLES),
    hazards: clone(SEED_HAZARDS),
    orders: clone(SEED_ORDERS),
    weather: clone(DEFAULT_WEATHER),
    sitrep: null,
    messages: [],
    agents: clone(SEED_AGENTS),
    kpis: {
      deliveriesCompleted: 0,
      peopleServed: 0,
      totalDeliveryTicks: 0,
      avgDeliveryTicks: 0,
    },
  };
}

export const useSwarmStore = create<SwarmState>((set, get) => ({
  ...createInitialData(),

  setRunning: (running) => set({ running }),
  setSpeed: (speed) => set({ speed }),
  setScenario: (scenario) => set({ scenario }),
  setDemoActive: (demoActive) => set({ demoActive }),
  setDemoStep: (demoStep) => set({ demoStep }),
  setAutonomyMode: (autonomyMode) => set({ autonomyMode }),
  setAiMode: (aiMode) => set({ aiMode }),
  incrementTick: () => set((s) => ({ tick: s.tick + 1 })),

  toggleAgent: (id) =>
    set((s) => ({
      agents: {
        ...s.agents,
        [id]: {
          ...s.agents[id],
          enabled: !s.agents[id].enabled,
          lastAction: !s.agents[id].enabled ? 'Agent enabled by operator' : 'Agent paused by operator',
        },
      },
    })),

  recordAgentActivity: (id, action, message) =>
    set((s) => {
      const nextMessages = message ? [message, ...s.messages].slice(0, MAX_MESSAGE_LOG) : s.messages;
      return {
        messages: nextMessages,
        agents: {
          ...s.agents,
          [id]: {
            ...s.agents[id],
            lastAction: action,
            messagesSent: s.agents[id].messagesSent + (message ? 1 : 0),
          },
        },
      };
    }),

  pushMessage: (message) =>
    set((s) => ({
      messages: [message, ...s.messages].slice(0, MAX_MESSAGE_LOG),
    })),

  setWeather: (weather) => set({ weather }),
  setHazards: (hazards) => set({ hazards }),
  upsertHazard: (hazard) =>
    set((s) => {
      const idx = s.hazards.findIndex((h) => h.id === hazard.id);
      if (idx === -1) return { hazards: [...s.hazards, hazard] };
      const copy = [...s.hazards];
      copy[idx] = hazard;
      return { hazards: copy };
    }),

  setEdges: (edges) => set({ edges }),
  toggleRoadBlocked: (edgeId) =>
    set((s) => ({
      edges: s.edges.map((e) =>
        e.id === edgeId ? { ...e, blockedByOperator: !e.blockedByOperator } : e
      ),
    })),

  updateVehicle: (vehicleId, patch) =>
    set((s) => ({
      vehicles: s.vehicles.map((v) => (v.id === vehicleId ? { ...v, ...patch } : v)),
    })),

  setVehicleStatus: (vehicleId, status) =>
    set((s) => ({
      vehicles: s.vehicles.map((v) => (v.id === vehicleId ? { ...v, status } : v)),
    })),

  addWarehouseStock: (warehouseId, item, amount) =>
    set((s) => ({
      warehouses: s.warehouses.map((w) =>
        w.id === warehouseId
          ? {
              ...w,
              inventory: {
                ...w.inventory,
                [item]: Math.max(0, (w.inventory[item] ?? 0) + amount),
              },
            }
          : w
      ),
    })),

  reserveWarehouseStock: (warehouseId, items) => {
    const wh = get().warehouses.find((w) => w.id === warehouseId);
    if (!wh) return false;
    for (const [k, qty] of Object.entries(items) as [SupplyType, number][]) {
      if (!qty || qty <= 0) continue;
      const available = (wh.inventory[k] ?? 0) - (wh.reserved[k] ?? 0);
      if (available < qty) return false;
    }
    set((s) => ({
      warehouses: s.warehouses.map((w) => {
        if (w.id !== warehouseId) return w;
        const nextReserved = { ...w.reserved };
        for (const [k, qty] of Object.entries(items) as [SupplyType, number][]) {
          if (qty && qty > 0) nextReserved[k] = (nextReserved[k] ?? 0) + qty;
        }
        return { ...w, reserved: nextReserved };
      }),
    }));
    return true;
  },

  releaseWarehouseStock: (warehouseId, items) =>
    set((s) => ({
      warehouses: s.warehouses.map((w) => {
        if (w.id !== warehouseId) return w;
        const nextReserved = { ...w.reserved };
        for (const [k, qty] of Object.entries(items) as [SupplyType, number][]) {
          if (qty && qty > 0) nextReserved[k] = Math.max(0, (nextReserved[k] ?? 0) - qty);
        }
        return { ...w, reserved: nextReserved };
      }),
    })),

  consumeReservedStock: (warehouseId, items) =>
    set((s) => ({
      warehouses: s.warehouses.map((w) => {
        if (w.id !== warehouseId) return w;
        const nextInv = { ...w.inventory };
        const nextRes = { ...w.reserved };
        for (const [k, qty] of Object.entries(items) as [SupplyType, number][]) {
          if (qty && qty > 0) {
            nextInv[k] = Math.max(0, (nextInv[k] ?? 0) - qty);
            nextRes[k] = Math.max(0, (nextRes[k] ?? 0) - qty);
          }
        }
        return { ...w, inventory: nextInv, reserved: nextRes };
      }),
    })),

  addOrder: (order) => set((s) => ({ orders: [order, ...s.orders] })),

  updateOrder: (orderId, patch) =>
    set((s) => ({
      orders: s.orders.map((o) => (o.id === orderId ? { ...o, ...patch } : o)),
    })),

  recordDelivery: (shelterPopulation, durationTicks) =>
    set((s) => {
      const deliveriesCompleted = s.kpis.deliveriesCompleted + 1;
      const totalDeliveryTicks = s.kpis.totalDeliveryTicks + durationTicks;
      return {
        kpis: {
          deliveriesCompleted,
          peopleServed: s.kpis.peopleServed + Math.round(shelterPopulation * 0.25),
          totalDeliveryTicks,
          avgDeliveryTicks: Math.round(totalDeliveryTicks / deliveriesCompleted),
        },
      };
    }),

  setSitrep: (sitrep) => set({ sitrep }),

  resetSimulation: () => {
    const fresh = createInitialData();
    set(fresh);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(LOCAL_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  },

  hydrateFromStorage: () => {
    try {
      if (typeof window === 'undefined') return;
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SwarmState>;
      if (parsed && Array.isArray(parsed.orders) && Array.isArray(parsed.vehicles)) {
        set({
          tick: parsed.tick ?? 0,
          scenario: parsed.scenario ?? 'none',
          autonomyMode: parsed.autonomyMode ?? 'autonomous',
          orders: parsed.orders,
          vehicles: parsed.vehicles,
          warehouses: parsed.warehouses ?? clone(SEED_WAREHOUSES),
          hazards: parsed.hazards ?? clone(SEED_HAZARDS),
          kpis: parsed.kpis ?? createInitialData().kpis,
        });
      }
    } catch {
      // ignore corrupt storage
    }
  },

  persistToStorage: () => {
    try {
      if (typeof window === 'undefined') return;
      const s = get();
      const snapshot = {
        tick: s.tick,
        scenario: s.scenario,
        autonomyMode: s.autonomyMode,
        orders: s.orders.slice(0, 40),
        vehicles: s.vehicles,
        warehouses: s.warehouses,
        hazards: s.hazards,
        kpis: s.kpis,
      };
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore quota/private mode errors
    }
  },
}));
