import type {
  ExtractedEntities,
  SubnetEvidenceItem,
  SubnetResult,
  VerifyClaimOptions,
} from '../types.js';

export const SN13_BASE_URL = 'https://constellation.api.cloud.macrocosmos.ai';

function resolveSn13Url(path: string, proxyBaseUrl?: string): string {
  if (proxyBaseUrl) {
    return `${proxyBaseUrl.replace(/\/+$/, '')}/sn13${path}`;
  }
  return `${SN13_BASE_URL}${path}`;
}

interface SocialHit {
  source: string;
  title: string;
  url?: string;
  scamSignal: boolean;
}

const SCAM_TALK_RE =
  /\b(scam|phishing|drainer|rug\s*pull|fake\s*airdrop|honeypot|fraud|stolen|compromised|malicious)\b/i;

export async function runSn13DataUniverse(
  entities: ExtractedEntities,
  options: VerifyClaimOptions = {},
): Promise<
  SubnetResult<{
    query: string;
    hits: SocialHit[];
    scamWarningCount: number;
  }>
> {
  const started = Date.now();
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 8500;
  const apiKey = options.apiKeys?.macrocosmosApiKey?.trim();

  const primaryQuery =
    entities.domains[0] ??
    entities.evmAddresses[0] ??
    entities.suspectedBrandTargets[0] ??
    entities.keywords.slice(0, 2).join(' ') ??
    'bittensor';

  const endpoint = resolveSn13Url('/sn13.v1.Sn13Service/OnDemandData', options.proxyBaseUrl);

  if (options.offlineOnly) {
    return {
      id: 'sn13',
      netuid: 13,
      name: 'Data Universe (Macrocosmos)',
      role: 'Decentralized X & Reddit Social Provenance & Scam Mentions',
      mode: 'FALLBACK · LOCAL',
      ok: true,
      latencyMs: Date.now() - started,
      endpoint,
      riskContribution: 0,
      confidence: 0.3,
      summary: 'Offline mode enabled — skipped SN13 Data Universe social provenance lookup.',
      evidence: [{ label: 'Target Query', value: primaryQuery }],
    };
  }

  // 1. Live Macrocosmos SN13 API when MACROCOSMOS_API_KEY is supplied
  if (apiKey) {
    try {
      const res = await fetchFn(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          source: 'X',
          keywords: [primaryQuery],
          limit: 10,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (res.ok) {
        const json = (await res.json()) as { data?: Array<Record<string, unknown>> };
        const rows = Array.isArray(json.data) ? json.data : [];
        const hits: SocialHit[] = rows.slice(0, 6).map((item) => {
          const text = String(item.text ?? item.content ?? item.title ?? '');
          return {
            source: 'SN13 Macrocosmos',
            title: text.slice(0, 120),
            url: typeof item.uri === 'string' ? item.uri : undefined,
            scamSignal: SCAM_TALK_RE.test(text),
          };
        });
        const scamWarningCount = hits.filter((h) => h.scamSignal).length;
        const riskContribution = scamWarningCount >= 2 ? 22 : scamWarningCount === 1 ? 10 : 0;

        const evidence: SubnetEvidenceItem[] = [
          { label: 'SN13 Query', value: primaryQuery, tone: 'neutral' },
          {
            label: 'Indexed Social Posts',
            value: `${rows.length} posts returned via Macrocosmos SN13`,
            tone: scamWarningCount > 0 ? 'danger' : 'positive',
          },
          {
            label: 'Scam Warning Density',
            value: `${scamWarningCount} posts contain scam/phishing warnings`,
            tone: scamWarningCount > 0 ? 'danger' : 'neutral',
          },
        ];

        return {
          id: 'sn13',
          netuid: 13,
          name: 'Data Universe (Macrocosmos)',
          role: 'Decentralized X & Reddit Social Provenance & Scam Mentions',
          mode: 'LIVE · API KEY',
          ok: true,
          latencyMs: Date.now() - started,
          endpoint,
          riskContribution,
          confidence: 0.9,
          summary: `Live SN13 Data Universe queried "${primaryQuery}": ${rows.length} posts inspected, ${scamWarningCount} scam-warning signal(s).`,
          evidence,
          raw: { query: primaryQuery, hits, scamWarningCount },
        };
      }
    } catch {
      // Fall through cleanly to honest public read-only fallback
    }
  }

  // 2. Honest keyless fallback: read-only public social/advisory endpoints (Reddit JSON + GitHub Advisories)
  const hits: SocialHit[] = [];
  const usedSources: string[] = [];

  try {
    const redditUrl = `https://www.reddit.com/search.json?q=${encodeURIComponent(
      `${primaryQuery} scam OR phishing OR crypto`,
    )}&limit=5&sort=relevance`;
    const rRes = await fetchFn(redditUrl, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(Math.min(timeoutMs, 5500)),
    });
    if (rRes.ok) {
      usedSources.push('Reddit Public JSON');
      const rJson = (await rRes.json()) as {
        data?: { children?: Array<{ data?: { title?: string; permalink?: string } }> };
      };
      for (const child of rJson.data?.children ?? []) {
        const title = child.data?.title ?? '';
        if (!title) continue;
        hits.push({
          source: 'Reddit',
          title: title.slice(0, 120),
          url: child.data?.permalink ? `https://www.reddit.com${child.data.permalink}` : undefined,
          scamSignal: SCAM_TALK_RE.test(title),
        });
      }
    }
  } catch {
    // Browser CORS or Reddit rate limit — try CORS-friendly GitHub Security Advisories
  }

  if (hits.length === 0) {
    try {
      const ghUrl = `https://api.github.com/search/issues?q=${encodeURIComponent(
        `${primaryQuery} phishing OR scam`,
      )}&per_page=4`;
      const gRes = await fetchFn(ghUrl, {
        headers: { Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(Math.min(timeoutMs, 5500)),
      });
      if (gRes.ok) {
        usedSources.push('GitHub Public Issues');
        const gJson = (await gRes.json()) as {
          items?: Array<{ title?: string; html_url?: string }>;
        };
        for (const item of gJson.items ?? []) {
          if (!item.title) continue;
          hits.push({
            source: 'GitHub',
            title: item.title.slice(0, 120),
            url: item.html_url,
            scamSignal: SCAM_TALK_RE.test(item.title),
          });
        }
      }
    } catch {
      // Both public sources unavailable
    }
  }

  const scamWarningCount = hits.filter((h) => h.scamSignal).length;
  const riskContribution =
    scamWarningCount >= 2 && entities.domains.length > 0 ? 12 : scamWarningCount >= 1 ? 4 : 0;

  const evidence: SubnetEvidenceItem[] = [
    {
      label: 'Adapter Status',
      value: 'SN13 BYOK key not set — transparent read-only public signal fallback',
      tone: 'warning',
    },
    {
      label: 'Fallback Query',
      value: `"${primaryQuery}" via ${usedSources.length > 0 ? usedSources.join(' + ') : 'No public feed reachable'}`,
      tone: 'neutral',
    },
    {
      label: 'Public Signal Hits',
      value:
        hits.length > 0
          ? `${hits.length} thread(s) (${scamWarningCount} mention scam/phishing)`
          : '0 matching public threads found',
      tone: scamWarningCount > 0 ? 'warning' : 'neutral',
      link: hits[0]?.url,
    },
  ];

  return {
    id: 'sn13',
    netuid: 13,
    name: 'Data Universe (Macrocosmos)',
    role: 'Decentralized X & Reddit Social Provenance & Scam Mentions',
    mode: 'FALLBACK · PUBLIC SIGNAL',
    ok: true,
    latencyMs: Date.now() - started,
    endpoint,
    riskContribution,
    confidence: usedSources.length > 0 ? 0.55 : 0.35,
    summary:
      usedSources.length > 0
        ? `SN13 BYOK not configured; fallback ${usedSources.join('/')} scan for "${primaryQuery}" returned ${hits.length} thread(s) (${scamWarningCount} scam/phishing warnings).`
        : `SN13 BYOK not configured and public fallback feeds were rate-limited; add a Macrocosmos API key in BYOK drawer for direct X/Reddit SN13 miner queries.`,
    evidence,
    raw: { query: primaryQuery, hits, scamWarningCount },
  };
}
