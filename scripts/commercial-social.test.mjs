import test from 'node:test';
import assert from 'node:assert/strict';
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

test('only the three source-confirmed accounts are currently linked', () => {
  // Update deliberately alongside the registry after additional owner confirmation.
  const active = socialBrands.flatMap(brand => socialProfiles[brand].accounts
    .map(account => ({ brand, platform: account.platform, url: socialAccountUrl(account) }))
    .filter(account => account.url));
  assert.deepEqual(active, [
    { brand: 'TEE', platform: 'linkedin', url: 'https://www.linkedin.com/company/the-emerson-empire/' },
    { brand: 'TEE', platform: 'instagram', url: 'https://www.instagram.com/theemersonempire/' },
    { brand: 'TEA', platform: 'instagram', url: 'https://www.instagram.com/theemersonagency/' },
  ]);
  const pending = socialBrands.flatMap(brand => socialProfiles[brand].accounts).filter(account => account.status === 'pending');
  assert.equal(pending.length, 12);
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
