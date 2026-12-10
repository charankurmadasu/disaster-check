'use client';

import { AgentContext, BaseAgent } from '../agents/baseAgent';
import { DispatchCoordinatorAgent } from '../agents/dispatchAgent';
import { FleetTrackerAgent } from '../agents/fleetAgent';
import { InventoryAgent } from '../agents/inventoryAgent';
import { NeedsAssessmentAgent } from '../agents/needsAgent';
import { ReportingAgent } from '../agents/reportingAgent';
import { RoutePlannerAgent } from '../agents/routeAgent';
import { WeatherSentinelAgent } from '../agents/weatherAgent';
import { parseRequestFallback } from '../ai/fallbacks';
import { MessageBus } from '../core/messageBus';
import { useSwarmStore } from '../core/store';
import { ScenarioId, SitrepReport } from '../core/types';
import { applyScenarioPreset } from './scenarios';

class SwarmSimulationEngine {
  readonly bus = new MessageBus();
  readonly weatherAgent = new WeatherSentinelAgent();
  readonly fleetAgent = new FleetTrackerAgent();
  readonly inventoryAgent = new InventoryAgent();
  readonly needsAgent = new NeedsAssessmentAgent();
  readonly routeAgent = new RoutePlannerAgent();
  readonly dispatchAgent = new DispatchCoordinatorAgent();
  readonly reportingAgent = new ReportingAgent();

  private readonly agents: BaseAgent[];
  private timer: ReturnType<typeof setInterval> | null = null;
  private initialized = false;

  constructor() {
    this.agents = [
      this.weatherAgent,
      this.fleetAgent,
      this.inventoryAgent,
      this.needsAgent,
      this.routeAgent,
      this.dispatchAgent,
      this.reportingAgent,
    ];
  }

  init(): void {
    if (this.initialized) return;
    this.initialized = true;

    for (const agent of this.agents) {
      this.bus.subscribe(agent.id, (msg) => {
        agent.onMessage(msg, this.createContext());
      });
    }
  }

  private createContext(): AgentContext {
    return {
      tick: useSwarmStore.getState().tick,
      bus: this.bus,
      getState: () => useSwarmStore.getState(),
    };
  }

  start(): void {
    this.init();
    useSwarmStore.getState().setRunning(true);
    this.restartInterval();
  }

  pause(): void {
    useSwarmStore.getState().setRunning(false);
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    useSwarmStore.getState().persistToStorage();
  }

  setSpeed(speed: 1 | 5 | 20): void {
    useSwarmStore.getState().setSpeed(speed);
    if (useSwarmStore.getState().running) {
      this.restartInterval();
    }
  }

  private restartInterval(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    const speed = useSwarmStore.getState().speed;
    const ms = speed === 20 ? 120 : speed === 5 ? 320 : 1000;
    this.timer = setInterval(() => {
      this.stepTick();
    }, ms);
  }

  stepTick(): void {
    this.init();
    const state = useSwarmStore.getState();
    state.incrementTick();
    const ctx = this.createContext();

    // Scripted demo progression
    if (state.demoActive) {
      this.runDemoBeat(ctx.tick);
    }

    for (const agent of this.agents) {
      agent.onTick(ctx);
    }

    if (ctx.tick % 5 === 0) {
      state.persistToStorage();
    }
  }

  private runDemoBeat(tick: number): void {
    const state = useSwarmStore.getState();
    if (tick === 2) {
      applyScenarioPreset('cyclone', state);
      this.bus.publish({
        type: 'OPERATOR_ACTION',
        sender: 'system',
        recipients: ['all'],
        payload: { event: 'demo_cyclone' },
        reasoning: 'Demo Phase 1: Cyclone Vardah approaching coast; hazards and storm orders activated.',
      });
    } else if (tick === 8) {
      this.needsAgent.createOrderFromParsed(this.createContext(), {
        shelterId: 'SH-5',
        shelterName: 'Northgate Trauma Center',
        items: { medicine: 15, first_aid: 10 },
        urgency: 'critical',
        rawText: 'Demo Phase 2: Critical trauma medevac resupply for Northgate Trauma Center.',
      });
    } else if (tick === 15) {
      applyScenarioPreset('flash_flood', state);
      this.bus.publish({
        type: 'OPERATOR_ACTION',
        sender: 'system',
        recipients: ['all'],
        payload: { event: 'demo_flood' },
        reasoning: 'Demo Phase 3: Coastal roads flooded; Route Planner switching coastal runs to boats.',
      });
    } else if (tick === 22) {
      applyScenarioPreset('bridge_collapse', state);
      this.bus.publish({
        type: 'OPERATOR_ACTION',
        sender: 'system',
        recipients: ['all'],
        payload: { event: 'demo_bridge' },
        reasoning: 'Demo Phase 4: River Bridge collapsed and TITAN-1 offline; live re-routing engaged.',
      });
    } else if (tick === 32) {
      void this.generateSitrep();
      state.setDemoActive(false);
    }
  }

  triggerScenario(scenario: ScenarioId): void {
    this.init();
    const state = useSwarmStore.getState();
    applyScenarioPreset(scenario, state);
    this.bus.publish({
      type: 'OPERATOR_ACTION',
      sender: 'operator',
      recipients: ['all'],
      payload: { scenario },
      reasoning: `Operator activated scenario preset: ${scenario.replace('_', ' ').toUpperCase()}.`,
    });
    if (!state.running) {
      this.start();
    }
  }

  startDemo(): void {
    this.reset();
    const state = useSwarmStore.getState();
    state.setDemoActive(true);
    state.setSpeed(5);
    this.start();
  }

  reset(): void {
    this.pause();
    this.bus.clear();
    useSwarmStore.getState().resetSimulation();
  }

  async submitFreeTextRequest(rawText: string): Promise<{
    shelterName: string;
    urgency: string;
    mode: 'gemini' | 'fallback';
  }> {
    this.init();
    const state = useSwarmStore.getState();
    let parsed = parseRequestFallback(rawText, state.shelters);

    try {
      const res = await fetch('/api/parse-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: rawText, shelters: state.shelters }),
      });
      if (res.ok) {
        const data = (await res.json()) as typeof parsed;
        parsed = data;
        state.setAiMode(data.mode);
      }
    } catch {
      // use fallback
    }

    this.needsAgent.createOrderFromParsed(this.createContext(), {
      ...parsed,
      rawText,
    });
    return {
      shelterName: parsed.shelterName,
      urgency: parsed.urgency,
      mode: parsed.mode,
    };
  }

  approveOrder(orderId: string): void {
    this.init();
    this.dispatchAgent.approveOrder(this.createContext(), orderId);
  }

  toggleRoadBlocked(edgeId: string): void {
    this.init();
    const state = useSwarmStore.getState();
    state.toggleRoadBlocked(edgeId);
    this.bus.publish({
      type: 'OPERATOR_ACTION',
      sender: 'operator',
      recipients: ['route', 'dispatch'],
      payload: { edgeId },
      reasoning: `Operator toggled road segment ${edgeId} blockage status.`,
    });
  }

  toggleVehicleUnavailable(vehicleId: string): void {
    this.init();
    const state = useSwarmStore.getState();
    const v = state.vehicles.find((x) => x.id === vehicleId);
    if (!v) return;
    const nextStatus = v.status === 'unavailable' ? 'idle' : 'unavailable';
    state.setVehicleStatus(vehicleId, nextStatus);
    if (nextStatus === 'unavailable') {
      this.bus.publish({
        type: 'VEHICLE_ALERT',
        sender: 'operator',
        recipients: ['dispatch', 'fleet'],
        payload: { vehicleId, reason: 'operator_disabled' },
        reasoning: `Operator marked ${v.callsign} unavailable.`,
      });
    }
  }

  async generateSitrep(): Promise<SitrepReport> {
    this.init();
    return this.reportingAgent.generateSitrep(this.createContext());
  }
}

export const simulationEngine = new SwarmSimulationEngine();
