import type {
  ExtractedEntities,
  SubnetEvidenceItem,
  SubnetResult,
  VerifyClaimOptions,
} from '../types.js';

export const SN22_BASE_URL = 'https://api.desearch.ai';

function resolveSn22Url(path: string, proxyBaseUrl?: string): string {
  if (proxyBaseUrl) {
    return `${proxyBaseUrl.replace(/\/+$/, '')}/sn22${path}`;
  }
  return `${SN22_BASE_URL}${path}`;
}

export async function runSn22Desearch(
  text: string,
  entities: ExtractedEntities,
  options: VerifyClaimOptions = {},
): Promise<
  SubnetResult<{
    health?: Record<string, unknown>;
    searchSummary?: string;
    sourcesCount?: number;
  }>
> {
  const started = Date.now();
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 9000;
  const healthUrl = resolveSn22Url('/health', options.proxyBaseUrl);
  const searchUrl = resolveSn22Url('/desearch/ai/search', options.proxyBaseUrl);
  const apiKey = options.apiKeys?.desearchApiKey?.trim();

  if (options.offlineOnly) {
    return {
      id: 'sn22',
      netuid: 22,
      name: 'Desearch',
      role: 'Decentralized Live Web & X Primary-Source Fact-Checking',
      mode: 'FALLBACK · LOCAL',
      ok: true,
      latencyMs: Date.now() - started,
      endpoint: healthUrl,
      riskContribution: 0,
      confidence: 0.3,
      summary: 'Offline mode enabled — skipped SN22 Desearch web fact-check.',
      evidence: [],
    };
  }

  let healthOk = false;
  let healthJson: Record<string, unknown> | undefined;
  try {
    const hRes = await fetchFn(healthUrl, { signal: AbortSignal.timeout(timeoutMs) });
    if (hRes.ok) {
      healthOk = true;
      healthJson = (await hRes.json()) as Record<string, unknown>;
    }
  } catch {
    healthOk = false;
  }

  const evidence: SubnetEvidenceItem[] = [
    {
      label: 'SN22 Gateway Health',
      value: healthOk ? `Online (${String(healthJson?.status ?? 'ok')})` : 'Unreachable',
      tone: healthOk ? 'positive' : 'warning',
    },
  ];

  if (apiKey) {
    try {
      const prompt =
        entities.domains[0] ??
        entities.evmAddresses[0] ??
        entities.keywords.slice(0, 5).join(' ') ??
        text.slice(0, 120);

      const res = await fetchFn(searchUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: apiKey,
        },
        body: JSON.stringify({
          prompt: `Fact check Web3 security claim: ${prompt}`,
          tools: ['web', 'twitter'],
          model: 'NOVA',
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (res.ok) {
        const data = (await res.json()) as Record<string, unknown>;
        const summaryText = String(data.completion ?? data.summary ?? JSON.stringify(data).slice(0, 200));
        const hasScamMention = /\b(scam|phishing|fake|malicious|fraud)\b/i.test(summaryText);

        evidence.push({
          label: 'SN22 Live Fact-Check',
          value: summaryText.slice(0, 160),
          tone: hasScamMention ? 'danger' : 'positive',
        });

        return {
          id: 'sn22',
          netuid: 22,
          name: 'Desearch',
          role: 'Decentralized Live Web & X Primary-Source Fact-Checking',
          mode: 'LIVE · API KEY',
          ok: true,
          latencyMs: Date.now() - started,
          endpoint: searchUrl,
          riskContribution: hasScamMention ? 18 : 0,
          confidence: 0.9,
          summary: `SN22 Desearch live web/X fact-check completed: ${summaryText.slice(0, 140)}`,
          evidence,
          raw: { health: healthJson, searchSummary: summaryText },
        };
      }
    } catch {
      // Fall through cleanly to honest keyless health status
    }
  }

  evidence.push({
    label: 'Primary-Source Search',
    value: 'BYOK key optional — add DESEARCH_API_KEY in drawer to unlock live X/Web debunking',
    tone: 'neutral',
  });

  return {
    id: 'sn22',
    netuid: 22,
    name: 'Desearch',
    role: 'Decentralized Live Web & X Primary-Source Fact-Checking',
    mode: healthOk ? 'LIVE · KEYLESS' : 'OFFLINE · ERROR',
    ok: healthOk,
    latencyMs: Date.now() - started,
    endpoint: healthUrl,
    riskContribution: 0,
    confidence: healthOk ? 0.5 : 0,
    summary: healthOk
      ? 'SN22 Desearch (6th orthogonal subnet) gateway verified live; configure optional DESEARCH_API_KEY for full X & web primary-source debunking.'
      : 'SN22 Desearch gateway unreachable.',
    evidence,
    raw: { health: healthJson },
  };
}
