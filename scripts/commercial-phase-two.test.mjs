import test from 'node:test';
import assert from 'node:assert/strict';
import { validateIntake, bookingLinks } from '../shared/commercial-server.mjs';
import { createNewsletterActionHandler } from '../shared/commercial-newsletter-server.mjs';
import { sanitizeCampaign, setMeasurementConsent, trackCommercial } from '../shared/commercial-attribution.ts';

const fixture = { kind: 'inquiry', service: 'general', idempotencyKey: 'b46fdd6b-6fe5-45ec-91ce-aa3d86ef7867', name: 'Synthetic Test', email: 'test@example.invalid', message: 'Synthetic consultation request for integration testing.', organization: '', contactConsent: true, newsletterConsent: false, privacyVersion: '2026-12-commercial-v1' };
test('all five consultation types validate time zones and preserve manual requests', () => {
  for (const type of ['helena', 'darin', 'partnership', 'training', 'general']) {
    const input = { ...fixture, kind: 'consultation', consultation: { type, timeZone: 'America/New_York', preferredWindow: 'Test only: next Tuesday morning' } };
    assert.deepEqual(validateIntake(input, 'TEE').consultation, input.consultation);
    assert.equal(validateIntake({ ...input, consultation: { ...input.consultation, timeZone: 'Not/AZone' } }, 'TEE'), null);
    assert.equal(validateIntake({ ...input, contactConsent: false }, 'TEE'), null);
  }
  assert.equal(validateIntake({ ...fixture, consultation: {} }, 'TEE'), null);
});
test('unknown offers and unsupported newsletter preferences fail closed', () => {
  assert.equal(validateIntake({ ...fixture, offerId: 'UNVERIFIED-OFFER' }, 'TEE'), null);
  const input = { ...fixture, newsletterConsent: true, preferences: { brands: ['helena', 'darin', 'TEE', 'TEA', 'EPDG'], topics: ['partnership'] } };
  assert.deepEqual(validateIntake(input, 'TEA').preferences, input.preferences);
  assert.equal(validateIntake({ ...input, newsletterConsent: false }, 'TEA'), null);
  assert.equal(validateIntake({ ...input, preferences: { brands: ['HR'], topics: [] } }, 'TEA'), null);
});
test('booking links withhold institutional scheduling and reject query-string contact leakage', () => {
  const links = bookingLinks(() => 'https://calendly.com/test-only/general');
  assert.deepEqual(Object.keys(links), ['helena', 'darin', 'partnership', 'general']);
  assert.deepEqual(bookingLinks(key => key === 'COMMERCIAL_BOOKING_TRAINING_URL' ? 'https://calendly.com/test-only/training' : undefined), {});
  assert.deepEqual(bookingLinks(() => 'https://calendly.com/test-only/general?email=private@example.invalid'), {});
});
const origin = 'https://phase-two--theemerson.netlify.app';
const context = { deploy: { context: 'deploy-preview' } };
const envValues = { COMMERCIAL_NEWSLETTER_ACTIONS_MODE: 'sandbox', COMMERCIAL_CRM_NEWSLETTER_ACTION_URL: 'https://phase-two--emerson-crm.netlify.app/api/commercial/newsletter-action', COMMERCIAL_INTAKE_TOKEN: 'synthetic_token_for_protocol_tests_only_123456789', COMMERCIAL_INTAKE_MODE: 'disabled' };
const capability = 'x'.repeat(43);
function actionRequest(body, requestOrigin = origin) { return new Request(`${origin}/.netlify/functions/commercial-newsletter`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: requestOrigin }, body: JSON.stringify(body) }); }
test('withdrawal works independently of intake and forwards only bounded capability fields', async () => {
  const calls = [];
  const handler = createNewsletterActionHandler({ env: key => envValues[key], fetch: async (url, init) => { calls.push({ url, init }); return Response.json({ ok: true, status: 'unsubscribed', privateField: 'not-forwarded' }); } });
  const response = await handler(actionRequest({ action: 'unsubscribe', token: capability, email: 'must-not-forward@example.invalid' }), context);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, status: 'unsubscribed', sandbox: true });
  assert.deepEqual(JSON.parse(calls[0].init.body), { action: 'unsubscribe', token: capability });
  assert.equal(calls[0].init.redirect, 'error');
});
test('newsletter proxy rejects cross-origin, malformed, oversized and production-linked preview requests', async () => {
  let calls = 0;
  const handler = createNewsletterActionHandler({ env: key => envValues[key], fetch: async () => { calls++; throw new Error(); } });
  assert.equal((await handler(new Request(`${origin}/.netlify/functions/commercial-newsletter`), context)).status, 405);
  assert.equal((await handler(actionRequest({ action: 'unsubscribe', token: capability }, 'https://other.invalid'), context)).status, 403);
  for (const body of [{ action: 'confirm', token: 'short' }, { action: 'preferences', token: capability, preferences: { brands: ['HR'], topics: [] } }, { action: 'unsubscribe', token: capability, padding: 'x'.repeat(5000) }]) assert.equal((await handler(actionRequest(body), context)).status, 400);
  const closed = createNewsletterActionHandler({ env: key => key === 'COMMERCIAL_CRM_NEWSLETTER_ACTION_URL' ? 'https://emerson-crm.netlify.app/api/commercial/newsletter-action' : envValues[key] });
  assert.equal((await closed(actionRequest({ action: 'unsubscribe', token: capability }), context)).status, 503);
  assert.equal(calls, 0);
});
test('newsletter proxy never claims success on failed persistence or unknown response', async () => {
  for (const response of [Response.json({ ok: false }, { status: 500 }), Response.json({ ok: true, status: 'unknown' })]) {
    const handler = createNewsletterActionHandler({ env: key => envValues[key], fetch: async () => response });
    assert.equal((await handler(actionRequest({ action: 'confirm', token: capability }), context)).status, 502);
  }
});
test('expanded attribution excludes contact details and session-deduplicates consented events', () => {
  assert.deepEqual(sanitizeCampaign('?utm_id=campaign-27&content_id=post-1&placement_id=person%40example.invalid', '/consultation'), { utm_id: 'campaign-27', content_id: 'post-1', landing_path: '/consultation' });
  const names = ['window', 'location', 'localStorage', 'sessionStorage', 'CustomEvent'];
  const original = Object.fromEntries(names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const makeStorage = () => { const data = new Map(); return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) }; };
  const events = [];
  try {
    Object.defineProperties(globalThis, { window: { configurable: true, value: { dispatchEvent: event => events.push(event) } }, location: { configurable: true, value: { search: '?utm_source=test', pathname: '/professional-services' } }, localStorage: { configurable: true, value: makeStorage() }, sessionStorage: { configurable: true, value: makeStorage() }, CustomEvent: { configurable: true, value: class { constructor(type, init) { this.type = type; this.detail = init.detail; } } } });
    trackCommercial('service_view', 'general'); assert.equal(events.length, 0);
    setMeasurementConsent(true);
    trackCommercial('service_view', 'general'); trackCommercial('service_view', 'general');
    assert.equal(events.length, 1); assert.match(events[0].detail.event_id, /^[a-f0-9-]{36}$/);
    trackCommercial('service_view', 'private@example.invalid'); assert.equal(events.length, 1);
    setMeasurementConsent(false); trackCommercial('inquiry_success', 'general'); assert.equal(events.length, 1);
  } finally { for (const name of names) { if (original[name]) Object.defineProperty(globalThis, name, original[name]); else delete globalThis[name]; } }
});
