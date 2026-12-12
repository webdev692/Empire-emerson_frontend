import { Buffer } from 'node:buffer';

export const maxProductBytes = 4 * 1024 * 1024;
export const productMimeExtensions = Object.freeze({
  'application/pdf': ['pdf'], 'application/zip': ['zip'], 'text/plain': ['txt'], 'text/markdown': ['md'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['xlsx'],
});
const privateHeaders = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow' };
const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { ...privateHeaders, 'Content-Type': 'application/json' } });
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const exact = (value, keys) => record(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const tokenValid = value => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
const productValid = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(value);
const versionValid = value => typeof value === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(value);

async function boundedBytes(message, limit) {
  const declared = message.headers.get('content-length');
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > limit)) throw new Error('Invalid length');
  if (!message.body) throw new Error('Missing body');
  const reader = message.body.getReader();
  const chunks = []; let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > limit) throw new Error('Size limit');
      chunks.push(value);
    }
    if (!size || (declared && Number(declared) !== size)) throw new Error('Invalid length');
    return Buffer.concat(chunks);
  } catch (error) { await reader.cancel().catch(() => {}); throw error; }
}

export function validateProductRequest(body) {
  if (!record(body)) return null;
  if (body.action === 'claim' && exact(body, ['action', 'token']) && tokenValid(body.token)) return { action: body.action, payload: { token: body.token } };
  if (body.action === 'free-download' && exact(body, ['action', 'productId', 'version']) && productValid(body.productId) && versionValid(body.version)) return { action: body.action, payload: { productId: body.productId, version: body.version } };
  if (body.action === 'download' && exact(body, ['action', 'token', 'productId', 'version']) && tokenValid(body.token) && productValid(body.productId) && versionValid(body.version)) return { action: body.action, payload: { token: body.token, productId: body.productId, version: body.version } };
  return null;
}

function validatedClaim(value, now) {
  if (!exact(value, ['ok', 'status', 'downloads']) || value.ok !== true || value.status !== 'ready' || !Array.isArray(value.downloads) || value.downloads.length < 1 || value.downloads.length > 20) throw new Error('Invalid claim');
  const seen = new Set();
  const downloads = value.downloads.map(item => {
    if (!exact(item, ['productId', 'version', 'title', 'token', 'expiresAt']) || !productValid(item.productId) || !versionValid(item.version) || !tokenValid(item.token) || typeof item.title !== 'string' || !item.title.trim() || item.title.length > 160 || /[\u0000-\u001f]/u.test(item.title) || typeof item.expiresAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T[0-9:.]+Z$/.test(item.expiresAt) || !Number.isFinite(Date.parse(item.expiresAt)) || Date.parse(item.expiresAt) <= now) throw new Error('Invalid entitlement');
    const key = `${item.productId}@${item.version}`;
    if (seen.has(key)) throw new Error('Duplicate entitlement');
    seen.add(key);
    return { productId: item.productId, version: item.version, title: item.title, token: item.token, expiresAt: item.expiresAt };
  });
  return { ok: true, status: 'ready', downloads };
}

export function validatedProductAttachment(headers, bytes) {
  const mime = (headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const filename = /^attachment;\s*filename="([A-Za-z0-9][A-Za-z0-9._ -]{0,119})"$/i.exec(headers.get('content-disposition') || '')?.[1];
  if (!filename || filename.includes('..') || !productMimeExtensions[mime]?.includes(filename.split('.').at(-1)?.toLowerCase()) || !bytes.length || bytes.length > maxProductBytes) throw new Error('Invalid attachment');
  if (mime === 'application/pdf' && bytes.subarray(0, 5).toString() !== '%PDF-') throw new Error('Invalid PDF');
  if (['application/zip', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'].includes(mime) && !['504b0304', '504b0506', '504b0708'].includes(bytes.subarray(0, 4).toString('hex'))) throw new Error('Invalid ZIP');
  if (mime.startsWith('text/')) new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  return { mime, filename };
}

/** Sandbox-only byte proxy. Client data never selects hosts, paths, storage keys or prices. */
export function createProductDownloadHandler(dependencies = {}) {
  const env = dependencies.env || (key => globalThis.Netlify?.env.get(key));
  const fetcher = dependencies.fetch || fetch;
  const now = dependencies.now || Date.now;
  return async (request, context = {}) => {
    if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
    const origin = new URL(request.url);
    if (origin.search || request.headers.get('origin') !== origin.origin || !/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '')) return json({ error: 'Request not accepted.' }, 403);
    let endpoint, bearer;
    try {
      if (env('COMMERCIAL_PRODUCTS_MODE') !== 'sandbox' || !['deploy-preview', 'branch-deploy', 'dev'].includes(context.deploy?.context) || context.deploy?.published === true) throw new Error();
      endpoint = new URL(env('COMMERCIAL_CRM_PRODUCTS_URL'));
      if (endpoint.protocol !== 'https:' || endpoint.port || endpoint.username || endpoint.password || endpoint.search || endpoint.hash || endpoint.pathname !== '/api/commercial/products' || !/^[a-z0-9-]+--emerson-crm\.netlify\.app$/.test(endpoint.hostname)) throw new Error();
      bearer = env('COMMERCIAL_INTAKE_TOKEN');
      if (!/^[A-Za-z0-9_-]{43,128}$/.test(bearer || '')) throw new Error();
    } catch { return json({ error: 'Resource downloads are not available.' }, 503); }
    let input;
    try { input = validateProductRequest(JSON.parse((await boundedBytes(request, 2048)).toString('utf8'))); if (!input) throw new Error(); }
    catch { return json({ error: 'This resource request is invalid.' }, 400); }
    try {
      const response = await fetcher(`${endpoint.href}/${input.action}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bearer}` }, body: JSON.stringify(input.payload), credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000) });
      if (!response.ok) {
        await response.body?.cancel();
        return json({ error: 'This resource is unavailable or access could not be confirmed.' }, [400, 403, 404, 409, 429, 503].includes(response.status) ? response.status : 502);
      }
      if (input.action === 'claim') {
        if (!/^application\/json(?:;|$)/i.test(response.headers.get('content-type') || '')) throw new Error();
        return json(validatedClaim(JSON.parse((await boundedBytes(response, 16384)).toString('utf8')), now()));
      }
      const bytes = await boundedBytes(response, maxProductBytes);
      const { mime, filename } = validatedProductAttachment(response.headers, bytes);
      return new Response(bytes, { status: 200, headers: { ...privateHeaders, 'Content-Type': mime, 'Content-Length': String(bytes.length), 'Content-Disposition': `attachment; filename="${filename}"` } });
    } catch { return json({ error: 'The resource could not be delivered. Please retry or contact the service team.' }, 502); }
  };
}
