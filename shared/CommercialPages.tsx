/* eslint-disable react-refresh/only-export-components -- Shared route factory is consumed by the static prerenderer. */
import { Card, CardGrid, Faq, InquiryPanel, PublicHero, Section } from './PublicDesignSystem';
import type { PublicEntity, PublicPage } from './PublicDesignSystem';
import { leadershipProfiles } from './LeadershipData';
import { portraitMedia } from './public-media';
import {
  commercialInquiryHref,
  commercialOfferInquiryHref,
  commercialServices,
  enterpriseServicePathways,
  registeredCommercialOffers,
  resourceCategories,
} from './commercial-catalog';
import type { CommercialService, CommercialServiceId } from './commercial-catalog';
import type { OfferOwnerBrand } from './commercial-offer-registry.mjs';
import { professionalTrainingOrigin, professionalTrainingPath } from './institutional-training';
import { DigitalResourceProducts, ResourceAccess } from './DigitalResourceProducts';
import ResourceDirectoryPlanning from './ResourceDirectoryPlanning';

function InquiryLink({ service, label = 'Discuss your project' }: { service: CommercialServiceId; label?: string }) {
  return <a className="modern-button" href={commercialInquiryHref(service)} data-commercial-cta={service}>{label}</a>;
}

function ServiceLinks() {
  return <Section eyebrow="Find your next step" title="Explore the professional services directory.">
    <div className="modern-prose"><p>Compare research, operations, training and educational support across the Emerson companies.</p><a className="modern-button-secondary" href="/professional-services">View all professional services</a></div>
  </Section>;
}

function EngagementProcess() {
  return <Section eyebrow="How an engagement takes shape" title="Clear expectations before work begins.">
    <ol className="modern-rule-list">
      <li><strong>1. Describe the need</strong>Share your organization, the problem you want to address, your intended audience and any timing considerations. Keep the first inquiry free of confidential records.</li>
      <li><strong>2. Agree the scope</strong>Confirm the deliverables, hours or document limits, schedule, revisions, accessibility needs and responsibilities in a written proposal.</li>
      <li><strong>3. Confirm the arrangement</strong>Review availability, price, payment and cancellation terms before accepting an engagement. An inquiry alone is not a booking or purchase.</li>
    </ol>
  </Section>;
}

/** Records arrive only through the approved projection; no checkout or card-data controls. */
function RegisteredOfferCollection({ ownerBrand, serviceId, flagship = false }: { ownerBrand?: OfferOwnerBrand; serviceId?: CommercialServiceId; flagship?: boolean }) {
  const offers = registeredCommercialOffers({ ownerBrand, serviceId, flagship });
  if (!offers.length) return null;
  return <Section eyebrow="Professional packages" title={flagship ? 'Focused ways to begin.' : 'A defined scope for your inquiry.'} description="These packages are available for discussion. A written proposal confirms availability, delivery responsibilities, the contracting entity and final terms. An inquiry does not create a purchase or reserve a date.">
    <CardGrid>{offers.map(offer => {
      const href = commercialOfferInquiryHref(offer.id);
      return <Card key={offer.id} title={offer.title}>
        <p>{offer.summary}</p><p><strong>{offer.price.sourceText}</strong> · subject to agreed scope</p>
        <ul>{offer.scope.map(scope => <li key={scope}>{scope}</li>)}</ul>
        {offer.turnaround && <p><strong>Proposed delivery:</strong> {offer.turnaround}</p>}
        <details><summary>Scope limitations</summary><ul>{offer.exclusions.map(exclusion => <li key={exclusion}>{exclusion}</li>)}</ul></details>
        {offer.bundleComponents.length > 0 && <p>One coordinated package with separately assigned delivery responsibilities. Component work is included in the agreed package, not additional purchases.</p>}
        {href && <a className="modern-inline-link" href={href} data-commercial-cta={offer.serviceId} data-offer-id={offer.id}>Discuss this package</a>}
      </Card>;
    })}</CardGrid>
  </Section>;
}

/** Reused by the directory, partnership pages and the existing Project Studio. */
export function EnterpriseServicePlanning({ showStudioLink = true }: { showStudioLink?: boolean }) {
  return <Section eyebrow="The Emerson Empire" title="Plan work across people and organizations." description="Begin with the outcome, the people responsible and the boundaries of the project. Technical delivery and resource licensing require appropriate capacity, rights and safeguards before confirmation.">
    <CardGrid>{enterpriseServicePathways.map(pathway => <Card key={pathway.title} title={pathway.title}><p>{pathway.summary}</p><a className="modern-inline-link" href={commercialInquiryHref(pathway.service)} data-commercial-cta={pathway.service}>Discuss the scope</a></Card>)}</CardGrid>
    <div className="modern-prose"><p>Joint work uses one customer agreement for the agreed package. Internal delivery assignments and financial allocations do not create additional customer charges. Each proposal identifies the contracting entity; brand names alone do not establish legal ownership or tax treatment.</p>{showStudioLink && <a className="modern-inline-link" href="https://theemerson.netlify.app/project-studio">Explore the existing Empire Project Studio and project brief</a>}</div>
  </Section>;
}

function ServicesDirectory() {
  return <>
    <PublicHero eyebrow="Professional services" title="Knowledge into opportunity." description="Thoughtful research, practical coordination, purposeful learning and educational resources. Find the right starting point for your organization or project.">
      <a className="modern-button" href="#service-directory">Explore services</a>
      <a className="modern-button-secondary" href="/consultation">Find a consultation</a>
    </PublicHero>
    <Section id="service-directory" eyebrow="Four service pathways" title="Support with a defined purpose.">
      <CardGrid>{commercialServices.map(service => <Card key={service.id} title={service.title} href={service.path} label="Explore this service">
        <p className="modern-kicker">{service.provider}</p><p>{service.summary}</p><p>{service.audience}</p>
      </Card>)}</CardGrid>
    </Section>
    <Section tone="mist" eyebrow="People behind the work" title="Two distinct professional perspectives.">
      <CardGrid>
        <Card title="Lyric Helena Emerson" href="/professionals/helena-emerson" label="Explore Helena’s professional portfolio"><p>Independent scholarship, professional communication and educational program development.</p></Card>
        <Card title="Darin James" href="/professionals/darin-james" label="Explore Darin’s professional portfolio"><p>Business management, team coordination and an ongoing graduate focus in Sport Management.</p></Card>
        <Card title="Institutional collaboration" href="/partnership-inquiry" label="Discuss a partnership"><p>Connect organizational priorities with educational opportunities, shared resources and a clearly agreed contribution.</p></Card>
      </CardGrid>
    </Section>
    <RegisteredOfferCollection flagship />
    <EnterpriseServicePlanning />
    <EngagementProcess />
    <Section eyebrow="Learning and opportunity" title="Existing programs remain available through their own pathways.">
      <div className="modern-prose"><p>Individual classes, educational resources, fee-waiver information and internship applications keep their existing requirements and registration routes. A commercial inquiry does not enroll anyone in a program.</p><div className="modern-actions"><a className="modern-button-secondary" href="/classes">Classes and registration</a><a className="modern-button-secondary" href="/resources">Explore existing resources</a><a className="modern-inline-link" href="/services-pricing">Existing services and pricing catalog</a><a className="modern-inline-link" href="/resource-marketplace">Digital resource development</a><a className="modern-inline-link" href="/newsletter">Request resource updates</a></div></div>
    </Section>
  </>;
}

function ServiceLanding({ service, entity }: { service: CommercialService; entity: PublicEntity }) {
  return <>
    <PublicHero eyebrow={service.provider} title={service.title} description={service.summary}>
      <InquiryLink service={service.id} />
      <a className="modern-button-secondary" href="#service-scope">Explore the scope</a>
    </PublicHero>
    <Section eyebrow="Who this is for" title="Start with the work you need to accomplish.">
      <div className="modern-prose"><p><strong>{service.audience}</strong></p><p>{service.problem}</p></div>
    </Section>
    <Section id="service-scope" tone="mist" eyebrow="Areas of support" title="A scope built around your project.">
      <CardGrid>{service.scope.map((scope, index) => <Card key={scope} title={scope}><p>{service.outcomes[index]}</p></Card>)}</CardGrid>
    </Section>
    {service.id === 'research-communication' && <Section eyebrow="Research and professional practice" title="Read the work in context."><div className="modern-prose"><p>Helena brings independent scholarship, professional writing and educational program development to this work. Her academic archive labels research and conference records by their status. Publicly archived working papers are distinct from peer-reviewed publication.</p><div className="modern-actions"><a className="modern-inline-link" href="/professionals/helena-emerson">Helena’s professional portfolio</a><a className="modern-inline-link" href="/research">Research and scholarship</a></div></div></Section>}
    {service.id === 'operations-sports' && <Section eyebrow="Management and coordination" title="Practical organization, grounded in the team’s work."><div className="modern-prose"><p>Darin’s managing-partner responsibilities include operational planning, cross-team coordination and follow-through. He is pursuing an MBA with a Sport Management concentration. His professional page distinguishes company responsibilities from academic study.</p><a className="modern-inline-link" href="/professionals/darin-james">Darin’s professional portfolio</a></div></Section>}
    {service.id === 'institutional-training' && <Section eyebrow="Planning your group’s learning" title="Tell us what participants need to practice."><div className="modern-prose"><p>A useful training brief identifies the audience, existing knowledge, group size, delivery format and the tasks participants should be better prepared to carry out. Accessibility requests and material formats belong in that planning conversation.</p><ul><li>State the learning objectives and proposed activities.</li><li>Agree facilitator responsibilities, materials and a review method.</li><li>Confirm attendance, completion-documentation and licensing terms where relevant.</li></ul><p>Original curriculum examples and licensing terms are supplied only when the material has been reviewed for the proposed use.</p><a className="modern-inline-link" href="/classes">Looking for an individual class? View the current schedule.</a></div></Section>}
    {service.id === 'educational-resources' && <Section eyebrow="Use the existing library" title="Explore resources at your own pace."><CardGrid>
      <Card title="Financial understanding" href="/resources" label="Browse educational resources"><p>Start with general financial literacy, budgeting and the questions to ask an appropriate specialist.</p></Card>
      <Card title="Classes and workshops" href="/classes" label="View classes and registration"><p>Review the current class schedule, fees and fee-waiver information through the existing registration pathway.</p></Card>
      <Card title="Original resource development" href="/resource-marketplace" label="Explore planned resource categories"><p>Workbooks and templates require content, accessibility and rights review before they can be offered for download or purchase.</p></Card>
    </CardGrid></Section>}
    {service.id === 'institutional-training' ? <Section eyebrow="EPDG institutional planning" title="Plan your learning arrangement with EPDG."><div className="modern-prose"><p>Shared instructor capacity remains unconfirmed. Use EPDG’s professional training page to prepare the audience, learning objectives, access needs and delivery responsibilities before requesting an arrangement.</p><a className="modern-button-secondary" href={`${entity === 'EPDG' ? '' : professionalTrainingOrigin}${professionalTrainingPath}`}>Explore EPDG professional training</a></div></Section> : <RegisteredOfferCollection serviceId={service.id} />}
    <EngagementProcess />
    <Faq items={[
      { question: 'What should I include in an initial inquiry?', answer: <p>Share your organization or project, the audience, a brief description of the need and a preferred timeframe. Please leave out confidential documents, account details, student records and personal identifiers. Any necessary document exchange is arranged separately after the scope is agreed.</p> },
      { question: 'Does an inquiry reserve a date or confirm a price?', answer: <p>No. Availability, delivery schedule, price, included revisions and any cancellation terms must be confirmed in a written proposal. An inquiry is not a purchase or a commitment to deliver.</p> },
      { question: 'What are the service boundaries?', answer: <p>{service.boundary}</p> },
      ...(service.id === 'institutional-training' ? [{ question: 'Does commercial training change free classes or the internship program?', answer: <p>No. Existing classes, fee-waiver processes and program eligibility remain separate. The Global Internship Program has no participation fee. Commercial training does not create an accredited qualification or guarantee employment.</p> }] : []),
    ]} />
    <InquiryPanel title="Let’s define a useful next step."><p>Describe the need and the setting. We can use that information to determine an appropriate scope before any commitment.</p><InquiryLink service={service.id} label="Start a service inquiry" /></InquiryPanel>
    <ServiceLinks />
  </>;
}

function ProfessionalPortfolio({ entity, person }: { entity: PublicEntity; person: 'helena' | 'darin' }) {
  const isHelena = person === 'helena';
  const profile = leadershipProfiles.find(item => item.slug === (isHelena ? 'lyric-helena-emerson' : 'darin-latrelle-james'));
  if (!profile) return null;
  const serviceId = isHelena ? 'research-communication' : 'operations-sports';
  const focus = isHelena ? [
    { title: 'Research and scholarship', description: 'Political philosophy, institutional ethics, research literacy and the relationship between institutions and opportunity.' },
    { title: 'Professional communication', description: 'Research-informed writing, editorial review and clear communication for an identified audience.' },
    { title: 'Educational development', description: 'Program design, curriculum planning and accessible professional learning.' },
  ] : [
    { title: 'Operations and coordination', description: 'Organizational priorities, responsibility, administrative routines and practical follow-through.' },
    { title: 'Team development', description: 'Onboarding, dependable communication and coordination across teams.' },
    { title: 'Sports administration', description: 'An ongoing graduate focus in Sport Management, connected to business operations and organizational learning.' },
  ];
  return <>
    <PublicHero eyebrow="Professional portfolio" title={profile.name} image={portraitMedia(entity, profile.slug)} description={isHelena ? 'Independent scholar, political science student, entrepreneur and educational program developer. Connecting thoughtful research with practical communication and learning.' : 'Business management professional, Managing Partner and MBA student concentrating in Sport Management. Helping teams turn priorities into organized work.'}>
      <a className="modern-button" href={`/${serviceId}`}>{isHelena ? 'Research and communication services' : 'Operations and sports administration'}</a>
      <InquiryLink service={serviceId} label="Discuss a collaboration" />
    </PublicHero>
    <Section eyebrow="Professional background" title={isHelena ? 'Scholarship, education and enterprise.' : 'Management, teamwork and follow-through.'}>
      <div className="modern-prose"><p>{profile.summary[entity]}</p><p>{profile.contribution[entity]}</p>
        <p>{isHelena ? 'Helena is pursuing a Bachelor of Arts in Political Science at Southern New Hampshire University. Her independent scholarly work and educational leadership inform her research and communication interests; the degree is in progress.' : 'Darin completed his undergraduate business studies at Ferrum College in 2024 and is pursuing an MBA at Southern New Hampshire University with a Sport Management concentration. His company responsibilities and graduate learning inform a developing operations and sports-administration practice.'}</p>
        <a className="modern-inline-link" href={`/leadership/${profile.slug}`}>Read the existing company leadership profile</a>
      </div>
    </Section>
    <Section tone="mist" eyebrow="Areas of practice" title="A focused professional perspective."><CardGrid>{focus.map(item => <Card key={item.title} title={item.title}><p>{item.description}</p></Card>)}</CardGrid></Section>
    <Section eyebrow="Selected work and context" title={isHelena ? 'Explore the research and educational work.' : 'Explore the responsibilities behind the practice.'}>
      {isHelena ? <CardGrid>
        <Card title="Independent scholarship" href="/research" label="Explore the research archive"><p>Read the public research record and check each manuscript’s status. A working paper or conference presentation is not automatically a peer-reviewed publication.</p></Card>
        <Card title="Educational programs" href="/classes" label="Explore current classes"><p>View the existing professional-development class catalog and its registration, pricing and access information.</p></Card>
        <Card title="Professional identity" href={`/leadership/${profile.slug}`} label="Read the leadership profile"><p>Learn how research, program development and organizational direction connect in Helena’s founder role.</p></Card>
      </CardGrid> : <div className="modern-prose"><p>Darin’s public company record describes management responsibilities and coordination across the Emerson companies. These responsibilities are presented as role context, without claims of unverified client results.</p><ul>{profile.responsibilities.map(item => <li key={item}>{item}</li>)}</ul><p>Academic work and future demonstration templates must be labeled as coursework or examples. Client case studies and downloadable samples will be added only after review and permission.</p></div>}
    </Section>
    {profile.professionalLinks.length > 0 && <Section eyebrow="Public professional profiles" title="Follow the work to its source."><ul>{profile.professionalLinks.map(link => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}</ul></Section>}
    <RegisteredOfferCollection ownerBrand={isHelena ? 'HELENA' : 'DARIN'} flagship />
    <InquiryPanel title={isHelena ? 'A research, writing or educational project?' : 'A team or program that needs clearer coordination?'}><p>{isHelena ? 'Share the audience, the question and the kind of support you are considering.' : 'Share how the work is organized today and the responsibility you would like help clarifying.'}</p><InquiryLink service={serviceId} label="Start a professional inquiry" /></InquiryPanel>
    <ServiceLinks />
  </>;
}

function CollaborationPage({ sponsorship }: { sponsorship: boolean }) {
  const service = sponsorship ? 'sponsorship' : 'partnership';
  return <>
    <PublicHero eyebrow="The Emerson ecosystem" title={sponsorship ? 'Support accessible learning.' : 'Build a purposeful partnership.'} description={sponsorship ? 'Explore a sponsorship conversation around educational access, professional learning or a defined community initiative.' : 'Connect your organization’s work with education, practical resources and professional opportunity.'}>
      <InquiryLink service={service} label={sponsorship ? 'Start a sponsorship inquiry' : 'Start a partnership inquiry'} />
    </PublicHero>
    <Section eyebrow="Start with shared purpose" title={sponsorship ? 'A contribution with clear responsibilities.' : 'Define what we can accomplish together.'}>
      <CardGrid>{(sponsorship ? [
        { title: 'Educational access', text: 'Discuss support for an agreed educational initiative and the people it is intended to serve.' },
        { title: 'Professional learning', text: 'Explore support for group learning, reviewed resources or a defined workshop initiative.' },
        { title: 'Community initiatives', text: 'Identify a practical contribution, its purpose and the responsibilities of each organization.' },
      ] : [
        { title: 'Institutional and educational', text: 'Explore learning needs, curriculum interests and clearly scoped organizational collaboration.' },
        { title: 'Community and business', text: 'Discuss resource sharing, professional development or a practical project with shared responsibilities.' },
        { title: 'Referral relationships', text: 'Consider relevant referral pathways with transparent scope, disclosures and consent.' },
      ]).map(item => <Card key={item.title} title={item.title}><p>{item.text}</p></Card>)}</CardGrid>
    </Section>
    <Section tone="mist" eyebrow="A useful first conversation" title="Tell us the purpose, audience and proposed contribution."><div className="modern-prose"><ul><li>Your organization and the initiative you want to discuss.</li><li>The audience, goals, timing and intended contribution.</li><li>Any expectations about use of names, logos, content or recognition.</li><li>The person responsible for reviewing a written proposal.</li></ul><p>A proposal must define responsibilities, permissions, any financial terms and how results will be assessed. No existing partnership, charitable status, tax deductibility, audience reach or endorsement is implied by these pages.</p></div></Section>
    <RegisteredOfferCollection serviceId={service} />
    {!sponsorship && <EnterpriseServicePlanning />}
    <Faq items={[
      { question: 'Is a sponsorship package already available to purchase?', answer: <p>No. This page opens a conversation. Contribution, benefits, recognition, payment and cancellation terms require a reviewed agreement; no payment is collected here.</p> },
      { question: 'Can an organization’s name or logo appear immediately?', answer: <p>No. Public recognition or use of a name, logo or testimonial requires permission and agreement about the wording and placement.</p> },
      { question: 'How are learning programs protected?', answer: <p>Program eligibility and participation conditions remain with the responsible program. The Global Internship Program remains free to join; a commercial relationship does not purchase selection, academic credit or employment.</p> },
    ]} />
    <InquiryPanel title="Begin with a clearly defined idea."><p>Send a concise description without private participant information or confidential documents.</p><InquiryLink service={service} label={sponsorship ? 'Discuss sponsorship' : 'Discuss partnership'} /></InquiryPanel>
    <ServiceLinks />
  </>;
}

function ResourceMarketplace() {
  return <>
    <PublicHero eyebrow="Digital resource marketplace · In development" title="Practical resources, carefully prepared." description="A planned home for original workbooks, professional templates and learning materials across the Emerson ecosystem.">
      <a className="modern-button" href="/resources">Browse existing educational resources</a>
      <InquiryLink service="digital-resources" label="Discuss a resource need" />
    </PublicHero>
    <Section eyebrow="Publication status" title="No marketplace products are currently offered for sale."><div className="modern-prose"><p>The categories below describe the marketplace being developed. They are not available products, download links or preorders. Existing public educational resources remain available through the resource library.</p><p>Before a product is listed, its original content, rights, accessible format, permitted uses, support, price and delivery process must be reviewed. A purchase option will appear only when those requirements are met.</p></div></Section>
    <ResourceAccess />
    <DigitalResourceProducts />
    <ResourceDirectoryPlanning />
    <Section tone="mist" eyebrow="Planned collections" title="Resources organized around how people work and learn."><CardGrid>{resourceCategories.map(category => <Card key={category.id} title={category.name}><p>{category.description}</p><p><strong>Collection in development</strong></p></Card>)}</CardGrid></Section>
    <Section eyebrow="What a future listing will explain" title="Know what you can use before you purchase."><div className="modern-prose"><ul><li>The creator, intended audience and learning or practical purpose.</li><li>Exactly which files, formats and accessibility features are included.</li><li>Whether use is individual, organizational or covered by a separate license.</li><li>The total price, delivery method and support or refund terms.</li><li>Any educational or professional limitations relevant to the material.</li></ul><p>No card details or payment information are collected on this page.</p></div></Section>
    <ServiceLinks />
  </>;
}

/** Add these entries to the existing public page registry; existing program routes are preserved. */
export function createCommercialPages(entity: PublicEntity): PublicPage[] {
  return [
    { path: '/professional-services', title: 'Professional Services', description: 'Explore research, professional communication, operations, sports administration, institutional training and educational resources across the Emerson companies.', content: <ServicesDirectory /> },
    { path: '/professionals/helena-emerson', title: 'Lyric Helena Emerson — Professional Portfolio', description: 'Explore Helena’s independent scholarship, educational program development and research and professional communication services.', content: <ProfessionalPortfolio entity={entity} person="helena" /> },
    { path: '/professionals/darin-james', title: 'Darin James — Professional Portfolio', description: 'Explore Darin’s business management, team coordination and developing operations and sports-administration practice.', content: <ProfessionalPortfolio entity={entity} person="darin" /> },
    ...commercialServices.map(service => ({ path: service.path, title: service.title, description: `${service.provider}: ${service.summary}`, content: <ServiceLanding service={service} entity={entity} /> })),
    { path: '/partnership-inquiry', title: 'Partnership Opportunities', description: 'Discuss institutional, educational, community and referral partnerships with clearly defined responsibilities across the Emerson ecosystem.', content: <CollaborationPage sponsorship={false} /> },
    { path: '/sponsorship-inquiry', title: 'Sponsorship Opportunities', description: 'Explore support for accessible learning, professional development and defined community initiatives through a scoped sponsorship conversation.', content: <CollaborationPage sponsorship /> },
    { path: '/resource-marketplace', title: 'Digital Resource Marketplace — In Development', description: 'Explore the planned original workbook, template, research and curriculum collections. No marketplace products are currently offered for sale.', content: <ResourceMarketplace /> },
  ];
}
