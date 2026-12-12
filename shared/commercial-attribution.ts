export const campaignKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id', 'content_id', 'placement_id'] as const;
export type CampaignAttribution = Partial<Record<typeof campaignKeys[number] | 'landing_path', string>>;
const consentKey = 'emerson-commercial-measurement';
const campaignKey = 'emerson-commercial-campaign';
const eventKey = 'emerson-commercial-events';
export function sanitizeCampaign(search: string, pathname: string): CampaignAttribution {
  const params = new URLSearchParams(search);
  const result: CampaignAttribution = {};
  for (const key of campaignKeys) {
    const value = params.get(key) || '';
    // Campaign labels only: no email addresses, URLs, arbitrary query strings or free text.
    if (/^[a-zA-Z0-9][a-zA-Z0-9_.~-]{0,79}$/.test(value)) result[key] = value;
  }
  if (/^\/[a-zA-Z0-9/_-]{0,159}$/.test(pathname)) result.landing_path = pathname;
  return result;
}
export function measurementAllowed() {
  if (typeof window === 'undefined' || navigator.doNotTrack === '1' || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return false;
  try { return localStorage.getItem(consentKey) === 'yes'; } catch { return false; }
}
export function captureCampaign() {
  if (!measurementAllowed()) {
    if (typeof window !== 'undefined') { try { sessionStorage.removeItem(campaignKey); } catch { /* Storage may be disabled. */ } }
    return;
  }
  try {
    const next = sanitizeCampaign(location.search, location.pathname);
    if (campaignKeys.some(key => next[key]) || !sessionStorage.getItem(campaignKey)) sessionStorage.setItem(campaignKey, JSON.stringify(next));
  } catch { /* Storage may be disabled; the inquiry still works. */ }
}
export function setMeasurementConsent(allowed: boolean) {
  try { localStorage.setItem(consentKey, allowed ? 'yes' : 'no'); sessionStorage.removeItem(campaignKey); sessionStorage.removeItem(eventKey); } catch { /* No tracking without usable consent storage. */ }
  if (allowed) captureCampaign();
}
export function getCampaign(): CampaignAttribution {
  if (!measurementAllowed()) return {};
  try {
    const saved = JSON.parse(sessionStorage.getItem(campaignKey) || '{}');
    const params = new URLSearchParams();
    for (const key of campaignKeys) if (typeof saved[key] === 'string') params.set(key, saved[key]);
    return sanitizeCampaign(params.toString(), saved.landing_path || location.pathname);
  } catch { return {}; }
}
export function trackCommercial(event: 'service_view' | 'inquiry_success' | 'newsletter_request' | 'booking_click' | 'consultation_request' | 'collateral_open', service: string, offerId?: string, collateral?: { id: string; version: string }) {
  if (!measurementAllowed()) return;
  if (!['general', 'research-communication', 'operations-sports', 'institutional-training', 'educational-resources', 'partnership', 'sponsorship', 'digital-resources'].includes(service)) return;
  const offer = typeof offerId === 'string' && /^[A-Z0-9][A-Z0-9_-]{0,79}$/.test(offerId) ? offerId : undefined;
  if (event === 'collateral_open' && (!offer || !collateral || typeof collateral.id !== 'string' || !/^[a-z][a-z0-9-]{0,79}$/.test(collateral.id) || typeof collateral.version !== 'string' || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(collateral.version))) return;
  const asset = event === 'collateral_open' && collateral ? { collateral_id: collateral.id, collateral_version: collateral.version } : {};
  const campaign = getCampaign();
  const pagePath = /^\/[a-zA-Z0-9/_-]{0,159}$/.test(location.pathname) ? location.pathname : undefined;
  const fingerprint = JSON.stringify([event, service, offer, pagePath, campaign, asset]);
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(eventKey) || '[]');
    const seen = Array.isArray(saved) ? saved.filter(value => typeof value === 'string').slice(-99) : [];
    if (seen.includes(fingerprint)) return;
    sessionStorage.setItem(eventKey, JSON.stringify([...seen, fingerprint]));
  } catch { return; }
  // Local adapter only. Server-confirmed financial events remain authoritative.
  window.dispatchEvent(new CustomEvent('emerson:conversion', { detail: { event, event_id: crypto.randomUUID(), service, ...(pagePath ? { page_path: pagePath } : {}), ...(offer ? { offer_id: offer } : {}), ...campaign, ...asset } }));
}
