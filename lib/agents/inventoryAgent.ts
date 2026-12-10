import { LOW_STOCK_THRESHOLD, SUPPLY_ITEMS } from '../core/config';
import { InventoryMap, SupplyType, SwarmMessage, Warehouse } from '../core/types';
import { AgentContext, BaseAgent } from './baseAgent';

export function getAvailableStock(warehouse: Warehouse, item: SupplyType): number {
  return Math.max(0, (warehouse.inventory[item] ?? 0) - (warehouse.reserved[item] ?? 0));
}

export function canFulfillItems(warehouse: Warehouse, items: Partial<InventoryMap>): boolean {
  for (const [k, qty] of Object.entries(items) as [SupplyType, number][]) {
    if (!qty || qty <= 0) continue;
    if (getAvailableStock(warehouse, k) < qty) return false;
  }
  return true;
}

export class InventoryAgent extends BaseAgent {
  readonly id = 'inventory' as const;
  readonly name = 'Inventory Agent';
  readonly role = 'Tracks stock, reserves & rebalancing';

  private lastAuditTick = -999;

  onTick(ctx: AgentContext): void {
    const state = ctx.getState();
    if (!state.agents[this.id].enabled) return;

    if (ctx.tick - this.lastAuditTick < 8) return;
    this.lastAuditTick = ctx.tick;

    const lowAlerts: Array<{ warehouseId: string; warehouseName: string; item: SupplyType; available: number }> = [];

    for (const wh of state.warehouses) {
      for (const item of SUPPLY_ITEMS) {
        const available = getAvailableStock(wh, item);
        if (available < LOW_STOCK_THRESHOLD) {
          lowAlerts.push({
            warehouseId: wh.id,
            warehouseName: wh.name,
            item,
            available,
          });
        }
      }
    }

    if (lowAlerts.length > 0) {
      const sample = lowAlerts[0];
      this.emit(
        ctx,
        'LOW_STOCK',
        ['dispatch', 'reporting'],
        { alerts: lowAlerts },
        `${lowAlerts.length} low-stock item(s) detected (e.g., ${sample.warehouseName}: ${sample.available} ${sample.item} remaining).`
      );

      // Propose rebalancing from a surplus warehouse
      const donor = state.warehouses.find(
        (w) => w.id !== sample.warehouseId && getAvailableStock(w, sample.item) > 100
      );
      if (donor) {
        this.emit(
          ctx,
          'REBALANCE_PROPOSED',
          ['dispatch', 'operator'],
          {
            fromWarehouseId: donor.id,
            toWarehouseId: sample.warehouseId,
            item: sample.item,
            quantity: 40,
          },
          `Proposing transfer of 40 ${sample.item} from ${donor.name} to ${sample.warehouseName}.`
        );
      }
    }
  }

  onMessage(message: SwarmMessage, ctx: AgentContext): void {
    if (message.type === 'ORDER_STATUS') {
      const payload = message.payload as { status?: string };
      if (payload.status === 'delivered') {
        this.lastAuditTick = -999; // Trigger fresh audit soon
      }
    }
    void ctx;
  }
}
