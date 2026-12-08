import readline from 'node:readline';
import {
  buildCostComparison,
  extractEntities,
  fetchChutesLiveModels,
  inspectContractWithSn19,
  runSn6Numinous,
  verifyClaim,
} from '@taoshield/core';
import { readEnvApiKeys } from './cli.js';

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

export const MCP_TOOLS = [
  {
    name: 'verify_web3_claim',
    description:
      'Run full 6-subnet Bittensor Web3 anti-scam, contract bytecode, DKG consensus, dual-network LLM pricing, local media forensics, and phishing verification (SN19, SN6, SN64, SN28, SN13, SN22).',
    inputSchema: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'Announcement text, tweet, URL, or contract address to verify.',
        },
        url: { type: 'string', description: 'Optional explicit URL to audit.' },
        address: { type: 'string', description: 'Optional EVM (0x...) or Bittensor SS58 address.' },
        chain: {
          type: 'string',
          enum: ['ethereum', 'bnb'],
          description: 'Preferred EVM chain for SN19 contract inspection.',
        },
        offline: {
          type: 'boolean',
          description: 'Skip external network calls (deterministic local audit only).',
        },
      },
      required: ['text'],
    },
  },
  {
    name: 'inspect_contract_sn19',
    description:
      'Query Bittensor SN19 Blockmachine decentralized multi-chain RPC to inspect bytecode size, EOA vs contract status, balance, nonce, and proxy indicators.',
    inputSchema: {
      type: 'object',
      properties: {
        address: { type: 'string', description: '0x EVM contract or wallet address.' },
        chain: { type: 'string', enum: ['ethereum', 'bnb'], default: 'ethereum' },
        claimsContractDeployed: {
          type: 'boolean',
          description: 'Whether the claim asserts this address is a deployed smart contract.',
        },
      },
      required: ['address'],
    },
  },
  {
    name: 'query_numinous_dkg_sn6',
    description:
      'Query Bittensor SN6 Numinous Decentralized Knowledge Graph (DKG) active forecasting rounds, miner consensus board, and verified events.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Keywords or rumor text to cross-check against SN6 DKG events.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'list_chutes_pricing_sn64',
    description:
      'Fetch live Bittensor SN64 Chutes decentralized TEE/open-source model catalog & dynamic cost comparison vs OpenAI GPT-4o and Claude Sonnet.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
] as const;

export async function handleMcpRequest(req: JsonRpcRequest): Promise<JsonRpcResponse | null> {
  const id = req.id ?? null;

  // Notifications have no id and expect no response
  if (req.method === 'notifications/initialized' || req.method.startsWith('notifications/')) {
    return null;
  }

  try {
    if (req.method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: {
            name: 'taoshield-mcp',
            version: '0.1.0',
          },
        },
      };
    }

    if (req.method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }

    if (req.method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: { tools: MCP_TOOLS },
      };
    }

    if (req.method === 'tools/call') {
      const params = req.params ?? {};
      const toolName = String(params.name ?? '');
      const args = (params.arguments ?? {}) as Record<string, unknown>;
      const apiKeys = readEnvApiKeys();

      if (toolName === 'verify_web3_claim') {
        const text = String(args.text ?? '').trim();
        if (!text) {
          return {
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: 'Missing required argument: text' },
          };
        }
        const report = await verifyClaim(
          {
            text,
            url: typeof args.url === 'string' ? args.url : undefined,
            address: typeof args.address === 'string' ? args.address : undefined,
          },
          {
            apiKeys,
            preferredChain: args.chain === 'bnb' ? 'bnb' : 'ethereum',
            offlineOnly: Boolean(args.offline),
          },
        );
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(report, null, 2) }],
          },
        };
      }

      if (toolName === 'inspect_contract_sn19') {
        const address = String(args.address ?? '').trim();
        if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
          return {
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: 'Invalid 0x EVM address' },
          };
        }
        const chain = args.chain === 'bnb' ? 'bnb' : 'ethereum';
        const res = await inspectContractWithSn19(
          address,
          chain,
          Boolean(args.claimsContractDeployed),
        );
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(res, null, 2) }],
          },
        };
      }

      if (toolName === 'query_numinous_dkg_sn6') {
        const query = String(args.query ?? '').trim();
        const entities = extractEntities(query);
        const res = await runSn6Numinous(query, entities);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(res, null, 2) }],
          },
        };
      }

      if (toolName === 'list_chutes_pricing_sn64') {
        const fetched = await fetchChutesLiveModels();
        const comparison = buildCostComparison(
          fetched.models,
          fetched.ok && fetched.models.length > 0 ? 'SN64 LIVE PRICING' : 'ESTIMATED FALLBACK',
        );
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(comparison, null, 2) }],
          },
        };
      }

      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown MCP tool: ${toolName}` },
      };
    }

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${req.method}` },
    };
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id,
      error: {
        code: -32000,
        message: err instanceof Error ? err.message : String(err),
      },
    };
  }
}

export function startMcpStdioServer(): void {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed) as JsonRpcRequest;
      const resp = await handleMcpRequest(req);
      if (resp) {
        process.stdout.write(`${JSON.stringify(resp)}\n`);
      }
    } catch (err) {
      const errResp: JsonRpcResponse = {
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32700,
          message: `Parse error: ${err instanceof Error ? err.message : String(err)}`,
        },
      };
      process.stdout.write(`${JSON.stringify(errResp)}\n`);
    }
  });
}
