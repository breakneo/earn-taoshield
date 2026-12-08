import type {
  HeuristicFinding,
  SaygmCostBenchmark,
  SaygmModelInfo,
  SubnetEvidenceItem,
  SubnetMode,
  SubnetResult,
  VerifyClaimOptions,
} from '../types.js';

export const SN28_BASE_URL = 'https://api.saygm.com';

const GPT4O_BLENDED_USD_PER_1M = 4.75; // 70% * $2.50 + 30% * $10.00

function resolveSn28Url(path: string, proxyBaseUrl?: string): string {
  if (proxyBaseUrl) {
    return `${proxyBaseUrl.replace(/\/+$/, '')}/sn28${path}`;
  }
  return `${SN28_BASE_URL}${path}`;
}

interface RawSaygmModel {
  id: string;
  owned_by?: string;
  gateway_provider?: string;
  confidential?: boolean;
  available?: boolean;
  api_shapes?: string[];
  pricing?: {
    unit?: string;
    dimensions?: {
      input_per_mtok_ndollars?: number;
      output_per_mtok_ndollars?: number;
    };
  };
}

function ndollarsToUsd(ndollars?: number): number {
  if (typeof ndollars !== 'number' || !Number.isFinite(ndollars) || ndollars <= 0) return 0;
  return Number((ndollars / 1_000_000_000).toFixed(4));
}

function calcBlended(inputPer1M: number, outputPer1M: number): number {
  return Number((inputPer1M * 0.7 + outputPer1M * 0.3).toFixed(4));
}

export function buildSaygmBenchmark(
  models: SaygmModelInfo[],
  source: SaygmCostBenchmark['source'],
): SaygmCostBenchmark {
  const available = models.filter((m) => m.available);
  const chatModels = available.filter(
    (m) => m.supportsChatCompletions && m.inputUsdPer1M > 0 && m.outputUsdPer1M > 0,
  );
  const sorted = [...chatModels].sort(
    (a, b) =>
      calcBlended(a.inputUsdPer1M, a.outputUsdPer1M) -
      calcBlended(b.inputUsdPer1M, b.outputUsdPer1M),
  );

  const featured = sorted[0] ?? {
    id: 'gpt-oss-20b',
    confidential: false,
    available: true,
    supportsChatCompletions: true,
    inputUsdPer1M: 0.0497,
    outputUsdPer1M: 0.2132,
  };

  const blended = calcBlended(featured.inputUsdPer1M, featured.outputUsdPer1M);
  const savingsVsGpt4oPct = Number(
    Math.max(0, ((GPT4O_BLENDED_USD_PER_1M - blended) / GPT4O_BLENDED_USD_PER_1M) * 100).toFixed(1),
  );

  return {
    source,
    totalModels: available.length,
    confidentialModelsCount: available.filter((m) => m.confidential).length,
    chatCompatibleCount: chatModels.length,
    featuredModelId: featured.id,
    featuredInputUsdPer1M: featured.inputUsdPer1M,
    featuredOutputUsdPer1M: featured.outputUsdPer1M,
    blendedUsdPer1M: blended,
    savingsVsGpt4oPct,
  };
}

export async function fetchSaygmLiveModels(
  options: VerifyClaimOptions = {},
): Promise<{ models: SaygmModelInfo[]; latencyMs: number; ok: boolean; error?: string }> {
  const started = Date.now();
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 9000;
  const url = resolveSn28Url('/v1/models', options.proxyBaseUrl);

  try {
    const res = await fetchFn(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from SN28 /v1/models`);
    }
    const json = (await res.json()) as { data?: RawSaygmModel[] };
    const rawList = Array.isArray(json.data) ? json.data : [];
    const models: SaygmModelInfo[] = rawList.map((m) => ({
      id: m.id,
      ownedBy: m.owned_by,
      gatewayProvider: m.gateway_provider,
      confidential: Boolean(m.confidential),
      available: m.available !== false,
      supportsChatCompletions: Array.isArray(m.api_shapes)
        ? m.api_shapes.includes('chat.completions')
        : true,
      inputUsdPer1M: ndollarsToUsd(m.pricing?.dimensions?.input_per_mtok_ndollars),
      outputUsdPer1M: ndollarsToUsd(m.pricing?.dimensions?.output_per_mtok_ndollars),
    }));
    return { models, latencyMs: Date.now() - started, ok: true };
  } catch (err) {
    return {
      models: [],
      latencyMs: Date.now() - started,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function runSn28Saygm(
  text: string,
  heuristics: HeuristicFinding[],
  options: VerifyClaimOptions = {},
): Promise<{
  subnet: SubnetResult<{
    benchmark: SaygmCostBenchmark;
    secondOpinion?: string;
    agreementStatus: 'KEYLESS_CATALOG_READY' | 'AGREES_HIGH_RISK' | 'AGREES_BENIGN' | 'CAUTION';
  }>;
  benchmark: SaygmCostBenchmark;
}> {
  const started = Date.now();
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 12000;
  const modelsUrl = resolveSn28Url('/v1/models', options.proxyBaseUrl);
  const chatUrl = resolveSn28Url('/v1/chat/completions', options.proxyBaseUrl);
  const apiKey = options.apiKeys?.saygmApiKey?.trim();

  if (options.offlineOnly) {
    const benchmark = buildSaygmBenchmark([], 'ESTIMATED FALLBACK');
    return {
      benchmark,
      subnet: {
        id: 'sn28',
        netuid: 28,
        name: 'SayGM (Multi-Model)',
        role: 'Independent Second-Opinion LLM Verifier & Decentralized Pricing Cross-Check',
        mode: 'FALLBACK · LOCAL',
        ok: true,
        latencyMs: Date.now() - started,
        endpoint: modelsUrl,
        riskContribution: 0,
        confidence: 0.4,
        summary: 'Offline mode enabled — skipped live SN28 SayGM catalog & second-opinion check.',
        evidence: [
          {
            label: 'Cross-Verification Role',
            value: 'Independent 2nd decentralized inference gateway alongside SN64 Chutes',
          },
        ],
        raw: { benchmark, agreementStatus: 'KEYLESS_CATALOG_READY' },
      },
    };
  }

  const modelFetch = await fetchSaygmLiveModels(options);
  const benchmark = buildSaygmBenchmark(
    modelFetch.models,
    modelFetch.ok && modelFetch.models.length > 0 ? 'SN28 LIVE PRICING' : 'ESTIMATED FALLBACK',
  );

  let mode: SubnetMode = modelFetch.ok ? 'LIVE · KEYLESS' : 'OFFLINE · ERROR';
  let activeEndpoint = modelsUrl;
  let secondOpinion: string | undefined;
  let riskContribution = 0;
  let agreementStatus: 'KEYLESS_CATALOG_READY' | 'AGREES_HIGH_RISK' | 'AGREES_BENIGN' | 'CAUTION' =
    'KEYLESS_CATALOG_READY';

  if (apiKey) {
    try {
      const chatRes = await fetchFn(chatUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: benchmark.featuredModelId,
          temperature: 0.1,
          max_tokens: 180,
          messages: [
            {
              role: 'system',
              content:
                'You are an independent Web3 anti-scam second-opinion verifier routed through Bittensor SN28 SayGM. Reply in 2 concise sentences starting with HIGH_RISK, CAUTION, or SAFE.',
            },
            {
              role: 'user',
              content: `Independently audit this Web3 claim:\n${text.slice(0, 1200)}`,
            },
          ],
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (chatRes.ok) {
        const chatJson = (await chatRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = chatJson.choices?.[0]?.message?.content?.trim();
        if (content) {
          secondOpinion = content;
          mode = 'LIVE · API KEY';
          activeEndpoint = chatUrl;
          if (/HIGH_RISK|SCAM|PHISHING/i.test(content)) {
            riskContribution = 10;
            agreementStatus = 'AGREES_HIGH_RISK';
          } else if (/SAFE|BENIGN|LEGITIMATE/i.test(content) && heuristics.length === 0) {
            riskContribution = -6;
            agreementStatus = 'AGREES_BENIGN';
          } else {
            agreementStatus = 'CAUTION';
          }
        }
      }
    } catch {
      // Retain keyless live SN28 catalog cleanly
    }
  }

  const evidence: SubnetEvidenceItem[] = [
    {
      label: 'SN28 Live Model Mesh',
      value: modelFetch.ok
        ? `${benchmark.totalModels} live models (${benchmark.confidentialModelsCount} confidential TEE · ${benchmark.chatCompatibleCount} OpenAI chat-ready)`
        : 'SN28 catalog temporarily unreachable',
      tone: modelFetch.ok ? 'positive' : 'warning',
    },
    {
      label: 'Cross-Network Best Route',
      value: `${benchmark.featuredModelId} ($${benchmark.featuredInputUsdPer1M}/$${benchmark.featuredOutputUsdPer1M} per 1M · -${benchmark.savingsVsGpt4oPct}% vs GPT-4o)`,
      tone: 'positive',
    },
    {
      label: '2nd-Opinion Verification',
      value: secondOpinion
        ? secondOpinion.slice(0, 160)
        : 'Keyless pricing & quorum ready — add optional SAYGM_API_KEY in BYOK for independent 2nd LLM verdict',
      tone: secondOpinion
        ? riskContribution > 0
          ? 'danger'
          : riskContribution < 0
            ? 'positive'
            : 'neutral'
        : 'neutral',
    },
  ];

  const summary = secondOpinion
    ? `SN28 SayGM independent 2nd-opinion verifier (${benchmark.featuredModelId}): ${secondOpinion}`
    : modelFetch.ok
      ? `SN28 SayGM live mesh verified (${benchmark.totalModels} models, ${benchmark.confidentialModelsCount} confidential TEE, cheapest route -${benchmark.savingsVsGpt4oPct}% vs GPT-4o), cross-validating SN64 Chutes decentralized economics.`
      : `SN28 SayGM gateway unreachable: ${modelFetch.error ?? 'network error'}.`;

  return {
    benchmark,
    subnet: {
      id: 'sn28',
      netuid: 28,
      name: 'SayGM (Multi-Model)',
      role: 'Independent Second-Opinion LLM Verifier & Decentralized Pricing Cross-Check',
      mode,
      ok: modelFetch.ok || Boolean(secondOpinion),
      latencyMs: Date.now() - started,
      endpoint: activeEndpoint,
      riskContribution,
      confidence: secondOpinion ? 0.92 : modelFetch.ok ? 0.78 : 0,
      summary,
      evidence,
      raw: { benchmark, secondOpinion, agreementStatus },
      error: modelFetch.ok ? undefined : modelFetch.error,
    },
  };
}
