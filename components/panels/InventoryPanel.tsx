'use client';

import { AlertCircle, Boxes, Plus } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { LOW_STOCK_THRESHOLD, SUPPLY_ITEMS } from '@/lib/core/config';
import { useSwarmStore } from '@/lib/core/store';
import { SupplyType } from '@/lib/core/types';

export function InventoryPanel() {
  const warehouses = useSwarmStore((s) => s.warehouses);
  const addWarehouseStock = useSwarmStore((s) => s.addWarehouseStock);

  const chartData = SUPPLY_ITEMS.map((item) => {
    const total = warehouses.reduce(
      (sum, wh) => sum + Math.max(0, (wh.inventory[item] ?? 0) - (wh.reserved[item] ?? 0)),
      0
    );
    return {
      item: item.replace('_', ' '),
      available: total,
    };
  });

  const lowStockWarnings: Array<{ whId: string; whName: string; item: SupplyType; qty: number }> = [];
  for (const wh of warehouses) {
    for (const item of SUPPLY_ITEMS) {
      const avail = Math.max(0, (wh.inventory[item] ?? 0) - (wh.reserved[item] ?? 0));
      if (avail < LOW_STOCK_THRESHOLD) {
        lowStockWarnings.push({ whId: wh.id, whName: wh.name, item, qty: avail });
      }
    }
  }

  return (
    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Boxes className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-slate-100">Regional Inventory</h2>
        </div>
        <span className="text-[11px] text-slate-400">{warehouses.length} depots</span>
      </div>

      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <XAxis dataKey="item" tick={{ fill: '#94a3b8', fontSize: 10 }} />
            <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0f172a',
                borderColor: '#334155',
                fontSize: '12px',
                color: '#f1f5f9',
              }}
            />
            <Bar dataKey="available" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {lowStockWarnings.length > 0 && (
        <div className="space-y-1.5 max-h-28 overflow-y-auto">
          {lowStockWarnings.slice(0, 4).map((w) => (
            <div
              key={`${w.whId}-${w.item}`}
              className="flex items-center justify-between rounded-lg bg-amber-950/30 border border-amber-800/50 px-2.5 py-1.5 text-xs"
            >
              <span className="flex items-center gap-1.5 text-amber-300">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {w.whName}: {w.qty} {w.item.replace('_', ' ')}
              </span>
              <button
                type="button"
                onClick={() => addWarehouseStock(w.whId, w.item, 50)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[11px]"
              >
                <Plus className="w-3 h-3" /> 50
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
