import test from 'node:test';
import assert from 'node:assert/strict';
import { createCommercialHandler, validateIntake, bookingLinks } from '../shared/commercial-server.mjs';
import { sanitizeCampaign } from '../shared/commercial-attribution.ts';

const origin = 'https://commercial-review--theemerson.netlify.app';
const context = { ip: '192.0.2.10', deploy: { context: 'deploy-preview' } };
const fixture = { kind: 'inquiry', service: 'research-communication', idempotencyKey: 'b46fdd6b-6fe5-45ec-91ce-aa3d86ef7867', name: 'Synthetic Test', email: 'synthetic@example.invalid', organization: 'Test organization', message: 'Synthetic review of a proposed workshop scope.', contactConsent: true, newsletterConsent: false, privacyVersion: '2026-12-commercial-v1', attribution: { utm_source: 'linkedin', utm_campaign: 'professional-2027', utm_content: 'private@example.invalid' }, website: '' };
const config = { COMMERCIAL_INTAKE_MODE: 'sandbox', COMMERCIAL_CRM_INTAKE_URL: 'https://commercial-review--emerson-crm.netlify.app/api/commercial/intake', COMMERCIAL_INTAKE_TOKEN: 'synthetic_token_for_protocol_tests_only_123456789', COMMERCIAL_FORM_SECRET: 'test-only-form-secret-not-a-real-secret', COMMERCIAL_PRIVACY_APPROVED: 'true' };
function setup(overrides = {}, response = { ok: true, reference: 'test-reference' }) {
  let time = 1800000000000, calls = [];
  const handler = createCommercialHandler('TEE', { env: key => ({ ...config, ...overrides })[key], now: () => time, fetch: async (url, init) => { calls.push({ url, init }); return Response.json(response); } });
  return { handler, calls, age: ms => { time += ms; } };
}
async function challenge(handler) { return (await (await handler(new Request(`${origin}/.netlify/functions/commercial-intake`), context)).json()).challenge; }
function request(body, customOrigin = origin) { return new Request(`${origin}/.netlify/functions/commercial-intake`, { method: 'POST', headers: { origin: customOrigin, 'content-type': 'application/json' }, body: JSON.stringify(body) }); }

test('proxy validates, fixes brand, strips unsafe attribution and forwards without raw IP', async () => {
  const { handler, calls, age } = setup(); const token = await challenge(handler); age(3000);
  const result = await handler(request({ ...fixture, brand: 'student', challenge: token }), context);
  assert.equal(result.status, 200); assert.equal((await result.json()).sandbox, true);
  assert.equal(calls.length, 1); const body = JSON.parse(calls[0].init.body);
  assert.equal(body.brand, 'TEE'); assert.equal(body.newsletterConsent, false);
  assert.match(body.rateKey, /^[a-f0-9]{64}$/); assert.ok(!calls[0].init.body.includes(context.ip));
  assert.deepEqual(body.attribution, { utm_source: 'linkedin', utm_campaign: 'professional-2027' });
  assert.equal(calls[0].init.redirect, 'error');
});
test('disabled, unapproved, production-linked preview and wrong transport fail closed', async () => {
  for (const overrides of [{ COMMERCIAL_INTAKE_MODE: '' }, { COMMERCIAL_PRIVACY_APPROVED: '' }, { COMMERCIAL_CRM_INTAKE_URL: 'https://emerson-crm.netlify.app/api/commercial/intake' }, { COMMERCIAL_CRM_INTAKE_URL: 'https://evil.example/api/commercial/intake' }, { COMMERCIAL_FORM_SECRET: '' }]) {
    const { handler, calls } = setup(overrides);
    const result = await handler(request(fixture), context); assert.equal(result.status, 503); assert.equal(calls.length, 0);
  }
  const { handler, calls } = setup(); assert.equal((await handler(request(fixture, 'https://evil.example'), context)).status, 403); assert.equal(calls.length, 0);
});
test('signed challenge rejects too-fast, expired, tampered and honeypot submissions', async () => {
  const { handler, calls, age } = setup(); const token = await challenge(handler);
  assert.equal((await handler(request({ ...fixture, challenge: token }), context)).status, 400);
  age(3000);
  assert.equal((await handler(request({ ...fixture, challenge: `${token}bad` }), context)).status, 400);
  assert.equal((await handler(request({ ...fixture, challenge: token, website: 'spam' }), context)).status, 400);
  age(3600000);
  assert.equal((await handler(request({ ...fixture, challenge: token }), context)).status, 400); assert.equal(calls.length, 0);
});
test('validation rejects malformed email, unknown services, missing consent and oversized input', async () => {
  for (const value of [{ email: 'bad' }, { service: 'internship' }, { contactConsent: false }, { message: 'short' }, { name: 'a'.repeat(121) }, { email: ['test@example.invalid'] }, { newsletterConsent: 'yes' }, { privacyVersion: 'old' }]) assert.equal(validateIntake({ ...fixture, ...value }, 'TEE'), null);
  const { handler, age, calls } = setup(); const token = await challenge(handler); age(3000);
  assert.equal((await handler(request({ ...fixture, challenge: token, message: 'x'.repeat(17000) }), context)).status, 400); assert.equal(calls.length, 0);
});
test('newsletter needs explicit separate consent and supports optional name', () => {
  const value = { ...fixture, kind: 'newsletter', service: 'general', name: '', message: '', contactConsent: false };
  assert.equal(validateIntake(value, 'TEE'), null);
  assert.equal(validateIntake({ ...value, newsletterConsent: true }, 'TEE').newsletterConsent, true);
});
test('unknown success shape cannot falsely confirm receipt', async () => {
  const { handler, age } = setup({}, { status: 'maybe' }); const token = await challenge(handler); age(3000);
  assert.equal((await handler(request({ ...fixture, challenge: token }), context)).status, 502);
});
test('campaign labels exclude email, raw URLs and query strings', () => {
  assert.deepEqual(sanitizeCampaign('?utm_source=linkedin&utm_campaign=launch-2027&utm_term=person%40example.com&utm_content=https%3A%2F%2Fexample.com', '/professional-services'), { utm_source: 'linkedin', utm_campaign: 'launch-2027', landing_path: '/professional-services' });
  assert.deepEqual(sanitizeCampaign('?utm_source=%3Cscript%3E', '/?email=private'), {});
});
test('booking configuration requires approved HTTPS provider and non-root path', () => {
  assert.deepEqual(bookingLinks(key => key.endsWith('HELENA_URL') ? 'https://calendly.com/review-only/consultation' : 'javascript:alert(1)'), { helena: 'https://calendly.com/review-only/consultation' });
  assert.deepEqual(bookingLinks(() => 'https://evil.example/booking'), {});
});
