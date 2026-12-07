# TaoShield

**Multi-Subnet Web3 Anti-Scam, On-Chain Contract & Deepfake Verification Desk — Powered by 6 Orthogonal Bittensor Subnets**

[![CI](https://github.com/breakneo/earn-taoshield/actions/workflows/ci.yml/badge.svg)](https://github.com/breakneo/earn-taoshield/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/breakneo/earn-taoshield/actions/workflows/pages.yml/badge.svg)](https://breakneo.github.io/earn-taoshield/)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](./LICENSE)

- **Live Web Desk (Zero-Login, Keyless Ready)**: [https://breakneo.github.io/earn-taoshield/](https://breakneo.github.io/earn-taoshield/)
- **Hackathon Track**: 2026 Bittensor Global Hackathon — **Track 3: Build with Bittensor Subnets**
- **Distribution**: Pure Web Verification Desk (`apps/web`) · Developer CLI (`packages/cli`) · Standard stdio MCP Server for AI Agents (`taoshield mcp`) · Optional Cloudflare Worker Edge Proxy (`cloudflare-worker/`)

> **中文简介**：TaoShield 是面向 Web3 用户、DAO 与自主 AI Agent 的多子网反诈与合约/截图核查台，原生并行编排 **6 个功能正交的真实 Bittensor 子网**（SN19 / SN6 / SN34 / SN13 / SN64 / SN22），零 Key 即可实时核验 EVM 合约字节码、DKG 群体预测共识、图像 EXIF/C2PA/AI 生成签名与 SN64 去中心化 TEE 成本优势，并提供标准 `stdio MCP Server` 供 Claude / Cursor / Antigravity 一键调用。

---

## Architecture

```mermaid
flowchart TB
    Input["Web3 Claim Input<br/>(Tweet / Airdrop Text / 0x & SS58 Address / URL / Screenshot)"]
    Engine["@taoshield/core Parallel Orchestrator<br/>Entity Extractor · 15+ Anti-Scam Heuristics · Binary Image Forensics"]

    SN19["SN19 Blockmachine<br/>Keyless Multi-Chain RPC<br/>ETH · BNB · Bittensor"]
    SN6["SN6 Numinous<br/>Keyless DKG Rounds<br/>& 256-Miner Consensus"]
    SN34["SN34 BitMind GAS<br/>Deepfake / AIGC Detection<br/>+ Local EXIF/C2PA Scan"]
    SN13["SN13 Data Universe<br/>Macrocosmos X/Reddit<br/>Scam Provenance"]
    SN64["SN64 Chutes TEE<br/>Live /v1/models Pricing<br/>& Open-Source LLM Synthesis"]
    SN22["SN22 Desearch<br/>6th Orthogonal Subnet<br/>Live Web & X Fact-Check"]

    Verdict["Transparent Verdict Report<br/>VERIFIED_SAFE / CAUTION_UNVERIFIED / HIGH_RISK_SCAM<br/>0-100 Score · Clickable Evidence · Live Cost Comparison · JSON/MD Export"]

    Surfaces["Delivery Surfaces<br/>Web Desk (GitHub Pages) · CLI (taoshield verify) · MCP Server (taoshield mcp)"]

    Input --> Engine
    Engine --> SN19 & SN6 & SN34 & SN13 & SN64 & SN22
    SN19 & SN6 & SN34 & SN13 & SN64 & SN22 --> Verdict
    Verdict --> Surfaces
```

---

## 6 Orthogonal Bittensor Subnets Integrated

Every adapter calls real Bittensor subnet HTTP endpoints, records exact round-trip latency (`ms`), and **honestly labels** its execution mode (`LIVE · KEYLESS`, `LIVE · API KEY`, `FALLBACK · LOCAL`, `FALLBACK · PUBLIC RPC`, or `FALLBACK · PUBLIC SIGNAL`) — zero mocked subnet responses.

| NetUID | Subnet | Orthogonal Capability | Real Endpoint(s) | Default Keyless Behavior | Optional BYOK Upgrade |
|---:|---|---|---|---|---|
| **SN19** | **Blockmachine** | Multi-chain RPC & EVM bytecode contradiction audit | `https://rpc-eth.blockmachine.io`<br/>`https://rpc-bnb.blockmachine.io`<br/>`https://rpc.blockmachine.io` | **LIVE · KEYLESS** (`eth_blockNumber`, `eth_getCode`, `eth_getBalance`, `eth_getTransactionCount`, `system_health`) | Optional Cloudflare Worker proxy |
| **SN6** | **Numinous** | Decentralized Knowledge Graph (DKG) & miner forecasting consensus | `https://api.numinouslabs.io/api/v3/dkg/rounds`<br/>`/api/v3/dkg/board` · `/api/v3/dkg/calls`<br/>`/api/v1/deep-research/` | **LIVE · KEYLESS** (active rounds, 256-miner leaderboard, event cross-match) | — |
| **SN34** | **BitMind (GAS)** | Deepfake / AIGC screenshot authentication | `https://api.bitmind.ai/health`<br/>`https://api.bitmind.ai/v1/detect/image` | Live `/health` check + deterministic binary PNG/JPEG EXIF, C2PA & AI generator metadata forensics | `BITMIND_API_KEY` (100 free/mo) unlocks live GPU deepfake inference |
| **SN13** | **Data Universe (Macrocosmos)** | X & Reddit social scam provenance & warning density | `https://constellation.api.cloud.macrocosmos.ai` | Honest `FALLBACK · PUBLIC SIGNAL` read-only lookup (Reddit JSON / GitHub public issues) | `MACROCOSMOS_API_KEY` unlocks direct SN13 miner queries |
| **SN64** | **Chutes** | Decentralized TEE open-source LLM reasoning & live cost benchmark | `https://llm.chutes.ai/v1/models`<br/>`https://llm.chutes.ai/v1/chat/completions` | **LIVE · KEYLESS** `/v1/models` real-time USD/TAO pricing vs GPT-4o & Claude + 15+ phishing heuristics | `CHUTES_API_KEY` unlocks live TEE LLM synthesis |
| **SN22** | **Desearch** *(Bonus 6th)* | Live web & X primary-source rumor debunking | `https://api.desearch.ai/health`<br/>`https://api.desearch.ai/desearch/ai/search` | **LIVE · KEYLESS** `/health` verification | `DESEARCH_API_KEY` unlocks live X & web debunking |

---

## Quick Start

### 1. Live Web Desk (Zero Setup)
Open **[https://breakneo.github.io/earn-taoshield/](https://breakneo.github.io/earn-taoshield/)** and click any of the **4 Live One-Click Test Cases**:
1. **Fake Urgent TAO Airdrop + EOA Impersonation** — SN19 proves the cited "airdrop smart contract" has `0 bytes` of bytecode while anti-scam heuristics flag urgency + brand-spoofing domain (`HIGH_RISK_SCAM`).
2. **Verified Ethereum Mainnet Contract (USDT)** — SN19 confirms live mainnet deployed bytecode (`VERIFIED_SAFE`).
3. **AI-Forged KOL Screenshot + Phishing URL** — auto-loads a standards-compliant PNG containing embedded `ComfyUI / Flux.1-dev / C2PA` metadata chunks to demonstrate SN34 / local image forensics (`HIGH_RISK_SCAM`).
4. **Geopolitical / Macro Rumor Cross-Check** — queries live SN6 Numinous active DKG rounds & miner consensus (`CAUTION_UNVERIFIED`).

### 2. Local Development & Verification
```bash
git clone https://github.com/breakneo/earn-taoshield.git
cd earn-taoshield
pnpm install
pnpm build
pnpm test          # Offline deterministic unit + CLI + MCP protocol tests
pnpm test:live     # Live network integration smoke tests against SN19/SN6/SN34/SN64/SN22
pnpm dev           # Start local Web UI on http://localhost:5173
```

### 3. Developer CLI
```bash
# Live multi-subnet verification directly from Node (no CORS, zero key required)
pnpm verify "URGENT claim 250 TAO via contract 0x1111111111111111111111111111111111111111 at https://tao-airdrop-claim.xyz"

# Inspect real Ethereum USDT contract & export JSON
pnpm verify "Check USDT 0xdAC17F958D2ee523a2206206994597C13D831ec7" --json

# Check attached screenshot with SN34 / local metadata forensics
pnpm verify "Insider 100x leak" --image ./screenshot.png --markdown
```

### 4. MCP Server for AI Agents (Claude Desktop / Cursor / Antigravity)
TaoShield ships a zero-dependency standard **stdio JSON-RPC 2.0 MCP Server** exposing 4 tools:
- `verify_web3_claim`
- `inspect_contract_sn19`
- `query_numinous_dkg_sn6`
- `list_chutes_pricing_sn64`

```json
{
  "mcpServers": {
    "taoshield": {
      "command": "node",
      "args": ["/path/to/earn-taoshield/packages/cli/dist/index.js", "mcp"],
      "env": {
        "CHUTES_API_KEY": "",
        "BITMIND_API_KEY": "",
        "MACROCOSMOS_API_KEY": "",
        "DESEARCH_API_KEY": ""
      }
    }
  }
}
```

---

## Judging Criteria Alignment (Track 3 — 110 Points)

| Criterion | Weight | How TaoShield Delivers |
|---|---:|---|
| **Multi-Subnet Bonus** | **+10** | **6 orthogonal Bittensor subnets** (SN19 RPC, SN6 DKG, SN34 Deepfake, SN13 Social, SN64 TEE LLM, SN22 Web Search) working in concert |
| **Product Relevance & Utility** | 20% | Solves the #1 everyday Web3 loss vector (airdrop drainers, fake contracts, forged KOL screenshots) for retail users, DAOs, and autonomous agents |
| **Effective Use of Bittensor Subnets** | 20% | Every subnet handles a genuinely distinct verification modality—not redundant wrappers—with live latency, NetUID badges, and raw verifiable proofs |
| **Creativity** | 15% | Unifies on-chain bytecode contradiction detection, DKG consensus, image forensics, and a native AI-Agent MCP server in a single verification desk |
| **Technical Execution & Reliability** | 15% | Strict TypeScript monorepo, graceful fallbacks, honest `LIVE`/`FALLBACK` telemetry, Vitest unit + live smoke tests, CI/CD, and GitHub Pages |
| **UX** | 10% | Minimal dark-glass terminal aesthetic, zero-login keyless experience, 4 one-click live test cases, EN/中文 toggle, collapsible BYOK drawer, JSON/MD export |
| **Competitive Advantage** | 10% | Live SN64 Chutes `/v1/models` pricing dashboard proves **90%+ inference cost reduction** vs centralized OpenAI GPT-4o / Claude Sonnet, with TEE confidentiality |
| **GTM & Commercialization** | 10% | Clear three-tier wedge: Free keyless web/CLI/MCP for community adoption → Wallet/Telegram/Discord Bot API ($0.002/check) → DAO/Exchange Enterprise SLA with BYOK or hosted Bittensor subnet routing |

---

## HackQuest Project Description Draft (≤ 300 chars)

> **286 characters**:
> `TaoShield is a Web3 anti-scam, on-chain contract, and deepfake verification desk powered by 6 orthogonal Bittensor subnets (SN19, SN6, SN34, SN13, SN64, SN22). Zero-key live web app, CLI, and MCP server for AI agents—cutting verification inference costs by 90%+ via SN64 Chutes TEE.`

---

## License
MIT License — see [LICENSE](./LICENSE).
