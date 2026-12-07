/**
 * TaoShield Zero-Cost Edge CORS Proxy (Cloudflare Worker)
 * Routes browser requests to orthogonal Bittensor subnet endpoints while enforcing strict allowlists.
 */

const ROUTES = [
  { prefix: '/sn19/ethereum', target: 'https://rpc-eth.blockmachine.io', strip: true },
  { prefix: '/sn19/bnb', target: 'https://rpc-bnb.blockmachine.io', strip: true },
  { prefix: '/sn19/bittensor', target: 'https://rpc.blockmachine.io', strip: true },
  { prefix: '/sn6', target: 'https://api.numinouslabs.io', strip: false },
  { prefix: '/sn34', target: 'https://api.bitmind.ai', strip: false },
  { prefix: '/sn13', target: 'https://constellation.api.cloud.macrocosmos.ai', strip: false },
  { prefix: '/sn64', target: 'https://llm.chutes.ai', strip: false },
  { prefix: '/sn22', target: 'https://api.desearch.ai', strip: false },
];

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    if (url.pathname === '/health' || url.pathname === '/') {
      return new Response(
        JSON.stringify({ status: 'ok', service: 'taoshield-edge-proxy', routes: ROUTES.map((r) => r.prefix) }),
        { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } },
      );
    }

    const match = ROUTES.find((r) => url.pathname.startsWith(r.prefix));
    if (!match) {
      return new Response(JSON.stringify({ error: 'Unknown subnet route' }), {
        status: 404,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    const restPath = match.strip ? '' : url.pathname.slice(match.prefix.length);
    const upstreamUrl = `${match.target}${restPath}${url.search}`;

    const headers = new Headers();
    const contentType = request.headers.get('Content-Type');
    const auth = request.headers.get('Authorization');
    if (contentType) headers.set('Content-Type', contentType);
    if (auth) headers.set('Authorization', auth);

    const upstreamRes = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
    });

    const respHeaders = new Headers(upstreamRes.headers);
    for (const [k, v] of Object.entries(CORS_HEADERS)) {
      respHeaders.set(k, v);
    }

    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      headers: respHeaders,
    });
  },
};
