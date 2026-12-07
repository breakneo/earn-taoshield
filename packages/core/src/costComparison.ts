import type { ChutesModelPricing, CostComparisonSummary } from './types.js';

// Published centralized reference prices (USD per 1M tokens)
const GPT4O_INPUT_PER_1M = 2.5;
const GPT4O_OUTPUT_PER_1M = 10.0;
const CLAUDE_SONNET_INPUT_PER_1M = 3.0;
const CLAUDE_SONNET_OUTPUT_PER_1M = 15.0;

// Typical verification request: ~1,400 input tokens + ~600 output tokens (70% / 30% blend)
const INPUT_WEIGHT = 0.7;
const OUTPUT_WEIGHT = 0.3;
const TOKENS_PER_VERIFICATION = 2000;

function calcBlended(inputPer1M: number, outputPer1M: number): number {
  return Number((inputPer1M * INPUT_WEIGHT + outputPer1M * OUTPUT_WEIGHT).toFixed(4));
}

export function buildCostComparison(
  models: ChutesModelPricing[],
  source: CostComparisonSummary['source'],
): CostComparisonSummary {
  const gpt4oBlended = calcBlended(GPT4O_INPUT_PER_1M, GPT4O_OUTPUT_PER_1M); // $4.75 / 1M
  const claudeBlended = calcBlended(CLAUDE_SONNET_INPUT_PER_1M, CLAUDE_SONNET_OUTPUT_PER_1M); // $6.60 / 1M

  const validPriced = models.filter(
    (m) =>
      Number.isFinite(m.inputUsdPer1M) &&
      Number.isFinite(m.outputUsdPer1M) &&
      m.inputUsdPer1M > 0 &&
      m.outputUsdPer1M > 0,
  );

  // Prefer TEE model with best blended price, falling back to first valid or conservative default
  const sorted = [...validPriced].sort(
    (a, b) =>
      calcBlended(a.inputUsdPer1M, a.outputUsdPer1M) -
      calcBlended(b.inputUsdPer1M, b.outputUsdPer1M),
  );

  const teeModels = sorted.filter((m) => m.confidentialCompute);
  const featuredModel: ChutesModelPricing =
    teeModels.find((m) => /qwen|gemma|llama|deepseek/i.test(m.id)) ??
    teeModels[0] ??
    sorted[0] ?? {
      id: 'Qwen/Qwen3.8-27B-TEE',
      inputUsdPer1M: 0.039,
      outputUsdPer1M: 1.25,
      confidentialCompute: true,
    };

  const chutesBlended = calcBlended(featuredModel.inputUsdPer1M, featuredModel.outputUsdPer1M);

  const savingsVsGpt4oPct = Number(
    Math.max(0, ((gpt4oBlended - chutesBlended) / gpt4oBlended) * 100).toFixed(1),
  );
  const savingsVsClaudePct = Number(
    Math.max(0, ((claudeBlended - chutesBlended) / claudeBlended) * 100).toFixed(1),
  );

  // 10,000 verifications * 2,000 tokens = 20,000,000 tokens = 20M tokens
  const millionsFor10k = (10_000 * TOKENS_PER_VERIFICATION) / 1_000_000;

  return {
    source,
    totalPublicModels: models.length,
    teeModelsCount: models.filter((m) => m.confidentialCompute).length,
    featuredModel,
    allFeaturedModels: (teeModels.length > 0 ? teeModels : sorted).slice(0, 5),
    chutesBlendedUsdPer1M: chutesBlended,
    gpt4oBlendedUsdPer1M: gpt4oBlended,
    claudeSonnetBlendedUsdPer1M: claudeBlended,
    savingsVsGpt4oPct,
    savingsVsClaudePct,
    estimatedCostPer10kVerificationsUsd: {
      chutesSn64: Number((chutesBlended * millionsFor10k).toFixed(2)),
      openAiGpt4o: Number((gpt4oBlended * millionsFor10k).toFixed(2)),
      claudeSonnet: Number((claudeBlended * millionsFor10k).toFixed(2)),
    },
  };
}
