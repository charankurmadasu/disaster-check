import { REGION_CENTER } from '../core/config';
import { WeatherSnapshot } from '../core/types';
import { computeEdgeHazards } from '../routing/graph';
import { AgentContext, BaseAgent } from './baseAgent';

export class WeatherSentinelAgent extends BaseAgent {
  readonly id = 'weather' as const;
  readonly name = 'Weather Sentinel';
  readonly role = 'Monitors Open-Meteo & hazard zones';

  private lastWeatherFetchTick = -999;
  private fetchingWeather = false;

  onTick(ctx: AgentContext): void {
    const state = ctx.getState();
    if (!state.agents[this.id].enabled) return;

    // Fetch live Open-Meteo weather every 25 ticks (or on first tick)
    if (!this.fetchingWeather && ctx.tick - this.lastWeatherFetchTick >= 25) {
      this.lastWeatherFetchTick = ctx.tick;
      this.fetchingWeather = true;
      void this.fetchWeather(ctx);
    }

    // Move dynamic hazards (e.g., cyclone eye)
    let hazardMoved = false;
    const nextHazards = state.hazards.map((h) => {
      if (!h.active || (!h.velocityLat && !h.velocityLng)) return h;
      hazardMoved = true;
      return {
        ...h,
        lat: Number((h.lat + (h.velocityLat ?? 0)).toFixed(5)),
        lng: Number((h.lng + (h.velocityLng ?? 0)).toFixed(5)),
      };
    });

    if (hazardMoved) {
      state.setHazards(nextHazards);
    }

    // Recompute edge hazard severities
    const updatedEdges = computeEdgeHazards(state.nodes, state.edges, nextHazards);
    const changed = updatedEdges.some(
      (e, i) => e.hazardSeverity !== state.edges[i]?.hazardSeverity
    );

    if (changed || hazardMoved) {
      state.setEdges(updatedEdges);
      const activeCount = nextHazards.filter((h) => h.active).length;
      const blockedCount = updatedEdges.filter((e) => e.hazardSeverity >= 0.78).length;
      this.emit(
        ctx,
        'HAZARD_UPDATE',
        ['route', 'dispatch', 'fleet', 'reporting'],
        { activeCount, blockedCount },
        `Updated hazard field: ${activeCount} active zones, ${blockedCount} road segments severely impacted.`
      );
    }
  }

  onMessage(): void {
    // Weather Sentinel reacts primarily to ticks and external weather telemetry
  }

  private async fetchWeather(ctx: AgentContext): Promise<void> {
    try {
      if (typeof window === 'undefined') return;
      const res = await fetch(
        `/api/weather?lat=${REGION_CENTER.lat}&lng=${REGION_CENTER.lng}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as WeatherSnapshot;
      ctx.getState().setWeather(data);
    } catch {
      // Keep existing weather snapshot on transient error
    } finally {
      this.fetchingWeather = false;
    }
  }
}
