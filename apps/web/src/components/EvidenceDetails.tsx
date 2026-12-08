import type { HeuristicFinding, ImageForensicsResult } from '@taoshield/core';
import { FileSearch, ShieldAlert } from 'lucide-react';
import { COPY, type Lang } from '../i18n';

interface EvidenceDetailsProps {
  heuristics: HeuristicFinding[];
  imageForensics?: ImageForensicsResult;
  lang: Lang;
}

function severityBadge(sev: HeuristicFinding['severity']): string {
  switch (sev) {
    case 'critical':
      return 'border-rose-500/50 bg-rose-500/20 text-rose-300';
    case 'high':
      return 'border-orange-500/45 bg-orange-500/15 text-orange-300';
    case 'medium':
      return 'border-amber-500/40 bg-amber-500/15 text-amber-300';
    default:
      return 'border-slate-600 bg-slate-800 text-slate-300';
  }
}

export function EvidenceDetails({ heuristics, imageForensics, lang }: EvidenceDetailsProps) {
  const t = COPY[lang];
  if (heuristics.length === 0 && !imageForensics) return null;

  return (
    <section className="glass-panel rounded-2xl p-5">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
        <ShieldAlert className="h-4 w-4 text-amber-400" />
        {t.heuristicsTitle}
      </h3>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
        {heuristics.length > 0 && (
          <div className="space-y-2">
            {heuristics.map((h) => (
              <div
                key={h.id}
                className="rounded-xl border border-slate-800 bg-slate-950/65 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-100">{h.title}</span>
                  <span
                    className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${severityBadge(h.severity)}`}
                  >
                    {h.severity} +{h.scoreDelta}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{h.detail}</p>
                {h.matchedText && (
                  <div className="mt-1.5 inline-block rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-rose-300">
                    {t.matchedPrefix}: &quot;{h.matchedText}&quot;
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {imageForensics && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                <FileSearch className="h-4 w-4 text-cyan-400" />
                {t.imageForensicsTitle}
              </span>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[10px] font-medium ${
                  imageForensics.aiMarkersFound.length > 0
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                    : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                }`}
              >
                {imageForensics.verdict}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs">
              <div className="rounded-lg bg-slate-900/90 p-2">
                <div className="text-[10px] text-slate-500">FORMAT / SIZE</div>
                <div className="mt-0.5 text-slate-200">
                  {imageForensics.format} · {imageForensics.width ?? '?'}×{imageForensics.height ?? '?'}
                </div>
              </div>
              <div className="rounded-lg bg-slate-900/90 p-2">
                <div className="text-[10px] text-slate-500">ENTROPY / EXIF</div>
                <div className="mt-0.5 text-slate-200">
                  {imageForensics.shannonEntropy} · EXIF {imageForensics.hasExif ? 'Yes' : 'Stripped'}
                </div>
              </div>
            </div>

            {imageForensics.aiMarkersFound.length > 0 && (
              <div className="mt-3">
                <div className="font-mono text-[10px] uppercase text-slate-500">
                  {t.detectedAiSignatures}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {imageForensics.aiMarkersFound.map((m) => (
                    <span
                      key={m}
                      className="rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 font-mono text-[11px] text-rose-300"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {imageForensics.metadataSnippets.length > 0 && (
              <div className="mt-3 space-y-1">
                <div className="font-mono text-[10px] uppercase text-slate-500">
                  {t.rawEmbeddedChunks}
                </div>
                {imageForensics.metadataSnippets.slice(0, 3).map((s, i) => (
                  <pre
                    key={i}
                    className="overflow-x-auto rounded bg-slate-900 p-2 font-mono text-[10px] text-slate-300"
                  >
                    {s}
                  </pre>
                ))}
              </div>
            )}

            <p className="mt-3 border-t border-slate-800/80 pt-2.5 text-[11px] leading-relaxed text-slate-400">
              {t.imageForensicsNote}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
