import { HazardZone, ReliefOrder, Shelter, UrgencyLevel } from '../core/types';
import { haversineKm } from '../routing/graph';
import { AgentContext, BaseAgent } from './baseAgent';

const URGENCY_WEIGHT: Record<UrgencyLevel, number> = {
  critical: 45,
  high: 30,
  medium: 18,
  low: 8,
};

export function computePriorityScore(params: {
  urgency: UrgencyLevel;
  shelter: Shelter;
  hazards: HazardZone[];
  waitTicks: number;
}): number {
  const base = URGENCY_WEIGHT[params.urgency];
  const popScore = Math.min(20, Math.round(params.shelter.population / 35));
  const medScore = Math.min(20, params.shelter.medicalPriority * 2);

  let hazardProximityScore = 0;
  for (const h of params.hazards) {
    if (!h.active) continue;
    const dist = haversineKm(params.shelter, h);
    if (dist <= h.radiusKm * 1.4) {
      hazardProximityScore = Math.max(hazardProximityScore, Math.round(h.severity * 15));
    }
  }

  const waitScore = Math.min(10, Math.floor(params.waitTicks / 5));
  return Math.min(100, base + popScore + medScore + hazardProximityScore + waitScore);
}

export class NeedsAssessmentAgent extends BaseAgent {
  readonly id = 'needs' as const;
  readonly name = 'Needs Assessment';
  readonly role = 'Parses requests & scores priority';

  private lastScoreTick = -999;

  onTick(ctx: AgentContext): void {
    const state = ctx.getState();
    if (!state.agents[this.id].enabled) return;

    if (ctx.tick - this.lastScoreTick < 4) return;
    this.lastScoreTick = ctx.tick;

    let updated = 0;
    for (const order of state.orders) {
      if (order.status !== 'pending') continue;
      const shelter = state.shelters.find((s) => s.id === order.shelterId);
      if (!shelter) continue;

      const score = computePriorityScore({
        urgency: order.urgency,
        shelter,
        hazards: state.hazards,
        waitTicks: Math.max(0, ctx.tick - order.createdAtTick),
      });

      if (score !== order.priorityScore) {
        state.updateOrder(order.id, { priorityScore: score });
        updated += 1;
      }
    }

    if (updated > 0) {
      this.emit(
        ctx,
        'NEW_ORDER',
        ['dispatch', 'reporting'],
        { updatedCount: updated },
        `Re-scored ${updated} pending relief order(s) based on shelter urgency, hazard proximity, and wait time.`
      );
    }
  }

  onMessage(): void {
    // Re-scores on tick; new orders can also be submitted via store/UI
  }

  createOrderFromParsed(
    ctx: AgentContext,
    parsed: {
      shelterId: string;
      shelterName: string;
      items: ReliefOrder['items'];
      urgency: UrgencyLevel;
      rawText: string;
    }
  ): ReliefOrder {
    const state = ctx.getState();
    const shelter = state.shelters.find((s) => s.id === parsed.shelterId) ?? state.shelters[0];
    const priorityScore = computePriorityScore({
      urgency: parsed.urgency,
      shelter,
      hazards: state.hazards,
      waitTicks: 0,
    });

    const order: ReliefOrder = {
      id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      shelterId: shelter.id,
      shelterName: shelter.name,
      items: parsed.items,
      urgency: parsed.urgency,
      priorityScore,
      status: 'pending',
      createdAtTick: state.tick,
      rawRequestText: parsed.rawText,
    };

    state.addOrder(order);
    this.emit(
      ctx,
      'NEW_ORDER',
      ['dispatch', 'inventory', 'reporting'],
      { orderId: order.id, shelterName: order.shelterName, priorityScore },
      `Queued ${order.urgency.toUpperCase()} order ${order.id} for ${order.shelterName} (priority ${priorityScore}).`
    );
    return order;
  }
}
