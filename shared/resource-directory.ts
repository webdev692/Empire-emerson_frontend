export type PublicResourceListing = {
  id: string; title: string; provider: string; summary: string; audience: string;
  sourceUrl: string; destinationUrl: string; verifiedOn: string; accessConditions: string;
  relationship: 'independent' | 'referral' | 'affiliate';
  disclosure: string | null;
  publicationApproved: boolean; verificationApproved: boolean; relationshipApproved: boolean;
  affiliateAccountApproved: boolean; affiliateUrl: string | null;
};

/** Reviewed public configuration only. Original planning candidates, commission
 * claims, proposed fees and unapproved affiliate URLs remain outside this repo.
 */
export const publicResourceDirectory: PublicResourceListing[] = [];
export const publicNewsletterIdentity: { name: string | null; publicationApproved: boolean } = { name: null, publicationApproved: false };
export const resourceMembershipStatus = 'concept-only' as const;

const text = (value: unknown, max: number): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
function approvedHttps(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash || !url.hostname.includes('.') || /^[0-9.]+$/.test(url.hostname) || /(?:^|\.)(?:localhost|local|internal)$/.test(url.hostname)) return null;
    for (const key of url.searchParams.keys()) if (/^(?:email|name|token|access_token|authorization|password|session|customer|user_id)$/i.test(key)) return null;
    if (/%40|@/.test(url.search)) return null;
    return url.href;
  } catch { return null; }
}
const hasTrackingQuery = (value: string) => [...new URL(value).searchParams.keys()].some(key => /^(?:utm_|aff|affiliate|ref(?:erral)?$|tracking|gclid$|fbclid$|msclkid$)/i.test(key));

export function visibleResourceDirectory(listings = publicResourceDirectory) {
  const seen = new Set<string>();
  return listings.flatMap(listing => {
    if (!listing || listing.publicationApproved !== true || listing.verificationApproved !== true || !/^[a-z][a-z0-9-]{1,79}$/.test(listing.id) || seen.has(listing.id)) return [];
    if (!text(listing.title, 160) || !text(listing.provider, 160) || !text(listing.summary, 800) || !text(listing.audience, 400) || !text(listing.accessConditions, 800) || !/^\d{4}-\d{2}-\d{2}$/.test(listing.verifiedOn) || !Number.isFinite(Date.parse(listing.verifiedOn)) || new Date(listing.verifiedOn).toISOString().slice(0, 10) !== listing.verifiedOn) return [];
    const sourceUrl = approvedHttps(listing.sourceUrl);
    const directUrl = approvedHttps(listing.destinationUrl);
    if (!sourceUrl || !directUrl || hasTrackingQuery(sourceUrl) || !['independent', 'referral', 'affiliate'].includes(listing.relationship)) return [];
    let href = directUrl;
    if (listing.relationship === 'independent') {
      if (listing.affiliateUrl !== null || hasTrackingQuery(directUrl)) return [];
    } else {
      if (listing.relationshipApproved !== true || !text(listing.disclosure, 1000)) return [];
      if (listing.relationship === 'affiliate') {
        if (listing.affiliateAccountApproved !== true || !listing.affiliateUrl) return [];
        const affiliateUrl = approvedHttps(listing.affiliateUrl);
        if (!affiliateUrl) return [];
        href = affiliateUrl;
      } else if (listing.affiliateUrl !== null) return [];
    }
    seen.add(listing.id);
    return [{ ...listing, href, sourceUrl, rel: listing.relationship === 'independent' ? 'noopener noreferrer' : 'sponsored nofollow noopener noreferrer' }];
  });
}

export function newsletterDisplayName(identity = publicNewsletterIdentity) {
  return identity.publicationApproved === true && text(identity.name, 80) ? identity.name.trim() : null;
}
