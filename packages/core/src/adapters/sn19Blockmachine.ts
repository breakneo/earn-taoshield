import type {
  BittensorChainStatus,
  ContractInspectionResult,
  EvmChain,
  ExtractedEntities,
  SubnetEvidenceItem,
  SubnetResult,
  VerifyClaimOptions,
} from '../types.js';

export const SN19_ENDPOINTS = {
  ethereum: 'https://rpc-eth.blockmachine.io',
  bnb: 'https://rpc-bnb.blockmachine.io',
  bittensor: 'https://rpc.blockmachine.io',
} as const;

const PUBLIC_RPC_FALLBACKS: Record<EvmChain, string> = {
  ethereum: 'https://ethereum-rpc.publicnode.com',
  bnb: 'https://bsc-rpc.publicnode.com',
};

interface JsonRpcResponse<T = unknown> {
  jsonrpc: string;
  id: number;
  result?: T;
  error?: { code: number; message: string };
}

async function jsonRpcCall<T>(
  url: string,
  method: string,
  params: unknown[],
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<T> {
  const res = await fetchFn(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  const data = (await res.json()) as JsonRpcResponse<T>;
  if (data.error) {
    throw new Error(`RPC error ${data.error.code}: ${data.error.message}`);
  }
  if (data.result === undefined) {
    throw new Error(`Missing RPC result for ${method}`);
  }
  return data.result;
}

function formatWeiToNative(hexWei: string): string {
  try {
    const wei = BigInt(hexWei);
    const whole = wei / 10n ** 18n;
    const frac = ((wei % 10n ** 18n) * 10000n) / 10n ** 18n;
    return `${whole.toString()}.${frac.toString().padStart(4, '0')}`;
  } catch {
    return '0.0000';
  }
}

function analyzeBytecode(hexCode: string): { byteSize: number; flags: string[] } {
  const clean = hexCode.startsWith('0x') ? hexCode.slice(2).toLowerCase() : hexCode.toLowerCase();
  const byteSize = Math.floor(clean.length / 2);
  const flags: string[] = [];

  if (byteSize === 0) {
    flags.push('EOA / Empty Bytecode (0 bytes)');
    return { byteSize, flags };
  }

  if (byteSize < 120) {
    flags.push(`Ultra-short bytecode (${byteSize} bytes — minimal proxy or stub)`);
  }

  // EIP-1167 minimal proxy pattern (363d3d373d3d3d363d73...)
  if (clean.includes('363d3d373d3d3d363d73')) {
    flags.push('EIP-1167 Minimal Proxy Clone detected');
  }
  // EIP-1967 implementation storage slot hash
  if (clean.includes('360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc')) {
    flags.push('Upgradeable Proxy (EIP-1967 slot present)');
  }
  // SELFDESTRUCT opcode check (conservative heuristic: check bytecode contains f4 delegatecall / ff selfdestruct indicators)
  if (clean.includes('f43d82803e903d91602b57fd5bf3')) {
    flags.push('DELEGATECALL Proxy forwarder');
  }

  if (flags.length === 0) {
    flags.push(`Verified non-empty EVM bytecode (${byteSize.toLocaleString()} bytes)`);
  }

  return { byteSize, flags };
}

function resolveSn19Url(chain: 'ethereum' | 'bnb' | 'bittensor', proxyBaseUrl?: string): string {
  if (proxyBaseUrl) {
    const trimmed = proxyBaseUrl.replace(/\/+$/, '');
    return `${trimmed}/sn19/${chain}`;
  }
  return SN19_ENDPOINTS[chain];
}

export async function inspectContractWithSn19(
  address: string,
  chain: EvmChain,
  claimsContractDeployed: boolean,
  options: VerifyClaimOptions = {},
): Promise<ContractInspectionResult> {
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 9000;
  const primaryUrl = resolveSn19Url(chain, options.proxyBaseUrl);

  let activeUrl = primaryUrl;
  let source: ContractInspectionResult['source'] = 'SN19 DIRECT';

  const runRpcBatch = async (url: string) => {
    const [blockHex, codeHex, balanceHex, nonceHex] = await Promise.all([
      jsonRpcCall<string>(url, 'eth_blockNumber', [], fetchFn, timeoutMs),
      jsonRpcCall<string>(url, 'eth_getCode', [address, 'latest'], fetchFn, timeoutMs),
      jsonRpcCall<string>(url, 'eth_getBalance', [address, 'latest'], fetchFn, timeoutMs),
      jsonRpcCall<string>(url, 'eth_getTransactionCount', [address, 'latest'], fetchFn, timeoutMs),
    ]);
    return { blockHex, codeHex, balanceHex, nonceHex };
  };

  let batch: { blockHex: string; codeHex: string; balanceHex: string; nonceHex: string };
  try {
    batch = await runRpcBatch(primaryUrl);
  } catch {
    activeUrl = PUBLIC_RPC_FALLBACKS[chain];
    source = 'PUBLIC RPC FALLBACK';
    batch = await runRpcBatch(activeUrl);
  }

  const blockNumber = Number.parseInt(batch.blockHex, 16);
  const txCount = Number.parseInt(batch.nonceHex, 16);
  const { byteSize, flags } = analyzeBytecode(batch.codeHex);
  const isContract = byteSize > 0;
  const balanceNative = formatWeiToNative(batch.balanceHex);
  const nativeSymbol = chain === 'bnb' ? 'BNB' : 'ETH';

  const contradictsClaim = claimsContractDeployed && !isContract;
  let summary: string;
  if (contradictsClaim) {
    summary = `CONTRADICTION: Claim cites a deployed smart contract, but ${address} on ${chain.toUpperCase()} has 0 bytes of bytecode (EOA / uninitialized address).`;
  } else if (isContract) {
    summary = `Confirmed deployed contract on ${chain.toUpperCase()} (${byteSize.toLocaleString()} bytes bytecode, block #${blockNumber.toLocaleString()}, ${balanceNative} ${nativeSymbol}).`;
  } else {
    summary = `Address ${address} is an EOA (not a smart contract) on ${chain.toUpperCase()} with ${balanceNative} ${nativeSymbol} and ${txCount} outbound txs.`;
  }

  return {
    address,
    chain,
    rpcEndpoint: activeUrl,
    source,
    blockNumber: Number.isFinite(blockNumber) ? blockNumber : null,
    isContract,
    bytecodeSizeBytes: byteSize,
    balanceWei: batch.balanceHex,
    balanceNative,
    txCount: Number.isFinite(txCount) ? txCount : 0,
    bytecodeFlags: flags,
    contradictsClaim,
    summary,
  };
}

export async function runSn19Blockmachine(
  entities: ExtractedEntities,
  options: VerifyClaimOptions = {},
): Promise<
  SubnetResult<{
    inspections: ContractInspectionResult[];
    bittensorChain?: BittensorChainStatus;
    latestBlockNumber?: number;
  }>
> {
  const started = Date.now();
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 9000;
  const chain = entities.inferredChain;
  const primaryEndpoint = resolveSn19Url(chain, options.proxyBaseUrl);

  if (options.offlineOnly) {
    return {
      id: 'sn19',
      netuid: 19,
      name: 'Blockmachine',
      role: 'Decentralized Multi-Chain RPC & Bytecode Verification',
      mode: 'FALLBACK · LOCAL',
      ok: true,
      latencyMs: Date.now() - started,
      endpoint: primaryEndpoint,
      riskContribution: 0,
      confidence: 0.4,
      summary: 'Offline mode enabled — skipped live SN19 RPC calls.',
      evidence: [
        {
          label: 'Detected EVM Addresses',
          value: entities.evmAddresses.length > 0 ? entities.evmAddresses.join(', ') : 'None',
        },
      ],
    };
  }

  try {
    const taoRpcUrl = resolveSn19Url('bittensor', options.proxyBaseUrl);
    const taoHealthPromise = jsonRpcCall<{
      peers: number;
      isSyncing: boolean;
      shouldHavePeers: boolean;
    }>(taoRpcUrl, 'system_health', [], fetchFn, timeoutMs)
      .then((res): BittensorChainStatus => ({ rpcEndpoint: taoRpcUrl, ...res }))
      .catch(() => undefined);

    const inspections: ContractInspectionResult[] = [];
    const seenAddresses = new Set<string>();
    const addressesToCheck: string[] = [];
    for (const addr of entities.evmAddresses) {
      const normalized = addr.toLowerCase();
      if (seenAddresses.has(normalized)) continue;
      seenAddresses.add(normalized);
      addressesToCheck.push(addr);
      if (addressesToCheck.length >= 2) break;
    }

    if (addressesToCheck.length > 0) {
      for (const addr of addressesToCheck) {
        const res = await inspectContractWithSn19(
          addr,
          chain,
          entities.claimsContractDeployed,
          options,
        );
        inspections.push(res);
      }
    }

    const [taoHealth, fallbackBlockHex] = await Promise.all([
      taoHealthPromise,
      addressesToCheck.length === 0
        ? jsonRpcCall<string>(primaryEndpoint, 'eth_blockNumber', [], fetchFn, timeoutMs).catch(
            () => null,
          )
        : Promise.resolve(null),
    ]);

    const latestBlockNumber =
      inspections[0]?.blockNumber ??
      (fallbackBlockHex ? Number.parseInt(fallbackBlockHex, 16) : undefined);

    const usedFallbackRpc = inspections.some((i) => i.source === 'PUBLIC RPC FALLBACK');
    const mode = usedFallbackRpc ? 'FALLBACK · PUBLIC RPC' : 'LIVE · KEYLESS';

    let riskContribution = 0;
    const evidence: SubnetEvidenceItem[] = [];

    for (const insp of inspections) {
      const explorerBase =
        insp.chain === 'bnb' ? 'https://bscscan.com/address/' : 'https://etherscan.io/address/';
      evidence.push({
        label: `Address (${insp.chain.toUpperCase()})`,
        value: `${insp.address.slice(0, 10)}...${insp.address.slice(-6)} · ${
          insp.isContract
            ? `Contract (${insp.bytecodeSizeBytes.toLocaleString()} B)`
            : 'EOA (0 B bytecode)'
        }`,
        tone: insp.contradictsClaim ? 'danger' : insp.isContract ? 'positive' : 'warning',
        link: `${explorerBase}${insp.address}`,
      });
      evidence.push({
        label: 'Balance / Nonce',
        value: `${insp.balanceNative} ${insp.chain === 'bnb' ? 'BNB' : 'ETH'} · ${insp.txCount} txs`,
        tone: 'neutral',
      });
      evidence.push({
        label: 'Bytecode Scan',
        value: insp.bytecodeFlags.join('; '),
        tone: insp.contradictsClaim ? 'danger' : insp.isContract ? 'positive' : 'warning',
      });

      if (insp.contradictsClaim) {
        riskContribution += 38;
      } else if (insp.isContract && insp.bytecodeSizeBytes >= 500) {
        riskContribution -= 15;
      } else if (insp.isContract && insp.bytecodeSizeBytes < 120) {
        riskContribution += 14;
      } else if (!insp.isContract && insp.txCount === 0 && insp.balanceNative === '0.0000') {
        riskContribution += 16;
      }
    }

    if (latestBlockNumber) {
      evidence.push({
        label: `${chain.toUpperCase()} Live Block`,
        value: `#${latestBlockNumber.toLocaleString()} (${usedFallbackRpc ? 'Public RPC Fallback' : 'SN19 Blockmachine'})`,
        tone: 'positive',
      });
    }

    if (taoHealth) {
      evidence.push({
        label: 'Bittensor Mainnet (SN19)',
        value: `${taoHealth.peers} peers · ${taoHealth.isSyncing ? 'Syncing' : 'Synced'}`,
        tone: 'positive',
      });
    }

    if (entities.ss58Addresses.length > 0) {
      evidence.push({
        label: 'Bittensor SS58 Detected',
        value: entities.ss58Addresses[0],
        tone: 'neutral',
        link: `https://taostats.io/account/${entities.ss58Addresses[0]}`,
      });
    }

    const uniqueSummaries = [...new Set(inspections.map((i) => i.summary))];
    const summary =
      uniqueSummaries.length > 0
        ? uniqueSummaries.join(' ')
        : `No EVM address in claim; SN19 RPC verified live (${chain.toUpperCase()} block #${
            latestBlockNumber?.toLocaleString() ?? 'N/A'
          }${taoHealth ? `, Bittensor ${taoHealth.peers} peers` : ''}).`;

    return {
      id: 'sn19',
      netuid: 19,
      name: 'Blockmachine',
      role: 'Decentralized Multi-Chain RPC & Bytecode Verification',
      mode,
      ok: true,
      latencyMs: Date.now() - started,
      endpoint: inspections[0]?.rpcEndpoint ?? primaryEndpoint,
      riskContribution,
      confidence: inspections.length > 0 ? 0.95 : 0.75,
      summary,
      evidence,
      raw: {
        inspections,
        bittensorChain: taoHealth,
        latestBlockNumber,
      },
    };
  } catch (err) {
    return {
      id: 'sn19',
      netuid: 19,
      name: 'Blockmachine',
      role: 'Decentralized Multi-Chain RPC & Bytecode Verification',
      mode: 'OFFLINE · ERROR',
      ok: false,
      latencyMs: Date.now() - started,
      endpoint: primaryEndpoint,
      riskContribution: 0,
      confidence: 0,
      summary: `SN19 RPC unavailable: ${err instanceof Error ? err.message : String(err)}`,
      evidence: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
