/* eslint-disable react-refresh/only-export-components -- Shared route factories are consumed by the static prerenderer. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { FormEvent } from 'react';
import { PublicHero, Section, Card, CardGrid } from './PublicDesignSystem';
import type { PublicEntity, PublicPage } from './PublicDesignSystem';
import { contactMailboxes } from './public-intake';
import { captureCampaign, getCampaign, measurementAllowed, setMeasurementConsent, trackCommercial } from './commercial-attribution';
import './commercial.css';

const endpoint = '/.netlify/functions/commercial-intake';
const subscribeBrowser = (callback: () => void) => {
  window.addEventListener('storage', callback);
  window.addEventListener('emerson:privacy', callback);
  window.addEventListener('popstate', callback);
  return () => { window.removeEventListener('storage', callback); window.removeEventListener('emerson:privacy', callback); window.removeEventListener('popstate', callback); };
};
const services = [
  ['general', 'Help me choose'], ['research-communication', 'Research & professional communication'],
  ['operations-sports', 'Operations & sports administration'], ['institutional-training', 'Institutional training'],
  ['educational-resources', 'Agency educational resources'], ['partnership', 'Partnership'],
  ['sponsorship', 'Sponsorship'], ['digital-resources', 'Digital resources'],
] as const;
type Configuration = { available: boolean; sandbox: boolean; privacyVersion: string; challenge: string | null; bookings: Partial<Record<'helena' | 'darin' | 'training', string>> };
function useConfiguration() {
  const [config, setConfig] = useState<Configuration | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal, cache: 'no-store' }).then(async response => {
      if (!response.ok) throw new Error('unavailable');
      const value = await response.json();
      if (typeof value.available !== 'boolean' || value.privacyVersion !== '2026-12-commercial-v1' || !value.bookings || typeof value.bookings !== 'object') throw new Error('invalid');
      setConfig(value);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);
  return { config, failed };
}
export function CommercialPrivacyControls() {
  const allowed = useSyncExternalStore(subscribeBrowser, measurementAllowed, () => false);
  const [changed, setChanged] = useState(false);
  useEffect(() => { captureCampaign(); }, []);
  const choose = (value: boolean) => { setMeasurementConsent(value); window.dispatchEvent(new Event('emerson:privacy')); setChanged(true); };
  return <aside className="commercial-privacy" aria-label="Measurement preferences"><div className="modern-wrap"><details><summary>Privacy and measurement preferences</summary><p className="modern-small">Optional campaign measurement helps us understand which resources lead to inquiries. It is off unless you allow it. Campaign labels stay in this browser session and accompany a commercial inquiry only with your permission. No advertising trackers are loaded.</p><div className="modern-actions"><button type="button" onClick={() => choose(true)} aria-pressed={allowed}>Allow campaign measurement</button><button type="button" onClick={() => choose(false)} aria-pressed={!allowed}>Keep measurement off</button><a href="/commercial-privacy">Commercial information handling</a></div><p className="modern-small" role="status">{changed ? (allowed ? 'Optional measurement is on.' : 'Optional measurement is off. Saved campaign labels were cleared. Browser privacy signals take priority.') : 'You can change this preference at any time.'}</p></details></div></aside>;
}
function Inquiry({ entity, newsletter = false }: { entity: PublicEntity; newsletter?: boolean }) {
  const { config, failed } = useConfiguration();
  const [selectedService, setService] = useState<string | null>(null);
  const search = useSyncExternalStore(subscribeBrowser, () => location.search, () => '');
  const requested = new URLSearchParams(search).get('service');
  const service = newsletter ? 'general' : selectedService || (requested && services.some(([id]) => id === requested) ? requested : 'general');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [success, setSuccess] = useState(false);
  const key = useRef('');
  const resultElement = useRef<HTMLDivElement>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !config?.available || !config.challenge) return;
    const form = new FormData(event.currentTarget);
    if (!key.current) key.current = crypto.randomUUID();
    setBusy(true); setResult('');
    const payload = {
      idempotencyKey: key.current, kind: newsletter ? 'newsletter' : 'inquiry', brand: entity,
      service, name: String(form.get('name') || '').trim(), email: String(form.get('email') || '').trim(),
      organization: String(form.get('organization') || '').trim(), message: String(form.get('message') || '').trim(),
      contactConsent: form.get('contactConsent') === 'on', newsletterConsent: form.get('newsletterConsent') === 'on',
      privacyVersion: config.privacyVersion, attribution: getCampaign(), website: form.get('website'), challenge: config.challenge,
    };
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(15000) });
      const data = await response.json();
      if (!response.ok || data.ok !== true) throw new Error(response.status === 429 ? 'Too many requests. Please try again later.' : response.status === 400 ? 'Please check your entries. If this page has been open for an hour, reload it before trying again.' : 'We could not confirm receipt. Your entries remain here so you can retry.');
      setSuccess(true);
      setResult(data.sandbox ? 'Sandbox test received. This did not create a live customer inquiry or newsletter subscription.' : newsletter ? 'Your newsletter request was received and is pending confirmation. You are not subscribed yet.' : 'Your inquiry was received. The team will review your request before confirming scope or availability.');
      trackCommercial(newsletter ? 'newsletter_request' : 'inquiry_success', service);
    } catch (error) { setResult(error instanceof Error ? error.message : 'We could not confirm receipt. Please try again.'); }
    finally { setBusy(false); requestAnimationFrame(() => resultElement.current?.focus()); }
  }
  return <><PublicHero eyebrow={newsletter ? 'Stay connected' : 'Start a conversation'} title={newsletter ? 'Ideas and resources, with your permission.' : 'Tell us what you want to accomplish.'} description={newsletter ? 'Request updates about professional resources, classes and opportunities across the Emerson companies.' : 'Share the goal, audience and timing of your project. We will help identify the right service and discuss scope before any commitment.'} /><Section>
    <div className="modern-prose"><p>For class registration, use <a href="/classes">Classes & workshops</a>. Internship applications and student records use their existing program channels. Please do not include résumés, student details, health information, financial account numbers or other sensitive documents here.</p></div>
    <div className="commercial-status" ref={resultElement} tabIndex={-1} role="status" aria-live="polite">{result && <p className="commercial-notice">{result}</p>}</div>
    {!success && <><p className="commercial-notice">{!config && !failed ? 'Checking online inquiry availability…' : config?.available ? config.sandbox ? 'Preview testing only. Use fictional details and an email ending in .invalid; submissions go to an isolated test pipeline.' : 'Online inquiries are available. No payment is taken by this form.' : <>Online {newsletter ? 'newsletter requests' : 'inquiries'} are not available yet. For a conversation, <a href={`mailto:${contactMailboxes.sales}?subject=${encodeURIComponent('Emerson professional services inquiry')}`}>open an email to our service team</a>. Nothing is sent automatically.</>}</p>
    <form className="commercial-form" data-commercial-intake="validated-proxy" onSubmit={submit} aria-label={newsletter ? 'Newsletter request' : 'Commercial service inquiry'}>
      <div className="commercial-honey" aria-hidden="true"><label>Leave this blank<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label>Your name {newsletter ? '(optional)' : '(required)'}<input name="name" autoComplete="name" required={!newsletter} maxLength={100} /></label>
      <label>Email address (required)<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      {!newsletter && <><label>Organization (optional)<input name="organization" autoComplete="organization" maxLength={160} /></label><label>Area of interest<select name="service" value={service} onChange={event => setService(event.target.value)}>{services.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label><label>Project goal (required)<textarea name="message" required minLength={20} maxLength={2000} aria-describedby="commercial-message-help" /><small id="commercial-message-help">20–2,000 characters. Describe your goal, audience and timing; omit sensitive records.</small></label><label className="commercial-check"><input type="checkbox" name="contactConsent" required /><span>I agree that the Emerson service team may use these details to respond to this inquiry. <a href="/commercial-privacy">Read how inquiry information is handled</a>.</span></label></>}
      <label className="commercial-check"><input type="checkbox" name="newsletterConsent" required={newsletter} /><span>{newsletter ? 'I request' : 'Optional: I would also like'} newsletter updates about Emerson resources and opportunities. This is separate from a service inquiry and requires confirmation.</span></label>
      <button className="modern-button" type="submit" disabled={busy || !config?.available}>{busy ? 'Submitting…' : newsletter ? 'Request newsletter updates' : 'Send inquiry'}</button>
      <p className="modern-small">Review the <a href="/privacy">privacy policy</a> and <a href="/commercial-privacy">commercial information notice</a>. A request does not confirm a booking, price, partnership, subscription or service agreement.</p>
    </form><noscript>Online forms require JavaScript. Email sales@theemersonempire.info to discuss a service.</noscript></>}
  </Section></>;
}
function Booking() {
  const { config } = useConfiguration();
  return <><PublicHero eyebrow="Consultations" title="Make time for the right conversation." description="Discuss goals, fit and next steps with the person or team best suited to your project." /><Section><CardGrid>{([['helena', 'Helena Emerson', 'Research, writing and professional communication', 'research-communication'], ['darin', 'Darin James', 'Operations and sports administration', 'operations-sports'], ['training', 'EPDG institutional training', 'Workshops and organizational learning', 'institutional-training']] as const).map(([key, name, text, service]) => <Card key={key} title={name}><p>{text}</p>{config?.bookings[key] ? <a className="modern-button" href={config.bookings[key]} rel="noreferrer" onClick={() => trackCommercial('booking_click', service)}>Choose a consultation time</a> : <><p>Online scheduling is not available yet.</p><a href={`/commercial-inquiry?service=${service}`}>Ask about consultation availability</a></>}</Card>)}</CardGrid><p className="modern-small">When available, scheduling opens the approved booking provider. Their privacy terms apply. Your inquiry details are not added to booking links. An inquiry alone does not reserve a time.</p></Section></>;
}
function PrivacyNotice() {
  return <><PublicHero eyebrow="Commercial inquiries" title="How inquiry information is handled." description="An explanation of this website’s commercial inquiry and optional measurement features." /><Section><div className="modern-prose"><h2>Information you choose to provide</h2><p>The commercial form requests a name, email address, optional organization, area of interest and project summary. It accepts no uploads. The service team uses these details to assess and respond to the request in a restricted commercial pipeline, separate from internship applications and student records.</p><h2>Newsletter requests</h2><p>Newsletter permission is optional for service inquiries. A newsletter request stays pending until confirmation; submitting this form does not start marketing emails. Request withdrawal through the existing company contact.</p><h2>Optional campaign measurement</h2><p>Measurement is off by default. If allowed, only campaign labels such as source, medium and campaign and a page path are retained for this browser session. They may accompany your inquiry. We do not include form text, email addresses or account identifiers in measurement events. Browser Do Not Track and Global Privacy Control signals keep measurement off.</p><h2>Security and service providers</h2><p>Netlify handles the website and request transport. Server validation, request limits and restricted CRM access protect commercial intake. A daily keyed hash of the network address supports abuse limits; the application does not store the raw address in the lead record. Hosting providers may maintain their own security logs.</p><h2>Questions, correction and removal</h2><p>Contact <a href={`mailto:${contactMailboxes.admin}`}>{contactMailboxes.admin}</a> for information about access, correction, removal or newsletter withdrawal. Do not send sensitive identity documents in an initial request. See the <a href="/privacy">existing privacy policy</a> for company contact information.</p><p>Online collection remains disabled until the company approves the commercial handling notice, retention schedule, staff access and service-provider configuration.</p></div></Section></>;
}
export function createCommercialIntakePages(entity: PublicEntity): PublicPage[] {
  return [
    { path: '/commercial-inquiry', title: 'Professional Service Inquiry', description: 'Discuss a research, operations, educational service or institutional project with the Emerson team.', content: <Inquiry entity={entity} /> },
    { path: '/newsletter', title: 'Newsletter Updates', description: 'Request Emerson resource and opportunity updates with separate newsletter consent.', content: <Inquiry entity={entity} newsletter /> },
    { path: '/consultation', title: 'Consultation Directory', description: 'Find consultation options for research, operations and institutional training.', content: <Booking /> },
    { path: '/commercial-privacy', title: 'Commercial Information Handling', description: 'Understand commercial inquiry information, newsletter requests and optional campaign measurement.', content: <PrivacyNotice /> },
  ];
}
