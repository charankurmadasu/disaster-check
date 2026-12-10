import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  CloudLightning,
  Cpu,
  MapPin,
  PackageCheck,
  Radio,
  ShieldAlert,
  Truck,
} from 'lucide-react';

const CAPABILITIES = [
  {
    icon: CloudLightning,
    title: 'Weather & Hazard Sentinel',
    desc: 'Streams Open-Meteo telemetry and models moving cyclones, flash floods, and road blockages in real time.',
  },
  {
    icon: MapPin,
    title: 'Hazard-Weighted A* Routing',
    desc: 'Dynamically avoids blocked roads and selects trucks, boats for flooded waterways, or drones for critical medevac.',
  },
  {
    icon: Cpu,
    title: '7-Agent Autonomous Swarm',
    desc: 'Loosely coupled agents communicate over a typed message bus with live reasoning logs and per-agent toggles.',
  },
  {
    icon: PackageCheck,
    title: 'Human-in-the-Loop Control',
    desc: 'Switch between Full Autonomous and Approval Required modes, block roads on the map, and generate AI SITREPs.',
  },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Nav */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
              <Radio className="w-4 h-4" />
            </div>
            <span className="font-semibold tracking-tight text-lg">AegisSwarm</span>
            <span className="hidden sm:inline-block text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              OPS READY
            </span>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors"
          >
            Command Center
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/80">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(6,182,212,0.14),transparent_48%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.08),transparent_45%)] pointer-events-none" />
        <div className="max-w-6xl mx-auto px-6 py-20 md:py-28 relative">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs text-cyan-300 mb-6">
            <Activity className="w-3.5 h-3.5" />
            Autonomous Emergency Response &amp; Supply Chain Logistics Swarm
          </div>

          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight max-w-3xl leading-[1.1]">
            Coordinate disaster relief with an{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">
              autonomous AI agent swarm
            </span>
            .
          </h1>

          <p className="mt-6 text-lg text-slate-300 max-w-2xl leading-relaxed">
            AegisSwarm monitors live weather and hazard zones, prioritizes shelter and hospital
            needs, routes trucks, boats, and drones around blocked infrastructure, and explains
            every dispatch decision in real time.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-base shadow-lg shadow-cyan-500/20 transition-all"
            >
              Launch Command Center
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/dashboard?demo=1"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 font-medium text-base transition-colors"
            >
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              Run 3-Min Guided Demo
            </Link>
          </div>

          {/* Quick Telemetry Strip */}
          <div className="mt-14 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl">
            {[
              { label: 'Specialized Agents', value: '7 Active' },
              { label: 'Mixed Relief Fleet', value: '12 Units' },
              { label: 'Road & Waterway Graph', value: '24 Nodes / 46 Edges' },
              { label: 'Deployment Target', value: 'Vercel Serverless' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl bg-slate-900/70 border border-slate-800 px-4 py-3"
              >
                <div className="text-xs text-slate-400">{stat.label}</div>
                <div className="text-base font-semibold text-slate-100 mt-0.5">{stat.value}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="max-w-6xl mx-auto px-6 py-16 flex-1">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className="rounded-2xl bg-slate-900/60 border border-slate-800 p-5 hover:border-slate-700 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="font-semibold text-slate-100 mb-2">{cap.title}</h2>
                <p className="text-sm text-slate-400 leading-relaxed">{cap.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-slate-800/80 py-6 px-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
        <Truck className="w-3.5 h-3.5 text-cyan-500" />
        AegisSwarm — Built with Next.js App Router, React-Leaflet, Zustand &amp; Gemini API
      </footer>
    </main>
  );
}
