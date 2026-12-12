import registryData from './commercial-offer-registry.json';
import { getInquiryOffer, validateOfferRegistry } from './commercial-offer-registry.mjs';
import type { CommercialOfferRegistry, OfferOwnerBrand } from './commercial-offer-registry.mjs';

/** Public commercial content. Contains no customer records, private evidence or secrets. */
export const commercialServiceIds = [
  'general',
  'research-communication',
  'operations-sports',
  'institutional-training',
  'educational-resources',
  'partnership',
  'sponsorship',
  'digital-resources',
] as const;

export type CommercialServiceId = typeof commercialServiceIds[number];
const importedRegistry = registryData as CommercialOfferRegistry;
if (!validateOfferRegistry(importedRegistry).valid || importedRegistry.offers.some(offer => ['hold', 'draft'].includes(offer.status) || !offer.publication.previewApproved)) {
  throw new Error('Commercial offer projection is not approved for preview.');
}
/** Only a reviewed projection belongs here; original registries remain outside public source. */
export const commercialOfferRegistry = importedRegistry;

export function registeredCommercialOffers({ ownerBrand, serviceId, flagship = false }: { ownerBrand?: OfferOwnerBrand; serviceId?: CommercialServiceId; flagship?: boolean } = {}) {
  return commercialOfferRegistry.offers.filter(offer => (!ownerBrand || offer.ownerBrand === ownerBrand) && (!serviceId || offer.serviceId === serviceId) && (!flagship || offer.flagship));
}

export function commercialOfferInquiryHref(offerId: string) {
  const offer = getInquiryOffer(commercialOfferRegistry, offerId, { preview: true });
  return offer ? `/commercial-inquiry?service=${encodeURIComponent(offer.serviceId)}&offer=${encodeURIComponent(offer.id)}` : null;
}

/** Source handoff categories; no unsupplied offer identifier, price or legal entity is inferred. */
export const enterpriseServicePathways: { title: string; summary: string; service: CommercialServiceId }[] = [
  { title: 'Partnership discovery', summary: 'Clarify shared goals, the people involved and the responsibilities each organization can take on.', service: 'partnership' },
  { title: 'Project scoping', summary: 'Define the problem, outputs, limits and delivery responsibilities before commissioning work.', service: 'general' },
  { title: 'Cross-brand professional support', summary: 'Coordinate complementary research, communication and operations work through one agreed project scope.', service: 'general' },
  { title: 'Corporate sponsorship', summary: 'Discuss a defined educational initiative with transparent recognition, costs and fulfillment obligations.', service: 'sponsorship' },
  { title: 'Enterprise coordination', summary: 'Bring project owners, milestones and handoffs into a shared plan while retaining each provider’s responsibilities.', service: 'general' },
  { title: 'Resource licensing', summary: 'Discuss intended audiences and permitted uses for original materials. Rights and accessible formats require review before licensing.', service: 'digital-resources' },
  { title: 'Professional referrals', summary: 'Explore relevant introductions with permission and clear disclosures, without sharing private participant information.', service: 'partnership' },
];

export type CommercialService = {
  id: CommercialServiceId;
  path: string;
  title: string;
  provider: string;
  audience: string;
  summary: string;
  problem: string;
  outcomes: string[];
  scope: string[];
  boundary: string;
};

export const commercialServices: CommercialService[] = [
  {
    id: 'research-communication',
    path: '/research-communication',
    title: 'Research & professional communication',
    provider: 'Lyric Helena Emerson',
    audience: 'Nonprofits, educational organizations and professionals with a research or communication project.',
    summary: 'Turn a defined question, a collection of sources or a working draft into a clearer next step.',
    problem: 'A useful document starts with a precise question, credible sources and an audience in mind. Research and editorial support can help organize those decisions before the writing grows.',
    outcomes: ['A clearer research question and source plan', 'Readable professional documents with an identified audience', 'Educational material with a defined learning purpose'],
    scope: ['Research planning, literature and public-source synthesis', 'Professional writing, document review and editorial feedback', 'Nonprofit communications and educational curriculum development'],
    boundary: 'Work is scoped around lawful, ethical research and professional communication. Academic ghostwriting, completing assessed student work and regulated legal advice are excluded. Research support does not guarantee publication, funding or a particular finding.',
  },
  {
    id: 'operations-sports',
    path: '/operations-sports',
    title: 'Operations & sports administration',
    provider: 'Darin James',
    audience: 'Small businesses, community programs and sports organizations that need practical coordination.',
    summary: 'Give people, schedules and responsibilities a shared structure that supports reliable follow-through.',
    problem: 'When tasks live in separate messages and expectations are unclear, teams spend time reconstructing the plan. Operations support begins by understanding how the work is assigned, tracked and handed over.',
    outcomes: ['Clear ownership and communication routines', 'Usable onboarding and coordination documents', 'An agreed way to track priorities and outstanding work'],
    scope: ['Operations review and administrative workflow organization', 'Team onboarding, task coordination and communication routines', 'Sports-program administration, event coordination and sponsorship prospect research'],
    boundary: 'Services focus on administration and coordination. They do not include athlete representation, licensed sports-agent services, medical or legal advice, recruitment guarantees or a promise of sponsorship. The client retains organizational and safeguarding decisions.',
  },
  {
    id: 'institutional-training',
    path: '/institutional-training',
    title: 'Institutional training',
    provider: 'Emerson Professional Development Group',
    audience: 'Employers, nonprofits, education providers and community organizations planning group learning.',
    summary: 'Develop purposeful workshops around the people, responsibilities and skills in your organization.',
    problem: 'Group training works best when the learning objectives match the setting. Start with the audience, the skill to practice and what participants should be able to do afterward.',
    outcomes: ['Learning objectives connected to the group’s needs', 'Practical activities and participant resources', 'An agreed way to review participation and learning'],
    scope: ['Professional communication and workplace readiness', 'Team coordination, leadership and practical administrative skills', 'Research literacy, curriculum development and customized learning resources'],
    boundary: 'Learning is educational and non-accredited unless a specific credential is separately verified. Training does not guarantee employment, placement or professional licensure. Accessibility needs, delivery format, capacity and use rights are agreed before confirmation.',
  },
  {
    id: 'educational-resources',
    path: '/educational-resources',
    title: 'Education & administrative resources',
    provider: 'The Emerson Agency LLC',
    audience: 'Individuals, households and small-business owners seeking educational resources and better organization.',
    summary: 'Build financial understanding, organize practical information and prepare informed questions.',
    problem: 'Financial and business information can be difficult to act on when the next step is unclear. Educational resources and bounded administrative support help people organize records, understand terminology and prepare for appropriate specialist conversations.',
    outcomes: ['A clearer picture of records and questions to organize', 'Practical financial-literacy and entrepreneurship learning', 'An agreed administrative task with clear boundaries'],
    scope: ['Budgeting and household financial organization education', 'Entrepreneurship and small-business administrative resources', 'Financial-literacy workshops and appropriately scoped administrative support'],
    boundary: 'Resources provide general education, not individualized investment, legal, tax or financial advice. Any regulated service requires separate verification of qualifications, jurisdiction and scope. Do not send tax returns, account numbers, identity documents or other sensitive records through a general inquiry.',
  },
];

export function commercialInquiryHref(service: CommercialServiceId) {
  return `/commercial-inquiry?service=${encodeURIComponent(service)}`;
}

export const commercialPipelineStages = [
  'New Prospect', 'Qualified Lead', 'Contacted', 'Engaged', 'Discovery Scheduled',
  'Proposal Submitted', 'Negotiation', 'Closed Won', 'Payment Collected', 'Delivered', 'Renewal or Referral',
] as const;

export const resourceCategories = [
  { id: 'workbooks', name: 'Educational workbooks', description: 'Structured practice and reflection for professional learning.' },
  { id: 'professional-templates', name: 'Professional templates', description: 'Document and communication structures for everyday work.' },
  { id: 'management', name: 'Management resources', description: 'Team organization, onboarding and project coordination materials.' },
  { id: 'research', name: 'Research resources', description: 'Research planning, source evaluation and writing resources.' },
  { id: 'financial-literacy', name: 'Financial literacy materials', description: 'General budgeting and financial-organization education.' },
  { id: 'recorded-courses', name: 'Recorded courses', description: 'Learning resources with stated outcomes and accessible formats.' },
  { id: 'curriculum', name: 'Original curriculum bundles', description: 'Reviewed learning materials with clearly stated licensing terms.' },
] as const;

/** A future listing must have approved content, rights, accessible files and fulfillment before publication. */
export type CommercialResource = {
  id: string;
  category: typeof resourceCategories[number]['id'];
  title: string;
  description: string;
  status: 'draft' | 'in-review' | 'approved' | 'withdrawn';
  owner: string;
  reviewedOn: string | null;
  rightsApproved: boolean;
  accessibilityReviewed: boolean;
  fulfillmentReady: boolean;
};

// No uncreated or unreviewed products are exposed as inventory or available downloads.
export const commercialResources: CommercialResource[] = [];
