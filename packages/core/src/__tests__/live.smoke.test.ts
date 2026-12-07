import { describe, expect, it } from 'vitest';
import {
  checkSubnetsHealth,
  createSyntheticAiDemoImage,
  DEMO_PRESETS,
  verifyClaim,
} from '../index.js';

const runLive = process.env.TAOSHIELD_LIVE_TEST === '1';

describe.skipIf(!runLive)('@taoshield/core — LIVE Bittensor Subnets Integration Smoke Test', () => {
  it('connects live to SN19, SN6, SN34, SN64, and SN22 health endpoints', async () => {
    const health = await checkSubnetsHealth({ timeoutMs: 12000 });
    expect(health).toHaveLength(6);

    const byId = Object.fromEntries(health.map((h) => [h.id, h]));
    expect(byId.sn19.ok).toBe(true);
    expect(byId.sn6.ok).toBe(true);
    expect(byId.sn34.ok).toBe(true);
    expect(byId.sn64.ok).toBe(true);
    expect(byId.sn22.ok).toBe(true);
  }, 25000);

  it('verifies Case 1 (Fake TAO Airdrop + empty EOA) live as HIGH_RISK_SCAM', async () => {
    const preset = DEMO_PRESETS[0];
    const report = await verifyClaim({ text: preset.text }, { timeoutMs: 12000 });
    expect(report.verdict).toBe('HIGH_RISK_SCAM');
    expect(report.liveSubnetsCount).toBeGreaterThanOrEqual(4);
    const sn19 = report.subnets.find((s) => s.id === 'sn19');
    expect(sn19?.ok).toBe(true);
    expect(sn19?.summary).toContain('CONTRADICTION');
  }, 25000);

  it('verifies Case 2 (Ethereum Mainnet USDT contract) live as VERIFIED_SAFE', async () => {
    const preset = DEMO_PRESETS[1];
    const report = await verifyClaim({ text: preset.text }, { timeoutMs: 12000 });
    expect(report.verdict).toBe('VERIFIED_SAFE');
    const sn19 = report.subnets.find((s) => s.id === 'sn19');
    expect(sn19?.ok).toBe(true);
    expect(sn19?.summary).toContain('Confirmed deployed contract');
    expect(report.costComparison.source).toBe('SN64 LIVE PRICING');
    expect(report.costComparison.totalPublicModels).toBeGreaterThan(0);
  }, 25000);

  it('verifies Case 3 (AI-Forged KOL Screenshot + Phishing URL) live as HIGH_RISK_SCAM', async () => {
    const preset = DEMO_PRESETS[2];
    const report = await verifyClaim(
      { text: preset.text, image: createSyntheticAiDemoImage() },
      { timeoutMs: 12000 },
    );
    expect(report.verdict).toBe('HIGH_RISK_SCAM');
    expect(report.imageForensics?.verdict).toBe('LIKELY_AI_GENERATED');
  }, 25000);
});
