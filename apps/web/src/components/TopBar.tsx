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

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b14]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.18)]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight text-slate-50">
                TaoShield
              </span>
              <span className="hidden rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-300 sm:inline">
                BITTENSOR · 6 SUBNETS
              </span>
            </div>
            <p className="hidden text-xs text-slate-400 md:block">{t.tagline}</p>
          </div>
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-2">
          {/* Live Subnet Heartbeat Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPopover((v) => !v)}
              className="flex items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/40 hover:bg-slate-800/80"
            >
              <span className="relative flex h-2 w-2">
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
              <span className="font-mono">
                {healthLoading
                  ? t.checkingHealth
                  : `${onlineCount}/${health.length || 6} ${t.subnetsLive}`}
              </span>
            </button>

            {showPopover && health.length > 0 && (
              <div className="glass-panel absolute right-0 mt-2 w-80 rounded-xl p-3 shadow-2xl">
                <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Activity className="h-3.5 w-3.5 text-emerald-400" />
                    Bittensor Subnet Telemetry
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPopover(false)}
                    className="text-slate-400 hover:text-slate-200"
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
                            className={`h-1.5 w-1.5 rounded-full ${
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
            className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800/80"
            title="Switch English / 中文"
          >
            <Languages className="h-3.5 w-3.5 text-slate-400" />
            <span>{lang === 'en' ? 'EN / 中文' : '中文 / EN'}</span>
          </button>

          {/* BYOK Drawer Toggle */}
          <button
            type="button"
            onClick={onOpenByok}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/40 hover:bg-slate-800/80"
          >
            <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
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
