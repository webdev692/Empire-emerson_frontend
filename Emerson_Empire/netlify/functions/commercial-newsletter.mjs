import { createNewsletterActionHandler } from '../../../shared/commercial-newsletter-server.mjs';
export default createNewsletterActionHandler();
export const config = { rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 20 } };
