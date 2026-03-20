// worker/index.js — Cloudflare Worker
// Үүрэг:
//   1. Static файлуудыг (HTML/CSS/JS) serve хийнэ
//   2. /api/* хүсэлтийг Node.js backend руу proxy хийнэ
//
// Deploy:
//   cd worker
//   npm install
//   npx wrangler deploy

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // ── /api/* → Node.js backend руу forward ────────────────────
    if (url.pathname.startsWith('/api/')) {
      return proxyToBackend(request, url, env);
    }

    // ── Static assets → KV store-оос serve ──────────────────────
    return serveStatic(request, url, env);
  },
};

/* ----------------------------------------------------------------
   API PROXY
   env.BACKEND_URL — wrangler.toml-д тавина
   ---------------------------------------------------------------- */
async function proxyToBackend(request, url, env) {
  const backendUrl = `${env.BACKEND_URL}${url.pathname}${url.search}`;

  // CORS preflight шуурхай хариулна
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }

  try {
    const backendReq = new Request(backendUrl, {
      method:  request.method,
      headers: request.headers,
      body:    ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
    });

    const res = await fetch(backendReq);

    // Backend-ийн response-д CORS header нэм
    const newHeaders = new Headers(res.headers);
    Object.entries(corsHeaders(request)).forEach(([k, v]) => newHeaders.set(k, v));

    return new Response(res.body, {
      status:  res.status,
      headers: newHeaders,
    });
  } catch (err) {
    return jsonResponse({ error: 'Backend холболт амжилтгүй', detail: err.message }, 502);
  }
}

/* ----------------------------------------------------------------
   STATIC FILE SERVING (Cloudflare KV)
   wrangler.toml-д [[site]] тохиргоо хэрэгтэй
   ---------------------------------------------------------------- */
async function serveStatic(request, url, env) {
  // SPA: / → /index.html
  let pathname = url.pathname === '/' ? '/index.html' : url.pathname;

  try {
    // Assets namespace — wrangler автоматаар __STATIC_CONTENT-д тавина
    const asset = await env.__STATIC_CONTENT.get(pathname.slice(1), 'arrayBuffer');

    if (!asset) {
      // 404 — SPA fallback: index.html буцаана
      const html = await env.__STATIC_CONTENT.get('index.html', 'text');
      return new Response(html, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    const contentType = getContentType(pathname);
    return new Response(asset, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': pathname.endsWith('.html')
          ? 'no-cache'
          : 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new Response('Not Found', { status: 404 });
  }
}

/* ----------------------------------------------------------------
   HELPERS
   ---------------------------------------------------------------- */
function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '*';
  return {
    'Access-Control-Allow-Origin':  origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function getContentType(path) {
  const ext = path.split('.').pop().toLowerCase();
  const map = {
    html: 'text/html; charset=utf-8',
    css:  'text/css',
    js:   'application/javascript',
    json: 'application/json',
    svg:  'image/svg+xml',
    png:  'image/png',
    jpg:  'image/jpeg',
    ico:  'image/x-icon',
    woff2:'font/woff2',
  };
  return map[ext] || 'application/octet-stream';
}
