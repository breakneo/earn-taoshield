import { formatReportAsMarkdown, type VerificationReport } from '@taoshield/core';
import {
  AlertTriangle,
  Check,
  Clock,
  Download,
  FileText,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { COPY, type Lang } from '../i18n';

interface VerdictBannerProps {
  report: VerificationReport;
  lang: Lang;
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function VerdictBanner({ report, lang }: VerdictBannerProps) {
  const t = COPY[lang];
  const [copiedMd, setCopiedMd] = useState(false);

  const tone =
    report.verdict === 'HIGH_RISK_SCAM'
      ? {
          border: 'border-rose-500/45',
          bg: 'bg-gradient-to-r from-rose-950/65 via-slate-900/90 to-slate-950/90',
          badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
          score: 'text-rose-400',
          label: t.verdictHighRisk,
          Icon: ShieldAlert,
        }
      : report.verdict === 'VERIFIED_SAFE'
        ? {
            border: 'border-emerald-500/45',
            bg: 'bg-gradient-to-r from-emerald-950/60 via-slate-900/90 to-slate-950/90',
            badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
            score: 'text-emerald-400',
            label: t.verdictSafe,
            Icon: ShieldCheck,
          }
        : {
            border: 'border-amber-500/45',
            bg: 'bg-gradient-to-r from-amber-950/55 via-slate-900/90 to-slate-950/90',
            badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
            score: 'text-amber-400',
            label: t.verdictCaution,
            Icon: AlertTriangle,
          };

  const Icon = tone.Icon;

  const handleExportJson = () => {
    triggerDownload(
      `taoshield-${report.id.toLowerCase()}.json`,
      JSON.stringify(report, null, 2),
      'application/json',
    );
  };

  const handleExportMarkdown = async () => {
    const md = formatReportAsMarkdown(report);
    triggerDownload(`taoshield-${report.id.toLowerCase()}.md`, md, 'text/markdown');
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      // Clipboard optional
    }
  };

  return (
    <div className={`rounded-2xl border ${tone.border} ${tone.bg} p-5 shadow-2xl`}>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${tone.badge}`}>
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${tone.badge}`}>
                {tone.label}
              </span>
              <span className="font-mono text-xs text-slate-400">ID: {report.id}</span>
              <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-400">
                <Clock className="h-3 w-3" />
                {report.totalLatencyMs}ms · {report.liveSubnetsCount}/{report.totalSubnetsCount} {t.liveSubnetsUnit}
              </span>
            </div>
            <h2 className="mt-1.5 text-lg font-bold text-slate-50">{report.headline}</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">{report.summary}</p>
          </div>
        </div>

        {/* Score + Export */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-t border-slate-800/80 pt-3 md:flex-col md:items-end md:border-t-0 md:pt-0">
          <div className="text-left md:text-right">
            <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              {t.riskScore}
            </div>
            <div className={`font-mono text-3xl font-bold leading-none ${tone.score}`}>
              {report.riskScore}
              <span className="text-sm font-normal text-slate-500">/100</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              {t.exportJson}
            </button>
            <button
              type="button"
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/40 hover:bg-slate-800"
            >
              {copiedMd ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <FileText className="h-3.5 w-3.5" />}
              {copiedMd ? t.copied : t.exportMd}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
