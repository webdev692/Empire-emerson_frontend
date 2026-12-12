import { Card, CardGrid, InquiryPanel, PublicHero, Section } from '../../../shared/PublicDesignSystem';
import { EditorialFeature } from '../../../shared/EditorialDesign';
import { mediaAsset } from '../../../shared/public-media';
import { commercialOfferRegistry } from '../../../shared/commercial-catalog';
import { institutionalCapacityStatus, institutionalInquiryHref, institutionalPageContent, institutionalTrainingService } from '../../../shared/institutional-training';

export default function ProfessionalTraining() {
  const { services, demonstrations } = institutionalPageContent(commercialOfferRegistry);
  return <>
    <PublicHero eyebrow="Professional training" title="Turn a professional skill into a considered practice." description="Learning that combines clear objectives, guided application, feedback and an honest account of progress.">
      <a className="modern-button" href="#institutional-planning">Plan organizational learning</a>
      <a className="modern-button-secondary" href="/classes">Find an individual class</a>
    </PublicHero>
    <Section title="What professional learning can include"><CardGrid>
      <Card title="Communication & collaboration"><p>Practice asking useful questions, documenting decisions and explaining work for its intended audience.</p></Card>
      <Card title="Digital & organizational skills"><p>Explore appropriate tools, workflows, task planning and responsible information handling.</p></Card>
      <Card title="Leadership & professional judgment"><p>Examine evidence, recognize limits and use feedback to improve how a task is approached.</p></Card>
    </CardGrid></Section>
    <EditorialFeature asset={mediaAsset('epdg-shared-standards')} reverse title="Plan learning around a specific need" tone="mist"><p>Individuals can explore existing classes and structured learning pathways. Organizations can discuss a workshop or training arrangement with clear learning objectives, an appropriate audience, access needs and assessment expectations.</p><p>Format, availability, fees and any tailored scope must be confirmed before a commitment is made. Educational completion does not by itself establish an occupational license, accreditation or guaranteed employment outcome.</p><a className="modern-inline-link" href="/classes">Browse the current class descriptions →</a></EditorialFeature>
    <Section id="institutional-planning" eyebrow="For schools, organizations & community groups" title="Prepare a useful training brief.">
      <CardGrid>
        <Card title="People & purpose"><p>Describe the audience, approximate group size, existing knowledge and the tasks participants need to practice. Use group-level information without student or personnel records.</p></Card>
        <Card title="Format & access"><p>Identify the preferred delivery format, time zone, accessible material formats and support needs. Proposed dates are planning preferences.</p></Card>
        <Card title="Evidence & responsibilities"><p>Describe the learning outcomes, review approach and who will coordinate the group. Confirm facilitator responsibilities, permitted material use and any completion documentation.</p></Card>
      </CardGrid>
      <div className="modern-prose" data-instructor-capacity={institutionalCapacityStatus}><h3>Instructor capacity is not yet confirmed.</h3><p>Institutional training shares instructor capacity with existing programs. A qualified instructor, preparation time and a workable schedule must be confirmed before any training date can be agreed. A planning inquiry does not schedule training, reserve an instructor or create a calendar invitation.</p><p>The existing public catalog contains 21 weekly classes totaling 31.5 teaching hours. Individual class registration and fee-waiver information remain on the current class pages. Institutional planning does not change those registration routes.</p></div>
    </Section>
    {services.length > 0 && <Section eyebrow="Institutional services" title="Explore a defined learning scope."><CardGrid>{services.map(service => <Card key={service.id} title={service.title}><p>{service.summary}</p><a className="modern-inline-link" href={service.inquiryHref} data-commercial-cta={service.serviceId} data-offer-id={service.id}>Discuss this learning scope</a></Card>)}</CardGrid></Section>}
    {demonstrations.length > 0 && <Section eyebrow="Illustrative learning material" title="See how a learning activity can take shape." tone="mist"><CardGrid>{demonstrations.map(demo => <Card key={demo.id} title={demo.title}><p><strong>{demo.label}</strong></p><p>{demo.summary}</p><details><summary>Read the example<span className="modern-sr-only">: {demo.title}</span></summary>{demo.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</details></Card>)}</CardGrid></Section>}
    <InquiryPanel title="Discuss an organizational training need."><p>Share the audience, learning goal and planning constraints with the EPDG service team. Scope, terms and shared instructor capacity require review before an arrangement is confirmed.</p><a className="modern-button" href={institutionalInquiryHref} data-commercial-cta={institutionalTrainingService}>Start an institutional planning inquiry</a><p>Please omit participant records and confidential documents. Commercial inquiries remain separate from class registration and internship applications.</p></InquiryPanel>
  </>;
}
