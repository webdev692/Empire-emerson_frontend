export const campaignKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;
export type CampaignAttribution = Partial<Record<typeof campaignKeys[number] | 'landing_path', string>>;
const consentKey = 'emerson-commercial-measurement';
const campaignKey = 'emerson-commercial-campaign';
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
  try { localStorage.setItem(consentKey, allowed ? 'yes' : 'no'); sessionStorage.removeItem(campaignKey); } catch { /* No tracking without usable consent storage. */ }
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
export function trackCommercial(event: 'service_view' | 'inquiry_success' | 'newsletter_request' | 'booking_click', service: string) {
  if (!measurementAllowed()) return;
  // Adapter for an approved analytics integration. Never include form values or identifiers.
  window.dispatchEvent(new CustomEvent('emerson:conversion', { detail: { event, service, ...getCampaign() } }));
}
