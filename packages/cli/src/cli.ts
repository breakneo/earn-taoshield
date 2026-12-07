import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  type ApiKeysConfig,
  checkSubnetsHealth,
  type EvmChain,
  formatReportAsMarkdown,
  type ImageInput,
  verifyClaim,
} from '@taoshield/core';

export function readEnvApiKeys(): ApiKeysConfig {
  return {
    bitmindApiKey: process.env.BITMIND_API_KEY,
    chutesApiKey: process.env.CHUTES_API_KEY,
    macrocosmosApiKey: process.env.MACROCOSMOS_API_KEY,
    desearchApiKey: process.env.DESEARCH_API_KEY,
  };
}

function guessMime(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return 'image/png';
}

export interface ParsedVerifyArgs {
  text: string;
  imagePath?: string;
  chain?: EvmChain;
  json: boolean;
  markdown: boolean;
  offline: boolean;
}

export function parseVerifyArgs(args: string[]): ParsedVerifyArgs {
  let imagePath: string | undefined;
  let chain: EvmChain | undefined;
  let json = false;
  let markdown = false;
  let offline = false;
  const positional: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--image' && args[i + 1]) {
      imagePath = args[++i];
    } else if (a === '--chain' && args[i + 1]) {
      const c = args[++i].toLowerCase();
      if (c === 'bnb' || c === 'bsc') chain = 'bnb';
      else chain = 'ethereum';
    } else if (a === '--json') {
      json = true;
    } else if (a === '--markdown' || a === '--md') {
      markdown = true;
    } else if (a === '--offline') {
      offline = true;
    } else if (!a.startsWith('--')) {
      positional.push(a);
    }
  }

  return {
    text: positional.join(' ').trim(),
    imagePath,
    chain,
    json,
    markdown,
    offline,
  };
}

export async function runVerifyCommand(
  args: string[],
  io: { stdout: (s: string) => void; stderr: (s: string) => void } = {
    stdout: (s) => process.stdout.write(`${s}\n`),
    stderr: (s) => process.stderr.write(`${s}\n`),
  },
): Promise<number> {
  const parsed = parseVerifyArgs(args);
  if (!parsed.text && !parsed.imagePath) {
    io.stderr(
      'Usage: taoshield verify "<text_or_address>" [--image path] [--chain ethereum|bnb] [--json] [--markdown] [--offline]',
    );
    return 1;
  }

  let image: ImageInput | undefined;
  if (parsed.imagePath) {
    const buf = await readFile(parsed.imagePath);
    image = {
      bytes: new Uint8Array(buf),
      fileName: path.basename(parsed.imagePath),
      mimeType: guessMime(parsed.imagePath),
    };
  }

  const report = await verifyClaim(
    {
      text: parsed.text || 'Inspect attached screenshot',
      image,
    },
    {
      apiKeys: readEnvApiKeys(),
      preferredChain: parsed.chain,
      offlineOnly: parsed.offline,
    },
  );

  if (parsed.json) {
    io.stdout(JSON.stringify(report, null, 2));
  } else if (parsed.markdown) {
    io.stdout(formatReportAsMarkdown(report));
  } else {
    const icon =
      report.verdict === 'HIGH_RISK_SCAM'
        ? '[HIGH RISK SCAM]'
        : report.verdict === 'VERIFIED_SAFE'
          ? '[VERIFIED SAFE]'
          : '[CAUTION UNVERIFIED]';
    const lines = [
      `TaoShield Report ${report.id}`,
      `${icon} Risk Score: ${report.riskScore}/100 (${report.totalLatencyMs}ms · ${report.liveSubnetsCount}/${report.totalSubnetsCount} live subnets)`,
      `Headline: ${report.headline}`,
      `Summary:  ${report.summary}`,
      '',
      'Subnets:',
      ...report.subnets.map(
        (s) =>
          `  - SN${String(s.netuid).padEnd(2, ' ')} ${s.name.padEnd(26, ' ')} [${s.mode.padEnd(24, ' ')}] ${String(s.latencyMs).padStart(4, ' ')}ms  delta=${s.riskContribution >= 0 ? '+' : ''}${s.riskContribution}`,
      ),
      '',
      `SN64 Economics: ${report.costComparison.featuredModel.id} saves ${report.costComparison.savingsVsGpt4oPct}% vs GPT-4o ($${report.costComparison.estimatedCostPer10kVerificationsUsd.chutesSn64} vs $${report.costComparison.estimatedCostPer10kVerificationsUsd.openAiGpt4o} per 10k checks).`,
    ];
    io.stdout(lines.join('\n'));
  }

  return 0;
}

export async function runHealthCommand(
  args: string[],
  io: { stdout: (s: string) => void } = {
    stdout: (s) => process.stdout.write(`${s}\n`),
  },
): Promise<number> {
  const json = args.includes('--json');
  const results = await checkSubnetsHealth({ apiKeys: readEnvApiKeys() });
  if (json) {
    io.stdout(JSON.stringify(results, null, 2));
  } else {
    for (const s of results) {
      io.stdout(
        `SN${String(s.netuid).padEnd(2, ' ')} ${s.name.padEnd(16, ' ')} ${s.ok ? 'OK  ' : 'FAIL'} ${String(s.latencyMs).padStart(4, ' ')}ms  [${s.mode}]  ${s.detail}`,
      );
    }
  }
  return results.some((r) => r.ok) ? 0 : 1;
}
