import { useId, useState } from 'react';
import { Card, CardGrid, Section } from './PublicDesignSystem';
import { commercialOfferRegistry } from './commercial-catalog';
import { selectCatalogOffers, visibleSalesCollateral } from './commercial-sales.mjs';
import type { CatalogFilters } from './commercial-sales.mjs';
import type { CommercialOfferRegistry, OfferOwnerBrand } from './commercial-offer-registry.mjs';
import collateralData from './commercial-collateral.json';
import { trackCommercial } from './commercial-attribution';

const brands: Record<OfferOwnerBrand, string> = { HELENA: 'Helena Emerson', DARIN: 'Darin James', TEE: 'The Emerson Empire', TEA: 'The Emerson Agency LLC', EPDG: 'Emerson Professional Development Group' };
const services: Record<string, string> = { general: 'Project coordination', 'research-communication': 'Research and communication', 'operations-sports': 'Operations and sports administration', 'institutional-training': 'Institutional training', 'educational-resources': 'Educational resources', partnership: 'Partnerships', sponsorship: 'Sponsorships', 'digital-resources': 'Digital resources' };

export default function CommercialCatalog({ registry = commercialOfferRegistry, collateral = collateralData, ownerBrand, serviceId, flagship = false, filterable = true, showEmpty = true }: Omit<CatalogFilters, 'pricing'> & { registry?: CommercialOfferRegistry; collateral?: unknown; filterable?: boolean; showEmpty?: boolean }) {
  const id = useId();
  const [brand, setBrand] = useState('');
  const [service, setService] = useState('');
  const [pricing, setPricing] = useState<CatalogFilters['pricing']>('all');
  const available = selectCatalogOffers(registry, { ownerBrand, serviceId, flagship });
  const offers = selectCatalogOffers(registry, { ownerBrand: ownerBrand || (brand || undefined) as OfferOwnerBrand | undefined, serviceId: serviceId || (service || undefined) as CatalogFilters['serviceId'], flagship, pricing });
  if (!available.length && !showEmpty) return null;
  return <Section id={filterable ? 'commercial-catalog' : undefined} eyebrow="Professional packages" title={available.length ? 'Find a scope that fits your needs.' : 'Explore the service areas while packages are prepared.'} description="A written proposal confirms availability, delivery responsibilities, the contracting entity and final terms. An inquiry does not create a purchase or reserve a date.">
    {!available.length ? <div className="modern-prose"><p>No service packages or sales brochures are released in this catalog yet. You can explore the service areas and describe your project through the existing inquiry route.</p><div className="modern-actions"><a className="modern-inline-link" href="/commercial-inquiry">Describe your project</a><a className="modern-inline-link" href="/classes">View classes and registration</a><a className="modern-inline-link" href="/resources">Browse existing educational resources</a></div></div> : <>
      {filterable && <fieldset className="commercial-catalog-filters"><legend>Filter service packages</legend>
        {!ownerBrand && <div><label htmlFor={`${id}-brand`}>Provider</label><select id={`${id}-brand`} value={brand} onChange={event => setBrand(event.target.value)}><option value="">All providers</option>{Object.entries(brands).filter(([key]) => available.some(offer => offer.ownerBrand === key)).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></div>}
        {!serviceId && <div><label htmlFor={`${id}-service`}>Service area</label><select id={`${id}-service`} value={service} onChange={event => setService(event.target.value)}><option value="">All service areas</option>{Object.entries(services).filter(([key]) => available.some(offer => offer.serviceId === key)).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></div>}
        <div><label htmlFor={`${id}-pricing`}>Pricing</label><select id={`${id}-pricing`} value={pricing} onChange={event => setPricing(event.target.value as CatalogFilters['pricing'])}><option value="all">All pricing</option><option value="free">Free</option><option value="priced">Priced scope</option><option value="quote">Quote required</option></select></div>
        <button className="modern-button-secondary" type="button" onClick={() => { setBrand(''); setService(''); setPricing('all'); }}>Reset filters</button>
      </fieldset>}
      <p role="status" aria-live="polite" aria-atomic="true">{offers.length} {offers.length === 1 ? 'package matches' : 'packages match'} your selection.</p>
      {!offers.length && <p>Try another provider, service area or pricing option.</p>}
      <CardGrid>{offers.map(offer => <Card key={offer.id} title={offer.title}>
        <p className="modern-kicker">{brands[offer.ownerBrand]}</p><p>{offer.summary}</p><p><strong>{offer.price.sourceText}</strong> · subject to agreed scope</p>
        <ul>{offer.scope.map(scope => <li key={scope}>{scope}</li>)}</ul>
        {offer.turnaround && <p><strong>Proposed delivery:</strong> {offer.turnaround}</p>}
        <details><summary>Scope limitations</summary><ul>{offer.exclusions.map(exclusion => <li key={exclusion}>{exclusion}</li>)}</ul></details>
        {offer.bundleComponents.length > 0 && <p>One coordinated package with separately assigned delivery responsibilities. Component work is included in the agreed package.</p>}
        <a className="modern-inline-link" href={`/commercial-inquiry?service=${encodeURIComponent(offer.serviceId)}&offer=${encodeURIComponent(offer.id)}`} data-commercial-cta={offer.serviceId} data-offer-id={offer.id}>Discuss this package</a>
        {visibleSalesCollateral(registry, collateral, { offerId: offer.id }).map(asset => <p key={asset.id}><a className="modern-inline-link" href={asset.destination} referrerPolicy="no-referrer" onClick={() => trackCommercial('collateral_open', offer.serviceId, offer.id, { id: asset.id, version: asset.version })}>Read {asset.title}<span className="modern-sr-only"> — {asset.destination.endsWith('.pdf') ? 'PDF' : 'PowerPoint'}, version {asset.version}</span></a></p>)}
      </Card>)}</CardGrid>
    </>}
  </Section>;
}
