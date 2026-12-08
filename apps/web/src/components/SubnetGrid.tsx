import type { SubnetMode, SubnetResult } from '@taoshield/core';
import { ExternalLink, Layers } from 'lucide-react';
import { COPY, type Lang } from '../i18n';

interface SubnetGridProps {
  subnets: SubnetResult[];
  lang: Lang;
}

function getModeStyle(mode: SubnetMode): string {
  switch (mode) {
    case 'LIVE · KEYLESS':
      return 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300';
    case 'LIVE · API KEY':
      return 'border-cyan-500/35 bg-cyan-500/12 text-cyan-300';
    case 'FALLBACK · LOCAL':
    case 'FALLBACK · PUBLIC RPC':
    case 'FALLBACK · PUBLIC SIGNAL':
      return 'border-amber-500/35 bg-amber-500/12 text-amber-300';
    default:
      return 'border-rose-500/35 bg-rose-500/12 text-rose-300';
  }
}

function getToneText(tone?: 'neutral' | 'positive' | 'warning' | 'danger'): string {
  switch (tone) {
    case 'positive':
      return 'text-emerald-300';
    case 'warning':
      return 'text-amber-300';
    case 'danger':
      return 'text-rose-300';
    default:
      return 'text-slate-200';
  }
}

export function SubnetGrid({ subnets, lang }: SubnetGridProps) {
  const t = COPY[lang];

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-100">
            <Layers className="h-4 w-4 text-emerald-400" />
            {t.topologyTitle}
          </h3>
          <p className="text-xs text-slate-400">{t.topologySubtitle}</p>
        </div>
        <span className="font-mono text-xs text-slate-500">
          {t.orthogonalBadge} · {subnets.length} {t.subnetsUnit}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
        {subnets.map((subnet) => (
          <article
            key={subnet.id}
            className="glass-panel flex flex-col rounded-xl p-4 transition hover:border-slate-600/80"
          >
            {/* Card header */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                    SN{subnet.netuid}
                  </span>
                  <h4 className="truncate text-sm font-semibold text-slate-100">{subnet.name}</h4>
                </div>
                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">{subnet.role}</p>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-slate-400">
                {subnet.latencyMs}ms
              </span>
            </div>

            {/* Mode + Risk Delta */}
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium ${getModeStyle(subnet.mode)}`}
              >
                {subnet.mode}
              </span>
              <span
                className={`font-mono text-[11px] font-semibold ${
                  subnet.riskContribution > 0
                    ? 'text-rose-400'
                    : subnet.riskContribution < 0
                      ? 'text-emerald-400'
                      : 'text-slate-400'
                }`}
              >
                {t.riskDeltaLabel}{' '}
                {subnet.riskContribution > 0 ? `+${subnet.riskContribution}` : subnet.riskContribution}
              </span>
            </div>

            {/* Summary */}
            <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{subnet.summary}</p>

            {/* Evidence rows */}
            {subnet.evidence.length > 0 && (
              <div className="mt-3 space-y-1.5 border-t border-slate-800/80 pt-2.5">
                {subnet.evidence.map((ev, idx) => (
                  <div key={`${subnet.id}-ev-${idx}`} className="text-[11px]">
                    <div className="font-mono text-[10px] uppercase tracking-wide text-slate-500">
                      {ev.label}
                    </div>
                    <div className={`mt-0.5 flex items-start justify-between gap-1.5 break-all ${getToneText(ev.tone)}`}>
                      <span>{ev.value}</span>
                      {ev.link && (
                        <a
                          href={ev.link}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-0.5 shrink-0 text-slate-400 transition hover:text-emerald-300"
                          title={ev.link}
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Footer endpoint */}
            <div className="mt-auto pt-3">
              <div className="truncate rounded bg-slate-950/70 px-2 py-1 font-mono text-[10px] text-slate-500">
                {subnet.endpoint}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
