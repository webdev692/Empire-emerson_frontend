import { createProductDownloadHandler } from '../../../shared/commercial-products-server.mjs';
export default createProductDownloadHandler();
export const config = { rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 20 } };
