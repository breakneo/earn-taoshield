import { runSn13DataUniverse } from './adapters/sn13DataUniverse.js';
import { runSn19Blockmachine, SN19_ENDPOINTS } from './adapters/sn19Blockmachine.js';
import { runSn22Desearch, SN22_BASE_URL } from './adapters/sn22Desearch.js';
import { fetchSaygmLiveModels, runSn28Saygm } from './adapters/sn28Saygm.js';
import { fetchChutesLiveModels, runSn64Chutes } from './adapters/sn64Chutes.js';
import { runSn6Numinous, SN6_BASE_URL } from './adapters/sn6Numinous.js';
import { extractEntities } from './extractors.js';
import { runAntiScamHeuristics } from './heuristics.js';
import { analyzeImageForensics } from './imageForensics.js';
import type {
  RiskLevel,
  SubnetHealthStatus,
  SubnetResult,
  VerificationReport,
  VerifyClaimInput,
  VerifyClaimOptions,
} from './types.js';

function createReportId(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `TS-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

function isLiveSubnet(subnet: SubnetResult): boolean {
  return subnet.ok && (subnet.mode === 'LIVE · KEYLESS' || subnet.mode === 'LIVE · API KEY');
}

export async function verifyClaim(
  input: VerifyClaimInput,
  options: VerifyClaimOptions = {},
): Promise<VerificationReport> {
  const started = Date.now();
  const normalizedText = input.text.trim();
  const entities = extractEntities(
    normalizedText,
    input.url,
    input.address,
    options.preferredChain ?? 'ethereum',
  );
  const heuristics = runAntiScamHeuristics(normalizedText, entities);

  // Built-in zero-dependency local binary/EXIF/C2PA media forensics (retained after SN34 BitMind API retirement notice)
  const imageForensics = input.image ? analyzeImageForensics(input.image) : undefined;
  const mediaRiskContribution = imageForensics
    ? imageForensics.aiMarkersFound.length > 0
      ? 36
      : imageForensics.suspicionScore >= 20
        ? 8
        : 0
    : 0;

  const [sn19, sn6, sn64Bundle, sn28Bundle, sn13, sn22] = await Promise.all([
    runSn19Blockmachine(entities, options),
    runSn6Numinous(normalizedText, entities, options),
    runSn64Chutes(normalizedText, heuristics, options),
    runSn28Saygm(normalizedText, heuristics, options),
    runSn13DataUniverse(entities, options),
    runSn22Desearch(normalizedText, entities, options),
  ]);

  const subnets: SubnetResult[] = [
    sn19,
    sn6,
    sn64Bundle.subnet,
    sn28Bundle.subnet,
    sn13,
    sn22,
  ];

  // Deterministic, explainable risk aggregation (0..100)
  const rawContribution =
    subnets.reduce((sum, s) => sum + s.riskContribution, 0) + mediaRiskContribution;

  const sn19Inspections = sn19.raw?.inspections ?? [];
  const hasVerifiedContract =
    sn19Inspections.length > 0 &&
    sn19Inspections.every((i) => i.isContract && !i.contradictsClaim && i.bytecodeSizeBytes >= 500);
  const hasContradictedContract = sn19Inspections.some((i) => i.contradictsClaim);
  const hasAiForgedImage = (imageForensics?.aiMarkersFound.length ?? 0) > 0;
  const hasCriticalHeuristic = heuristics.some((h) => h.severity === 'critical');

  const isRumorOrUnconfirmed =
    /\b(unconfirmed|rumor|breaking\s*report|alleged|leaked|unverified|传闻|未经证实)\b/i.test(
      normalizedText,
    );

  let baseline = 20;
  if (hasVerifiedContract && heuristics.length === 0 && !hasAiForgedImage) {
    baseline = 18;
  } else if (isRumorOrUnconfirmed && heuristics.length === 0) {
    baseline = 38;
  } else if (
    entities.evmAddresses.length === 0 &&
    entities.domains.length === 0 &&
    heuristics.length === 0
  ) {
    baseline = 30;
  }

  let riskScore = Math.max(0, Math.min(100, Math.round(baseline + rawContribution)));

  // Guardrails: critical red flags cannot drop below HIGH_RISK_SCAM threshold
  if (hasContradictedContract && heuristics.length > 0) {
    riskScore = Math.max(riskScore, 84);
  } else if (hasCriticalHeuristic) {
    riskScore = Math.max(riskScore, 76);
  } else if (hasAiForgedImage && heuristics.length > 0) {
    riskScore = Math.max(riskScore, 88);
  } else if (
    hasVerifiedContract &&
    heuristics.length === 0 &&
    !hasAiForgedImage &&
    !isRumorOrUnconfirmed
  ) {
    riskScore = Math.min(riskScore, 18);
  }

  let verdict: RiskLevel;
  if (riskScore >= 60) {
    verdict = 'HIGH_RISK_SCAM';
  } else if (riskScore >= 26) {
    verdict = 'CAUTION_UNVERIFIED';
  } else {
    verdict = 'VERIFIED_SAFE';
  }

  const liveSubnetsCount = subnets.filter(isLiveSubnet).length;

  let headline: string;
  let summary: string;

  if (verdict === 'HIGH_RISK_SCAM') {
    const reasons: string[] = [];
    if (hasContradictedContract) reasons.push('SN19 proved cited "contract" is an empty EOA');
    if (hasAiForgedImage) {
      reasons.push(
        `Local Media Forensics flagged AI generator signatures (${imageForensics?.aiMarkersFound.slice(0, 2).join(', ')})`,
      );
    }
    if (heuristics.length > 0) {
      reasons.push(`${heuristics.length} anti-scam/phishing trigger(s)`);
    }
    headline = `High-Risk Scam Detected — Do NOT Connect Wallet or Send Funds`;
    summary =
      reasons.length > 0
        ? `Cross-subnet verification flagged severe red flags: ${reasons.join(' · ')}.`
        : 'Multiple subnet checks indicated high scam probability.';
  } else if (verdict === 'VERIFIED_SAFE') {
    headline = `On-Chain Contract & Signals Verified — No Active Scam Indicators`;
    summary = hasVerifiedContract
      ? `SN19 Blockmachine confirmed non-empty deployed mainnet bytecode and zero phishing or forged-media triggers were detected across ${liveSubnetsCount} live Bittensor subnets.`
      : `No phishing triggers, spoofed domains, or forged-media signatures were detected across ${liveSubnetsCount} live Bittensor subnets.`;
  } else {
    headline = `Unverified Claim — Treat with Caution Until Primary Source Confirms`;
    summary = `No direct scam contract or phishing payload was proven, but the claim remains uncorroborated across SN6 Numinous DKG & public feeds. Verify via official channels before acting.`;
  }

  const costComparison = {
    ...sn64Bundle.costComparison,
    saygmBenchmark: sn28Bundle.benchmark,
  };

  return {
    id: createReportId(),
    timestamp: new Date().toISOString(),
    input: {
      text: normalizedText,
      url: input.url,
      address: input.address,
      hasImage: Boolean(input.image),
      imageFileName: input.image?.fileName,
    },
    entities,
    verdict,
    riskScore,
    headline,
    summary,
    totalLatencyMs: Date.now() - started,
    liveSubnetsCount,
    totalSubnetsCount: subnets.length,
    heuristics,
    imageForensics,
    subnets,
    costComparison,
  };
}

export async function checkSubnetsHealth(
  options: VerifyClaimOptions = {},
): Promise<SubnetHealthStatus[]> {
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 6500;
  const proxy = options.proxyBaseUrl?.replace(/\/+$/, '');

  const ping = async (
    id: SubnetHealthStatus['id'],
    netuid: number,
    name: string,
    fn: () => Promise<{ ok: boolean; mode: SubnetHealthStatus['mode']; detail: string }>,
  ): Promise<SubnetHealthStatus> => {
    const t0 = Date.now();
    try {
      const r = await fn();
      return { id, netuid, name, ok: r.ok, mode: r.mode, detail: r.detail, latencyMs: Date.now() - t0 };
    } catch (e) {
      return {
        id,
        netuid,
        name,
        ok: false,
        mode: 'OFFLINE · ERROR',
        detail: e instanceof Error ? e.message : String(e),
        latencyMs: Date.now() - t0,
      };
    }
  };

  return Promise.all([
    ping('sn19', 19, 'Blockmachine', async () => {
      const url = proxy ? `${proxy}/sn19/ethereum` : SN19_ENDPOINTS.ethereum;
      const res = await fetchFn(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const j = (await res.json()) as { result?: string };
      const block = j.result ? Number.parseInt(j.result, 16) : null;
      return {
        ok: res.ok && Boolean(block),
        mode: 'LIVE · KEYLESS',
        detail: block ? `ETH #${block.toLocaleString()}` : `HTTP ${res.status}`,
      };
    }),
    ping('sn6', 6, 'Numinous', async () => {
      const url = proxy ? `${proxy}/sn6/api/health` : `${SN6_BASE_URL}/api/health`;
      const res = await fetchFn(url, { signal: AbortSignal.timeout(timeoutMs) });
      return {
        ok: res.ok,
        mode: 'LIVE · KEYLESS',
        detail: res.ok ? 'DKG API OK' : `HTTP ${res.status}`,
      };
    }),
    ping('sn64', 64, 'Chutes', async () => {
      const r = await fetchChutesLiveModels(options);
      const hasKey = Boolean(options.apiKeys?.chutesApiKey?.trim());
      return {
        ok: r.ok,
        mode: hasKey ? 'LIVE · API KEY' : 'LIVE · KEYLESS',
        detail: r.ok ? `${r.models.length} TEE/Open Models Live` : r.error ?? 'Error',
      };
    }),
    ping('sn28', 28, 'SayGM', async () => {
      const r = await fetchSaygmLiveModels(options);
      const hasKey = Boolean(options.apiKeys?.saygmApiKey?.trim());
      return {
        ok: r.ok,
        mode: hasKey ? 'LIVE · API KEY' : 'LIVE · KEYLESS',
        detail: r.ok
          ? `${r.models.length} Multi-Model Routes Live`
          : r.error ?? 'Error',
      };
    }),
    ping('sn13', 13, 'Data Universe', async () => {
      const hasKey = Boolean(options.apiKeys?.macrocosmosApiKey?.trim());
      return {
        ok: true,
        mode: hasKey ? 'LIVE · API KEY' : 'FALLBACK · PUBLIC SIGNAL',
        detail: hasKey ? 'Macrocosmos Key Active' : 'Public Signal Fallback Ready',
      };
    }),
    ping('sn22', 22, 'Desearch', async () => {
      const url = proxy ? `${proxy}/sn22/health` : `${SN22_BASE_URL}/health`;
      const res = await fetchFn(url, { signal: AbortSignal.timeout(timeoutMs) });
      const hasKey = Boolean(options.apiKeys?.desearchApiKey?.trim());
      return {
        ok: res.ok,
        mode: hasKey ? 'LIVE · API KEY' : 'LIVE · KEYLESS',
        detail: res.ok ? (hasKey ? 'Search Key Active' : 'Health OK (6th Subnet)') : `HTTP ${res.status}`,
      };
    }),
  ]);
}

export function formatReportAsMarkdown(report: VerificationReport): string {
  const lines: string[] = [
    `# TaoShield Multi-Subnet Verification Report (${report.id})`,
    '',
    `- **Timestamp**: ${report.timestamp}`,
    `- **Verdict**: \`${report.verdict}\` (**Risk Score: ${report.riskScore}/100**)`,
    `- **Headline**: ${report.headline}`,
    `- **Summary**: ${report.summary}`,
    `- **Total Latency**: ${report.totalLatencyMs} ms (${report.liveSubnetsCount}/${report.totalSubnetsCount} live Bittensor subnets)`,
    '',
    '## Input Audited',
    '```text',
    report.input.text,
    '```',
    '',
    '## Bittensor Subnet Telemetry & Evidence',
    '| Subnet | NetUID | Status Mode | Latency | Risk Delta | Summary |',
    '|---|---:|---|---:|---:|---|',
  ];

  for (const s of report.subnets) {
    const cleanSummary = s.summary.replace(/\|/g, '\\|').replace(/\n/g, ' ');
    lines.push(
      `| **${s.name}** | SN${s.netuid} | \`${s.mode}\` | ${s.latencyMs} ms | ${s.riskContribution >= 0 ? '+' : ''}${s.riskContribution} | ${cleanSummary} |`,
    );
  }

  if (report.heuristics.length > 0) {
    lines.push('', '## Triggered Anti-Scam & Phishing Rules');
    for (const h of report.heuristics) {
      lines.push(`- **[${h.severity.toUpperCase()} +${h.scoreDelta}] ${h.title}**: ${h.detail}`);
    }
  }

  if (report.imageForensics) {
    lines.push(
      '',
      '## Local Media Forensics (Zero-Dependency EXIF / C2PA / AI Metadata)',
      `- **Format**: ${report.imageForensics.format} (${report.imageForensics.width ?? '?'}x${report.imageForensics.height ?? '?'}, ${report.imageForensics.byteLength} bytes)`,
      `- **Verdict**: \`${report.imageForensics.verdict}\` (Suspicion Score: ${report.imageForensics.suspicionScore}/100)`,
      `- **AI Generator Markers**: ${report.imageForensics.aiMarkersFound.join(', ') || 'None detected'}`,
      `- **Note**: Original SN34 BitMind Detection API announced retirement on Jan 1, 2027; TaoShield migrated the 6th active subnet slot to SN28 SayGM while retaining zero-dependency local media forensics.`,
    );
  }

  const c = report.costComparison;
  lines.push(
    '',
    '## Decentralized vs Centralized Inference Economics (SN64 Chutes + SN28 SayGM)',
    `- **SN64 Chutes**: ${c.source} (${c.totalPublicModels} public models, ${c.teeModelsCount} TEE confidential) — \`${c.featuredModel.id}\` ($${c.featuredModel.inputUsdPer1M}/$${c.featuredModel.outputUsdPer1M} per 1M)`,
    `- **Blended Cost Savings**: **${c.savingsVsGpt4oPct}%** cheaper than OpenAI GPT-4o · **${c.savingsVsClaudePct}%** cheaper than Claude Sonnet`,
    `- **10,000 Verifications Cost**: SN64 Chutes **$${c.estimatedCostPer10kVerificationsUsd.chutesSn64}** vs GPT-4o $${c.estimatedCostPer10kVerificationsUsd.openAiGpt4o} vs Claude Sonnet $${c.estimatedCostPer10kVerificationsUsd.claudeSonnet}`,
  );

  if (c.saygmBenchmark) {
    lines.push(
      `- **SN28 SayGM Cross-Check**: ${c.saygmBenchmark.source} (${c.saygmBenchmark.totalModels} live models, ${c.saygmBenchmark.confidentialModelsCount} confidential) — \`${c.saygmBenchmark.featuredModelId}\` (-${c.saygmBenchmark.savingsVsGpt4oPct}% vs GPT-4o)`,
    );
  }

  return lines.join('\n');
}
