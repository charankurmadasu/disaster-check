'use client';

import { CloudRain, Fuel, ShieldAlert, Truck, Wind } from 'lucide-react';
import { useSwarmStore } from '@/lib/core/store';
import { simulationEngine } from '@/lib/simulation/engine';

export function FleetAndWeatherPanel() {
  const vehicles = useSwarmStore((s) => s.vehicles);
  const weather = useSwarmStore((s) => s.weather);
  const hazards = useSwarmStore((s) => s.hazards);

  return (
    <div className="space-y-4">
      {/* Weather & Hazards */}
      <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CloudRain className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-100">Weather &amp; Hazards</h2>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
            {weather.source}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
            <div className="text-slate-400 text-[10px]">Condition</div>
            <div className="font-semibold text-slate-100 truncate">{weather.condition}</div>
          </div>
          <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
            <div className="text-slate-400 text-[10px] flex items-center gap-1">
              <Wind className="w-3 h-3" /> Wind
            </div>
            <div className="font-semibold text-slate-100">{weather.windSpeedKmh} km/h</div>
          </div>
          <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
            <div className="text-slate-400 text-[10px]">Temp / Rain</div>
            <div className="font-semibold text-slate-100">
              {weather.temperatureC}°C · {weather.precipitationMm}mm
            </div>
          </div>
        </div>

        <div className="space-y-1.5 max-h-28 overflow-y-auto">
          {hazards
            .filter((h) => h.active)
            .map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between rounded-lg bg-rose-950/25 border border-rose-900/50 px-2.5 py-1.5 text-xs"
              >
                <span className="flex items-center gap-1.5 text-rose-200 font-medium truncate">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  {h.label}
                </span>
                <span className="font-mono text-[11px] text-rose-300 shrink-0 ml-2">
                  {(h.severity * 100).toFixed(0)}%
                </span>
              </div>
            ))}
        </div>
      </div>

      {/* Fleet Status */}
      <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-slate-100">Fleet Telemetry</h2>
          </div>
          <span className="text-[11px] font-mono text-slate-400">{vehicles.length} units</span>
        </div>

        <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
          {vehicles.map((v) => {
            const cargoUnits = Object.values(v.cargo).reduce((a, b) => a + (b ?? 0), 0);
            return (
              <div
                key={v.id}
                className="rounded-lg bg-slate-950/80 border border-slate-800 px-2.5 py-2 text-xs flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-semibold text-slate-100">{v.callsign}</span>
                    <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                      {v.type}
                    </span>
                    {v.inHazard && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-300">
                        HAZARD
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2">
                    <span>{v.status.replace('_', ' ')}</span>
                    {cargoUnits > 0 && <span>· Load {cargoUnits}u</span>}
                    {v.etaTicks > 0 && <span>· ETA {v.etaTicks}t</span>}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-slate-400 flex items-center gap-0.5 font-mono">
                    <Fuel className="w-3 h-3" /> {v.fuelPct.toFixed(0)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => simulationEngine.toggleVehicleUnavailable(v.id)}
                    className={`px-2 py-1 rounded text-[10px] font-medium border ${
                      v.status === 'unavailable'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-rose-500/50'
                    }`}
                  >
                    {v.status === 'unavailable' ? 'Restore' : 'Disable'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
