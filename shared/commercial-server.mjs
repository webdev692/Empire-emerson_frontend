import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import offerRegistry from './commercial-offer-registry.json' with { type: 'json' };
import { getInquiryOffer } from './commercial-offer-registry.mjs';

export const services = ['research-communication', 'operations-sports', 'institutional-training', 'educational-resources', 'partnership', 'sponsorship', 'digital-resources', 'general'];
const privacyVersion = '2026-12-commercial-v1';
const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });
const sign = (value, key) => createHmac('sha256', key).update(value).digest('hex');
const constantEqual = (a, b) => typeof a === 'string' && /^[a-f0-9]{64}$/.test(a) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const clean = (value, max) => typeof value === 'string' && value.normalize('NFC').trim().length <= max && !/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value) ? value.normalize('NFC').trim() : null;

export const consultationTypes = ['helena', 'darin', 'partnership', 'training', 'general'];
export const newsletterBrands = ['helena', 'darin', 'TEE', 'TEA', 'EPDG'];
export function validatePreferences(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (!Array.isArray(value.brands) || !Array.isArray(value.topics) || value.brands.length > 5 || value.topics.length > services.length) return null;
  if (!value.brands.every(brand => newsletterBrands.includes(brand)) || !value.topics.every(topic => services.includes(topic))) return null;
  return { brands: [...new Set(value.brands)], topics: [...new Set(value.topics)] };
}

export function validateIntake(input, brand, { preview = false, registry = offerRegistry } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const { kind, service, idempotencyKey } = input;
  if (!['inquiry', 'newsletter', 'consultation'].includes(kind) || !services.includes(service) || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey || '')) return null;
  const name = clean(input.name ?? '', 100), email = clean(input.email, 254), message = clean(input.message ?? '', 2000), organization = clean(input.organization ?? '', 160);
  if (name === null || organization === null || message === null || !email || !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(email)) return null;
  if (kind !== 'newsletter' && (!name || message.length < 20 || input.contactConsent !== true)) return null;
  if (kind === 'newsletter' && service !== 'general') return null;
  if (typeof input.newsletterConsent !== 'boolean' || (kind === 'newsletter' && input.newsletterConsent !== true) || input.privacyVersion !== privacyVersion) return null;
  const attribution = {};
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id', 'content_id', 'placement_id']) {
    const value = input.attribution?.[key];
    if (typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.~-]{0,79}$/.test(value)) attribution[key] = value;
  }
  if (typeof input.attribution?.landing_path === 'string' && /^\/[a-zA-Z0-9/_-]{0,159}$/.test(input.attribution.landing_path)) attribution.landing_path = input.attribution.landing_path;
  const extras = {};
  if (input.offerId !== undefined && input.offerId !== '') {
    const offer = getInquiryOffer(registry, input.offerId, { preview });
    if (!offer || offer.serviceId !== service || kind === 'newsletter') return null;
    extras.offerId = offer.id;
  }
  if (input.preferences !== undefined) {
    const preferences = validatePreferences(input.preferences);
    if (!preferences || input.newsletterConsent !== true) return null;
    extras.preferences = preferences;
  }
  if (kind === 'consultation') {
    const { type, timeZone, preferredWindow } = input.consultation || {};
    const window = clean(preferredWindow, 300);
    if (!consultationTypes.includes(type) || !window || typeof timeZone !== 'string' || timeZone.length > 80) return null;
    try { new Intl.DateTimeFormat('en', { timeZone }); } catch { return null; }
    extras.consultation = { type, timeZone, preferredWindow: window };
  } else if (input.consultation !== undefined) return null;
  return { idempotencyKey, kind, brand, service, name, email: email.toLowerCase(), organization, message, newsletterConsent: input.newsletterConsent, contactConsent: kind !== 'newsletter' && input.contactConsent === true, privacyVersion, attribution, ...extras };
}

function configuration(env, context) {
  const mode = env('COMMERCIAL_INTAKE_MODE');
  const endpoint = env('COMMERCIAL_CRM_INTAKE_URL');
  const token = env('COMMERCIAL_INTAKE_TOKEN');
  const secret = env('COMMERCIAL_FORM_SECRET');
  let valid = false;
  try {
    const url = new URL(endpoint);
    const preview = /^[a-z0-9-]+--emerson-crm\.netlify\.app$/.test(url.hostname);
    valid = url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash && url.pathname === '/api/commercial/intake' &&
      (mode === 'sandbox' ? preview && context.deploy?.context !== 'production' : mode === 'production' && url.hostname === 'emerson-crm.netlify.app' && context.deploy?.context === 'production');
  } catch { /* An absent/invalid destination closes intake. */ }
  return { available: valid && /^[A-Za-z0-9_-]{43,128}$/.test(token || '') && secret?.length >= 32 && env('COMMERCIAL_PRIVACY_APPROVED') === 'true', endpoint, token, secret, mode };
}

export function bookingLinks(env) {
  const allowedHosts = ['calendly.com', 'calendar.google.com', 'outlook.office.com', 'outlook.office365.com'];
  return Object.fromEntries(consultationTypes.flatMap(key => {
    // Owner confirmed shared instructor capacity is pending. A configured URL
    // must not bypass the manual-only institutional scheduling boundary.
    if (key === 'training') return [];
    try {
      const url = new URL(env(`COMMERCIAL_BOOKING_${key.toUpperCase()}_URL`));
      return url.protocol === 'https:' && allowedHosts.includes(url.hostname) && !url.username && !url.password && !url.search && !url.hash && url.pathname !== '/' ? [[key, url.href]] : [];
    } catch { return []; }
  }));
}

async function boundedJson(request) {
  if (!request.body) throw new Error('missing');
  const reader = request.body.getReader();
  const chunks = []; let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 16000) { await reader.cancel(); throw new Error('size'); }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

/** No database, private records, analytics SDKs or browser credentials are used here. */
export function createCommercialHandler(brand, dependencies = {}) {
  const env = dependencies.env || (key => globalThis.Netlify?.env.get(key));
  const fetcher = dependencies.fetch || fetch;
  const now = dependencies.now || Date.now;
  return async (request, context = {}) => {
    const config = configuration(env, context);
    const origin = new URL(request.url).origin;
    if (request.method === 'GET') {
      const stamp = `${now()}.${randomUUID()}`;
      return json({ available: !!config.available, sandbox: config.mode === 'sandbox', privacyVersion, bookings: bookingLinks(env), challenge: config.available ? `${stamp}.${sign(`${stamp}|${origin}|${brand}`, config.secret)}` : null });
    }
    if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
    if (request.headers.get('origin') !== origin || !/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '')) return json({ error: 'Request not accepted.' }, 403);
    if (!config.available) return json({ error: 'Online inquiries are not available. Please use the contact options on this page.' }, 503);
    let input;
    try { input = await boundedJson(request); } catch { return json({ error: 'Check the form and try again.' }, 400); }
    if (input?.website) return json({ error: 'Request not accepted.' }, 400);
    const parts = typeof input?.challenge === 'string' ? input.challenge.split('.') : [];
    const age = now() - Number(parts[0]);
    const stamp = parts.slice(0, 2).join('.');
    if (parts.length !== 3 || !Number.isFinite(age) || age < 2000 || age > 3600000 || !constantEqual(parts[2], sign(`${stamp}|${origin}|${brand}`, config.secret))) return json({ error: 'Please reload the form and try again.' }, 400);
    const payload = validateIntake(input, brand, { preview: config.mode === 'sandbox', registry: dependencies.registry || offerRegistry });
    if (!payload) return json({ error: 'Check your name, email, message and consent selections.' }, 400);
    if (!context.ip) return json({ error: 'Please try again later.' }, 503);
    payload.rateKey = sign(`${new Date(now()).toISOString().slice(0, 10)}|${context.ip}`, config.secret);
    try {
      const response = await fetcher(config.endpoint, { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.token}` }, body: JSON.stringify(payload), signal: AbortSignal.timeout(12000) });
      if (response.status === 429) return json({ error: 'Too many requests. Please try again later.' }, 429);
      if (!response.ok) return json({ error: 'Your request could not be confirmed. Please retry with the same form.' }, 502);
      const result = await response.json();
      if (result.ok !== true || typeof result.reference !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(result.reference)) return json({ error: 'Your request could not be confirmed. Please try again later.' }, 502);
      return json({ ok: true, reference: result.reference, sandbox: config.mode === 'sandbox' });
    } catch { return json({ error: 'Your request could not be confirmed. Please try again later.' }, 502); }
  };
}
