import { generateSitrepFallback } from '../ai/fallbacks';
import { LOW_STOCK_THRESHOLD, SUPPLY_ITEMS } from '../core/config';
import { SitrepReport, SwarmMessage } from '../core/types';
import { getAvailableStock } from './inventoryAgent';
import { AgentContext, BaseAgent } from './baseAgent';

export class ReportingAgent extends BaseAgent {
  readonly id = 'reporting' as const;
  readonly name = 'Reporting Agent';
  readonly role = 'Generates live SITREP briefings';

  onTick(): void {
    // SITREPs are generated on demand or at key scenario milestones
  }

  onMessage(message: SwarmMessage, ctx: AgentContext): void {
    if (!ctx.getState().agents[this.id].enabled) return;
    if (message.type === 'ORDER_STATUS') {
      const payload = message.payload as { status?: string; orderId?: string };
      if (payload.status === 'delivered') {
        ctx.getState().recordAgentActivity(
          this.id,
          `Logged delivery completion for ${payload.orderId ?? 'order'}.`
        );
      }
    }
  }

  async generateSitrep(ctx: AgentContext): Promise<SitrepReport> {
    const state = ctx.getState();
    const lowStockWarehouses = state.warehouses
      .filter((w) => SUPPLY_ITEMS.some((item) => getAvailableStock(w, item) < LOW_STOCK_THRESHOLD))
      .map((w) => w.name);

    const snapshot = {
      tick: state.tick,
      deliveriesCompleted: state.kpis.deliveriesCompleted,
      peopleServed: state.kpis.peopleServed,
      pendingOrders: state.orders.filter((o) => o.status === 'pending' || o.status === 'awaiting_approval').length,
      inTransitOrders: state.orders.filter((o) => o.status === 'in_transit').length,
      activeHazards: state.hazards
        .filter((h) => h.active)
        .map((h) => ({ label: h.label, type: h.type, severity: h.severity })),
      lowStockWarehouses,
      weather: state.weather,
    };

    let markdown = generateSitrepFallback(snapshot);
    let mode: 'gemini' | 'fallback' = 'fallback';

    if (typeof window !== 'undefined') {
      try {
        const res = await fetch('/api/sitrep', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(snapshot),
        });
        if (res.ok) {
          const data = (await res.json()) as { markdown: string; mode: 'gemini' | 'fallback' };
          markdown = data.markdown;
          mode = data.mode;
          state.setAiMode(mode);
        }
      } catch {
        // use fallback markdown
      }
    }

    const report: SitrepReport = {
      id: `SITREP-${Date.now()}`,
      markdown,
      generatedAt: Date.now(),
      mode,
    };
    state.setSitrep(report);
    this.emit(
      ctx,
      'SITREP_READY',
      ['operator'],
      { sitrepId: report.id, mode },
      `Generated live SITREP (${mode} mode) covering ${snapshot.deliveriesCompleted} deliveries.`
    );
    return report;
  }
}
