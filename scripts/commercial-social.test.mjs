import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { socialAccountUrl, socialBrands, socialProfiles } from '../shared/social-profiles.ts';

const reviewed = {
  platform: 'instagram', status: 'owner-confirmed',
  url: 'https://www.instagram.com/example/',
  sourceReference: 'Synthetic fixture; not a published account', reviewedOn: '2026-12-12',
};

test('all five brands retain distinct social account configuration', () => {
  assert.deepEqual(socialBrands, ['helena', 'darin', 'TEE', 'TEA', 'EPDG']);
  for (const brand of socialBrands) {
    const profile = socialProfiles[brand];
    assert.ok(profile.name && profile.description && profile.websitePath);
    assert.deepEqual(profile.accounts.map(account => account.platform), ['linkedin', 'facebook', 'instagram']);
    assert.equal(new Set(profile.accounts.map(account => account.platform)).size, profile.accounts.length);
  }
});

test('only the six source-confirmed accounts are currently linked', () => {
  // Update deliberately alongside the registry after additional owner confirmation.
  const active = socialBrands.flatMap(brand => socialProfiles[brand].accounts
    .map(account => ({ brand, platform: account.platform, url: socialAccountUrl(account) }))
    .filter(account => account.url));
  assert.deepEqual(active, [
    { brand: 'TEE', platform: 'linkedin', url: 'https://www.linkedin.com/company/the-emerson-empire/' },
    { brand: 'TEE', platform: 'facebook', url: 'https://www.facebook.com/profile.php?id=61589315787826' },
    { brand: 'TEE', platform: 'instagram', url: 'https://www.instagram.com/theemersonempire/' },
    { brand: 'TEA', platform: 'facebook', url: 'https://www.facebook.com/profile.php?id=61589410794050' },
    { brand: 'TEA', platform: 'instagram', url: 'https://www.instagram.com/theemersonagency/' },
    { brand: 'EPDG', platform: 'facebook', url: 'https://www.facebook.com/profile.php?id=61589402754217' },
  ]);
  const pending = socialBrands.flatMap(brand => socialProfiles[brand].accounts).filter(account => account.status === 'pending');
  assert.equal(pending.length, 9);
  assert.equal(socialProfiles.helena.accounts.find(account => account.platform === 'facebook').status, 'pending');
  assert.equal(socialProfiles.darin.accounts.find(account => account.platform === 'facebook').status, 'pending');
  for (const account of pending) assert.equal(socialAccountUrl(account), null);
  assert.equal(socialAccountUrl({ ...reviewed, status: 'pending' }), null);
});

test('account links require source evidence and reject unsafe or tracking destinations', () => {
  assert.equal(socialAccountUrl(reviewed), reviewed.url);
  assert.equal(socialAccountUrl({ ...reviewed, sourceReference: '' }), null);
  assert.equal(socialAccountUrl({ ...reviewed, reviewedOn: 'unreviewed' }), null);
  for (const url of [
    'javascript:alert(1)', 'http://www.instagram.com/example/',
    'https://www.instagram.com.evil.invalid/example/', 'https://instagram.com@evil.invalid/example/',
    'https://user:pass@www.instagram.com/example/', 'https://www.instagram.com:444/example/',
    'https://www.instagram.com/example/?utm_source=tracking', 'https://www.instagram.com/example/#tracking',
    'https://www.instagram.com/accounts/', 'https://www.instagram.com/',
    'https://www.linkedin.com/company/example/',
  ]) assert.equal(socialAccountUrl({ ...reviewed, url }), null, url);
});

test('LinkedIn and Facebook accept reviewed profile shapes only', () => {
  assert.equal(socialAccountUrl({ ...reviewed, platform: 'linkedin', url: 'https://www.linkedin.com/in/example/' }), 'https://www.linkedin.com/in/example/');
  assert.equal(socialAccountUrl({ ...reviewed, platform: 'linkedin', url: 'https://www.linkedin.com/login/' }), null);
  assert.equal(socialAccountUrl({ ...reviewed, platform: 'facebook', url: 'https://www.facebook.com/profile.php?id=12345' }), 'https://www.facebook.com/profile.php?id=12345');
  assert.equal(socialAccountUrl({ ...reviewed, platform: 'facebook', url: 'https://www.facebook.com/profile.php?id=12345&redirect_uri=https://evil.invalid' }), null);
  assert.equal(socialAccountUrl({ ...reviewed, platform: 'facebook', url: 'https://www.facebook.com/sharer.php' }), null);
});

test('Facebook accepts only an exact profile path with one numeric id parameter', () => {
  const facebook = { ...reviewed, platform: 'facebook' };
  for (const id of ['61589315787826', '61589410794050', '61589402754217']) {
    const url = `https://www.facebook.com/profile.php?id=${id}`;
    assert.equal(socialAccountUrl({ ...facebook, url }), url);
  }
  for (const url of [
    'https://www.facebook.com/theemersonempire/',
    'https://www.facebook.com/profile.php',
    'https://www.facebook.com/profile.php/',
    'https://www.facebook.com/profile.php?id=',
    'https://www.facebook.com/profile.php?id=not-numeric',
    'https://www.facebook.com/profile.php?id=123&id=456',
    'https://www.facebook.com/profile.php?id=123&utm_source=tracking',
    'https://www.facebook.com/profile.php?utm_source=tracking&id=123',
    'https://www.facebook.com/profile.php?ID=123',
    'https://www.facebook.com/profile.php?id=%31%32%33',
    'https://www.facebook.com/profile.php?id=123&',
    'https://www.facebook.com/profile.php?id=123#tracking',
    'https://someone@www.facebook.com/profile.php?id=123',
    'https://www.facebook.com.evil.invalid/profile.php?id=123',
  ]) assert.equal(socialAccountUrl({ ...facebook, url }), null, url);
});

test('retained company components do not regress to another brand or a share redirect', () => {
  const sourceFiles = {
    TEE: ['Emerson_Empire/src/Components/Umbrella/Footer.tsx'],
    TEA: ['Agency_LandingPage/src/Components/Umbrella/Contact.tsx', 'Agency_LandingPage/src/Components/Umbrella/Footer.tsx', 'Agency_LandingPage/src/Components/EducationPage/EducationPageFooter.tsx'],
    EPDG: ['EPDG-Landing-Page/src/components/EPDG/EPDGFooter.tsx', 'EPDG-Landing-Page/src/components/EPDG/links.ts'],
  };
  for (const [brand, files] of Object.entries(sourceFiles)) {
    const expected = socialAccountUrl(socialProfiles[brand].accounts.find(account => account.platform === 'facebook'));
    assert.ok(expected);
    for (const file of files) {
      const source = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
      const destinations = [...source.matchAll(/https:\/\/(?:www\.)?facebook\.com\/[^\s'"<>]+/g)].map(match => match[0]);
      assert.ok(destinations.length, `Expected a Facebook destination in ${file}`);
      assert.ok(destinations.every(url => url === expected), `Incorrect company Facebook identity in ${file}`);
    }
  }
});
