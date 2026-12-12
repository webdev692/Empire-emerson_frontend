import { getInquiryOffer, projectOfferRegistry, validateOfferRegistry } from './commercial-offer-registry.mjs';
import type { CommercialOfferRegistry } from './commercial-offer-registry.mjs';
import { publicCompanies } from './public-company-identity';

export const institutionalTrainingService = 'institutional-training' as const;
export const professionalTrainingPath = '/professional-training';
export const professionalTrainingOrigin = publicCompanies.EPDG.origin;
export const institutionalInquiryHref = `/commercial-inquiry?service=${institutionalTrainingService}`;
export const institutionalCapacityStatus = 'unconfirmed' as const;

export type InstitutionalDemonstration = {
  id: string; offerId: string; title: string; summary: string; paragraphs: string[];
  status: 'draft' | 'approved'; publicApproved: boolean; fictionalExample: boolean;
};
export type InstitutionalContent = { serviceCards: string[]; demonstrations: InstitutionalDemonstration[] };

/** Public configuration only. Never copy owner-review drafts or prices into this module.
 * Add only separately approved public copy; original demonstrations remain outside the repository.
 * Content approval does not confirm shared instructor capacity or enable scheduling.
 */
export const institutionalPublicContent: InstitutionalContent = { serviceCards: [], demonstrations: [] };

export function institutionalPageContent(registry: CommercialOfferRegistry, content = institutionalPublicContent) {
  const published = validateOfferRegistry(registry).valid ? projectOfferRegistry(registry).offers : [];
  const approvedOffer = (id: string) => {
    const source = published.find(offer => offer.id === id);
    if (!source || source.ownerBrand !== 'EPDG' || (source.serviceId !== institutionalTrainingService && !source.canonicalOfferId) || source.existingPublicCatalog || source.revenueType === 'existing_registration') return null;
    const offer = getInquiryOffer(registry, id);
    return offer && !offer.existingPublicCatalog && offer.revenueType !== 'existing_registration' ? offer : null;
  };
  const targets = new Set<string>();
  const services = [...new Set(content.serviceCards)].flatMap(id => {
    const offer = approvedOffer(id);
    if (!offer || targets.has(offer.id)) return [];
    targets.add(offer.id);
    return [{ id: offer.id, serviceId: offer.serviceId, title: offer.title, summary: offer.summary, inquiryHref: `/commercial-inquiry?service=${encodeURIComponent(offer.serviceId)}&offer=${encodeURIComponent(offer.id)}` }];
  });
  const seen = new Set<string>();
  const text = (value: string, max: number) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
  const demonstrations = content.demonstrations.filter(demo => {
    if (!/^[a-z][a-z0-9-]{1,79}$/.test(demo.id) || seen.has(demo.id) || demo.status !== 'approved' || demo.publicApproved !== true || demo.fictionalExample !== true || !approvedOffer(demo.offerId)) return false;
    if (!text(demo.title, 160) || !text(demo.summary, 600) || !Array.isArray(demo.paragraphs) || demo.paragraphs.length < 1 || demo.paragraphs.length > 10 || demo.paragraphs.some(paragraph => !text(paragraph, 2000))) return false;
    seen.add(demo.id);
    return true;
  }).map(demo => ({ id: demo.id, title: demo.title, summary: demo.summary, paragraphs: demo.paragraphs, label: 'Fictional example — not client work or a promised outcome.' }));
  return { services, demonstrations };
}
