import { describe, expect, it } from 'vitest';
import { runVerifyCommand } from '../cli.js';
import { handleMcpRequest, MCP_TOOLS } from '../mcp.js';

describe('@taoshield/cli — CLI & MCP JSON-RPC 2.0 end-to-end', () => {
  it('runs taoshield verify --offline --json and returns structured scam verdict', async () => {
    const outputs: string[] = [];
    const errors: string[] = [];
    const exitCode = await runVerifyCommand(
      [
        'URGENT send 5 TAO to double your coins at https://tao-airdrop-claim.xyz/connect',
        '--offline',
        '--json',
      ],
      {
        stdout: (s) => outputs.push(s),
        stderr: (s) => errors.push(s),
      },
    );

    expect(exitCode).toBe(0);
    expect(errors).toHaveLength(0);
    const parsed = JSON.parse(outputs.join('\n')) as {
      verdict: string;
      riskScore: number;
      subnets: unknown[];
    };
    expect(parsed.verdict).toBe('HIGH_RISK_SCAM');
    expect(parsed.riskScore).toBeGreaterThanOrEqual(70);
    expect(parsed.subnets).toHaveLength(6);
  });

  it('runs taoshield verify --offline --markdown cleanly', async () => {
    const outputs: string[] = [];
    const exitCode = await runVerifyCommand(
      ['Check contract 0xdAC17F958D2ee523a2206206994597C13D831ec7', '--offline', '--markdown'],
      {
        stdout: (s) => outputs.push(s),
        stderr: () => {},
      },
    );
    expect(exitCode).toBe(0);
    expect(outputs.join('\n')).toContain('# TaoShield Multi-Subnet Verification Report');
  });

  it('handles MCP initialize, tools/list, and tools/call (verify_web3_claim)', async () => {
    const init = await handleMcpRequest({ jsonrpc: '2.0', id: 1, method: 'initialize' });
    expect(init?.result).toMatchObject({
      protocolVersion: '2024-11-05',
      serverInfo: { name: 'taoshield-mcp' },
    });

    const list = await handleMcpRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    const tools = (list?.result as { tools: typeof MCP_TOOLS }).tools;
    expect(tools.map((t) => t.name)).toEqual([
      'verify_web3_claim',
      'inspect_contract_sn19',
      'query_numinous_dkg_sn6',
      'list_chutes_pricing_sn64',
    ]);

    const call = await handleMcpRequest({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'verify_web3_claim',
        arguments: {
          text: 'URGENT import your seed phrase to claim 100 TAO at https://tao-airdrop-claim.xyz',
          offline: true,
        },
      },
    });
    expect(call?.error).toBeUndefined();
    const contentText = (call?.result as { content: Array<{ text: string }> }).content[0].text;
    const report = JSON.parse(contentText) as { verdict: string };
    expect(report.verdict).toBe('HIGH_RISK_SCAM');
  });

  it('rejects invalid EVM address in inspect_contract_sn19 with JSON-RPC -32602', async () => {
    const res = await handleMcpRequest({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'inspect_contract_sn19',
        arguments: { address: 'not-an-address' },
      },
    });
    expect(res?.error?.code).toBe(-32602);
  });
});
