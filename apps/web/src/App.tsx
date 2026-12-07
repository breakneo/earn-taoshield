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
import { useCallback, useEffect, useState } from 'react';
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
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<VerificationReport | null>(null);

  const t = COPY[lang];

  const activeKeysCount = Object.values(apiKeys).filter((v) => Boolean(v?.trim())).length;

  const refreshHealth = useCallback(
    async (keys: ApiKeysConfig, proxy: string) => {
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
    },
    [],
  );

  useEffect(() => {
    void refreshHealth(apiKeys, proxyBaseUrl);
  }, [apiKeys, proxyBaseUrl, refreshHealth]);

  const executeVerify = useCallback(
    async (claimText: string, claimImage?: ImageInput) => {
      if (!claimText.trim() && !claimImage) {
        setError(t.emptyError);
        return;
      }
      setError(null);
      setLoading(true);
      try {
        const result = await verifyClaim(
          {
            text: claimText.trim() || 'Inspect attached screenshot for AI manipulation',
            image: claimImage,
          },
          {
            apiKeys,
            proxyBaseUrl: proxyBaseUrl || undefined,
          },
        );
        setReport(result);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    },
    [apiKeys, proxyBaseUrl, t.emptyError],
  );

  const handleSelectPreset = (preset: DemoPreset) => {
    const demoImage = preset.includeSyntheticAiImage ? createSyntheticAiDemoImage() : undefined;
    setText(preset.text);
    setImage(demoImage);
    void executeVerify(preset.text, demoImage);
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
          error={error}
          onTextChange={setText}
          onImageChange={setImage}
          onVerify={() => void executeVerify(text, image)}
          onSelectPreset={handleSelectPreset}
        />

        {report && (
          <div className="space-y-6 pt-2">
            <VerdictBanner report={report} lang={lang} />
            <SubnetGrid subnets={report.subnets} lang={lang} />
            <EvidenceDetails
              heuristics={report.heuristics}
              imageForensics={report.imageForensics}
              lang={lang}
            />
            <CostPanel cost={report.costComparison} lang={lang} />
          </div>
        )}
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
