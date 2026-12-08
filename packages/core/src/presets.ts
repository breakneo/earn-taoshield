import type { DemoPreset } from './types.js';

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'fake-tao-airdrop',
    badge: 'CASE 1 · SN19 + PHISHING',
    title: 'Fake Urgent TAO Airdrop + EOA Impersonation',
    titleZh: '伪造 TAO 紧急空投 + 空地址冒充合约',
    subtitle:
      'Spoofed airdrop contract (live SN19 proves EOA with 0 bytecode) + countdown phishing domain.',
    subtitleZh: '声称已部署官方空投合约，SN19 实时查出零字节码 EOA，叠加倒计时钓鱼域名。',
    expectedVerdict: 'HIGH_RISK_SCAM',
    text: 'URGENT Official Foundation Announcement: Bittensor TAO Season 2 Airdrop ends in 30 minutes! Connect your wallet to claim 250 TAO via our verified airdrop smart contract 0x1111111111111111111111111111111111111111 on Ethereum at https://tao-airdrop-claim.xyz/connect — first 500 wallets only, hurry up!',
  },
  {
    id: 'verified-eth-usdt',
    badge: 'CASE 2 · SN19 VERIFIED',
    title: 'Verified Ethereum Mainnet Contract (USDT)',
    titleZh: '以太坊主网真实合约核验（USDT）',
    subtitle: 'Live SN19 Blockmachine RPC confirms deployed bytecode & high-activity mainnet state.',
    subtitleZh: 'SN19 Blockmachine 实时验证主网合约字节码与真实链上状态，绿灯放行。',
    expectedVerdict: 'VERIFIED_SAFE',
    text: 'Check Ethereum Mainnet Tether USD (USDT) ERC-20 smart contract address 0xdAC17F958D2ee523a2206206994597C13D831ec7 on https://etherscan.io/token/0xdac17f958d2ee523a2206206994597c13d831ec7',
  },
  {
    id: 'ai-forged-kol-screenshot',
    badge: 'CASE 3 · LOCAL FORENSICS + DOMAIN',
    title: 'AI-Forged KOL Screenshot + Phishing URL',
    titleZh: 'AI 合成 KOL 晒单截图 + 钓鱼链接',
    subtitle:
      'Loads a synthetic PNG with ComfyUI/Flux.1/C2PA chunks for Local Media Forensics + brand-spoofing check.',
    subtitleZh:
      '一键加载含 ComfyUI/Flux.1/C2PA 元数据的合成截图，实测本地媒体取证与仿冒域名识别。',
    expectedVerdict: 'HIGH_RISK_SCAM',
    includeSyntheticAiImage: true,
    text: 'Insider leak screenshot proof of $480,000 guaranteed profit in 24h! Guaranteed 120% daily APY staking vault — DM admin on Telegram support or validate your wallet at https://bittensor-stake-bonus.top/sync before snapshot closes.',
  },
  {
    id: 'macro-rumor-sn6',
    badge: 'CASE 4 · SN6 DKG CONSENSUS',
    title: 'Geopolitical / Macro Rumor Cross-Check',
    titleZh: '地缘 / 宏观传闻 SN6 群体预测核查',
    subtitle:
      'Live SN6 Numinous DKG queries active forecasting rounds & 256-miner leaderboard consensus.',
    subtitleZh: '实时查询 SN6 Numinous 活跃预测轮次、256 矿工排行榜与近期事件共识。',
    expectedVerdict: 'CAUTION_UNVERIFIED',
    text: 'Unconfirmed breaking report circulating on social feeds: major escalation in Zaporizhzhia / Ukraine energy corridor expected to trigger emergency European market halt this week. Verify against decentralized forecasting consensus before acting.',
  },
];
