import { validatePreferences } from './commercial-server.mjs';

const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow' };
const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers });
const statuses = ['confirmed', 'unsubscribed', 'suppressed', 'pending-confirmation'];
// Separate from new intake: closing customer acquisition must not disable withdrawal.
export function createNewsletterActionHandler(dependencies = {}) {
  const env = dependencies.env || (key => globalThis.Netlify?.env.get(key));
  const fetcher = dependencies.fetch || fetch;
  return async (request, context = {}) => {
    if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
    if (request.headers.get('origin') !== new URL(request.url).origin || !/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '')) return json({ error: 'Request not accepted.' }, 403);
    const mode = env('COMMERCIAL_NEWSLETTER_ACTIONS_MODE');
    const token = env('COMMERCIAL_INTAKE_TOKEN');
    let endpoint;
    try {
      endpoint = new URL(env('COMMERCIAL_CRM_NEWSLETTER_ACTION_URL'));
      if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash || endpoint.pathname !== '/api/commercial/newsletter-action') throw new Error();
      if (!(mode === 'sandbox' && context.deploy?.context !== 'production' && /^[a-z0-9-]+--emerson-crm\.netlify\.app$/.test(endpoint.hostname)) && !(mode === 'production' && context.deploy?.context === 'production' && endpoint.hostname === 'emerson-crm.netlify.app')) throw new Error();
      if (!/^[A-Za-z0-9_-]{43,128}$/.test(token || '')) throw new Error();
    } catch { return json({ error: 'Online preference changes are unavailable. Please contact the service team for help.' }, 503); }
    let body;
    try {
      if (!request.body) throw new Error();
      const reader = request.body.getReader(); const chunks = []; let size = 0;
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        size += value.byteLength;
        if (size > 4000) { await reader.cancel(); throw new Error(); }
        chunks.push(value);
      }
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!body || !['confirm', 'unsubscribe', 'preferences'].includes(body.action) || !/^[A-Za-z0-9_-]{43}$/.test(body.token || '')) throw new Error();
      if (body.action === 'preferences' && !validatePreferences(body.preferences)) throw new Error();
    } catch { return json({ error: 'This request is invalid. Please use your current preference link.' }, 400); }
    const payload = { action: body.action, token: body.token, ...(body.action === 'preferences' ? { preferences: validatePreferences(body.preferences) } : {}) };
    try {
      const response = await fetcher(endpoint.href, { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload), signal: AbortSignal.timeout(12000) });
      if (response.status === 429) return json({ error: 'Please try again later.' }, 429);
      if (!response.ok) return json({ error: 'This change could not be confirmed. Use a current link or contact the service team.' }, response.status === 400 || response.status === 410 ? 400 : 502);
      const result = await response.json();
      if (result.ok !== true || !statuses.includes(result.status)) throw new Error();
      return json({ ok: true, status: result.status, sandbox: mode === 'sandbox' });
    } catch { return json({ error: 'This change could not be confirmed. Please retry or contact the service team.' }, 502); }
  };
}
