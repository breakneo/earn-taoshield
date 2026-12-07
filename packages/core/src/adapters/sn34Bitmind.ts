import { analyzeImageForensics, encodeBytesToBase64, resolveImageBytes } from '../imageForensics.js';
import type {
  ImageForensicsResult,
  ImageInput,
  SubnetEvidenceItem,
  SubnetMode,
  SubnetResult,
  VerifyClaimOptions,
} from '../types.js';

export const SN34_BASE_URL = 'https://api.bitmind.ai';

function resolveSn34Url(path: string, proxyBaseUrl?: string): string {
  if (proxyBaseUrl) {
    return `${proxyBaseUrl.replace(/\/+$/, '')}/sn34${path}`;
  }
  return `${SN34_BASE_URL}${path}`;
}

export async function runSn34Bitmind(
  image: ImageInput | undefined,
  options: VerifyClaimOptions = {},
): Promise<{
  subnet: SubnetResult<{
    health?: Record<string, unknown>;
    apiDetection?: Record<string, unknown>;
    forensics?: ImageForensicsResult;
  }>;
  forensics?: ImageForensicsResult;
}> {
  const started = Date.now();
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 9000;
  const healthUrl = resolveSn34Url('/health', options.proxyBaseUrl);
  const detectUrl = resolveSn34Url('/v1/detect/image', options.proxyBaseUrl);

  const forensics = image ? analyzeImageForensics(image) : undefined;
  const apiKey = options.apiKeys?.bitmindApiKey?.trim();

  if (options.offlineOnly) {
    const riskContribution = forensics
      ? forensics.aiMarkersFound.length > 0
        ? 36
        : forensics.suspicionScore >= 20
          ? 8
          : 0
      : 0;
    return {
      forensics,
      subnet: {
        id: 'sn34',
        netuid: 34,
        name: 'BitMind (GAS)',
        role: 'Decentralized Deepfake & AIGC Image Authentication',
        mode: 'FALLBACK · LOCAL',
        ok: true,
        latencyMs: Date.now() - started,
        endpoint: healthUrl,
        riskContribution,
        confidence: forensics ? 0.75 : 0.4,
        summary: forensics
          ? forensics.aiMarkersFound.length > 0
            ? `Local forensic scan detected AI generator signatures: ${forensics.aiMarkersFound.join(', ')}.`
            : `Local image forensic scan complete (${forensics.format}, ${forensics.byteLength} bytes).`
          : 'Offline mode — no image attached.',
        evidence: forensics
          ? [
              {
                label: 'Image Format',
                value: `${forensics.format} (${forensics.width ?? '?'}x${forensics.height ?? '?'}, ${forensics.byteLength.toLocaleString()} B)`,
              },
              {
                label: 'AI Signatures',
                value:
                  forensics.aiMarkersFound.length > 0
                    ? forensics.aiMarkersFound.join(', ')
                    : 'None detected in metadata',
                tone: forensics.aiMarkersFound.length > 0 ? 'danger' : 'positive',
              },
            ]
          : [],
        raw: { forensics },
      },
    };
  }

  let healthData: Record<string, unknown> | undefined;
  let healthOk = false;
  try {
    const hRes = await fetchFn(healthUrl, { signal: AbortSignal.timeout(timeoutMs) });
    if (hRes.ok) {
      healthOk = true;
      healthData = (await hRes.json()) as Record<string, unknown>;
    }
  } catch {
    healthOk = false;
  }

  const evidence: SubnetEvidenceItem[] = [
    {
      label: 'SN34 Gateway Health',
      value: healthOk
        ? `Healthy (${String(healthData?.region ?? 'live')} · v${String(healthData?.version ?? '1.0')})`
        : 'Unreachable (using local forensics)',
      tone: healthOk ? 'positive' : 'warning',
    },
  ];

  // If both image and BITMIND_API_KEY exist, invoke real SN34 /v1/detect/image endpoint
  if (image && apiKey) {
    try {
      const bytes = resolveImageBytes(image);
      const dataUrl =
        image.dataUrl ??
        (bytes
          ? `data:${image.mimeType ?? 'image/png'};base64,${encodeBytesToBase64(bytes)}`
          : undefined);
      const res = await fetchFn(detectUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ image: dataUrl }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (res.ok) {
        const json = (await res.json()) as Record<string, unknown>;
        const aiProbRaw =
          typeof json.confidence === 'number'
            ? json.confidence
            : typeof json.ai_probability === 'number'
              ? json.ai_probability
              : typeof json.isAI === 'boolean'
                ? json.isAI
                  ? 0.9
                  : 0.1
                : 0.5;
        const aiPct = Math.round(aiProbRaw <= 1 ? aiProbRaw * 100 : aiProbRaw);
        const riskContribution =
          aiPct >= 70 ? 38 : aiPct >= 45 ? 16 : forensics && forensics.aiMarkersFound.length > 0 ? 32 : -5;

        evidence.push({
          label: 'SN34 Live Inference',
          value: `AI-generated probability: ${aiPct}%`,
          tone: aiPct >= 70 ? 'danger' : aiPct >= 45 ? 'warning' : 'positive',
        });
        if (forensics) {
          evidence.push({
            label: 'Local Metadata Forensics',
            value:
              forensics.aiMarkersFound.length > 0
                ? `Found: ${forensics.aiMarkersFound.join(', ')}`
                : `${forensics.format} · Entropy ${forensics.shannonEntropy}`,
            tone: forensics.aiMarkersFound.length > 0 ? 'danger' : 'neutral',
          });
        }

        return {
          forensics,
          subnet: {
            id: 'sn34',
            netuid: 34,
            name: 'BitMind (GAS)',
            role: 'Decentralized Deepfake & AIGC Image Authentication',
            mode: 'LIVE · API KEY',
            ok: true,
            latencyMs: Date.now() - started,
            endpoint: detectUrl,
            riskContribution,
            confidence: 0.94,
            summary: `SN34 BitMind real-time inference scored ${aiPct}% AI-synthetic probability${
              forensics?.aiMarkersFound.length
                ? ` (corroborated by ${forensics.aiMarkersFound.join(', ')} metadata)`
                : ''
            }.`,
            evidence,
            raw: { health: healthData, apiDetection: json, forensics },
          },
        };
      }
    } catch {
      // Fall through cleanly to honest local forensics + health status
    }
  }

  // No API key or no image attached
  let mode: SubnetMode;
  let riskContribution = 0;
  let summary: string;

  if (forensics) {
    mode = 'FALLBACK · LOCAL';
    if (forensics.aiMarkersFound.length > 0) {
      riskContribution = 36;
      summary = `SN34 gateway ${healthOk ? 'online' : 'unreachable'} (no API key configured). Local deterministic forensics flagged AI generator metadata: ${forensics.aiMarkersFound.join(', ')} (score ${forensics.suspicionScore}/100).`;
    } else {
      riskContribution = forensics.suspicionScore >= 20 ? 6 : 0;
      summary = `SN34 gateway ${healthOk ? 'online' : 'unreachable'} (BYOK key optional). Local forensic scan on ${forensics.format} (${forensics.byteLength.toLocaleString()} B) found no explicit AI generator tags; EXIF ${forensics.hasExif ? 'present' : 'stripped'}.`;
    }

    evidence.push({
      label: 'Local Forensic Scan',
      value: `${forensics.format} ${forensics.width ?? '?'}×${forensics.height ?? '?'} · Entropy ${forensics.shannonEntropy}`,
      tone: 'neutral',
    });
    evidence.push({
      label: 'AI Generator Signatures',
      value:
        forensics.aiMarkersFound.length > 0
          ? forensics.aiMarkersFound.join(', ')
          : 'None detected in headers/chunks',
      tone: forensics.aiMarkersFound.length > 0 ? 'danger' : 'positive',
    });
    if (forensics.metadataSnippets.length > 0) {
      evidence.push({
        label: 'Extracted Metadata',
        value: forensics.metadataSnippets[0].slice(0, 96),
        tone: forensics.aiMarkersFound.length > 0 ? 'danger' : 'neutral',
      });
    }
  } else {
    mode = healthOk ? 'LIVE · KEYLESS' : 'OFFLINE · ERROR';
    summary = healthOk
      ? 'SN34 BitMind gateway verified healthy; attach any announcement or KOL screenshot to run deepfake & metadata forensics.'
      : 'SN34 BitMind health check unreachable; no image attached.';
    evidence.push({
      label: 'Attached Image',
      value: 'None (upload or select Case 3 to run deepfake & EXIF/C2PA forensics)',
      tone: 'neutral',
    });
  }

  return {
    forensics,
    subnet: {
      id: 'sn34',
      netuid: 34,
      name: 'BitMind (GAS)',
      role: 'Decentralized Deepfake & AIGC Image Authentication',
      mode,
      ok: healthOk || Boolean(forensics),
      latencyMs: Date.now() - started,
      endpoint: healthUrl,
      riskContribution,
      confidence: forensics ? 0.78 : 0.5,
      summary,
      evidence,
      raw: { health: healthData, forensics },
    },
  };
}
