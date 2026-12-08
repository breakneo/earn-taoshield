import type { SubnetHealthStatus } from '@taoshield/core';
import { Activity, KeyRound, Languages, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { COPY, type Lang } from '../i18n';

interface TopBarProps {
  lang: Lang;
  onToggleLang: () => void;
  onOpenByok: () => void;
  activeKeysCount: number;
  health: SubnetHealthStatus[];
  healthLoading: boolean;
}

export function TopBar({
  lang,
  onToggleLang,
  onOpenByok,
  activeKeysCount,
  health,
  healthLoading,
}: TopBarProps) {
  const t = COPY[lang];
  const [showPopover, setShowPopover] = useState(false);

  const onlineCount = health.filter((h) => h.ok).length;
  const totalCount = health.length || 6;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b14]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
        {/* Brand */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.18)] sm:h-9 sm:w-9">
            <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold tracking-tight text-slate-50 sm:text-base">
                TaoShield
              </span>
              <span className="hidden whitespace-nowrap rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-300 md:inline">
                BITTENSOR · 6 SUBNETS
              </span>
            </div>
            <p className="hidden truncate text-xs text-slate-400 lg:block">{t.tagline}</p>
          </div>
        </div>

        {/* Right controls — single-line, zero-wrap even on 390px mobile */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Live Subnet Heartbeat Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPopover((v) => !v)}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700/80 bg-slate-900/80 px-2 py-1.5 text-[11px] font-medium text-slate-200 transition hover:border-emerald-500/40 hover:bg-slate-800/80 sm:gap-2 sm:px-2.5 sm:text-xs"
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                    healthLoading ? 'bg-amber-400' : onlineCount >= 4 ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    healthLoading ? 'bg-amber-400' : onlineCount >= 4 ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
              </span>
              <span className="font-mono sm:hidden">
                {healthLoading
                  ? t.checkingHealthShort
                  : `${onlineCount}/${totalCount} ${t.subnetsLiveShort}`}
              </span>
              <span className="hidden font-mono sm:inline">
                {healthLoading
                  ? t.checkingHealth
                  : `${onlineCount}/${totalCount} ${t.subnetsLive}`}
              </span>
            </button>

            {showPopover && health.length > 0 && (
              <div className="glass-panel absolute right-0 mt-2 w-72 rounded-xl p-3 shadow-2xl sm:w-80">
                <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Activity className="h-3.5 w-3.5 text-emerald-400" />
                    {t.telemetryPopoverTitle}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPopover(false)}
                    className="text-slate-400 hover:text-slate-200"
                    aria-label={t.close}
                  >
                    ×
                  </button>
                </div>
                <div className="space-y-1.5">
                  {health.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              item.ok ? 'bg-emerald-400' : 'bg-rose-400'
                            }`}
                          />
                          <span className="font-mono text-[11px] text-emerald-300">
                            SN{item.netuid}
                          </span>
                          <span className="truncate font-medium text-slate-200">{item.name}</span>
                        </div>
                        <div className="truncate text-[11px] text-slate-400">{item.detail}</div>
                      </div>
                      <span className="ml-2 shrink-0 font-mono text-[11px] text-slate-400">
                        {item.latencyMs}ms
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Language Toggle */}
          <button
            type="button"
            onClick={onToggleLang}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700/80 bg-slate-900/80 px-2 py-1.5 text-[11px] font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800/80 sm:gap-1.5 sm:px-2.5 sm:text-xs"
            title="Switch English / 中文"
          >
            <Languages className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="sm:hidden">{lang === 'en' ? '中文' : 'EN'}</span>
            <span className="hidden sm:inline">{lang === 'en' ? 'EN / 中文' : '中文 / EN'}</span>
          </button>

          {/* BYOK Drawer Toggle */}
          <button
            type="button"
            onClick={onOpenByok}
            aria-label={t.byokButton}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700/80 bg-slate-900/80 px-2 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/40 hover:bg-slate-800/80 sm:px-2.5"
          >
            <KeyRound className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span className="hidden sm:inline">{t.byokButton}</span>
            {activeKeysCount > 0 && (
              <span className="rounded-full bg-emerald-500/20 px-1.5 font-mono text-[10px] text-emerald-300">
                {activeKeysCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
