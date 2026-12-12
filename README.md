# TaoShield

**Multi-Subnet Web3 Anti-Scam, On-Chain Contract & Media Forensics Verification Desk — Powered by 6 Active Orthogonal Bittensor Subnets**

[![Live Web Desk](https://img.shields.io/badge/Live_Web_Desk-taoshield.breakneo.cv-0f3d99?style=flat-square)](https://taoshield.breakneo.cv)
[![Demo Video](https://img.shields.io/badge/Demo-YouTube_2m42s-dc2626?style=flat-square)](https://youtu.be/nKqbXx_fkcU)
[![CI](https://github.com/breakneo/earn-taoshield/actions/workflows/ci.yml/badge.svg)](https://github.com/breakneo/earn-taoshield/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald?style=flat-square)](./LICENSE)

> **Zero-Login, Keyless Live Web Desk**: [https://taoshield.breakneo.cv](https://taoshield.breakneo.cv) · **Video Walkthrough (1080p, 2m42s)**: [youtu.be/nKqbXx_fkcU](https://youtu.be/nKqbXx_fkcU)  
> **Delivery Surfaces**: Pure Web Verification Desk (`apps/web`) · Developer CLI (`packages/cli`) · Zero-Dependency 4-Tool stdio MCP Server (`taoshield mcp`) · Optional Cloudflare Worker Edge Proxy (`cloudflare-worker/`)

**TaoShield** orchestrates **6 live, orthogonal Bittensor subnets** (**SN19 / SN6 / SN64 / SN28 / SN13 / SN22**) in parallel alongside a zero-dependency **Local Media Forensics Engine** (PNG/JPEG binary headers, EXIF, C2PA, and ComfyUI/Flux/SD/DALL-E metadata signatures) to verify suspicious Web3 claims, smart contracts, URLs, and KOL screenshots — cutting verification inference costs by **90%–98%** vs centralized LLM APIs.

---

## Architecture

```mermaid
flowchart TB
    Input["Web3 Claim Input<br/>(Tweet / Airdrop Text / 0x & SS58 Address / URL / Screenshot)"]
    Engine["@taoshield/core Parallel Orchestrator<br/>Entity Extractor · 15+ Anti-Scam Heuristics · Local Media Forensics (EXIF/C2PA/AI)"]

    SN19["SN19 Blockmachine<br/>Keyless Multi-Chain RPC<br/>ETH · BNB · Bittensor"]
    SN6["SN6 Numinous<br/>Keyless DKG Rounds<br/>& 256-Miner Consensus"]
    SN64["SN64 Chutes TEE<br/>Live /v1/models Pricing<br/>& Open-Source LLM Synthesis"]
    SN28["SN28 SayGM Multi-Model<br/>Keyless 68+ Model Mesh<br/>& 2nd-Opinion Verifier"]
    SN13["SN13 Data Universe<br/>Macrocosmos X/Reddit<br/>Scam Provenance"]
    SN22["SN22 Desearch<br/>6th Orthogonal Subnet<br/>Live Web & X Fact-Check"]

    Verdict["Transparent Verdict Report<br/>VERIFIED_SAFE / CAUTION_UNVERIFIED / HIGH_RISK_SCAM<br/>0-100 Score · Clickable Evidence · Dual-Subnet Cost Benchmark · JSON/MD Export"]

    Surfaces["Delivery Surfaces<br/>Web Desk (taoshield.breakneo.cv) · CLI (taoshield verify) · MCP Server (taoshield mcp)"]

    Input --> Engine
    Engine --> SN19 & SN6 & SN64 & SN28 & SN13 & SN22
    SN19 & SN6 & SN64 & SN28 & SN13 & SN22 --> Verdict
    Verdict --> Surfaces
```

---

## 6 Active Orthogonal Bittensor Subnets Integrated

Every adapter calls real Bittensor subnet HTTP endpoints, records exact round-trip latency (`ms`), and **honestly labels** its execution mode (`LIVE · KEYLESS`, `LIVE · API KEY`, `FALLBACK · LOCAL`, `FALLBACK · PUBLIC RPC`, or `FALLBACK · PUBLIC SIGNAL`) — zero mocked subnet responses.

| NetUID | Subnet | Orthogonal Capability | Real Endpoint(s) | Default Keyless Behavior | Optional BYOK Upgrade |
|---:|---|---|---|---|---|
| **SN19** | **Blockmachine** | Multi-chain RPC & EVM bytecode contradiction audit | `https://rpc-eth.blockmachine.io`<br/>`https://rpc-bnb.blockmachine.io`<br/>`https://rpc.blockmachine.io` | **LIVE · KEYLESS** (`eth_blockNumber`, `eth_getCode`, `eth_getBalance`, `eth_getTransactionCount`, `system_health`) | Optional Cloudflare Worker proxy |
| **SN6** | **Numinous** | Decentralized Knowledge Graph (DKG) & miner forecasting consensus | `https://api.numinouslabs.io/api/v3/dkg/rounds`<br/>`/api/v3/dkg/board` · `/api/v3/dkg/calls`<br/>`/api/v1/deep-research/` | **LIVE · KEYLESS** (active rounds, 256-miner leaderboard, event cross-match) | — |
| **SN64** | **Chutes** | Decentralized TEE open-source LLM reasoning & live cost benchmark | `https://llm.chutes.ai/v1/models`<br/>`https://llm.chutes.ai/v1/chat/completions` | **LIVE · KEYLESS** `/v1/models` real-time USD/TAO pricing vs GPT-4o & Claude + 15+ phishing heuristics | `CHUTES_API_KEY` unlocks live TEE LLM synthesis |
| **SN28** | **SayGM** | Independent multi-model 2nd-opinion verifier & decentralized pricing cross-check | `https://api.saygm.com/v1/models`<br/>`https://api.saygm.com/v1/chat/completions` | **LIVE · KEYLESS** `/v1/models` (68+ live routes, 12 confidential TEE models, cross-validates SN64 economics) | `SAYGM_API_KEY` unlocks independent 2nd-opinion LLM audit |
| **SN13** | **Data Universe (Macrocosmos)** | X & Reddit social scam provenance & warning density | `https://constellation.api.cloud.macrocosmos.ai` | Honest `FALLBACK · PUBLIC SIGNAL` read-only lookup (Reddit JSON / GitHub public issues) | `MACROCOSMOS_API_KEY` unlocks direct SN13 miner queries |
| **SN22** | **Desearch** *(6th Subnet)* | Live web & X primary-source rumor debunking | `https://api.desearch.ai/health`<br/>`https://api.desearch.ai/desearch/ai/search` | **LIVE · KEYLESS** `/health` verification | `DESEARCH_API_KEY` unlocks live X & web debunking |

---

## Quick Start

### 1. Live Web Desk (Zero Setup)
Open **[https://taoshield.breakneo.cv](https://taoshield.breakneo.cv)** and click any of the **4 Live One-Click Test Cases**:
1. **Fake Urgent TAO Airdrop + EOA Impersonation** — SN19 proves the cited "airdrop smart contract" has `0 bytes` of bytecode while anti-scam heuristics flag urgency + brand-spoofing domain (`HIGH_RISK_SCAM`).
2. **Verified Ethereum Mainnet Contract (USDT)** — SN19 confirms live mainnet deployed bytecode (`VERIFIED_SAFE`).
3. **AI-Forged KOL Screenshot + Phishing URL** — auto-loads a PNG containing embedded `ComfyUI / Flux.1-dev / C2PA` metadata chunks to demonstrate zero-dependency **Local Media Forensics** + domain spoofing detection (`HIGH_RISK_SCAM`).
4. **Geopolitical / Macro Rumor Cross-Check** — queries live SN6 Numinous active DKG rounds & miner consensus (`CAUTION_UNVERIFIED`).

### 2. Local Development & Verification (`pnpm test` 14/14 · `pnpm test:live` 5/5)
```bash
git clone https://github.com/breakneo/earn-taoshield.git
cd earn-taoshield
pnpm install && pnpm build
pnpm test          # Offline deterministic unit + CLI + MCP protocol tests
pnpm test:live     # Live network smoke tests against SN19/SN6/SN64/SN28/SN22
pnpm dev           # Local Web UI on http://localhost:5173
```

### 3. Developer CLI & 4-Tool stdio MCP Server
```bash
# Live multi-subnet CLI check (zero key required)
pnpm verify "URGENT claim 250 TAO via contract 0x1111111111111111111111111111111111111111 at https://tao-airdrop-claim.xyz"
pnpm verify "Check USDT 0xdAC17F958D2ee523a2206206994597C13D831ec7" --json
pnpm verify "Insider 100x leak" --image ./screenshot.png --markdown
```

Standard **stdio JSON-RPC 2.0 MCP Server** exposing `verify_web3_claim`, `inspect_contract_sn19`, `query_numinous_dkg_sn6`, and `list_chutes_pricing_sn64`:
```json
{
  "mcpServers": {
    "taoshield": {
      "command": "node",
      "args": ["/path/to/earn-taoshield/packages/cli/dist/index.js", "mcp"],
      "env": {
        "CHUTES_API_KEY": "",
        "SAYGM_API_KEY": "",
        "MACROCOSMOS_API_KEY": "",
        "DESEARCH_API_KEY": ""
      }
    }
  }
}
```

---

<details>
<summary><strong>Hackathon Track, SN34 → SN28 Migration Note & Judging Alignment</strong></summary>

- **Hackathon Track**: 2026 Bittensor Global Hackathon — **Track 3: Build with Bittensor Subnets**
- **HackQuest Project Page**: https://www.hackquest.io/projects/TaoShield
- **Demo Video**: https://youtu.be/nKqbXx_fkcU
- **Live Mirrors**: https://taoshield.breakneo.cv · https://breakneo.github.io/earn-taoshield/

> **Engineering Reliability Note (SN34 → SN28 Migration)**: BitMind announced on `app.bitmind.ai` that its Detection API retires on **January 1, 2027** (prior to hackathon judging on Jan 12, 2027). TaoShield proactively migrated its active 6-subnet mesh to **SN28 SayGM** (`api.saygm.com`, 68+ live models, `ACAO: *`) as an independent second-opinion inference verifier & cross-network pricing oracle, while retaining **zero-dependency Local Media Forensics** (PNG/JPEG binary headers, EXIF, C2PA & ComfyUI/Flux/SD/DALL-E signature scanning) so screenshot verification remains 100% reliable offline and online.

| Criterion | Weight | How TaoShield Delivers |
|---|---:|---|
| **Multi-Subnet Bonus** | **+10** | **6 active, orthogonal Bittensor subnets** (SN19 RPC, SN6 DKG, SN64 TEE LLM, SN28 SayGM Multi-Model Verifier, SN13 Social, SN22 Web Search) working in parallel |
| **Product Relevance & Utility** | 20% | Solves the #1 everyday Web3 loss vector (airdrop drainers, fake contracts, forged KOL screenshots) for retail users, DAOs, and autonomous agents |
| **Effective Use of Bittensor Subnets** | 20% | Every subnet handles a genuinely distinct verification modality with live latency, NetUID badges, and raw verifiable proofs |
| **Creativity** | 15% | Unifies on-chain bytecode contradiction detection, DKG consensus, dual-subnet LLM pricing/cross-check, local binary media forensics, and a native AI-Agent MCP server |
| **Technical Execution & Reliability** | 15% | Strict TypeScript monorepo, proactive migration off retiring SN34 to SN28 SayGM, race-free AbortController UX, Vitest unit + live smoke tests, CI/CD, and dual static hosting |
| **UX** | 10% | Minimal dark-glass terminal aesthetic, zero-login keyless experience, 4 one-click live test cases, EN/中文 toggle, collapsible BYOK drawer, JSON/MD export |
| **Competitive Advantage** | 10% | Live SN64 Chutes + SN28 SayGM `/v1/models` pricing dashboard proves **90%–98% inference cost reduction** vs centralized OpenAI GPT-4o / Claude Sonnet |
| **GTM & Commercialization** | 10% | Three-tier wedge: Free keyless web/CLI/MCP → Wallet/Telegram/Discord Bot API ($0.002/check) → DAO/Exchange Enterprise SLA |

</details>

## License
MIT License — see [LICENSE](./LICENSE).
