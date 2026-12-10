'use client';

import { useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { simulationEngine } from '@/lib/simulation/engine';

const QUICK_PROMPTS = [
  'Critical trauma at St. Jude General Hospital: send 20 medicine and 15 first-aid kits stat!',
  'Marina Relief Shelter needs 60 water, 50 food rations, and 25 blankets urgently.',
  'Flooded South Delta Camp requests 45 water and 20 tents via boat.',
];

export function RequestFormPanel() {
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastParsed, setLastParsed] = useState<{
    shelterName: string;
    urgency: string;
    mode: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await simulationEngine.submitFreeTextRequest(text.trim());
      setLastParsed(res);
      setText('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-slate-100">Emergency Request Intake</h2>
        </div>
        <span className="text-[11px] text-slate-400">Free-text → AI Order</span>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. St. Jude Hospital needs 20 medicine and 40 water urgently..."
          className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
        />
        <button
          type="submit"
          disabled={submitting || !text.trim()}
          className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          {submitting ? 'Parsing...' : 'Dispatch'}
        </button>
      </form>

      <div className="flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((q, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setText(q)}
            className="text-[10px] px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 truncate max-w-full"
          >
            + Sample #{idx + 1}
          </button>
        ))}
      </div>

      {lastParsed && (
        <div className="text-[11px] rounded-lg bg-emerald-950/30 border border-emerald-800/50 px-2.5 py-1.5 text-emerald-300">
          Parsed ({lastParsed.mode}): <strong>{lastParsed.shelterName}</strong> · Urgency{' '}
          <span className="uppercase font-semibold">{lastParsed.urgency}</span>
        </div>
      )}
    </div>
  );
}
