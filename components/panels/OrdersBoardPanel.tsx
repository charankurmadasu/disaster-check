'use client';

import { CheckCircle2, ClipboardList, Sparkles } from 'lucide-react';
import { useSwarmStore } from '@/lib/core/store';
import { ReliefOrder } from '@/lib/core/types';
import { simulationEngine } from '@/lib/simulation/engine';

const URGENCY_STYLE: Record<ReliefOrder['urgency'], string> = {
  critical: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  high: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  medium: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  low: 'bg-slate-700/40 text-slate-300 border-slate-600',
};

export function OrdersBoardPanel() {
  const orders = useSwarmStore((s) => s.orders);

  const columns: Array<{ title: string; items: ReliefOrder[] }> = [
    {
      title: 'Pending / Approval',
      items: orders.filter((o) => o.status === 'pending' || o.status === 'awaiting_approval'),
    },
    {
      title: 'In Transit',
      items: orders.filter((o) => o.status === 'assigned' || o.status === 'in_transit'),
    },
    {
      title: 'Delivered / Failed',
      items: orders.filter((o) => o.status === 'delivered' || o.status === 'failed'),
    },
  ];

  return (
    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-slate-100">Relief Orders Kanban</h2>
        </div>
        <span className="text-[11px] font-mono text-slate-400">{orders.length} total</span>
      </div>

      <div className="grid md:grid-cols-3 gap-3">
        {columns.map((col) => (
          <div
            key={col.title}
            className="rounded-lg bg-slate-950/70 border border-slate-800 p-2.5 space-y-2 max-h-[300px] overflow-y-auto"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-300 pb-1 border-b border-slate-800">
              <span>{col.title}</span>
              <span className="font-mono text-slate-400">{col.items.length}</span>
            </div>

            {col.items.length === 0 ? (
              <div className="text-[11px] text-slate-600 py-4 text-center">No orders</div>
            ) : (
              col.items.map((o) => (
                <div
                  key={o.id}
                  className="rounded-lg bg-slate-900 border border-slate-800 p-2.5 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono font-semibold text-slate-200">{o.id}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] uppercase font-semibold ${URGENCY_STYLE[o.urgency]}`}
                    >
                      {o.urgency} · P{o.priorityScore}
                    </span>
                  </div>

                  <div className="font-medium text-slate-100">{o.shelterName}</div>
                  <div className="text-[11px] text-slate-400">
                    {Object.entries(o.items)
                      .map(([k, v]) => `${v} ${k.replace('_', ' ')}`)
                      .join(', ')}
                  </div>

                  {o.explanation && (
                    <div className="text-[11px] text-cyan-200/90 bg-cyan-950/30 border border-cyan-900/50 rounded p-1.5 flex gap-1.5 items-start">
                      <Sparkles className="w-3 h-3 text-cyan-400 shrink-0 mt-0.5" />
                      <span>{o.explanation}</span>
                    </div>
                  )}

                  {o.escalatedReason && (
                    <div className="text-[11px] text-amber-300 bg-amber-950/30 border border-amber-900/50 rounded p-1.5">
                      {o.escalatedReason}
                    </div>
                  )}

                  {o.status === 'awaiting_approval' && (
                    <button
                      type="button"
                      onClick={() => simulationEngine.approveOrder(o.id)}
                      className="w-full mt-1 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-[11px] flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve Dispatch
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
