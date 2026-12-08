import type { ApiKeysConfig } from '@taoshield/core';
import { KeyRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { COPY, type Lang } from '../i18n';

interface ByokDrawerProps {
  open: boolean;
  lang: Lang;
  apiKeys: ApiKeysConfig;
  proxyBaseUrl: string;
  onClose: () => void;
  onSave: (keys: ApiKeysConfig, proxyUrl: string) => void;
}

export function ByokDrawer({
  open,
  lang,
  apiKeys,
  proxyBaseUrl,
  onClose,
  onSave,
}: ByokDrawerProps) {
  const t = COPY[lang];
  const [draft, setDraft] = useState<ApiKeysConfig>(apiKeys);
  const [draftProxy, setDraftProxy] = useState(proxyBaseUrl);

  useEffect(() => {
    if (!open) return;
    setDraft(apiKeys);
    setDraftProxy(proxyBaseUrl);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, apiKeys, proxyBaseUrl, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.byokTitle}
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-[#0b1120] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-slate-100">{t.byokTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
            aria-label={t.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-400">{t.byokDesc}</p>

        <div className="mt-5 flex-1 space-y-4 overflow-y-auto pr-1">
          <div>
            <label className="mb-1 block font-mono text-xs text-slate-300">
              SN28 · SAYGM_API_KEY (Optional independent 2nd verifier)
            </label>
            <input
              type="password"
              value={draft.saygmApiKey ?? ''}
              onChange={(e) => setDraft({ ...draft, saygmApiKey: e.target.value })}
              placeholder="sgm_..."
              className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-xs text-slate-300">
              SN64 · CHUTES_API_KEY
            </label>
            <input
              type="password"
              value={draft.chutesApiKey ?? ''}
              onChange={(e) => setDraft({ ...draft, chutesApiKey: e.target.value })}
              placeholder="cpk_..."
              className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-xs text-slate-300">
              SN13 · MACROCOSMOS_API_KEY
            </label>
            <input
              type="password"
              value={draft.macrocosmosApiKey ?? ''}
              onChange={(e) => setDraft({ ...draft, macrocosmosApiKey: e.target.value })}
              placeholder="mc_..."
              className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-xs text-slate-300">
              SN22 · DESEARCH_API_KEY
            </label>
            <input
              type="password"
              value={draft.desearchApiKey ?? ''}
              onChange={(e) => setDraft({ ...draft, desearchApiKey: e.target.value })}
              placeholder="dt_..."
              className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          <div className="border-t border-slate-800 pt-4">
            <label className="mb-1 block font-mono text-xs text-slate-300">
              {t.proxyLabel}
            </label>
            <input
              type="url"
              value={draftProxy}
              onChange={(e) => setDraftProxy(e.target.value)}
              placeholder="https://taoshield-proxy.yourname.workers.dev"
              className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 text-center font-mono text-[11px] text-slate-500">{t.escHint}</div>

        <div className="mt-3 flex items-center gap-2 border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={() => {
              onSave(draft, draftProxy.trim());
              onClose();
            }}
            className="flex-1 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            {t.saveKeys}
          </button>
          <button
            type="button"
            onClick={() => {
              const empty: ApiKeysConfig = {};
              setDraft(empty);
              setDraftProxy('');
              onSave(empty, '');
            }}
            className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
          >
            {t.clearKeys}
          </button>
        </div>
      </div>
    </div>
  );
}
