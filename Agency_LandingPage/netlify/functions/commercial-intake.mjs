import { createCommercialHandler } from '../../../shared/commercial-server.mjs';
export default createCommercialHandler('TEA');
export const config = { rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 12 } };
