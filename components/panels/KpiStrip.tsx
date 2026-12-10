'use client';

import {
  AlertTriangle,
  Bot,
  Clock,
  PackageCheck,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';
import { useSwarmStore } from '@/lib/core/store';

export function KpiStrip() {
  const kpis = useSwarmStore((s) => s.kpis);
  const hazards = useSwarmStore((s) => s.hazards);
  const vehicles = useSwarmStore((s) => s.vehicles);
  const aiMode = useSwarmStore((s) => s.aiMode);
  const tick = useSwarmStore((s) => s.tick);

  const activeHazards = hazards.filter((h) => h.active).length;
  const availableVehicles = vehicles.filter((v) => v.status !== 'unavailable').length;

  const cards = [
    {
      label: 'Deliveries Done',
      value: kpis.deliveriesCompleted.toString(),
      icon: PackageCheck,
      accent: 'text-emerald-400',
    },
    {
      label: 'People Served',
      value: kpis.peopleServed.toLocaleString(),
      icon: Users,
      accent: 'text-cyan-400',
    },
    {
      label: 'Avg Delivery Time',
      value: kpis.avgDeliveryTicks > 0 ? `${kpis.avgDeliveryTicks} ticks` : '—',
      icon: Clock,
      accent: 'text-indigo-400',
    },
    {
      label: 'Active Hazards',
      value: activeHazards.toString(),
      icon: AlertTriangle,
      accent: activeHazards > 0 ? 'text-amber-400' : 'text-slate-400',
    },
    {
      label: 'Fleet Available',
      value: `${availableVehicles}/${vehicles.length}`,
      icon: Truck,
      accent: 'text-sky-400',
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.label}
            className="rounded-xl bg-slate-900/90 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between"
          >
            <div>
              <div className="text-[11px] text-slate-400 uppercase tracking-wider">{c.label}</div>
              <div className="text-lg font-bold text-slate-100 mt-0.5">{c.value}</div>
            </div>
            <Icon className={`w-5 h-5 ${c.accent} shrink-0`} />
          </div>
        );
      })}

      {/* AI Mode & Tick Badge */}
      <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-3.5 py-2.5 flex flex-col justify-center">
        <div className="flex items-center gap-1.5 text-[11px] font-medium">
          {aiMode === 'gemini' ? (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <Sparkles className="w-3.5 h-3.5" /> Gemini AI Active
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-amber-300">
              <Bot className="w-3.5 h-3.5" /> AI fallback mode
            </span>
          )}
        </div>
        <div className="text-xs text-slate-400 font-mono mt-1">SIM TICK #{tick}</div>
      </div>
    </div>
  );
}
