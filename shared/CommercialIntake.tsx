/* eslint-disable react-refresh/only-export-components -- Shared route factories are consumed by the static prerenderer. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { FormEvent } from 'react';
import { PublicHero, Section, Card, CardGrid } from './PublicDesignSystem';
import type { PublicEntity, PublicPage } from './PublicDesignSystem';
import { contactMailboxes } from './public-intake';
import { captureCampaign, getCampaign, measurementAllowed, setMeasurementConsent, trackCommercial } from './commercial-attribution';
import { commercialOfferRegistry } from './commercial-catalog';
import { getInquiryOffer } from './commercial-offer-registry.mjs';
import { newsletterDisplayName } from './resource-directory';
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
const consultationOptions = [
  ['helena', 'Helena Emerson', 'Research, writing and professional communication', 'research-communication'],
  ['darin', 'Darin James', 'Operations and sports administration', 'operations-sports'],
  ['partnership', 'Empire partnerships', 'Partnerships, sponsorships and enterprise projects', 'partnership'],
  ['training', 'EPDG institutional training', 'Workshops and organizational learning', 'institutional-training'],
  ['general', 'General inquiry', 'Find the right person or service for your project', 'general'],
] as const;
const preferenceBrands = [['helena', 'Helena Emerson'], ['darin', 'Darin James'], ['TEE', 'The Emerson Empire'], ['TEA', 'The Emerson Agency'], ['EPDG', 'Emerson Professional Development Group']] as const;
type Configuration = { available: boolean; sandbox: boolean; privacyVersion: string; challenge: string | null; bookings: Partial<Record<typeof consultationOptions[number][0], string>> };
function NewsletterPreferences() {
  return <><fieldset><legend>Brands you would like to hear from (optional)</legend>{preferenceBrands.map(([id, label]) => <label className="commercial-check" key={id}><input type="checkbox" name="newsletterBrand" value={id} /><span>{label}</span></label>)}</fieldset><fieldset><legend>Topics you would like to receive (optional)</legend>{services.filter(([id]) => id !== 'general').map(([id, label]) => <label className="commercial-check" key={id}><input type="checkbox" name="newsletterTopic" value={id} /><span>{label}</span></label>)}</fieldset></>;
}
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
  const newsletterName = newsletterDisplayName();
  const { config, failed } = useConfiguration();
  const [selectedService, setService] = useState<string | null>(null);
  const search = useSyncExternalStore(subscribeBrowser, () => location.search, () => '');
  const requested = new URLSearchParams(search).get('service');
  const requestedOffer = new URLSearchParams(search).get('offer');
  const offer = getInquiryOffer(commercialOfferRegistry, requestedOffer, { preview: config?.sandbox === true });
  const requestedConsultation = new URLSearchParams(search).get('consultation');
  const consultation = !newsletter ? consultationOptions.find(([id]) => id === requestedConsultation) : undefined;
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
      idempotencyKey: key.current, kind: newsletter ? 'newsletter' : consultation ? 'consultation' : 'inquiry', brand: entity,
      service, name: String(form.get('name') || '').trim(), email: String(form.get('email') || '').trim(),
      organization: String(form.get('organization') || '').trim(), message: String(form.get('message') || '').trim(),
      contactConsent: form.get('contactConsent') === 'on', newsletterConsent: form.get('newsletterConsent') === 'on',
      privacyVersion: config.privacyVersion, attribution: getCampaign(), website: form.get('website'), challenge: config.challenge,
      ...(offer && offer.serviceId === service ? { offerId: offer.id } : {}),
      ...(consultation ? { consultation: { type: consultation[0], timeZone: String(form.get('timeZone') || '').trim(), preferredWindow: String(form.get('preferredWindow') || '').trim() } } : {}),
      ...(form.get('newsletterConsent') === 'on' ? { preferences: { brands: form.getAll('newsletterBrand'), topics: form.getAll('newsletterTopic') } } : {}),
    };
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(15000) });
      const data = await response.json();
      if (!response.ok || data.ok !== true) throw new Error(response.status === 429 ? 'Too many requests. Please try again later.' : response.status === 400 ? 'Please check your entries. If this page has been open for an hour, reload it before trying again.' : 'We could not confirm receipt. Your entries remain here so you can retry.');
      setSuccess(true);
      setResult(data.sandbox ? 'Sandbox test received. This did not create a live customer inquiry, booking or newsletter subscription.' : newsletter ? 'Your newsletter request was received and is pending confirmation. You are not subscribed yet.' : consultation ? 'Your consultation request was received. A team member must confirm the date, time and availability. No appointment has been booked.' : 'Your inquiry was received. The team will review your request before confirming scope or availability.');
      trackCommercial(newsletter ? 'newsletter_request' : consultation ? 'consultation_request' : 'inquiry_success', service, offer?.id);
    } catch (error) { setResult(error instanceof Error ? error.message : 'We could not confirm receipt. Please try again.'); }
    finally { setBusy(false); requestAnimationFrame(() => resultElement.current?.focus()); }
  }
  return <><PublicHero eyebrow={newsletter ? newsletterName || 'Stay connected' : 'Start a conversation'} title={newsletter ? 'Ideas and resources, with your permission.' : 'Tell us what you want to accomplish.'} description={newsletter ? 'Request updates about professional resources, classes and opportunities across the Emerson companies.' : 'Share the goal, audience and timing of your project. We will help identify the right service and discuss scope before any commitment.'} /><Section>
    <div className="modern-prose"><p>For class registration, use <a href="/classes">Classes & workshops</a>. Internship applications and student records use their existing program channels. Please do not include résumés, student details, health information, financial account numbers or other sensitive documents here.</p></div>
    {offer && <p className="commercial-notice">Selected service: <strong>{offer.title}</strong>. Scope and availability will be confirmed before any agreement.</p>}
    {requestedOffer && !offer && <p className="commercial-notice">This offer is not currently available for online selection. You can send a general service inquiry below.</p>}
    {consultation && <p className="commercial-notice">Consultation request for <strong>{consultation[1]}</strong>. Preferred times are requests and require a reply from the team.</p>}
    <div className="commercial-status" ref={resultElement} tabIndex={-1} role="status" aria-live="polite">{result && <p className="commercial-notice">{result}</p>}</div>
    {!success && <><p className="commercial-notice">{!config && !failed ? 'Checking online inquiry availability…' : config?.available ? config.sandbox ? 'Preview testing only. Use fictional details and an email ending in .invalid; submissions go to an isolated test pipeline.' : 'Online inquiries are available. No payment is taken by this form.' : <>Online {newsletter ? 'newsletter requests' : 'inquiries'} are not available yet. For a conversation, <a href={`mailto:${contactMailboxes.sales}?subject=${encodeURIComponent('Emerson professional services inquiry')}`}>open an email to our service team</a>. Nothing is sent automatically.</>}</p>
    <form className="commercial-form" data-commercial-intake="validated-proxy" onSubmit={submit} aria-label={newsletter ? 'Newsletter request' : 'Commercial service inquiry'}>
      <div className="commercial-honey" aria-hidden="true"><label>Leave this blank<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label>Your name {newsletter ? '(optional)' : '(required)'}<input name="name" autoComplete="name" required={!newsletter} maxLength={100} /></label>
      <label>Email address (required)<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      {consultation && <><label>Your time zone (required)<input name="timeZone" required maxLength={80} placeholder="America/New_York" aria-describedby="consultation-zone-help" /><small id="consultation-zone-help">Use an IANA time zone such as America/New_York, Europe/London or Asia/Tokyo.</small></label><label>Preferred dates and times (required)<input name="preferredWindow" required maxLength={300} placeholder="Two or three options, including dates" /></label></>}
      {!newsletter && <><label>Organization (optional)<input name="organization" autoComplete="organization" maxLength={160} /></label><label>Area of interest<select name="service" value={service} onChange={event => setService(event.target.value)}>{services.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label><label>Project goal (required)<textarea name="message" required minLength={20} maxLength={2000} aria-describedby="commercial-message-help" /><small id="commercial-message-help">20–2,000 characters. Describe your goal, audience and timing; omit sensitive records.</small></label><label className="commercial-check"><input type="checkbox" name="contactConsent" required /><span>I agree that the Emerson service team may use these details to respond to this inquiry. <a href="/commercial-privacy">Read how inquiry information is handled</a>.</span></label></>}
      <label className="commercial-check"><input type="checkbox" name="newsletterConsent" required={newsletter} /><span>{newsletter ? 'I request' : 'Optional: I would also like'} newsletter updates about Emerson resources and opportunities. This is separate from a service inquiry and requires confirmation.</span></label>
      <details><summary>Choose newsletter brands and topics</summary><NewsletterPreferences /></details>
      <button className="modern-button" type="submit" disabled={busy || !config?.available}>{busy ? 'Submitting…' : newsletter ? 'Request newsletter updates' : consultation ? 'Request a consultation' : 'Send inquiry'}</button>
      <p className="modern-small">Review the <a href="/privacy">privacy policy</a> and <a href="/commercial-privacy">commercial information notice</a>. A request does not confirm a booking, price, partnership, subscription or service agreement.</p>
    </form><noscript>Online forms require JavaScript. Email sales@theemersonempire.info to discuss a service.</noscript></>}
  </Section></>;
}
function Booking() {
  const { config } = useConfiguration();
  return <><PublicHero eyebrow="Consultations" title="Make time for the right conversation." description="Discuss goals, fit and next steps with the person or team best suited to your project." /><Section><CardGrid>{consultationOptions.map(([key, name, text, service]) => <Card key={key} title={name}><p>{text}</p>{key !== 'training' && config?.bookings[key] ? <a className="modern-button" href={config.bookings[key]} rel="noreferrer" onClick={() => trackCommercial('booking_click', service)}>Choose a consultation time</a> : <><p>{key === 'training' ? 'Instructor capacity is pending. You can request a planning conversation; no training time is reserved.' : 'A team member will help arrange a suitable time.'}</p><a href={`/commercial-inquiry?service=${service}&consultation=${key}`}>Request a consultation</a></>}</Card>)}</CardGrid><p className="modern-small">When available, scheduling opens the approved booking provider. Their privacy terms apply. Your inquiry details are not added to booking links. A consultation request does not reserve a time or send a calendar invitation.</p></Section></>;
}
function NewsletterActions({ confirmation = false }: { confirmation?: boolean }) {
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const resultElement = useRef<HTMLDivElement>(null);
  const capturedToken = useRef('');
  useEffect(() => {
    const value = new URLSearchParams(location.hash.slice(1)).get('token') || '';
    if (/^[A-Za-z0-9_-]{43}$/.test(value)) capturedToken.current = value;
    // Capability stays in memory, never the URL, storage, measurement or form labels.
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    const frame = requestAnimationFrame(() => setToken(capturedToken.current));
    return () => cancelAnimationFrame(frame);
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !token) return;
    const form = new FormData(event.currentTarget);
    const action = confirmation ? 'confirm' : String(form.get('action') || 'unsubscribe');
    const payload = { action, token, ...(action === 'preferences' ? { preferences: { brands: form.getAll('newsletterBrand'), topics: form.getAll('newsletterTopic') } } : {}) };
    setBusy(true); setResult('');
    try {
      const response = await fetch('/.netlify/functions/commercial-newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(15000) });
      const data = await response.json();
      if (!response.ok || data.ok !== true) throw new Error('We could not confirm the change. Use a current link or contact the service team below.');
      const message = data.status === 'unsubscribed' ? 'Newsletter updates are now turned off.' : data.status === 'suppressed' ? 'Newsletter updates remain turned off under your contact preferences.' : data.status === 'pending-confirmation' ? 'Your preferences were saved. Newsletter confirmation is still required.' : action === 'confirm' ? 'Your newsletter request is confirmed.' : 'Your newsletter preferences were saved.';
      setResult(`${data.sandbox ? 'Sandbox test only. ' : ''}${message}`); setToken('');
    } catch (error) { setResult(error instanceof Error ? error.message : 'This change could not be confirmed.'); }
    finally { setBusy(false); requestAnimationFrame(() => resultElement.current?.focus()); }
  }
  return <><PublicHero eyebrow="Newsletter preferences" title={confirmation ? 'Confirm your newsletter request.' : 'Your updates, your choice.'} description="Opening this page makes no changes. Use the button below to confirm your choice." /><Section><div ref={resultElement} tabIndex={-1} role="status" aria-live="polite">{result && <p className="commercial-notice">{result}</p>}</div>{token ? <form className="commercial-form" data-commercial-intake="validated-proxy" onSubmit={submit} aria-label="Newsletter preferences">{!confirmation && <><fieldset><legend>Choose an action</legend><label className="commercial-check"><input type="radio" name="action" value="unsubscribe" defaultChecked /><span>Stop all newsletter updates</span></label><label className="commercial-check"><input type="radio" name="action" value="preferences" /><span>Replace my brand and topic preferences with the selections below</span></label></fieldset><NewsletterPreferences /></>}<button type="submit" className="modern-button" disabled={busy}>{busy ? 'Saving…' : confirmation ? 'Confirm newsletter request' : 'Save my choice'}</button></form> : !result && <p className="commercial-notice">Use the current confirmation or preference link provided for your newsletter request. No change has been made.</p>}<p>For help or withdrawal, email <a href={`mailto:${contactMailboxes.admin}?subject=Newsletter%20preferences`}>{contactMailboxes.admin}</a>. You do not need to submit a new service inquiry or agree to marketing to withdraw.</p></Section></>;
}
function PrivacyNotice() {
  return <><PublicHero eyebrow="Commercial inquiries" title="How inquiry information is handled." description="An explanation of this website’s commercial inquiry and optional measurement features." /><Section><div className="modern-prose"><h2>Information you choose to provide</h2><p>The commercial form requests a name, email address, optional organization, area of interest and project summary. It accepts no uploads. The service team uses these details to assess and respond to the request in a restricted commercial pipeline, separate from internship applications and student records.</p><h2>Newsletter requests</h2><p>Newsletter permission is optional for service inquiries. A newsletter request stays pending until confirmation; submitting this form does not start marketing emails. Request withdrawal through the existing company contact.</p><h2>Optional campaign measurement</h2><p>Measurement is off by default. If allowed, only campaign labels such as source, medium and campaign and a page path are retained for this browser session. They may accompany your inquiry. We do not include form text, email addresses or account identifiers in measurement events. Browser Do Not Track and Global Privacy Control signals keep measurement off.</p><h2>Security and service providers</h2><p>Netlify handles the website and request transport. Server validation, request limits and restricted CRM access protect commercial intake. A daily keyed hash of the network address supports abuse limits; the application does not store the raw address in the lead record. Hosting providers may maintain their own security logs.</p><h2>Questions, correction and removal</h2><p>Contact <a href={`mailto:${contactMailboxes.admin}`}>{contactMailboxes.admin}</a> for information about access, correction, removal or newsletter withdrawal. Do not send sensitive identity documents in an initial request. See the <a href="/privacy">existing privacy policy</a> for company contact information.</p><p>Online collection remains disabled until the company approves the commercial handling notice, retention schedule, staff access and service-provider configuration.</p></div></Section></>;
}
export function createCommercialIntakePages(entity: PublicEntity): PublicPage[] {
  return [
    { path: '/commercial-inquiry', title: 'Professional Service Inquiry', description: 'Discuss a research, operations, educational service or institutional project with the Emerson team.', content: <Inquiry entity={entity} /> },
    { path: '/newsletter', title: 'Newsletter Updates', description: 'Request Emerson resource and opportunity updates with separate newsletter consent.', content: <Inquiry entity={entity} newsletter /> },
    { path: '/newsletter-confirm', title: 'Confirm Newsletter Request', description: 'Confirm a newsletter request using your personal confirmation link.', content: <NewsletterActions confirmation /> },
    { path: '/newsletter-preferences', title: 'Newsletter Preferences', description: 'Choose newsletter brands and topics or withdraw newsletter permission.', content: <NewsletterActions /> },
    { path: '/consultation', title: 'Consultation Directory', description: 'Find consultation options for research, operations and institutional training.', content: <Booking /> },
    { path: '/commercial-privacy', title: 'Commercial Information Handling', description: 'Understand commercial inquiry information, newsletter requests and optional campaign measurement.', content: <PrivacyNotice /> },
  ];
}
