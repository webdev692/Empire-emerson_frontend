import registryData from './commercial-offer-registry.json';
import { getInquiryOffer } from './commercial-offer-registry.mjs';
import type { CommercialOfferRegistry } from './commercial-offer-registry.mjs';

// Add only separately reviewed educational offer IDs. Historical guide entries
// do not authorize publication or a regulated tax-preparation service.
const approvedEducationalOfferIds: string[] = [];

export default function AgencyServiceAvailability({ registry = registryData as CommercialOfferRegistry, offerIds = approvedEducationalOfferIds }: { registry?: CommercialOfferRegistry; offerIds?: string[] }) {
  const offers = [...new Set(offerIds)].flatMap(id => {
    const offer = getInquiryOffer(registry, id);
    return offer && offer.id === id && offer.ownerBrand === 'TEA' && offer.serviceId === 'educational-resources' && offer.status === 'approved' && !offer.existingPublicCatalog ? [offer] : [];
  });
  return <div className="agency-estimates">
    {offers.length ? <div className="cp-grid">{offers.map(offer => <article className="cp-card" key={offer.id}><h3>{offer.title}</h3><p>{offer.summary}</p><a href={`/commercial-inquiry?service=educational-resources&offer=${encodeURIComponent(offer.id)}`}>Ask about this educational resource</a></article>)}</div> : <p>Current educational service details are under review. No paid service or price is available from this section.</p>}
    <p>Paid tax preparation is not offered through this website. You can use the educational resources and official free-filing information without purchasing a service.</p>
  </div>;
}
