import type { EvmChain, ExtractedEntities } from './types.js';

const EVM_ADDRESS_RE = /\b0x[a-fA-F0-9]{40}\b/g;
// Bittensor / Substrate SS58 addresses typically start with 5 and have 46-48 base58 chars
const SS58_ADDRESS_RE = /\b5[1-9A-HJ-NP-Za-km-z]{45,47}\b/g;
const URL_RE = /\bhttps?:\/\/[^\s<>"'`)\]]+/gi;
const BARE_DOMAIN_RE =
  /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|io|net|xyz|app|ai|gg|finance|claims|claim|airdrop|vip|top|site|network|co)\b/gi;

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'that',
  'this',
  'with',
  'from',
  'your',
  'have',
  'will',
  'now',
  'just',
  'here',
  'only',
  'official',
  'claim',
  'http',
  'https',
  'www',
  'com',
  'org',
  'net',
  'please',
  'about',
  'after',
  'before',
  'into',
  'over',
  'under',
  'more',
  'most',
  'free',
  'urgent',
  'verify',
  'contract',
  'address',
  'wallet',
  'token',
  'crypto',
]);

const KNOWN_BRANDS = [
  'bittensor',
  'tao',
  'opentensor',
  'taostats',
  'ethereum',
  'usdt',
  'tether',
  'weth',
  'binance',
  'bnb',
  'coinbase',
  'metamask',
  'uniswap',
  'phantom',
  'solana',
  'ledger',
  'chutes',
  'numinous',
  'bitmind',
];

export function extractHostname(rawUrl: string): string | null {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const u = new URL(normalized);
    return u.hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function inferChainFromText(text: string, fallback: EvmChain = 'ethereum'): EvmChain {
  const lower = text.toLowerCase();
  if (
    /\b(bsc|bnb\s*chain|binance\s*smart\s*chain|pancakeswap|bep-?20)\b/i.test(lower)
  ) {
    return 'bnb';
  }
  if (/\b(ethereum|eth\s*mainnet|erc-?20|etherscan|usdt|weth|uniswap)\b/i.test(lower)) {
    return 'ethereum';
  }
  return fallback;
}

export function extractEntities(
  text: string,
  extraUrl?: string,
  extraAddress?: string,
  preferredChain: EvmChain = 'ethereum',
): ExtractedEntities {
  const combined = [text, extraUrl ?? '', extraAddress ?? ''].filter(Boolean).join('\n');

  const evmByLower = new Map<string, string>();
  for (const m of combined.matchAll(EVM_ADDRESS_RE)) {
    const addr = m[0];
    const key = addr.toLowerCase();
    const existing = evmByLower.get(key);
    // Prefer EIP-55 mixed-case checksum representation when both appear (e.g. text + lowercase explorer URL)
    if (!existing || (existing === key && addr !== key)) {
      evmByLower.set(key, addr);
    }
  }

  const ss58Set = new Set<string>();
  for (const m of combined.matchAll(SS58_ADDRESS_RE)) {
    ss58Set.add(m[0]);
  }

  const urlSet = new Set<string>();
  for (const m of combined.matchAll(URL_RE)) {
    const cleaned = m[0].replace(/[.,;:!?)]+$/, '');
    urlSet.add(cleaned);
  }
  if (extraUrl && extraUrl.trim()) {
    const u = extraUrl.trim();
    urlSet.add(/^https?:\/\//i.test(u) ? u : `https://${u}`);
  }

  const domainSet = new Set<string>();
  for (const u of urlSet) {
    const host = extractHostname(u);
    if (host) domainSet.add(host);
  }
  for (const m of combined.matchAll(BARE_DOMAIN_RE)) {
    const candidate = m[0].toLowerCase();
    // Skip matches that look like file extensions or version numbers
    if (!candidate.endsWith('.js') && !candidate.endsWith('.ts')) {
      domainSet.add(candidate);
    }
  }

  const inferredChain = inferChainFromText(combined, preferredChain);

  const claimsContractDeployed =
    /\b(smart\s*contract|airdrop\s*contract|vault\s*contract|staking\s*contract|treasury\s*contract|deployed\s*contract|verified\s*contract|claim\s*contract|官方合约|空投合约|金库合约|质押合约)\b/i.test(
      combined,
    );

  // Extract keywords for SN6 / SN13 / SN22 cross-checking
  const rawTokens = combined
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/0x[a-fA-F0-9]{40}/g, ' ')
    .split(/[^a-zA-Z0-9\u4e00-\u9fff-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t.toLowerCase()) && !/^\d+$/.test(t));

  const keywordFreq = new Map<string, number>();
  for (const tok of rawTokens) {
    const key = tok.toLowerCase();
    keywordFreq.set(key, (keywordFreq.get(key) ?? 0) + 1);
  }
  const keywords = [...keywordFreq.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, 8)
    .map(([k]) => k);

  const lower = combined.toLowerCase();
  const suspectedBrandTargets = KNOWN_BRANDS.filter((b) => lower.includes(b));

  return {
    evmAddresses: [...evmByLower.values()],
    ss58Addresses: [...ss58Set],
    urls: [...urlSet],
    domains: [...domainSet],
    inferredChain,
    claimsContractDeployed,
    keywords,
    suspectedBrandTargets,
  };
}
