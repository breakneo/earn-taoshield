# TaoShield Cloudflare Worker Edge Proxy (Optional)

Most Bittensor subnets used by TaoShield (`SN19`, `SN6`, `SN64`, `SN34 /health`, `SN22 /health`) already return permissive CORS headers for direct browser access. Deploy this lightweight ~75-line Worker only if you want a unified edge gateway for BYOK POST calls (`SN13`, `SN22`, `SN34`) or strict corporate networks.

```bash
cd cloudflare-worker
npx wrangler deploy
```

Then paste your Worker URL (e.g. `https://taoshield-edge-proxy.<subdomain>.workers.dev`) into the **API Keys (BYOK)** drawer in TaoShield Web.
