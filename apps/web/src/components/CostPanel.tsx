import type { CostComparisonSummary } from '@taoshield/core';
import { TrendingDown } from 'lucide-react';
import { COPY, type Lang } from '../i18n';

interface CostPanelProps {
  cost: CostComparisonSummary;
  lang: Lang;
}

export function CostPanel({ cost, lang }: CostPanelProps) {
  const t = COPY[lang];
  const max10k = Math.max(
    cost.estimatedCostPer10kVerificationsUsd.claudeSonnet,
    cost.estimatedCostPer10kVerificationsUsd.openAiGpt4o,
    1,
  );

  const rows = [
    {
      label: `Bittensor SN64 Chutes (${cost.featuredModel.id})`,
      cost: cost.estimatedCostPer10kVerificationsUsd.chutesSn64,
      blended: cost.chutesBlendedUsdPer1M,
      color: 'bg-emerald-400',
      textColor: 'text-emerald-300',
    },
    ...(cost.saygmBenchmark
      ? [
          {
            label: `Bittensor SN28 SayGM (${cost.saygmBenchmark.featuredModelId})`,
            cost: Number((cost.saygmBenchmark.blendedUsdPer1M * 20).toFixed(2)),
            blended: cost.saygmBenchmark.blendedUsdPer1M,
            color: 'bg-cyan-400',
            textColor: 'text-cyan-300',
          },
        ]
      : []),
    {
      label: 'OpenAI GPT-4o (Centralized Reference)',
      cost: cost.estimatedCostPer10kVerificationsUsd.openAiGpt4o,
      blended: cost.gpt4oBlendedUsdPer1M,
      color: 'bg-amber-400/80',
      textColor: 'text-slate-300',
    },
    {
      label: 'Anthropic Claude Sonnet (Centralized Reference)',
      cost: cost.estimatedCostPer10kVerificationsUsd.claudeSonnet,
      blended: cost.claudeSonnetBlendedUsdPer1M,
      color: 'bg-rose-400/80',
      textColor: 'text-slate-300',
    },
  ];

  return (
    <section className="glass-panel rounded-2xl p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-slate-100">{t.costTitle}</h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">{t.costSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-300">
            -{cost.savingsVsGpt4oPct}% {t.cheaperThanGpt4o}
          </span>
          <span className="rounded-lg border border-cyan-500/35 bg-cyan-500/12 px-2.5 py-1 font-mono text-xs font-semibold text-cyan-300">
            -{cost.savingsVsClaudePct}% {t.cheaperThanClaude}
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Bar comparison */}
        <div className="space-y-3 lg:col-span-2">
          <div className="font-mono text-[11px] text-slate-400">{t.per10kLabel}</div>
          {rows.map((row) => {
            const widthPct = Math.max(4, Math.round((row.cost / max10k) * 100));
            return (
              <div key={row.label}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className={`truncate font-medium ${row.textColor}`}>{row.label}</span>
                  <span className="shrink-0 font-mono text-slate-200">
                    ${row.cost.toFixed(2)}{' '}
                    <span className="text-[11px] text-slate-500">(${row.blended}/1M)</span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
                  <div
                    className={`h-full rounded-full ${row.color} transition-all duration-500`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Catalog Snapshot */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              {cost.source}
            </span>
            <span className="font-mono text-[10px] text-emerald-300">
              {cost.totalPublicModels} Models ({cost.teeModelsCount} TEE)
            </span>
          </div>
          <div className="mt-2.5 space-y-2">
            {cost.allFeaturedModels.slice(0, 4).map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 border-b border-slate-800/70 pb-1.5 text-[11px] last:border-b-0 last:pb-0"
              >
                <span className="truncate font-mono text-slate-200">{m.id}</span>
                <span className="shrink-0 font-mono text-emerald-300">
                  ${m.inputUsdPer1M}/${m.outputUsdPer1M}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
