#!/usr/bin/env node
import { runHealthCommand, runVerifyCommand } from './cli.js';
import { startMcpStdioServer } from './mcp.js';

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);

  if (cmd === 'verify') {
    const code = await runVerifyCommand(rest);
    process.exitCode = code;
    return;
  }

  if (cmd === 'health') {
    const code = await runHealthCommand(rest);
    process.exitCode = code;
    return;
  }

  if (cmd === 'mcp') {
    startMcpStdioServer();
    return;
  }

  process.stdout.write(
    [
      'TaoShield CLI — 6-Subnet Bittensor Web3 Verification Desk',
      '',
      'Commands:',
      '  taoshield verify "<text_or_address>" [--image path] [--chain ethereum|bnb] [--json] [--markdown] [--offline]',
      '  taoshield health [--json]',
      '  taoshield mcp          Start stdio Model Context Protocol (MCP) JSON-RPC 2.0 server',
    ].join('\n') + '\n',
  );
}

main().catch((err) => {
  process.stderr.write(`TaoShield fatal error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
});
