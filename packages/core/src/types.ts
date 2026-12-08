export type SubnetId = 'sn19' | 'sn6' | 'sn64' | 'sn28' | 'sn13' | 'sn22';

export type SubnetMode =
  | 'LIVE · KEYLESS'
  | 'LIVE · API KEY'
  | 'FALLBACK · LOCAL'
  | 'FALLBACK · PUBLIC RPC'
  | 'FALLBACK · PUBLIC SIGNAL'
  | 'OFFLINE · ERROR';

export type RiskLevel = 'VERIFIED_SAFE' | 'CAUTION_UNVERIFIED' | 'HIGH_RISK_SCAM';

export type EvmChain = 'ethereum' | 'bnb';

export interface ImageInput {
  /** Base64 Data URL (e.g. data:image/png;base64,...) or raw bytes */
  dataUrl?: string;
  bytes?: Uint8Array;
  fileName?: string;
  mimeType?: string;
}

export interface VerifyClaimInput {
  /** Freeform announcement text, tweet, URL, 0x address, or SS58 address */
  text: string;
  /** Optional explicit URL */
  url?: string;
  /** Optional explicit EVM or SS58 address */
  address?: string;
  /** Optional screenshot/image for local binary & EXIF/C2PA media forensics */
  image?: ImageInput;
}

export interface ApiKeysConfig {
  saygmApiKey?: string;
  chutesApiKey?: string;
  macrocosmosApiKey?: string;
  desearchApiKey?: string;
}

export interface VerifyClaimOptions {
  apiKeys?: ApiKeysConfig;
  /** Optional CORS proxy base URL (e.g. '/api/proxy' or Cloudflare Worker URL) */
  proxyBaseUrl?: string;
  /** Preferred EVM chain when inspecting addresses */
  preferredChain?: EvmChain;
  /** Per-request network timeout in milliseconds (default 9000) */
  timeoutMs?: number;
  /** Optional custom fetch implementation for testing */
  fetchFn?: typeof fetch;
  /** Skip external network calls when running purely deterministic unit tests */
  offlineOnly?: boolean;
}

export interface ExtractedEntities {
  evmAddresses: string[];
  ss58Addresses: string[];
  urls: string[];
  domains: string[];
  inferredChain: EvmChain;
  claimsContractDeployed: boolean;
  keywords: string[];
  suspectedBrandTargets: string[];
}

export interface HeuristicFinding {
  id: string;
  category:
    | 'urgency'
    | 'impersonation'
    | 'credentials'
    | 'domain'
    | 'yield'
    | 'contract'
    | 'social_engineering';
  severity: 'low' | 'medium' | 'high' | 'critical';
  scoreDelta: number;
  title: string;
  detail: string;
  matchedText?: string;
}

export interface ContractInspectionResult {
  address: string;
  chain: EvmChain;
  rpcEndpoint: string;
  source: 'SN19 DIRECT' | 'PUBLIC RPC FALLBACK';
  blockNumber: number | null;
  isContract: boolean;
  bytecodeSizeBytes: number;
  balanceWei: string;
  balanceNative: string;
  txCount: number;
  bytecodeFlags: string[];
  contradictsClaim: boolean;
  summary: string;
}

export interface BittensorChainStatus {
  rpcEndpoint: string;
  peers: number;
  isSyncing: boolean;
  shouldHavePeers: boolean;
}

export interface ImageForensicsResult {
  format: 'PNG' | 'JPEG' | 'WEBP' | 'UNKNOWN';
  byteLength: number;
  width?: number;
  height?: number;
  aiMarkersFound: string[];
  metadataSnippets: string[];
  hasExif: boolean;
  hasC2pa: boolean;
  shannonEntropy: number;
  suspicionScore: number;
  verdict: 'LIKELY_AI_GENERATED' | 'SUSPICIOUS_METADATA' | 'NO_AI_MARKERS_DETECTED';
}

export interface SubnetEvidenceItem {
  label: string;
  value: string;
  tone?: 'neutral' | 'positive' | 'warning' | 'danger';
  link?: string;
}

export interface SubnetResult<TData = Record<string, unknown>> {
  id: SubnetId;
  netuid: number;
  name: string;
  role: string;
  mode: SubnetMode;
  ok: boolean;
  latencyMs: number;
  endpoint: string;
  /** Positive values increase scam risk; negative values indicate verified benign evidence */
  riskContribution: number;
  confidence: number;
  summary: string;
  evidence: SubnetEvidenceItem[];
  raw?: TData;
  error?: string;
}

export interface ChutesModelPricing {
  id: string;
  inputUsdPer1M: number;
  outputUsdPer1M: number;
  inputTaoPer1M?: number;
  outputTaoPer1M?: number;
  confidentialCompute: boolean;
  contextLength?: number;
  chuteId?: string;
}

export interface SaygmModelInfo {
  id: string;
  ownedBy?: string;
  gatewayProvider?: string;
  confidential: boolean;
  available: boolean;
  supportsChatCompletions: boolean;
  inputUsdPer1M: number;
  outputUsdPer1M: number;
}

export interface SaygmCostBenchmark {
  source: 'SN28 LIVE PRICING' | 'ESTIMATED FALLBACK';
  totalModels: number;
  confidentialModelsCount: number;
  chatCompatibleCount: number;
  featuredModelId: string;
  featuredInputUsdPer1M: number;
  featuredOutputUsdPer1M: number;
  blendedUsdPer1M: number;
  savingsVsGpt4oPct: number;
}

export interface CostComparisonSummary {
  source: 'SN64 LIVE PRICING' | 'ESTIMATED FALLBACK';
  totalPublicModels: number;
  teeModelsCount: number;
  featuredModel: ChutesModelPricing;
  allFeaturedModels: ChutesModelPricing[];
  /** Blended cost per 1M tokens (70% input + 30% output) */
  chutesBlendedUsdPer1M: number;
  gpt4oBlendedUsdPer1M: number;
  claudeSonnetBlendedUsdPer1M: number;
  savingsVsGpt4oPct: number;
  savingsVsClaudePct: number;
  estimatedCostPer10kVerificationsUsd: {
    chutesSn64: number;
    openAiGpt4o: number;
    claudeSonnet: number;
  };
  saygmBenchmark?: SaygmCostBenchmark;
}

export interface VerificationReport {
  id: string;
  timestamp: string;
  input: {
    text: string;
    url?: string;
    address?: string;
    hasImage: boolean;
    imageFileName?: string;
  };
  entities: ExtractedEntities;
  verdict: RiskLevel;
  riskScore: number;
  headline: string;
  summary: string;
  totalLatencyMs: number;
  liveSubnetsCount: number;
  totalSubnetsCount: number;
  heuristics: HeuristicFinding[];
  imageForensics?: ImageForensicsResult;
  subnets: SubnetResult[];
  costComparison: CostComparisonSummary;
}

export interface SubnetHealthStatus {
  id: SubnetId;
  netuid: number;
  name: string;
  ok: boolean;
  latencyMs: number;
  mode: SubnetMode;
  detail: string;
}

export interface DemoPreset {
  id: string;
  badge: string;
  title: string;
  titleZh: string;
  subtitle: string;
  subtitleZh: string;
  expectedVerdict: RiskLevel;
  text: string;
  includeSyntheticAiImage?: boolean;
}
