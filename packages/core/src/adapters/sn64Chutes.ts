import { buildCostComparison } from '../costComparison.js';
import type {
  ChutesModelPricing,
  CostComparisonSummary,
  HeuristicFinding,
  SubnetEvidenceItem,
  SubnetMode,
  SubnetResult,
  VerifyClaimOptions,
} from '../types.js';

export const SN64_BASE_URL = 'https://llm.chutes.ai';

function resolveSn64Url(path: string, proxyBaseUrl?: string): string {
  if (proxyBaseUrl) {
    return `${proxyBaseUrl.replace(/\/+$/, '')}/sn64${path}`;
  }
  return `${SN64_BASE_URL}${path}`;
}

interface RawChutesModel {
  id: string;
  chute_id?: string;
  context_length?: number;
  confidential_compute?: boolean;
  price?: {
    input?: { tao?: number; usd?: number };
    output?: { tao?: number; usd?: number };
  };
  pricing?: {
    prompt?: number;
    completion?: number;
  };
}

export async function fetchChutesLiveModels(
  options: VerifyClaimOptions = {},
): Promise<{ models: ChutesModelPricing[]; latencyMs: number; ok: boolean; error?: string }> {
  const started = Date.now();
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 9000;
  const url = resolveSn64Url('/v1/models', options.proxyBaseUrl);

  try {
    const res = await fetchFn(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from SN64 /v1/models`);
    }
    const json = (await res.json()) as { data?: RawChutesModel[] };
    const rawList = Array.isArray(json.data) ? json.data : [];
    const models: ChutesModelPricing[] = rawList.map((m) => ({
      id: m.id,
      inputUsdPer1M: Number(m.price?.input?.usd ?? m.pricing?.prompt ?? 0),
      outputUsdPer1M: Number(m.price?.output?.usd ?? m.pricing?.completion ?? 0),
      inputTaoPer1M: m.price?.input?.tao,
      outputTaoPer1M: m.price?.output?.tao,
      confidentialCompute: Boolean(m.confidential_compute),
      contextLength: m.context_length,
      chuteId: m.chute_id,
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

export async function runSn64Chutes(
  text: string,
  heuristics: HeuristicFinding[],
  options: VerifyClaimOptions = {},
): Promise<{
  subnet: SubnetResult<{
    modelsCount: number;
    teeModelsCount: number;
    featuredModel: ChutesModelPricing;
    llmAnalysis?: string;
    heuristicsTriggered: number;
  }>;
  costComparison: CostComparisonSummary;
}> {
  const started = Date.now();
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 12000;
  const modelsUrl = resolveSn64Url('/v1/models', options.proxyBaseUrl);
  const chatUrl = resolveSn64Url('/v1/chat/completions', options.proxyBaseUrl);
  const apiKey = options.apiKeys?.chutesApiKey?.trim();

  const heuristicScore = Math.min(
    65,
    heuristics.reduce((acc, h) => acc + h.scoreDelta, 0),
  );

  if (options.offlineOnly) {
    const costComparison = buildCostComparison([], 'ESTIMATED FALLBACK');
    return {
      costComparison,
      subnet: {
        id: 'sn64',
        netuid: 64,
        name: 'Chutes (TEE LLM)',
        role: 'Decentralized TEE LLM Scam Synthesis & Live Pricing Benchmark',
        mode: 'FALLBACK · LOCAL',
        ok: true,
        latencyMs: Date.now() - started,
        endpoint: modelsUrl,
        riskContribution: heuristicScore,
        confidence: 0.8,
        summary: `Offline mode — deterministic anti-scam analyzer flagged ${heuristics.length} rule(s) (contribution +${heuristicScore}).`,
        evidence: [
          {
            label: 'Deterministic Rules Hit',
            value:
              heuristics.length > 0
                ? heuristics.map((h) => h.title).slice(0, 3).join('; ')
                : 'No phishing or social-engineering triggers detected',
            tone: heuristics.length > 0 ? 'danger' : 'positive',
          },
        ],
        raw: {
          modelsCount: 0,
          teeModelsCount: 0,
          featuredModel: costComparison.featuredModel,
          heuristicsTriggered: heuristics.length,
        },
      },
    };
  }

  // Always fetch live keyless SN64 /v1/models for real-time decentralized pricing benchmark
  const modelFetch = await fetchChutesLiveModels(options);
  const costComparison = buildCostComparison(
    modelFetch.models,
    modelFetch.ok && modelFetch.models.length > 0 ? 'SN64 LIVE PRICING' : 'ESTIMATED FALLBACK',
  );

  let llmAnalysis: string | undefined;
  let llmRiskAdjustment = 0;
  let mode: SubnetMode = modelFetch.ok ? 'LIVE · KEYLESS' : 'FALLBACK · LOCAL';
  let activeEndpoint = modelsUrl;

  if (apiKey) {
    try {
      const targetModel = costComparison.featuredModel.id;
      const chatRes = await fetchFn(chatUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: targetModel,
          temperature: 0.1,
          max_tokens: 220,
          messages: [
            {
              role: 'system',
              content:
                'You are TaoShield, a concise Web3 security analyst running on Bittensor SN64 Chutes TEE. Classify the claim as SAFE, CAUTION, or HIGH_RISK in 2 crisp sentences citing concrete red flags or why it appears benign.',
            },
            {
              role: 'user',
              content: `Analyze this Web3 claim:\n${text.slice(0, 1200)}`,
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
          llmAnalysis = content;
          mode = 'LIVE · API KEY';
          activeEndpoint = chatUrl;
          if (/HIGH_RISK|SCAM|PHISHING/i.test(content)) llmRiskAdjustment = 12;
          else if (/SAFE|BENIGN|LEGITIMATE/i.test(content) && heuristics.length === 0) {
            llmRiskAdjustment = -8;
          }
        }
      }
    } catch {
      // Keep live keyless /v1/models + deterministic rules cleanly
    }
  }

  const evidence: SubnetEvidenceItem[] = [
    {
      label: 'SN64 Live Catalog',
      value: modelFetch.ok
        ? `${costComparison.totalPublicModels} public models (${costComparison.teeModelsCount} TEE confidential)`
        : 'Fallback pricing estimate (catalog temporarily unreachable)',
      tone: modelFetch.ok ? 'positive' : 'warning',
    },
    {
      label: 'Featured TEE Model',
      value: `${costComparison.featuredModel.id} ($${costComparison.featuredModel.inputUsdPer1M}/$${costComparison.featuredModel.outputUsdPer1M} per 1M)`,
      tone: 'positive',
    },
    {
      label: 'Cost vs Centralized AI',
      value: `${costComparison.savingsVsGpt4oPct}% cheaper than GPT-4o · ${costComparison.savingsVsClaudePct}% cheaper than Claude Sonnet`,
      tone: 'positive',
    },
    {
      label: 'Phishing & Social-Eng Engine',
      value:
        heuristics.length > 0
          ? `${heuristics.length} rule(s) triggered: ${heuristics
              .slice(0, 2)
              .map((h) => h.title)
              .join('; ')}`
          : '0 phishing / coercion patterns detected',
      tone: heuristics.length > 0 ? 'danger' : 'positive',
    },
  ];

  if (llmAnalysis) {
    evidence.push({
      label: 'SN64 TEE LLM Verdict',
      value: llmAnalysis.slice(0, 180),
      tone: llmRiskAdjustment > 0 ? 'danger' : llmRiskAdjustment < 0 ? 'positive' : 'neutral',
    });
  }

  const summary = llmAnalysis
    ? `SN64 TEE LLM (${costComparison.featuredModel.id}) live analysis: ${llmAnalysis}`
    : `SN64 Chutes live catalog synced (${costComparison.totalPublicModels} models, ${costComparison.savingsVsGpt4oPct}% cheaper than GPT-4o). Deterministic anti-scam analyzer detected ${heuristics.length} risk indicator(s).`;

  return {
    costComparison,
    subnet: {
      id: 'sn64',
      netuid: 64,
      name: 'Chutes (TEE LLM)',
      role: 'Decentralized TEE LLM Scam Synthesis & Live Pricing Benchmark',
      mode,
      ok: true,
      latencyMs: Date.now() - started,
      endpoint: activeEndpoint,
      riskContribution: Math.max(-15, Math.min(70, heuristicScore + llmRiskAdjustment)),
      confidence: llmAnalysis ? 0.94 : 0.86,
      summary,
      evidence,
      raw: {
        modelsCount: costComparison.totalPublicModels,
        teeModelsCount: costComparison.teeModelsCount,
        featuredModel: costComparison.featuredModel,
        llmAnalysis,
        heuristicsTriggered: heuristics.length,
      },
    },
  };
}
