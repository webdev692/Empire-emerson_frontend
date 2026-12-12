/**
 * Public social account registry. Add accounts here only after matching the
 * account to its brand. A historical audit or another brand's footer is not
 * sufficient evidence. Pending entries deliberately have no destination.
 *
 * source-confirmed means the link matches the brand's current public source
 * or a reviewed account audit. It does not authorize a live account change.
 * Use owner-confirmed only after the owner supplies or confirms the account.
 * Keep private account records and credentials out of this registry.
 */
export type SocialBrand = 'helena' | 'darin' | 'TEE' | 'TEA' | 'EPDG';
export type SocialPlatform = 'linkedin' | 'facebook' | 'instagram';

export const socialPlatformLabels: Record<SocialPlatform, string> = {
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  instagram: 'Instagram',
};

export type SocialAccount = { platform: SocialPlatform } & (
  | { status: 'pending' }
  | {
    status: 'source-confirmed' | 'owner-confirmed';
    url: string;
    sourceReference: string;
    reviewedOn: string;
  }
);

export type SocialBrandProfile = {
  name: string;
  description: string;
  websitePath: string;
  websiteLabel: string;
  accounts: readonly SocialAccount[];
};

export const socialBrands: readonly SocialBrand[] = ['helena', 'darin', 'TEE', 'TEA', 'EPDG'];

export const socialProfiles: Record<SocialBrand, SocialBrandProfile> = {
  helena: {
    name: 'Lyric Helena Emerson',
    description: 'Independent scholarship, professional communication and educational program development.',
    websitePath: '/professionals/helena-emerson',
    websiteLabel: 'Explore Helena’s professional portfolio',
    accounts: [{ platform: 'linkedin', status: 'pending' }, { platform: 'facebook', status: 'pending' }, { platform: 'instagram', status: 'pending' }],
  },
  darin: {
    name: 'Darin James',
    description: 'Business management, team coordination and operations and sports administration.',
    websitePath: '/professionals/darin-james',
    websiteLabel: 'Explore Darin’s professional portfolio',
    accounts: [{ platform: 'linkedin', status: 'pending' }, { platform: 'facebook', status: 'pending' }, { platform: 'instagram', status: 'pending' }],
  },
  TEE: {
    name: 'The Emerson Empire',
    description: 'The wider Emerson ecosystem: community, education and opportunity.',
    websitePath: 'https://theemerson.netlify.app/',
    websiteLabel: 'Explore The Emerson Empire',
    accounts: [
      { platform: 'linkedin', status: 'source-confirmed', url: 'https://www.linkedin.com/company/the-emerson-empire/', sourceReference: 'Emerson_Empire/src/Components/Umbrella/Footer.tsx; Emerson_Empire/src/Components/Umbrella/Contact.tsx', reviewedOn: '2026-12-12' },
      { platform: 'facebook', status: 'source-confirmed', url: 'https://www.facebook.com/profile.php?id=61589315787826', sourceReference: 'Batch A public company Page URL review, 2026-12-12', reviewedOn: '2026-12-12' },
      { platform: 'instagram', status: 'source-confirmed', url: 'https://www.instagram.com/theemersonempire/', sourceReference: 'Emerson_Empire/src/Components/Umbrella/Footer.tsx; Emerson_Empire/src/Components/Umbrella/Contact.tsx', reviewedOn: '2026-12-12' },
    ],
  },
  TEA: {
    name: 'The Emerson Agency LLC',
    description: 'Financial education, practical resources and thoughtful guidance.',
    websitePath: 'https://emersonagency.netlify.app/',
    websiteLabel: 'Explore The Emerson Agency',
    accounts: [
      { platform: 'linkedin', status: 'pending' },
      { platform: 'facebook', status: 'source-confirmed', url: 'https://www.facebook.com/profile.php?id=61589410794050', sourceReference: 'Batch A public company Page URL review, 2026-12-12', reviewedOn: '2026-12-12' },
      { platform: 'instagram', status: 'source-confirmed', url: 'https://www.instagram.com/theemersonagency/', sourceReference: 'Agency_LandingPage/src/Components/Umbrella/Footer.tsx; Agency_LandingPage/src/Components/EducationPage/EducationPageFooter.tsx', reviewedOn: '2026-12-12' },
    ],
  },
  EPDG: {
    name: 'Emerson Professional Development Group',
    description: 'Scholarship, professional learning and institutional training.',
    websitePath: 'https://emersonprofessionaldevelopment.netlify.app/',
    websiteLabel: 'Explore Emerson Professional Development',
    accounts: [
      { platform: 'linkedin', status: 'pending' },
      { platform: 'facebook', status: 'source-confirmed', url: 'https://www.facebook.com/profile.php?id=61589402754217', sourceReference: 'Batch A public company Page URL review, 2026-12-12', reviewedOn: '2026-12-12' },
      { platform: 'instagram', status: 'pending' },
    ],
  },
};

/** Fail closed for pending, malformed, tracking or non-profile destinations. */
export function socialAccountUrl(account: SocialAccount): string | null {
  if (account.status === 'pending' || !account.sourceReference.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(account.reviewedOn)) return null;
  try {
    const url = new URL(account.url);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return null;
    const allowedHosts: Record<SocialPlatform, readonly string[]> = {
      linkedin: ['linkedin.com', 'www.linkedin.com'],
      facebook: ['facebook.com', 'www.facebook.com'],
      instagram: ['instagram.com', 'www.instagram.com'],
    };
    if (!allowedHosts[account.platform].includes(url.hostname)) return null;
    if (account.platform === 'facebook') {
      // Numeric Page identity avoids ambiguous personal/company handles and share redirects.
      return url.pathname === '/profile.php' && /^\?id=\d+$/.test(url.search) ? url.href : null;
    }
    if (url.search) return null;
    const pathPattern = account.platform === 'linkedin'
      ? /^\/(?:in|company)\/[a-zA-Z0-9._%-]+\/?$/
      : /^\/[a-zA-Z0-9._]+\/?$/;
    if (!pathPattern.test(url.pathname)) return null;
    const reservedPaths = ['about', 'accounts', 'business', 'dialog', 'explore', 'help', 'login', 'oauth', 'p', 'privacy', 'reel', 'share', 'sharer.php', 'terms'];
    if (reservedPaths.includes(url.pathname.replaceAll('/', '').toLowerCase())) return null;
    return url.href;
  } catch {
    return null;
  }
}
