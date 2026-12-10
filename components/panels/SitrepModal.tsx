'use client';

import { FileText, X } from 'lucide-react';
import { SitrepReport } from '@/lib/core/types';

interface SitrepModalProps {
  report: SitrepReport | null;
  onClose: () => void;
}

export function SitrepModal({ report, onClose }: SitrepModalProps) {
  if (!report) return null;

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-cyan-400" />
            <h3 className="font-semibold text-slate-100 text-sm">
              Situation Report (SITREP)
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300 uppercase">
              {report.mode}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 max-h-[70vh] overflow-y-auto">
          <pre className="whitespace-pre-wrap font-sans text-sm text-slate-200 leading-relaxed">
            {report.markdown}
          </pre>
        </div>
      </div>
    </div>
  );
}
