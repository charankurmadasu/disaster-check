'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer } from 'react-leaflet';
import { HAZARD_BLOCK_THRESHOLD, REGION_CENTER } from '@/lib/core/config';
import { useSwarmStore } from '@/lib/core/store';
import { VehicleStatus } from '@/lib/core/types';
import { simulationEngine } from '@/lib/simulation/engine';

const VEHICLE_STATUS_COLOR: Record<VehicleStatus, string> = {
  idle: '#22c55e',
  loading: '#eab308',
  en_route: '#06b6d4',
  delivering: '#a855f7',
  returning: '#3b82f6',
  unavailable: '#ef4444',
};

const VEHICLE_GLYPH: Record<string, string> = {
  truck: 'TRK',
  van: 'VAN',
  boat: 'BOT',
  drone: 'DRN',
};

function makeBadgeIcon(label: string, bg: string, border: string, pulse = false) {
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;align-items:center;justify-content:center;padding:2px 6px;border-radius:6px;background:${bg};border:1.5px solid ${border};color:#f8fafc;font-size:10px;font-weight:700;font-family:monospace;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.6);${pulse ? 'outline:2px solid rgba(239,68,68,0.6);' : ''}">${label}</div>`,
    iconSize: [44, 22],
    iconAnchor: [22, 11],
  });
}

export default function LiveMap() {
  const nodes = useSwarmStore((s) => s.nodes);
  const edges = useSwarmStore((s) => s.edges);
  const warehouses = useSwarmStore((s) => s.warehouses);
  const shelters = useSwarmStore((s) => s.shelters);
  const vehicles = useSwarmStore((s) => s.vehicles);
  const hazards = useSwarmStore((s) => s.hazards);

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  return (
    <div className="relative w-full h-full min-h-[380px] rounded-xl overflow-hidden border border-slate-800 bg-slate-900">
      <MapContainer
        center={[REGION_CENTER.lat, REGION_CENTER.lng]}
        zoom={11}
        className="w-full h-full min-h-[380px] z-0"
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Hazard Zones */}
        {hazards
          .filter((h) => h.active)
          .map((h) => {
            const color =
              h.type === 'cyclone'
                ? '#f97316'
                : h.type === 'flood'
                  ? '#38bdf8'
                  : '#ef4444';
            return (
              <Circle
                key={h.id}
                center={[h.lat, h.lng]}
                radius={h.radiusKm * 1000}
                pathOptions={{
                  color,
                  fillColor: color,
                  fillOpacity: Math.min(0.35, 0.14 + h.severity * 0.2),
                  weight: 1.5,
                }}
              >
                <Popup>
                  <div className="text-xs space-y-1">
                    <div className="font-bold text-slate-100">{h.label}</div>
                    <div>Type: {h.type.toUpperCase()}</div>
                    <div>Severity: {(h.severity * 100).toFixed(0)}%</div>
                    <div>Radius: {h.radiusKm} km</div>
                  </div>
                </Popup>
              </Circle>
            );
          })}

        {/* Road & Waterway Graph Edges */}
        {edges.map((edge) => {
          const from = nodeMap.get(edge.from);
          const to = nodeMap.get(edge.to);
          if (!from || !to) return null;

          const isBlocked =
            edge.blockedByOperator || edge.hazardSeverity >= HAZARD_BLOCK_THRESHOLD;
          const isWater = edge.roadType === 'waterway';
          const color = isBlocked
            ? '#ef4444'
            : isWater
              ? '#06b6d4'
              : edge.hazardSeverity >= 0.4
                ? '#f59e0b'
                : '#475569';

          return (
            <Polyline
              key={edge.id}
              positions={[
                [from.lat, from.lng],
                [to.lat, to.lng],
              ]}
              pathOptions={{
                color,
                weight: isBlocked ? 3.5 : isWater ? 2.5 : 2.5,
                opacity: isBlocked ? 0.9 : 0.7,
                dashArray: isBlocked || isWater ? '6 6' : undefined,
              }}
              eventHandlers={{
                click: () => simulationEngine.toggleRoadBlocked(edge.id),
              }}
            >
              <Popup>
                <div className="text-xs space-y-1">
                  <div className="font-semibold">
                    {from.name} ↔ {to.name}
                  </div>
                  <div>
                    Type: {edge.roadType} ({edge.distanceKm} km)
                  </div>
                  <div>Hazard Severity: {(edge.hazardSeverity * 100).toFixed(0)}%</div>
                  <div>
                    Status:{' '}
                    <span className={isBlocked ? 'text-red-400 font-semibold' : 'text-emerald-400'}>
                      {isBlocked ? 'BLOCKED' : 'OPEN'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => simulationEngine.toggleRoadBlocked(edge.id)}
                    className="mt-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px]"
                  >
                    {edge.blockedByOperator ? 'Unblock Road' : 'Block Road'}
                  </button>
                </div>
              </Popup>
            </Polyline>
          );
        })}

        {/* Active Vehicle Route Polylines */}
        {vehicles
          .filter((v) => v.status === 'en_route' && v.routeNodeIds.length > 1)
          .map((v) => {
            const coords = v.routeNodeIds
              .map((id) => nodeMap.get(id))
              .filter(Boolean)
              .map((n) => [n!.lat, n!.lng] as [number, number]);
            if (coords.length < 2) return null;
            return (
              <Polyline
                key={`route-${v.id}`}
                positions={coords}
                pathOptions={{
                  color: v.type === 'drone' ? '#a855f7' : v.type === 'boat' ? '#22d3ee' : '#38bdf8',
                  weight: 3.5,
                  opacity: 0.9,
                }}
              />
            );
          })}

        {/* Warehouses */}
        {warehouses.map((wh) => (
          <Marker
            key={wh.id}
            position={[wh.lat, wh.lng]}
            icon={makeBadgeIcon(`WH ${wh.id.replace('WH-', '')}`, '#0f172a', '#22c55e')}
          >
            <Popup>
              <div className="text-xs space-y-1 min-w-[160px]">
                <div className="font-bold text-emerald-400">{wh.name}</div>
                <div className="grid grid-cols-2 gap-x-2 text-[11px]">
                  <span>Food: {wh.inventory.food}</span>
                  <span>Water: {wh.inventory.water}</span>
                  <span>Medicine: {wh.inventory.medicine}</span>
                  <span>First Aid: {wh.inventory.first_aid}</span>
                  <span>Blankets: {wh.inventory.blankets}</span>
                  <span>Tents: {wh.inventory.tents}</span>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Shelters & Hospitals */}
        {shelters.map((sh) => (
          <Marker
            key={sh.id}
            position={[sh.lat, sh.lng]}
            icon={makeBadgeIcon(
              sh.kind === 'hospital' ? 'HOSP' : 'SHLT',
              sh.kind === 'hospital' ? '#450a0a' : '#1e1b4b',
              sh.kind === 'hospital' ? '#f43f5e' : '#818cf8'
            )}
          >
            <Popup>
              <div className="text-xs space-y-1">
                <div className="font-bold text-indigo-300">{sh.name}</div>
                <div>Kind: {sh.kind.toUpperCase()}</div>
                <div>Population: {sh.population}</div>
                <div>Medical Priority: {sh.medicalPriority}/10</div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Vehicles */}
        {vehicles.map((v) => (
          <Marker
            key={v.id}
            position={[v.lat, v.lng]}
            icon={makeBadgeIcon(
              `${VEHICLE_GLYPH[v.type] ?? 'VEH'} ${v.id.replace('V-', '')}`,
              '#020617',
              VEHICLE_STATUS_COLOR[v.status],
              v.inHazard
            )}
          >
            <Popup>
              <div className="text-xs space-y-1">
                <div className="font-bold text-cyan-300">
                  {v.callsign} ({v.type})
                </div>
                <div>Status: {v.status.replace('_', ' ').toUpperCase()}</div>
                <div>Fuel/Bat: {v.fuelPct}% | Cap: {v.capacityUnits}</div>
                {v.etaTicks > 0 && <div>ETA: ~{v.etaTicks} ticks</div>}
                <button
                  type="button"
                  onClick={() => simulationEngine.toggleVehicleUnavailable(v.id)}
                  className="mt-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px]"
                >
                  {v.status === 'unavailable' ? 'Restore Unit' : 'Mark Unavailable'}
                </button>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Map Legend Overlay */}
      <div className="absolute bottom-3 left-3 z-[400] bg-slate-950/90 border border-slate-800 rounded-lg px-3 py-2 text-[11px] text-slate-300 flex flex-wrap gap-x-3 gap-y-1 pointer-events-none">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Warehouse
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-indigo-400 inline-block" /> Shelter/Hosp
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-cyan-400 inline-block" /> En Route
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block" /> Blocked/Hazard
        </span>
        <span className="text-slate-400">(Click any road to block/unblock)</span>
      </div>
    </div>
  );
}
