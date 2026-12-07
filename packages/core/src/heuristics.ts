import type { ExtractedEntities, HeuristicFinding } from './types.js';

interface PatternRule {
  id: string;
  category: HeuristicFinding['category'];
  severity: HeuristicFinding['severity'];
  scoreDelta: number;
  title: string;
  detail: string;
  regex: RegExp;
}

const LEGITIMATE_OFFICIAL_DOMAINS = new Set([
  'bittensor.com',
  'opentensor.ai',
  'taostats.io',
  'etherscan.io',
  'bscscan.com',
  'ethereum.org',
  'binance.com',
  'coinbase.com',
  'uniswap.org',
  'github.com',
  'x.com',
  'twitter.com',
  'chutes.ai',
  'numinouslabs.io',
  'bitmind.ai',
  'blockmachine.io',
  'desearch.ai',
  'macrocosmos.ai',
]);

const RISKY_TLDS = new Set([
  'xyz',
  'top',
  'vip',
  'click',
  'site',
  'online',
  'club',
  'claim',
  'claims',
  'airdrop',
  'icu',
  'buzz',
  'work',
  'gq',
  'tk',
  'ml',
  'cf',
]);

const PATTERN_RULES: PatternRule[] = [
  {
    id: 'seed-phrase-request',
    category: 'credentials',
    severity: 'critical',
    scoreDelta: 45,
    title: 'Seed phrase / private key solicitation',
    detail:
      'Requests recovery phrase, seed words, mnemonic, or private key — legitimate protocols NEVER ask for these.',
    regex:
      /\b(seed\s*phrase|recovery\s*phrase|secret\s*phrase|mnemonic|12[\s-]*word|24[\s-]*word|private\s*key|import\s*wallet\s*phrase)\b|助记词|私钥/i,
  },
  {
    id: 'send-to-double',
    category: 'yield',
    severity: 'critical',
    scoreDelta: 40,
    title: 'Advance-fee / "send crypto to receive 2x" scam pattern',
    detail:
      'Promises multiplied return after sending TAO/ETH/USDT/BNB to an address — classic giveaway fraud.',
    regex:
      /\b(send\s+\d*\s*(tao|eth|usdt|bnb|btc|sol).{0,40}(receive|get|return|double|2x|3x|5x|10x)|double\s+your\s+(tao|eth|crypto|coins))\b|转入.{0,12}(返还|双倍|翻倍)/i,
  },
  {
    id: 'urgent-countdown',
    category: 'urgency',
    severity: 'high',
    scoreDelta: 18,
    title: 'Artificial urgency / countdown pressure',
    detail:
      'Uses extreme time pressure ("within 30 minutes", "ends in 2 hours", "last chance") to bypass user verification.',
    regex:
      /\b(urgent|act\s*now|last\s*chance|expires?\s*in\s*\d+\s*(min|minute|hour|hr)|within\s*\d+\s*(min|minute|hour)|limited\s*slots?|first\s*\d+\s*(wallets?|users?)|hurry\s*up|final\s*call)\b|限时|倒计时|最后机会|立即领取/i,
  },
  {
    id: 'airdrop-connect-claim',
    category: 'impersonation',
    severity: 'high',
    scoreDelta: 20,
    title: 'Unsolicited airdrop / wallet-connect claim lure',
    detail:
      'Combines airdrop/reward lure with wallet connection or token approval action commonly used by drainer kits.',
    regex:
      /\b(airdrop|bonus\s*pool|reward\s*claim|claim\s*your\s*(free\s*)?(tao|eth|usdt|tokens?|rewards?)|connect\s*(your\s*)?wallet\s*(to|and)\s*claim|snapshot\s*claim)\b|空投领取|连接钱包领取/i,
  },
  {
    id: 'guaranteed-abnormal-yield',
    category: 'yield',
    severity: 'high',
    scoreDelta: 22,
    title: 'Unrealistic / guaranteed APY or profit claim',
    detail:
      'Promises guaranteed daily ROI or triple-digit risk-free returns, a hallmark of Ponzi / rug-pull schemes.',
    regex:
      /\b(guaranteed\s*(profit|return|yield|apy|apr)|risk[\s-]*free\s*(yield|return|profit)|(\d{3,4}|[5-9]\d)%\s*(daily|weekly|apy|apr|roi)|100%\s*safe\s*profit)\b|稳赚不赔|保本高息|日收益/i,
  },
  {
    id: 'dm-support-scam',
    category: 'social_engineering',
    severity: 'high',
    scoreDelta: 20,
    title: 'Direct-message / fake support redirection',
    detail:
      'Directs victims to DM a support handle, Telegram admin, or WhatsApp to "validate" or "unlock" funds.',
    regex:
      /\b(dm\s*(me|us|support|admin)|message\s*our\s*support|telegram\s*support|validate\s*your\s*wallet|synchronize\s*wallet|rectify\s*wallet|wallet\s*dapp\s*sync)\b|私信客服|钱包同步验证/i,
  },
  {
    id: 'fake-official-authority',
    category: 'impersonation',
    severity: 'medium',
    scoreDelta: 14,
    title: 'Unverified "official foundation / emergency migration" claim',
    detail:
      'Invokes official foundation/emergency migration language to coerce hurried token transfers or approvals.',
    regex:
      /\b(official\s*(foundation|announcement|migration|airdrop)|emergency\s*(migration|upgrade|swap)|mandatory\s*(token\s*)?(swap|migration)|security\s*upgrade\s*required)\b|官方紧急迁移|强制升级合约/i,
  },
  {
    id: 'unlimited-approval-lure',
    category: 'contract',
    severity: 'high',
    scoreDelta: 18,
    title: 'Token approval / permit signature coercion',
    detail:
      'Prompts users to sign permit/setApprovalForAll/unlimited allowance transactions.',
    regex:
      /\b(approve\s*unlimited|setApprovalForAll|sign\s*permit|gasless\s*claim\s*signature|confirm\s*signature\s*to\s*unlock)\b/i,
  },
  {
    id: 'impersonated-kol-insider',
    category: 'social_engineering',
    severity: 'medium',
    scoreDelta: 14,
    title: 'Insider leak / KOL guaranteed 100x pump narrative',
    detail:
      'Uses leaked insider alpha or 50x/100x moonshot rhetoric frequently paired with forged screenshots.',
    regex:
      /\b(insider\s*(leak|alpha|tip)|guaranteed\s*(10x|50x|100x)|next\s*100x\s*gem|whale\s*alert\s*secret|screenshot\s*proof\s*of\s*\$\d+)\b|内幕消息|百倍币/i,
  },
  {
    id: 'url-shortener-obfuscation',
    category: 'domain',
    severity: 'medium',
    scoreDelta: 12,
    title: 'URL shortener hides destination domain',
    detail:
      'Obfuscated short links prevent inspecting the destination host before clicking.',
    regex: /\bhttps?:\/\/(bit\.ly|tinyurl\.com|t\.co|rb\.gy|cutt\.ly|is\.gd|shorturl\.at)\//i,
  },
  {
    id: 'fake-audit-badge',
    category: 'contract',
    severity: 'low',
    scoreDelta: 8,
    title: 'Unverifiable "100% CertiK / audited" marketing claim',
    detail:
      'Claims audit clearance without linking to an authentic audit report or verified explorer source.',
    regex: /\b(100%\s*audited|certik\s*approved\s*guaranteed|audit\s*passed\s*zero\s*risk)\b/i,
  },
  {
    id: 'airdrop-tax-fee',
    category: 'yield',
    severity: 'high',
    scoreDelta: 22,
    title: 'Deposit / gas verification fee to unlock funds',
    detail:
      'Requires paying a verification/unlock deposit before withdrawing rewards — classic pig-butchering/advance-fee trap.',
    regex:
      /\b(deposit\s+[\d.]+\s*(eth|bnb|tao|usdt)\s*to\s*(unlock|verify|activate)|pay\s*(a\s*)?(verification|unlock|gas)\s*fee\s*to\s*withdraw)\b|缴纳验证金|解锁费/i,
  },
];

/** Detect mixed Latin + Cyrillic/Greek homoglyphs or Punycode domains */
function detectHomoglyphOrPunycode(text: string, domains: string[]): HeuristicFinding[] {
  const findings: HeuristicFinding[] = [];

  for (const domain of domains) {
    if (domain.includes('xn--')) {
      findings.push({
        id: `punycode-domain-${domain}`,
        category: 'domain',
        severity: 'critical',
        scoreDelta: 30,
        title: 'Punycode / IDN homograph domain detected',
        detail: `Domain "${domain}" uses internationalized Punycode (xn--), frequently abused to spoof trusted Web3 brands.`,
        matchedText: domain,
      });
    }
  }

  // Check for Cyrillic characters mixed inside Latin words (visual lookalike spoofing)
  const hasLatin = /[A-Za-z]/.test(text);
  const hasCyrillicOrGreek = /[\u0400-\u04FF\u0370-\u03FF]/.test(text);
  if (hasLatin && hasCyrillicOrGreek) {
    findings.push({
      id: 'mixed-script-homoglyph',
      category: 'domain',
      severity: 'high',
      scoreDelta: 24,
      title: 'Mixed-script homoglyph spoofing detected',
      detail:
        'Text mixes Latin characters with Cyrillic/Greek lookalike glyphs, a known visual phishing evasion technique.',
    });
  }

  return findings;
}

/** Detect brand typosquatting & lookalike phishing domains */
function detectLookalikeDomains(domains: string[]): HeuristicFinding[] {
  const findings: HeuristicFinding[] = [];
  const targetBrands = [
    'bittensor',
    'opentensor',
    'taostats',
    'tao',
    'uniswap',
    'metamask',
    'binance',
    'coinbase',
    'ethereum',
    'ledger',
    'phantom',
    'chutes',
  ];

  for (const domain of domains) {
    const clean = domain.replace(/^www\./, '');
    if (LEGITIMATE_OFFICIAL_DOMAINS.has(clean)) continue;
    // Also allow subdomains of legitimate domains
    const isSubdomainOfOfficial = [...LEGITIMATE_OFFICIAL_DOMAINS].some((official) =>
      clean.endsWith(`.${official}`),
    );
    if (isSubdomainOfOfficial) continue;

    const parts = clean.split('.');
    const tld = parts[parts.length - 1] ?? '';

    const matchedBrand = targetBrands.find((brand) => {
      if (brand === 'tao') {
        return /(^|[-.])tao([-._]|claim|airdrop|drop|reward|stake|vault|bridge|official|bonus)/i.test(
          clean,
        );
      }
      return clean.includes(brand);
    });

    if (matchedBrand) {
      const highRiskKeyword =
        /(claim|airdrop|reward|bonus|verify|sync|support|official|migration|connect|drop|stake|vault)/i.test(
          clean,
        );
      findings.push({
        id: `brand-spoof-domain-${clean}`,
        category: 'domain',
        severity: highRiskKeyword ? 'critical' : 'high',
        scoreDelta: highRiskKeyword ? 34 : 22,
        title: `Suspected brand-spoofing domain (${clean})`,
        detail: `Domain "${clean}" references "${matchedBrand}" outside known official infrastructure${
          highRiskKeyword ? ' and combines phishing lure keywords' : ''
        }.`,
        matchedText: clean,
      });
    } else if (RISKY_TLDS.has(tld)) {
      findings.push({
        id: `risky-tld-${clean}`,
        category: 'domain',
        severity: 'medium',
        scoreDelta: 12,
        title: `High-abuse TLD domain (.${tld})`,
        detail: `Domain "${clean}" uses a .${tld} TLD disproportionately associated with disposable Web3 phishing kits.`,
        matchedText: clean,
      });
    }
  }

  return findings;
}

/** Detect suspicious address anomalies (e.g. zero/burn/dead vanity address passed off as active contract) */
function detectAddressAnomalies(entities: ExtractedEntities): HeuristicFinding[] {
  const findings: HeuristicFinding[] = [];
  for (const addr of entities.evmAddresses) {
    const lower = addr.toLowerCase();
    if (
      lower === '0x0000000000000000000000000000000000000000' ||
      lower === '0x000000000000000000000000000000000000dead'
    ) {
      findings.push({
        id: `burn-address-${lower.slice(0, 10)}`,
        category: 'contract',
        severity: 'high',
        scoreDelta: 20,
        title: 'Zero / burn address cited in claim',
        detail: `Address ${addr} is a null/burn address; funds sent here are permanently unrecoverable.`,
        matchedText: addr,
      });
    }
  }
  return findings;
}

export function runAntiScamHeuristics(
  text: string,
  entities: ExtractedEntities,
): HeuristicFinding[] {
  const findings: HeuristicFinding[] = [];

  for (const rule of PATTERN_RULES) {
    const match = text.match(rule.regex);
    if (match) {
      findings.push({
        id: rule.id,
        category: rule.category,
        severity: rule.severity,
        scoreDelta: rule.scoreDelta,
        title: rule.title,
        detail: rule.detail,
        matchedText: match[0],
      });
    }
  }

  findings.push(...detectHomoglyphOrPunycode(text, entities.domains));
  findings.push(...detectLookalikeDomains(entities.domains));
  findings.push(...detectAddressAnomalies(entities));

  return findings;
}
