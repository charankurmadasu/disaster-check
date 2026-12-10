'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  Home,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useSwarmStore } from '@/lib/core/store';
import { ScenarioId } from '@/lib/core/types';
import { simulationEngine } from '@/lib/simulation/engine';

export function ControlBar() {
  const running = useSwarmStore((s) => s.running);
  const speed = useSwarmStore((s) => s.speed);
  const scenario = useSwarmStore((s) => s.scenario);
  const autonomyMode = useSwarmStore((s) => s.autonomyMode);
  const setAutonomyMode = useSwarmStore((s) => s.setAutonomyMode);
  const [generatingSitrep, setGeneratingSitrep] = useState(false);

  async function handleSitrep() {
    setGeneratingSitrep(true);
    try {
      await simulationEngine.generateSitrep();
    } finally {
      setGeneratingSitrep(false);
    }
  }

  return (
    <header className="border-b border-slate-800 bg-slate-950/95 backdrop-blur px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
      {/* Brand */}
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-slate-100 hover:text-cyan-400 transition-colors"
        >
          <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
            <Radio className="w-4 h-4" />
          </div>
          <span className="font-bold tracking-tight">AegisSwarm</span>
        </Link>
        <Link
          href="/"
          className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200"
        >
          <Home className="w-3.5 h-3.5" /> Home
        </Link>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Play / Pause */}
        <button
          type="button"
          onClick={() => (running ? simulationEngine.pause() : simulationEngine.start())}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            running
              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
          }`}
        >
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {running ? 'Pause' : 'Play'}
        </button>

        {/* Speed */}
        <div className="inline-flex rounded-lg bg-slate-900 border border-slate-800 p-0.5">
          {([1, 5, 20] as const).map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => simulationEngine.setSpeed(sp)}
              className={`px-2 py-1 rounded-md text-[11px] font-mono transition-colors ${
                speed === sp
                  ? 'bg-cyan-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {sp}x
            </button>
          ))}
        </div>

        {/* Scenario Picker */}
        <select
          value={scenario}
          onChange={(e) => simulationEngine.triggerScenario(e.target.value as ScenarioId)}
          aria-label="Select disaster scenario"
          className="rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
        >
          <option value="none">Scenario: Baseline</option>
          <option value="cyclone">1. Cyclone Landfall</option>
          <option value="flash_flood">2. Flash Flood Surge</option>
          <option value="bridge_collapse">3. Bridge Collapse + Breakdown</option>
        </select>

        {/* Run Demo */}
        <button
          type="button"
          onClick={() => simulationEngine.startDemo()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-semibold"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Run Demo
        </button>

        {/* Autonomy Toggle */}
        <button
          type="button"
          onClick={() =>
            setAutonomyMode(
              autonomyMode === 'autonomous' ? 'approval_required' : 'autonomous'
            )
          }
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium ${
            autonomyMode === 'autonomous'
              ? 'bg-slate-900 border-slate-700 text-emerald-300'
              : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          {autonomyMode === 'autonomous' ? 'Full Autonomous' : 'Approval Required'}
        </button>

        {/* SITREP */}
        <button
          type="button"
          onClick={handleSitrep}
          disabled={generatingSitrep}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/40 text-indigo-300 text-xs font-semibold disabled:opacity-50"
        >
          <FileText className="w-3.5 h-3.5" />
          {generatingSitrep ? 'Building...' : 'SITREP'}
        </button>

        {/* Reset */}
        <button
          type="button"
          onClick={() => simulationEngine.reset()}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs"
          title="Reset simulation"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>
    </header>
  );
}
