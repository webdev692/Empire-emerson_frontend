import type { CommercialOfferRegistry, RegisteredCommercialOffer, OfferOwnerBrand } from './commercial-offer-registry.mjs';
export type CatalogFilters = { ownerBrand?: OfferOwnerBrand; serviceId?: RegisteredCommercialOffer['serviceId']; pricing?: 'all' | 'free' | 'priced' | 'quote'; flagship?: boolean };
export type PublicSalesCollateral = {
  id: string; title: string; kind: 'catalog' | 'brochure' | 'prospectus' | 'presentation';
  audience: 'customer' | 'internal'; status: 'draft' | 'released' | 'withdrawn';
  version: string; sha256: string; destination: string; offerIds: string[];
  approval: { version: string; sha256: string; destination: string; offerIds: string[]; registryVersion: string; publicationApproved: boolean; rightsApproved: boolean; accessibilityReviewed: boolean; identityApproved: boolean };
};
export function selectCatalogOffers(registry: CommercialOfferRegistry, filters?: CatalogFilters): RegisteredCommercialOffer[];
export function visibleSalesCollateral(registry: CommercialOfferRegistry, entries: unknown, options?: { offerId?: string }): PublicSalesCollateral[];
