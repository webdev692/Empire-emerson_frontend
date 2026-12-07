// Public website routes confirmed by the founder on October 28, 2026.
// This module is not imported by the EPDG portal.
import schedule from './weekly-class-schedule.v1.json';
export const publicIntakeEnabled = import.meta.env.MODE === 'public-release' && import.meta.env.VITE_PUBLIC_INTAKE_RELEASE === 'true';
export const publicLegalApproved = import.meta.env.VITE_PUBLIC_LEGAL_APPROVED === 'true';
export const publicForms = {
  internship: 'https://docs.google.com/forms/d/e/1FAIpQLSct0beq8VHPv9zhRreBFv8fK8HWGIGNp2YmuRGiOiL7RPoGFQ/viewform',
  classes: 'https://docs.google.com/forms/d/e/1FAIpQLSfOGM0MZ05Em3O502rC9HxvK5qzW06ATQMcMX2Fgcn9xBpncQ/viewform',
  feeWaiver: 'https://forms.gle/fWm9gHownQeorkNn7',
} as const;
export const contactMailboxes = {
  admin: 'admin@theemersonempire.info',
  hr: 'humanresources@theemersonempire.info',
  sales: 'sales@theemersonempire.info',
  technical: 'webdev@theemersonempire.info',
  marketing: 'social@theemersonempire.info',
  outreach: 'globaloutreach@theemersonempire.info',
} as const;
export const approvedClassRegistrationUrls = schedule.classes.map(item => item.eventbriteUrl);
export function isApprovedPublicDestination(value: string) {
  if (!publicIntakeEnabled) return false;
  try {
    const url = new URL(value);
    if (url.protocol === 'mailto:') return Object.values(contactMailboxes).some(mailbox => url.pathname === mailbox) && [...url.searchParams.keys()].every(key => ['subject', 'body'].includes(key)) && !/[\r\n]/.test(url.searchParams.get('subject') || '');
    if (approvedClassRegistrationUrls.includes(value)) return true;
    return Object.values(publicForms).some(destination => {
      const approved = new URL(destination);
      return url.origin === approved.origin && url.pathname === approved.pathname && !url.username && !url.password && [...url.searchParams.entries()].every(([key, value]) => key === 'embedded' && value === 'true');
    });
  } catch { return false; }
}
