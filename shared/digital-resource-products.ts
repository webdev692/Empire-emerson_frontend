import { commercialOfferRegistry } from './commercial-catalog';
import { getInquiryOffer } from './commercial-offer-registry.mjs';
import type { CommercialOfferRegistry } from './commercial-offer-registry.mjs';

export type PublicResourceProduct = {
  productId: string;
  version: string;
  title: string;
  summary: string;
  audience: string;
  formats: string[];
  accessibility: string;
  license: string;
  support: string;
  access: 'free' | 'entitlement';
  status: 'draft' | 'approved';
  publicationApproved: boolean;
  downloadApproved: boolean;
};

/** Only approved public metadata belongs here. No private packages, draft prices,
 * storage keys, customer data or owner-review copy may enter a browser bundle.
 * The server independently authorizes every download and released version.
 */
export const publicResourceProducts: PublicResourceProduct[] = [];

export function visibleResourceProducts(products = publicResourceProducts, registry: CommercialOfferRegistry = commercialOfferRegistry) {
  const seen = new Set<string>();
  const text = (value: string, max: number) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
  return products.filter(product => {
    const key = `${product.productId}@${product.version}`;
    if (product.status !== 'approved' || product.publicationApproved !== true || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(product.productId) || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(product.version) || seen.has(key)) return false;
    const offer = getInquiryOffer(registry, product.productId);
    if (!offer || offer.id !== product.productId || offer.status !== 'approved' || offer.existingPublicCatalog || ['existing_registration', 'alias'].includes(offer.revenueType || '')) return false;
    if (product.access === 'free' ? offer.price.kind !== 'free' || offer.price.amountMinor !== 0 : !['fixed', 'from', 'recurring', 'quote'].includes(offer.price.kind)) return false;
    if (!['free', 'entitlement'].includes(product.access) || typeof product.downloadApproved !== 'boolean' || !text(product.title, 160) || !text(product.summary, 1200) || !text(product.audience, 600) || !Array.isArray(product.formats) || product.formats.length < 1 || product.formats.length > 10 || product.formats.some(format => !text(format, 100)) || !text(product.accessibility, 1200) || !text(product.license, 1600) || !text(product.support, 1200)) return false;
    seen.add(key);
    return true;
  });
}
