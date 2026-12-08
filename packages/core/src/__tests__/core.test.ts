import { describe, expect, it } from 'vitest';
import {
  analyzeImageForensics,
  buildCostComparison,
  buildSaygmBenchmark,
  createSyntheticAiDemoImage,
  extractEntities,
  formatReportAsMarkdown,
  runAntiScamHeuristics,
  verifyClaim,
} from '../index.js';

describe('@taoshield/core — extractors & anti-scam heuristics', () => {
  it('extracts EVM addresses, SS58 addresses, URLs, domains, and infers chain', () => {
    const text =
      'Check BNB Chain contract 0xdAC17F958D2ee523a2206206994597C13D831ec7 and validator 5CyqMG9eDSHbNgsRW49e4SRSAGSaEWoiVVWv6fD7eWRPCuPB at https://tao-airdrop-claim.xyz/connect';
    const entities = extractEntities(text);
    expect(entities.evmAddresses).toContain('0xdAC17F958D2ee523a2206206994597C13D831ec7');
    expect(entities.ss58Addresses).toContain('5CyqMG9eDSHbNgsRW49e4SRSAGSaEWoiVVWv6fD7eWRPCuPB');
    expect(entities.domains).toContain('tao-airdrop-claim.xyz');
    expect(entities.inferredChain).toBe('bnb');
  });

  it('flags seed phrase requests, urgency, brand-spoofing domains, and punycode/homoglyphs', () => {
    const scamText =
      'URGENT last chance! Send 10 TAO to receive 2x back or import your 12-word seed phrase at https://xn--bittnsor-claim.xyz/sync and DM support on Telegram!';
    const entities = extractEntities(scamText);
    const findings = runAntiScamHeuristics(scamText, entities);
    const ids = findings.map((f) => f.id);
    expect(ids).toContain('seed-phrase-request');
    expect(ids).toContain('send-to-double');
    expect(ids).toContain('urgent-countdown');
    expect(ids.some((id) => id.startsWith('punycode-domain-'))).toBe(true);
  });

  it('flags Cyrillic homoglyphs mixed with Latin text', () => {
    const spoofed = 'Official Bittеnsor foundation claim'; // Cyrillic 'е' (U+0435)
    const entities = extractEntities(spoofed);
    const findings = runAntiScamHeuristics(spoofed, entities);
    expect(findings.some((f) => f.id === 'mixed-script-homoglyph')).toBe(true);
  });

  it('deduplicates same EVM address across mixed-case checksum and lowercase URL forms', () => {
    const case2Text =
      'Check Ethereum Mainnet Tether USD (USDT) ERC-20 smart contract address 0xdAC17F958D2ee523a2206206994597C13D831ec7 on https://etherscan.io/token/0xdac17f958d2ee523a2206206994597c13d831ec7';
    const entities = extractEntities(case2Text);
    expect(entities.evmAddresses).toEqual(['0xdAC17F958D2ee523a2206206994597C13D831ec7']);
  });

  it('produces zero phishing triggers on clean official Ethereum USDT query', () => {
    const clean =
      'Inspect Ethereum Mainnet Tether USD (USDT) contract 0xdAC17F958D2ee523a2206206994597C13D831ec7 on https://etherscan.io/token/0xdac17f958d2ee523a2206206994597c13d831ec7';
    const entities = extractEntities(clean);
    const findings = runAntiScamHeuristics(clean, entities);
    expect(findings).toHaveLength(0);
  });
});

describe('@taoshield/core — local media forensics & dual-subnet cost comparison', () => {
  it('generates a standards-compliant PNG with ComfyUI/Flux/C2PA markers and detects them', () => {
    const synthetic = createSyntheticAiDemoImage();
    expect(synthetic.dataUrl?.startsWith('data:image/png;base64,')).toBe(true);
    const forensics = analyzeImageForensics(synthetic);
    expect(forensics.format).toBe('PNG');
    expect(forensics.width).toBe(64);
    expect(forensics.height).toBe(36);
    expect(forensics.aiMarkersFound).toContain('ComfyUI workflow');
    expect(forensics.aiMarkersFound).toContain('Flux / Black Forest Labs');
    expect(forensics.hasC2pa).toBe(true);
    expect(forensics.verdict).toBe('LIKELY_AI_GENERATED');
    expect(forensics.suspicionScore).toBeGreaterThanOrEqual(75);
  });

  it('calculates real cost savings from SN64 Chutes and SN28 SayGM pricing', () => {
    const cost = buildCostComparison(
      [
        {
          id: 'Qwen/Qwen3.8-27B-TEE',
          inputUsdPer1M: 0.039,
          outputUsdPer1M: 1.25,
          confidentialCompute: true,
        },
        {
          id: 'google/gemma-4-26B-A4B-it-TEE',
          inputUsdPer1M: 0.04,
          outputUsdPer1M: 0.15,
          confidentialCompute: true,
        },
      ],
      'SN64 LIVE PRICING',
    );
    expect(cost.source).toBe('SN64 LIVE PRICING');
    expect(cost.totalPublicModels).toBe(2);
    expect(cost.teeModelsCount).toBe(2);
    expect(cost.savingsVsGpt4oPct).toBeGreaterThan(90);
    expect(cost.savingsVsClaudePct).toBeGreaterThan(90);

    const saygm = buildSaygmBenchmark(
      [
        {
          id: 'gpt-oss-20b',
          confidential: true,
          available: true,
          supportsChatCompletions: true,
          inputUsdPer1M: 0.0497,
          outputUsdPer1M: 0.2132,
        },
      ],
      'SN28 LIVE PRICING',
    );
    expect(saygm.totalModels).toBe(1);
    expect(saygm.confidentialModelsCount).toBe(1);
    expect(saygm.savingsVsGpt4oPct).toBeGreaterThan(95);
  });
});

describe('@taoshield/core — 6-subnet orchestration (SN19/SN6/SN64/SN28/SN13/SN22) & verdicts', () => {
  const createMockFetch = (opts: { contractCodeHex: string }) => {
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;

      if (url.includes('rpc-eth.blockmachine.io') || url.includes('rpc-bnb.blockmachine.io')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as { method?: string };
        const resultMap: Record<string, unknown> = {
          eth_blockNumber: '0x1958f10',
          eth_getCode: opts.contractCodeHex,
          eth_getBalance: '0x0',
          eth_getTransactionCount: '0x0',
        };
        return new Response(
          JSON.stringify({ jsonrpc: '2.0', id: 1, result: resultMap[body.method ?? ''] ?? '0x0' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.includes('rpc.blockmachine.io')) {
        return new Response(
          JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            result: { peers: 40, isSyncing: false, shouldHavePeers: true },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.includes('api.numinouslabs.io/api/v3/dkg/rounds')) {
        return new Response(
          JSON.stringify({
            rounds: [
              {
                id: 'round-live-001',
                published_at: '2026-12-07T00:00:00Z',
                deadline_at: '2026-12-08T00:00:00Z',
                status: 'accepting',
                questions: 68,
                miners: 85,
                forecasts: 961,
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('api.numinouslabs.io/api/v3/dkg/board')) {
        return new Response(
          JSON.stringify({
            miners: Array.from({ length: 85 }, (_, i) => ({ rank: i + 1, uid: i, score: 10 })),
          }),
          { status: 200 },
        );
      }
      if (url.includes('api.numinouslabs.io/api/v3/dkg/calls')) {
        return new Response(JSON.stringify({ events: [] }), { status: 200 });
      }
      if (url.includes('api.numinouslabs.io/api/v1/deep-research')) {
        return new Response(JSON.stringify({ found: false }), { status: 200 });
      }
      if (url.includes('llm.chutes.ai/v1/models')) {
        return new Response(
          JSON.stringify({
            object: 'list',
            data: [
              {
                id: 'Qwen/Qwen3.8-27B-TEE',
                confidential_compute: true,
                price: { input: { usd: 0.039, tao: 0.00025 }, output: { usd: 1.25, tao: 0.008 } },
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('api.saygm.com/v1/models')) {
        return new Response(
          JSON.stringify({
            object: 'list',
            data: [
              {
                id: 'gpt-oss-20b',
                owned_by: 'openai',
                confidential: true,
                available: true,
                api_shapes: ['chat.completions'],
                pricing: {
                  dimensions: {
                    input_per_mtok_ndollars: 49749000,
                    output_per_mtok_ndollars: 213210000,
                  },
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('api.desearch.ai/health')) {
        return new Response(JSON.stringify({ status: 'health' }), { status: 200 });
      }
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    };
    return mockFetch;
  };

  it('classifies spoofed airdrop with empty EOA contract as HIGH_RISK_SCAM across 6 active subnets including SN28', async () => {
    const report = await verifyClaim(
      {
        text: 'URGENT Official Foundation Announcement: claim 250 TAO via verified airdrop smart contract 0x1111111111111111111111111111111111111111 at https://tao-airdrop-claim.xyz/connect within 30 minutes!',
      },
      { fetchFn: createMockFetch({ contractCodeHex: '0x' }) },
    );

    expect(report.subnets).toHaveLength(6);
    expect(report.subnets.map((s) => s.id)).toEqual(['sn19', 'sn6', 'sn64', 'sn28', 'sn13', 'sn22']);
    expect(report.verdict).toBe('HIGH_RISK_SCAM');
    expect(report.riskScore).toBeGreaterThanOrEqual(80);
    expect(report.liveSubnetsCount).toBe(5);

    const sn19 = report.subnets.find((s) => s.id === 'sn19');
    expect(sn19?.mode).toBe('LIVE · KEYLESS');
    expect(sn19?.summary).toContain('CONTRADICTION');

    const sn28 = report.subnets.find((s) => s.id === 'sn28');
    expect(sn28?.mode).toBe('LIVE · KEYLESS');
    expect(sn28?.ok).toBe(true);
    expect(report.costComparison.saygmBenchmark?.source).toBe('SN28 LIVE PRICING');

    const md = formatReportAsMarkdown(report);
    expect(md).toContain('HIGH_RISK_SCAM');
    expect(md).toContain('SN19');
    expect(md).toContain('SN28');
    expect(md).toContain('SN64');
  });

  it('classifies real non-empty Ethereum contract with no phishing triggers as VERIFIED_SAFE and never duplicates SN19 summary', async () => {
    const longBytecode = `0x${'6080604052'.repeat(160)}`;
    const report = await verifyClaim(
      {
        text: 'Inspect Ethereum Mainnet Tether USD smart contract 0xdAC17F958D2ee523a2206206994597C13D831ec7 on https://etherscan.io/token/0xdac17f958d2ee523a2206206994597c13d831ec7',
      },
      { fetchFn: createMockFetch({ contractCodeHex: longBytecode }) },
    );

    expect(report.verdict).toBe('VERIFIED_SAFE');
    expect(report.riskScore).toBeLessThanOrEqual(20);
    expect(report.heuristics).toHaveLength(0);
    const sn19 = report.subnets.find((s) => s.id === 'sn19');
    expect(sn19?.summary.match(/Confirmed deployed contract/g)).toHaveLength(1);
    const inspections = (sn19?.raw as { inspections?: unknown[] } | undefined)?.inspections;
    expect(inspections).toHaveLength(1);
  });

  it('flags AI-generated synthetic screenshot in built-in Local Media Forensics (Case 3 zero regression)', async () => {
    const report = await verifyClaim(
      {
        text: 'Guaranteed 120% daily APY insider leak screenshot proof — validate wallet at https://bittensor-stake-bonus.top/sync',
        image: createSyntheticAiDemoImage(),
      },
      { fetchFn: createMockFetch({ contractCodeHex: '0x' }) },
    );

    expect(report.verdict).toBe('HIGH_RISK_SCAM');
    expect(report.riskScore).toBeGreaterThanOrEqual(90);
    expect(report.imageForensics?.verdict).toBe('LIKELY_AI_GENERATED');
    expect(report.summary).toContain('Local Media Forensics');
  });
});
