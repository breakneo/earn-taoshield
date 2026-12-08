import {
  type ApiKeysConfig,
  checkSubnetsHealth,
  createSyntheticAiDemoImage,
  type DemoPreset,
  type ImageInput,
  type SubnetHealthStatus,
  type VerificationReport,
  verifyClaim,
} from '@taoshield/core';
import { Loader2, Radio } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ByokDrawer } from './components/ByokDrawer';
import { CostPanel } from './components/CostPanel';
import { EvidenceDetails } from './components/EvidenceDetails';
import { InputWorkbench } from './components/InputWorkbench';
import { SubnetGrid } from './components/SubnetGrid';
import { TopBar } from './components/TopBar';
import { VerdictBanner } from './components/VerdictBanner';
import { COPY, type Lang } from './i18n';

const STORAGE_KEYS_KEY = 'taoshield_byok_v1';
const STORAGE_PROXY_KEY = 'taoshield_proxy_v1';

const SUBNET_SCAN_CHIPS = [
  'SN19 · Blockmachine RPC',
  'SN6 · Numinous DKG',
  'SN34 · BitMind Forensics',
  'SN13 · Data Universe',
  'SN64 · Chutes TEE',
  'SN22 · Desearch',
];

function loadStoredKeys(): ApiKeysConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS_KEY);
    return raw ? (JSON.parse(raw) as ApiKeysConfig) : {};
  } catch {
    return {};
  }
}

function loadStoredProxy(): string {
  try {
    return localStorage.getItem(STORAGE_PROXY_KEY) ?? '';
  } catch {
    return '';
  }
}

/** Combine an outer AbortSignal with an optional per-request timeout signal safely */
function createAbortableFetch(outerSignal: AbortSignal): typeof fetch {
  return (input, init) => {
    const existingSignal = init?.signal;
    let combinedSignal: AbortSignal = outerSignal;
    if (existingSignal) {
      if (typeof AbortSignal.any === 'function') {
        combinedSignal = AbortSignal.any([outerSignal, existingSignal]);
      } else {
        const relay = new AbortController();
        const abortRelay = () => relay.abort();
        if (outerSignal.aborted || existingSignal.aborted) {
          relay.abort();
        } else {
          outerSignal.addEventListener('abort', abortRelay, { once: true });
          existingSignal.addEventListener('abort', abortRelay, { once: true });
        }
        combinedSignal = relay.signal;
      }
    }
    return fetch(input, { ...init, signal: combinedSignal });
  };
}

export function App() {
  const [lang, setLang] = useState<Lang>('en');
  const [text, setText] = useState('');
  const [image, setImage] = useState<ImageInput | undefined>(undefined);
  const [apiKeys, setApiKeys] = useState<ApiKeysConfig>(() => loadStoredKeys());
  const [proxyBaseUrl, setProxyBaseUrl] = useState<string>(() => loadStoredProxy());
  const [byokOpen, setByokOpen] = useState(false);

  const [health, setHealth] = useState<SubnetHealthStatus[]>([]);
  const [healthLoading, setHealthLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<VerificationReport | null>(null);

  // Monotonic run counter + AbortController prevent stale slow responses from overwriting newer runs
  const runIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const t = COPY[lang];

  const activeKeysCount = Object.values(apiKeys).filter((v) => Boolean(v?.trim())).length;

  const refreshHealth = useCallback(async (keys: ApiKeysConfig, proxy: string) => {
    setHealthLoading(true);
    try {
      const res = await checkSubnetsHealth({
        apiKeys: keys,
        proxyBaseUrl: proxy || undefined,
      });
      setHealth(res);
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshHealth(apiKeys, proxyBaseUrl);
  }, [apiKeys, proxyBaseUrl, refreshHealth]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const scrollResultsIntoView = useCallback(() => {
    requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  const executeVerify = useCallback(
    async (claimText: string, claimImage?: ImageInput, presetId: string | null = null) => {
      if (!claimText.trim() && !claimImage) {
        setError(t.emptyError);
        return;
      }

      // Cancel any in-flight verification and stamp a fresh monotonic runId
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const runId = ++runIdRef.current;

      setActivePresetId(presetId);
      setError(null);
      setReport(null);
      setLoading(true);
      scrollResultsIntoView();

      try {
        const result = await verifyClaim(
          {
            text: claimText.trim() || 'Inspect attached screenshot for AI manipulation',
            image: claimImage,
          },
          {
            apiKeys,
            proxyBaseUrl: proxyBaseUrl || undefined,
            fetchFn: createAbortableFetch(controller.signal),
          },
        );
        if (runId !== runIdRef.current) return;
        setReport(result);
        scrollResultsIntoView();
      } catch (e) {
        if (runId !== runIdRef.current) return;
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (runId === runIdRef.current) {
          setLoading(false);
        }
      }
    },
    [apiKeys, proxyBaseUrl, scrollResultsIntoView, t.emptyError],
  );

  const handleSelectPreset = (preset: DemoPreset) => {
    const demoImage = preset.includeSyntheticAiImage ? createSyntheticAiDemoImage() : undefined;
    setText(preset.text);
    setImage(demoImage);
    void executeVerify(preset.text, demoImage, preset.id);
  };

  const handleSaveByok = (keys: ApiKeysConfig, proxy: string) => {
    setApiKeys(keys);
    setProxyBaseUrl(proxy);
    try {
      localStorage.setItem(STORAGE_KEYS_KEY, JSON.stringify(keys));
      localStorage.setItem(STORAGE_PROXY_KEY, proxy);
    } catch {
      // Ignore storage quota errors
    }
  };

  return (
    <div className="bg-terminal-grid flex min-h-screen flex-col text-slate-100">
      <TopBar
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'zh' : 'en'))}
        onOpenByok={() => setByokOpen(true)}
        activeKeysCount={activeKeysCount}
        health={health}
        healthLoading={healthLoading}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <InputWorkbench
          lang={lang}
          text={text}
          image={image}
          loading={loading}
          activePresetId={activePresetId}
          error={error}
          onTextChange={(val) => {
            setText(val);
            setActivePresetId(null);
          }}
          onImageChange={setImage}
          onVerify={() => void executeVerify(text, image, activePresetId)}
          onSelectPreset={handleSelectPreset}
        />

        {/* Results / Live Scanning Region with smooth auto-scroll anchor */}
        <div ref={resultsRef} className="scroll-mt-20 space-y-6 pt-2">
          {loading && (
            <section
              aria-live="polite"
              className="glass-panel rounded-2xl border-emerald-500/35 p-6 shadow-2xl"
            >
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/12 text-emerald-400">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-slate-100">{t.scanningTitle}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {t.scanningSubtitle}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {SUBNET_SCAN_CHIPS.map((label) => (
                  <div
                    key={label}
                    className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/75 px-3 py-2 font-mono text-[11px] text-slate-300"
                  >
                    <Radio className="h-3.5 w-3.5 shrink-0 animate-pulse text-emerald-400" />
                    <span className="truncate">{label}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {!loading && report && (
            <>
              <VerdictBanner report={report} lang={lang} />
              <SubnetGrid subnets={report.subnets} lang={lang} />
              <EvidenceDetails
                heuristics={report.heuristics}
                imageForensics={report.imageForensics}
                lang={lang}
              />
              <CostPanel cost={report.costComparison} lang={lang} />
            </>
          )}
        </div>
      </main>

      <footer className="border-t border-slate-800/70 py-5 text-center font-mono text-[11px] text-slate-500">
        <div className="mx-auto max-w-6xl px-4">{t.footerNote}</div>
      </footer>

      <ByokDrawer
        open={byokOpen}
        lang={lang}
        apiKeys={apiKeys}
        proxyBaseUrl={proxyBaseUrl}
        onClose={() => setByokOpen(false)}
        onSave={handleSaveByok}
      />
    </div>
  );
}
