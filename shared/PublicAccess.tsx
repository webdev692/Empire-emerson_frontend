import { contactMailboxes, publicForms, publicIntakeEnabled } from './public-intake';
import { weeklySchedule, formatClassTime, classPriceLabel } from './weekly-class-catalog';
import { localHref } from './platform-format';
import './public-website.css';

export function CollectionNotice() {
  return <p className="pw-collection-notice">Class tickets open in Eventbrite; applications, supplemental participant information and fee-waiver requests use Google Forms. Review the <a href={localHref('/privacy')}>Privacy Policy</a> and <a href={localHref('/terms')}>Terms of Use</a> before sharing information. Do not send passwords, Social Security numbers, account details or sensitive documents through general inquiries. The website does not confirm a submission.</p>;
}
export function WeeklyClassSchedule() {
  return <section className="pw-access" id="daily-class-schedule" aria-labelledby="weekly-class-title"><p className="cp-eyebrow">21 weekly classes · Eastern Time (America/New_York)</p><h2 id="weekly-class-title">Weekly class timetable</h2><p>Effective December 7, 2026. Three classes each day; all times below are ET.</p><div className="pw-week-grid">{weeklySchedule.map(day => <section className="pw-week-day" key={day.weekday} aria-label={`${day.weekday} classes`}><h3>{day.weekday}</h3><ul>{day.classes.map(item => <li key={item.id}><strong>{classPriceLabel(item.priceUsd)} · {item.durationMinutes} minutes</strong><span>{formatClassTime(item.startLocal)}–{formatClassTime(item.endLocal)}</span><a href={localHref(`/classes#${item.id}`)}>View {item.priceUsd === 0 ? 'free class' : item.priceUsd === 10 ? 'workshop' : 'intensive'}<span className="is-sr-only">: {item.title}</span> →</a></li>)}</ul></section>)}</div><p>Paid-class fee waivers are subject to review.{publicIntakeEnabled && <> <a href={publicForms.feeWaiver}>Request a fee waiver ↗</a>.</>} Registration does not guarantee a place until confirmed by the program.</p></section>;
}
// Retain the existing import and fragment entry points used by older pages.
export const DailyClassSchedule = WeeklyClassSchedule;

export function ClassRegistrationNotice() {
  return <section className="cp-callout" aria-label="Class registration steps"><h2>Registration steps</h2><p>Choose your class and register using its Eventbrite button. Follow the listing's instructions for the <a href={publicForms.classes}>supplemental participant attendance form</a>. This form does not process ticket payment.</p><p>The participant form currently displays earlier session times. If Eventbrite or the form shows a time different from this timetable, contact <a href={`mailto:${contactMailboxes.sales}`}>{contactMailboxes.sales}</a> to confirm before booking.</p><CollectionNotice /></section>;
}
export function InternshipApplication() {
  return <section className="pw-access" id="apply"><h2>Apply for the Global Internship Program</h2><p>Internship participation is free. Apply through the existing Google Form. The form states that your Google account name, email and photo are recorded when you upload files and submit. HR reviews applications and confirms onboarding separately. Applying does not activate a learning-portal account or guarantee placement.</p><a className="cp-button" href={publicForms.internship} target="_blank" rel="noopener noreferrer">Open internship application ↗</a><p>If the form asks for access, contact <a href={`mailto:${contactMailboxes.hr}`}>{contactMailboxes.hr}</a>. Do not send application documents by general inquiry email.</p><CollectionNotice /></section>;
}
