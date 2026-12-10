'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { ControlBar } from '@/components/panels/ControlBar';
import { FleetAndWeatherPanel } from '@/components/panels/FleetAndWeatherPanel';
import { InventoryPanel } from '@/components/panels/InventoryPanel';
import { KpiStrip } from '@/components/panels/KpiStrip';
import { OrdersBoardPanel } from '@/components/panels/OrdersBoardPanel';
import { RequestFormPanel } from '@/components/panels/RequestFormPanel';
import { SitrepModal } from '@/components/panels/SitrepModal';
import { SwarmFeedPanel } from '@/components/panels/SwarmFeedPanel';
import { useSwarmStore } from '@/lib/core/store';
import { simulationEngine } from '@/lib/simulation/engine';

const LiveMap = dynamic(() => import('@/components/map/LiveMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[380px] rounded-xl border border-slate-800 bg-slate-900 flex items-center justify-center text-xs text-slate-400">
      Loading tactical OpenStreetMap view...
    </div>
  ),
});

type MobileTab = 'map' | 'swarm' | 'orders' | 'fleet';

export default function DashboardPage() {
  const [mobileTab, setMobileTab] = useState<MobileTab>('map');
  const sitrep = useSwarmStore((s) => s.sitrep);
  const setAiMode = useSwarmStore((s) => s.setAiMode);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo') === '1') {
      simulationEngine.startDemo();
    } else {
      useSwarmStore.getState().hydrateFromStorage();
      simulationEngine.init();
    }

    fetch('/api/health')
      .then((r) => r.json())
      .then((data: { aiMode?: 'gemini' | 'fallback' }) => {
        if (data.aiMode) setAiMode(data.aiMode);
      })
      .catch(() => {
        setAiMode('fallback');
      });

    return () => {
      simulationEngine.pause();
    };
  }, [setAiMode]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <ControlBar />

      <main className="flex-1 p-3 sm:p-4 space-y-4 max-w-[1600px] w-full mx-auto">
        <KpiStrip />

        {/* Mobile Tab Switcher */}
        <div className="grid grid-cols-4 gap-1.5 lg:hidden">
          {(
            [
              ['map', 'Map'],
              ['swarm', 'Swarm'],
              ['orders', 'Orders'],
              ['fleet', 'Fleet'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMobileTab(id)}
              className={`py-2 rounded-lg text-xs font-semibold border ${
                mobileTab === id
                  ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                  : 'bg-slate-900 text-slate-300 border-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left + Center: Map + Request Form + Orders Kanban */}
          <div className="lg:col-span-8 space-y-4">
            <div className={`${mobileTab === 'map' ? 'block' : 'hidden'} lg:block h-[420px]`}>
              <LiveMap />
            </div>

            <div className={`${mobileTab === 'orders' || mobileTab === 'map' ? 'block' : 'hidden'} lg:block`}>
              <RequestFormPanel />
            </div>

            <div className={`${mobileTab === 'orders' ? 'block' : 'hidden'} lg:block`}>
              <OrdersBoardPanel />
            </div>
          </div>

          {/* Right Column: Swarm Feed, Fleet/Weather, Inventory */}
          <div className="lg:col-span-4 space-y-4">
            <div className={`${mobileTab === 'swarm' ? 'block' : 'hidden'} lg:block`}>
              <SwarmFeedPanel />
            </div>

            <div className={`${mobileTab === 'fleet' ? 'block' : 'hidden'} lg:block space-y-4`}>
              <FleetAndWeatherPanel />
              <InventoryPanel />
            </div>
          </div>
        </div>
      </main>

      <SitrepModal
        report={sitrep}
        onClose={() => useSwarmStore.setState({ sitrep: null })}
      />
    </div>
  );
}
