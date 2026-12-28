// Build replaces this literal with the offline HTML. The photo API handles
// opaque encrypted bytes only. Names, messages and decryption keys stay in links.
const page = '__APP__';
const maxBytes = 1500000;
const idPattern = /^\/photos\/([a-f0-9]{32})$/;
const newId = () => crypto.randomUUID().replaceAll('-', '');

function respond(request, status, body = null, headers = {}) {
  const origin = request.headers.get('Origin');
  return new Response(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Content-Type': 'application/octet-stream',
      // File-based editors have an opaque origin. No cookies are used.
      ...(origin === 'null' ? { 'Access-Control-Allow-Origin': 'null' } : {}),
      Vary: 'Origin',
      ...headers,
    },
  });
}

// Isolate-local best-effort throttle. The hosted environment doesn't guarantee
// access to the Cache API. Drop all counts every minute and bound memory use.
const recent = new Map();
let period = 0;
function limitUploads(request) {
  const now = Math.floor(Date.now() / 60000);
  if (now !== period) {
    recent.clear();
    period = now;
  }
  const ip = request.headers.get('cf-connecting-ip');
  if (!ip) return false;
  const count = recent.get(ip) || 0;
  if (count >= 8 || (!count && recent.size >= 4096)) return true;
  recent.set(ip, count + 1);
  return false;
}

async function photos(request, env, url) {
  const { method, headers } = request;
  const reply = (status, body, extra) => respond(request, status, body, extra);
  if (method === 'OPTIONS')
    return reply(204, null, {
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Photo-Receipt, X-Dear-You',
    });
  if (method === 'POST' && url.pathname === '/photos') {
    if (
      headers.get('X-Dear-You') !== '1' ||
      headers.get('Content-Type') !== 'application/octet-stream'
    )
      return reply(415);
    const size = Number(headers.get('Content-Length'));
    if (!Number.isInteger(size) || size < 32 || size > maxBytes) return reply(413);
    if (limitUploads(request)) return reply(429);
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength !== size) return reply(400);
    const id = newId();
    const receipt = newId();
    await env.BUCKET.put('photos/' + id, bytes, { customMetadata: { receipt } });
    return reply(201, JSON.stringify({ id, receipt }), { 'Content-Type': 'application/json' });
  }
  const match = idPattern.exec(url.pathname);
  if (!match) return reply(404);
  const key = 'photos/' + match[1];
  if (method === 'GET') {
    const object = await env.BUCKET.get(key);
    return object ? reply(200, object.body, { 'Content-Disposition': 'attachment' }) : reply(404);
  }
  if (method === 'DELETE') {
    const receipt = headers.get('X-Photo-Receipt');
    if (!receipt) return reply(403);
    const object = await env.BUCKET.head(key);
    if (!object) return reply(204);
    if (object.customMetadata?.receipt !== receipt) return reply(403);
    await env.BUCKET.delete(key);
    return reply(204);
  }
  return reply(405);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/index.html') {
      return new Response(request.method === 'HEAD' ? null : page, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer',
        },
      });
    }
    if (url.pathname === '/photos' || url.pathname.startsWith('/photos/')) {
      try {
        return await photos(request, env, url);
      } catch (error) {
        console.error(
          'Photo service unavailable',
          request.method,
          error.name,
          error.message?.replace(/[0-9a-f]{32}/gi, '[id]').slice(0, 160),
        );
        return respond(request, 503);
      }
    }
    return respond(request, 404);
  },
};
