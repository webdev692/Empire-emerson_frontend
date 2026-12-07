import { useState } from 'react';
import { publicIntakeEnabled, publicForms, contactMailboxes } from './public-intake';
import { WeeklyClassSchedule, ClassRegistrationNotice } from './PublicAccess';
import { weeklyClasses, weekdays, filterWeeklyClasses, formatClassTime, classPriceLabel } from './weekly-class-catalog';
import type { ServiceCompany } from './service-inquiry';
import { localHref as href } from './platform-format';

export default function ClassOfferings({ entity, showIntro = true }: { entity: ServiceCompany; showIntro?: boolean }) {
  const [query, setQuery] = useState('');
  const [weekday, setWeekday] = useState('');
  const [price, setPrice] = useState('');
  const classes = filterWeeklyClasses(query, weekday, price);
  return <div className="pw-class-catalog">
    {showIntro && <div className="cp-page-title"><p className="cp-eyebrow">The Emerson Empire Weekly Class Series</p><h1>Classes & workshops</h1><p>Explore 21 weekly classes, with three distinct classes each day. Career services and free internship participation are separate from class tickets.</p></div>}
    <WeeklyClassSchedule />
    <div className="cp-callout" id="weekly-classes"><p>Seven free 60-minute classes, seven $10 USD 90-minute workshops and seven $20 USD 120-minute intensives each week. Fee waivers are available for paid classes, subject to review.</p><p>All times are Eastern Time (America/New_York), effective December 7, 2026. The same local clock times apply throughout the year.</p><a href={href('/services-pricing')}>Compare services, internships & workforce training →</a></div>
    <section className="cp-filter" id="class-catalog" aria-label="Find classes">
      <label>Search classes<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Topic, title or audience" /></label>
      <label>Weekday<select value={weekday} onChange={event => setWeekday(event.target.value)}><option value="">All weekdays</option>{weekdays.map(day => <option key={day}>{day}</option>)}</select></label>
      <label>Admission<select value={price} onChange={event => setPrice(event.target.value)}><option value="">All prices</option><option value="0">Free</option><option value="10">$10 USD workshop</option><option value="20">$20 USD intensive</option></select></label>
      <button type="button" onClick={() => { setQuery(''); setWeekday(''); setPrice(''); }}>Reset filters</button>
    </section>
    <p role="status" aria-live="polite" className="cp-result-count">{classes.length} of {weeklyClasses.length} weekly classes</p>
    <div className="sp-grid">{classes.map(item => <article className="cp-card pw-class-card" id={item.id} key={item.id}>
      <p className="cp-eyebrow">{item.weekday} · {item.ticketType}</p><h2>{item.title}</h2>
      {item.description && <p>{item.description}</p>}
      <p><strong>Schedule:</strong> {item.weekday}, {formatClassTime(item.startLocal)}–{formatClassTime(item.endLocal)} ET</p>
      <p><strong>Admission:</strong> {classPriceLabel(item.priceUsd)}{item.priceUsd > 0 && ' · fee waiver available, subject to review'}</p>
      <p><strong>Format:</strong> {item.format} · {item.durationMinutes} minutes</p>
      {(item.audience || item.learningOutcomes || item.disclaimer) && <details><summary>Audience, learning content & qualifications</summary>{item.audience && <p><strong>Best for:</strong> {item.audience}</p>}{item.learningOutcomes && <p>{item.learningOutcomes}</p>}{item.disclaimer && <p>{item.disclaimer}</p>}</details>}
      {publicIntakeEnabled && <div className="pw-class-actions"><a className="cp-button" href={item.eventbriteUrl}>Register on Eventbrite<span className="is-sr-only"> for {item.title}</span> ↗</a>{item.priceUsd > 0 && <a href={publicForms.feeWaiver}>Request a fee waiver<span className="is-sr-only"> for {item.title}</span> ↗</a>}<a className="cp-text-link" href={`mailto:${contactMailboxes.sales}?subject=${encodeURIComponent(`[${entity}] Class question: ${item.title}`)}`}>Ask about this class by email →</a></div>}
    </article>)}</div>
    {!classes.length && <p className="cp-empty">No classes match. Reset filters to browse all listings.</p>}
    {publicIntakeEnabled && <ClassRegistrationNotice />}
    <p className="cp-small">Educational classes do not guarantee employment, earnings, academic credit or professional outcomes. Registration and any ticketing fees are handled by Eventbrite. A fee-waiver request is reviewed separately and does not confirm a paid ticket or transfer an existing order.</p>
  </div>;
}
