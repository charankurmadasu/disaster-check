'use client';

import { ArrowRight, Power, Radio } from 'lucide-react';
import { useSwarmStore } from '@/lib/core/store';
import { AgentId, SwarmAgentId } from '@/lib/core/types';

const AGENT_BADGE: Record<AgentId, string> = {
  weather: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  fleet: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  inventory: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  needs: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  route: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  dispatch: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  reporting: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  operator: 'bg-slate-700/60 text-slate-200 border-slate-600',
  system: 'bg-slate-800 text-slate-300 border-slate-700',
};

export function SwarmFeedPanel() {
  const agents = useSwarmStore((s) => s.agents);
  const messages = useSwarmStore((s) => s.messages);
  const toggleAgent = useSwarmStore((s) => s.toggleAgent);

  const agentList = Object.values(agents);
  const latestMsg = messages[0];

  return (
    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 flex flex-col gap-3 h-full">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-slate-100">Agent Swarm &amp; Bus</h2>
        </div>
        <span className="text-[11px] font-mono text-slate-400">{messages.length} msgs</span>
      </div>

      {/* Live Communication Pulse */}
      {latestMsg && (
        <div className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-2 flex items-center gap-2 text-[11px] overflow-x-auto">
          <span className={`px-1.5 py-0.5 rounded border font-mono ${AGENT_BADGE[latestMsg.sender]}`}>
            {latestMsg.sender}
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span className="text-slate-300 font-mono truncate">
            {latestMsg.recipients.join(', ')}
          </span>
          <span className="ml-auto text-[10px] text-cyan-400 font-mono shrink-0">
            {latestMsg.type}
          </span>
        </div>
      )}

      {/* Per-agent toggles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5">
        {agentList.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => toggleAgent(a.id as SwarmAgentId)}
            title={a.role}
            className={`flex items-center justify-between px-2 py-1.5 rounded-lg border text-left text-[11px] transition-colors ${
              a.enabled
                ? 'bg-slate-950/80 border-slate-700 text-slate-200 hover:border-cyan-500/50'
                : 'bg-slate-950/30 border-slate-800/60 text-slate-500'
            }`}
          >
            <span className="truncate font-medium">{a.name}</span>
            <Power
              className={`w-3 h-3 shrink-0 ml-1 ${
                a.enabled ? 'text-emerald-400' : 'text-slate-600'
              }`}
            />
          </button>
        ))}
      </div>

      {/* Live Reasoning Feed */}
      <div className="flex-1 min-h-[200px] max-h-[340px] overflow-y-auto space-y-2 pr-1">
        {messages.length === 0 ? (
          <div className="text-xs text-slate-500 py-8 text-center">
            Press <span className="text-cyan-400">Play</span> or{' '}
            <span className="text-amber-300">Run Demo</span> to start the swarm message bus.
          </div>
        ) : (
          messages.slice(0, 45).map((m) => (
            <div
              key={m.id}
              className="rounded-lg bg-slate-950/80 border border-slate-800/80 p-2 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-1.5 py-0.5 rounded border text-[10px] font-mono uppercase ${AGENT_BADGE[m.sender]}`}
                >
                  {m.sender}
                </span>
                <span className="text-[10px] font-mono text-slate-400">{m.type}</span>
              </div>
              {m.reasoning && <p className="text-slate-300 leading-snug">{m.reasoning}</p>}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
