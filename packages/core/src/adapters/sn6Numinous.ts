import type {
  ExtractedEntities,
  SubnetEvidenceItem,
  SubnetResult,
  VerifyClaimOptions,
} from '../types.js';

export const SN6_BASE_URL = 'https://api.numinouslabs.io';

interface NuminousRound {
  id: string;
  published_at: string;
  deadline_at: string;
  status: string;
  questions?: number | null;
  forecasts?: number | null;
  miners?: number | null;
  statements_right?: number | null;
  statements_wrong?: number | null;
}

interface NuminousBoard {
  validator_uid?: number;
  spec_version?: number;
  scored_at?: string;
  miners?: Array<{
    rank: number;
    uid: number;
    score: number;
    events_called?: number;
    forecasts?: number;
  }>;
}

interface NuminousCallEvent {
  event: {
    id: string;
    description: string;
    reported_at: string;
  };
  calls?: Array<{
    miner_uid: number;
    round_id: string;
  }>;
}

interface NuminousDeepResearch {
  found: boolean;
  matched_via?: string;
  report?: string | null;
  storyline_name?: string | null;
  topic?: string | null;
  run_date?: string | null;
}

function resolveSn6Url(path: string, proxyBaseUrl?: string): string {
  if (proxyBaseUrl) {
    return `${proxyBaseUrl.replace(/\/+$/, '')}/sn6${path}`;
  }
  return `${SN6_BASE_URL}${path}`;
}

export async function runSn6Numinous(
  text: string,
  entities: ExtractedEntities,
  options: VerifyClaimOptions = {},
): Promise<
  SubnetResult<{
    roundsCount: number;
    activeRoundId?: string;
    activeRoundQuestions?: number | null;
    activeMinersCount: number;
    matchedEvents: Array<{ id: string; description: string; callsCount: number }>;
    deepResearchFound: boolean;
  }>
> {
  const started = Date.now();
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 9000;
  const endpoint = resolveSn6Url('/api/v3/dkg/rounds', options.proxyBaseUrl);

  if (options.offlineOnly) {
    return {
      id: 'sn6',
      netuid: 6,
      name: 'Numinous',
      role: 'Decentralized Knowledge Graph (DKG) & Miner Forecasting Consensus',
      mode: 'FALLBACK · LOCAL',
      ok: true,
      latencyMs: Date.now() - started,
      endpoint,
      riskContribution: 0,
      confidence: 0.3,
      summary: 'Offline mode enabled — skipped live SN6 Numinous DKG queries.',
      evidence: [],
    };
  }

  const queryKeywords = entities.keywords.slice(0, 4);
  const researchQuery = encodeURIComponent(
    queryKeywords.length > 0 ? queryKeywords.join(' ') : text.slice(0, 80),
  );

  try {
    const [roundsRes, boardRes, callsRes, deepResearchRes] = await Promise.all([
      fetchFn(resolveSn6Url('/api/v3/dkg/rounds', options.proxyBaseUrl), {
        signal: AbortSignal.timeout(timeoutMs),
      }),
      fetchFn(resolveSn6Url('/api/v3/dkg/board', options.proxyBaseUrl), {
        signal: AbortSignal.timeout(timeoutMs),
      }),
      fetchFn(resolveSn6Url('/api/v3/dkg/calls', options.proxyBaseUrl), {
        signal: AbortSignal.timeout(timeoutMs),
      }),
      fetchFn(
        resolveSn6Url(`/api/v1/deep-research/?question=${researchQuery}`, options.proxyBaseUrl),
        { signal: AbortSignal.timeout(timeoutMs) },
      ).catch(() => null),
    ]);

    if (!roundsRes.ok) {
      throw new Error(`SN6 rounds HTTP ${roundsRes.status}`);
    }

    const roundsJson = (await roundsRes.json()) as { rounds?: NuminousRound[] };
    const rounds = roundsJson.rounds ?? [];
    const boardJson = boardRes.ok ? ((await boardRes.json()) as NuminousBoard) : undefined;
    const callsJson = callsRes.ok
      ? ((await callsRes.json()) as { events?: NuminousCallEvent[] })
      : undefined;
    const deepResearchJson =
      deepResearchRes && deepResearchRes.ok
        ? ((await deepResearchRes.json()) as NuminousDeepResearch)
        : undefined;

    const activeRound = rounds[0];
    const judgedRound = rounds.find((r) => (r.miners ?? 0) > 0) ?? rounds[1];
    const activeMinersCount =
      boardJson?.miners?.length ?? judgedRound?.miners ?? 0;

    // Cross-match keywords against recent DKG verified events
    const searchTerms = [
      ...entities.keywords,
      ...entities.suspectedBrandTargets,
    ].map((t) => t.toLowerCase());

    const events = callsJson?.events ?? [];
    const matchedEvents = events
      .filter((ev) => {
        const desc = ev.event?.description?.toLowerCase() ?? '';
        return searchTerms.some((term) => term.length >= 4 && desc.includes(term));
      })
      .map((ev) => ({
        id: ev.event.id,
        description: ev.event.description,
        callsCount: ev.calls?.length ?? 0,
      }));

    const deepResearchFound = Boolean(deepResearchJson?.found && deepResearchJson.report);

    const evidence: SubnetEvidenceItem[] = [
      {
        label: 'Active DKG Round',
        value: activeRound
          ? `${activeRound.id.slice(0, 8)}… (${activeRound.status}, ${activeRound.questions ?? 0} questions)`
          : `${rounds.length} rounds indexed`,
        tone: 'positive',
      },
      {
        label: 'Forecasting Miners',
        value: `${activeMinersCount} active miners (${judgedRound?.forecasts ?? 0} latest round forecasts)`,
        tone: 'neutral',
      },
      {
        label: 'DKG Event Cross-Match',
        value:
          matchedEvents.length > 0
            ? `${matchedEvents.length} related DKG event(s): "${matchedEvents[0].description.slice(0, 72)}…"`
            : `0 matching DKG events across ${events.length} recent verified events (honest non-match)`,
        tone: matchedEvents.length > 0 ? 'warning' : 'neutral',
      },
    ];

    if (deepResearchFound && deepResearchJson?.storyline_name) {
      evidence.push({
        label: 'SN6 Deep Research',
        value: `Matched storyline: ${deepResearchJson.storyline_name}`,
        tone: 'positive',
      });
    } else {
      evidence.push({
        label: 'SN6 Deep Research',
        value: 'No direct storyline match for query keywords',
        tone: 'neutral',
      });
    }

    const summary =
      matchedEvents.length > 0
        ? `Live SN6 DKG (${rounds.length} rounds, ${activeMinersCount} miners) found ${matchedEvents.length} related real-world event(s) for cross-checking: "${matchedEvents[0].description}".`
        : `Live SN6 DKG queried (${rounds.length} rounds, ${activeMinersCount} miners, round ${
            activeRound?.id.slice(0, 8) ?? 'N/A'
          }). No matching forecasting event found for this claim — uncorroborated by DKG consensus.`;

    return {
      id: 'sn6',
      netuid: 6,
      name: 'Numinous',
      role: 'Decentralized Knowledge Graph (DKG) & Miner Forecasting Consensus',
      mode: 'LIVE · KEYLESS',
      ok: true,
      latencyMs: Date.now() - started,
      endpoint,
      // Neutral unless matched; unverified claims stay transparent without fabricating risk
      riskContribution: matchedEvents.length > 0 ? 4 : 0,
      confidence: 0.85,
      summary,
      evidence,
      raw: {
        roundsCount: rounds.length,
        activeRoundId: activeRound?.id,
        activeRoundQuestions: activeRound?.questions,
        activeMinersCount,
        matchedEvents,
        deepResearchFound,
      },
    };
  } catch (err) {
    return {
      id: 'sn6',
      netuid: 6,
      name: 'Numinous',
      role: 'Decentralized Knowledge Graph (DKG) & Miner Forecasting Consensus',
      mode: 'OFFLINE · ERROR',
      ok: false,
      latencyMs: Date.now() - started,
      endpoint,
      riskContribution: 0,
      confidence: 0,
      summary: `SN6 Numinous query failed: ${err instanceof Error ? err.message : String(err)}`,
      evidence: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
