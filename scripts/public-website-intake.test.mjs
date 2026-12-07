import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../Emerson_Empire/node_modules/vite/dist/node/index.js';
import { fileURLToPath } from 'node:url';

async function policy(mode, enabled, run) {
  const server = await createServer({root:fileURLToPath(new URL('..',import.meta.url)),configFile:false,optimizeDeps:{noDiscovery:true,include:[]},define:{'import.meta.env.MODE':JSON.stringify(mode),'import.meta.env.VITE_PUBLIC_INTAKE_RELEASE':JSON.stringify(enabled),'import.meta.env.VITE_PUBLIC_LEGAL_APPROVED':'"false"'},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'});
  try { await run(await server.ssrLoadModule('/shared/public-intake.ts')); } finally { await server.close(); }
}
test('registration authorization never enables a protected review or a normal build', async () => {
  for (const mode of ['protected-review','development','production']) await policy(mode,'true', p => {
    assert.equal(p.publicIntakeEnabled,false);
    assert.equal(p.isApprovedPublicDestination(p.publicForms.internship),false);
  });
  await policy('public-release','false',p => assert.equal(p.publicIntakeEnabled,false));
});
test('public release opens only the founder-confirmed form paths and functional email recipients', async () => {
  await policy('public-release','true',p => {
    assert.equal(p.publicIntakeEnabled,true);
    assert.equal(p.publicLegalApproved,false);
    for(const url of Object.values(p.publicForms)) assert.equal(p.isApprovedPublicDestination(url),true);
    assert.equal(p.isApprovedPublicDestination(`mailto:${p.contactMailboxes.hr}?subject=Internship&body=Question`),true);
    for(const url of [
      p.publicForms.internship.replace('docs.google.com','docs.google.com.example.org'),
      p.publicForms.internship.replace('/viewform','/edit'),
      p.publicForms.internship+'?continue=https://example.org',
      'https://docs.google.com/forms/d/e/another-form/viewform',
      'mailto:unverified@theemersonempire.info',
      `mailto:${p.contactMailboxes.hr}?bcc=outside@example.org`,
      `mailto:${p.contactMailboxes.hr}?subject=Hello%0d%0aBcc:outside@example.org`,
      'javascript:alert(1)',
    ]) assert.equal(p.isApprovedPublicDestination(url),false,url);
  });
});
test('public registration permits exactly the 21 approved Eventbrite destinations', async () => {
  await policy('public-release','true',p => {
    assert.equal(p.approvedClassRegistrationUrls.length, 21);
    for (const url of p.approvedClassRegistrationUrls) {
      assert.equal(p.isApprovedPublicDestination(url), true);
      for (const changed of [url + '?redirect=https://example.org', url.replace('www.eventbrite.com', 'www.eventbrite.com.example.org'), url.replace('https:', 'http:'), url + '/edit']) assert.equal(p.isApprovedPublicDestination(changed), false);
    }
    assert.equal(p.isApprovedPublicDestination('https://www.eventbrite.com/e/unapproved-tickets-1'), false);
  });
  await policy('protected-review','true',p => {
    for (const url of p.approvedClassRegistrationUrls) assert.equal(p.isApprovedPublicDestination(url), false);
  });
});

test('unconfirmed public request links lead to the contact page while review links stay held', async () => {
  for (const [mode, expected] of [['public-release', '/inquiry'], ['protected-review', '#intake-held']]) {
    const server = await createServer({root:fileURLToPath(new URL('..',import.meta.url)),configFile:false,optimizeDeps:{noDiscovery:true,include:[]},define:{'import.meta.env.MODE':JSON.stringify(mode),'import.meta.env.VITE_COMPANY_PLATFORM':'"true"','import.meta.env.VITE_PUBLIC_INTAKE_RELEASE':'"true"','import.meta.env.DEV':'false'},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'});
    try {
      const page = await server.ssrLoadModule('/shared/development-preview.ts');
      assert.equal(page.intakeHref('https://example.org/unverified-form'), expected);
      const intake = await server.ssrLoadModule('/shared/public-intake.ts');
      assert.equal(page.intakeHref(intake.publicForms.internship), mode === 'public-release' ? intake.publicForms.internship : '#intake-held');
    } finally { await server.close(); }
  }
});
