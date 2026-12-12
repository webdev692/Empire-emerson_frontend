import { useEffect, useRef, useState } from 'react';
import { Card, CardGrid, Section } from './PublicDesignSystem';
import { visibleResourceProducts } from './digital-resource-products';
import type { PublicResourceProduct } from './digital-resource-products';
import type { CommercialOfferRegistry } from './commercial-offer-registry.mjs';
import { contactMailboxes } from './public-intake';

const endpoint = '/.netlify/functions/commercial-products';
const maxBytes = 4 * 1024 * 1024;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
type EntitledDownload = { productId: string; version: string; title: string; token: string; expiresAt: string };
const mimeExtensions: Record<string, string[]> = {
  'application/pdf': ['pdf'], 'application/zip': ['zip'], 'text/plain': ['txt'], 'text/markdown': ['md'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['xlsx'],
};
async function post(body: object) {
  return fetch(endpoint, { method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
}
async function readResponse(response: Response, limit: number) {
  const declared = response.headers.get('content-length');
  if (!response.ok || (declared && (!/^\d+$/.test(declared) || Number(declared) > limit)) || !response.body) throw new Error();
  const reader = response.body.getReader(); const parts: ArrayBuffer[] = []; let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.byteLength; if (size > limit) throw new Error();
      parts.push(new Uint8Array(value).buffer);
    }
    if (!size || (declared && size !== Number(declared))) throw new Error();
    return new Blob(parts);
  } catch (error) { await reader.cancel().catch(() => {}); throw error; }
}
async function deliver(body: object) {
  const response = await post(body);
  const mime = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const filename = /^attachment;\s*filename="([A-Za-z0-9][A-Za-z0-9._ -]{0,119})"$/i.exec(response.headers.get('content-disposition') || '')?.[1];
  if (!filename || filename.includes('..') || !mimeExtensions[mime]?.includes((filename.split('.').at(-1) || '').toLowerCase())) throw new Error();
  const bytes = await readResponse(response, maxBytes);
  const blob = new Blob([bytes], { type: mime });
  const href = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a'); link.href = href; link.download = filename; link.rel = 'noreferrer';
    document.body.appendChild(link); link.click(); link.remove();
  } finally { window.setTimeout(() => URL.revokeObjectURL(href), 1000); }
}

export function DigitalResourceProducts({ catalog, registry }: { catalog?: PublicResourceProduct[]; registry?: CommercialOfferRegistry }) {
  const products = visibleResourceProducts(catalog, registry);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const result = useRef<HTMLDivElement>(null);
  async function freeDownload(productId: string, version: string) {
    if (busy) return;
    setBusy(true); setMessage('');
    try { await deliver({ action: 'free-download', productId, version }); setMessage('The resource was delivered to your browser. Check your downloads.'); }
    catch { setMessage('The resource could not be delivered. No purchase or newsletter signup is required. Please try again or contact the service team.'); }
    finally { setBusy(false); requestAnimationFrame(() => result.current?.focus()); }
  }
  if (!products.length) return null;
  return <Section eyebrow="Resource details" title="Understand the material before using it."><div ref={result} tabIndex={-1} role="status" aria-live="polite">{message && <p>{message}</p>}</div><CardGrid>{products.map(product => <Card key={`${product.productId}@${product.version}`} title={product.title}><p className="modern-kicker">Version {product.version}</p><p>{product.summary}</p><p><strong>For:</strong> {product.audience}</p><dl><dt>Included formats</dt><dd>{product.formats.join(', ')}</dd><dt>Accessibility</dt><dd>{product.accessibility}</dd><dt>Permitted use</dt><dd>{product.license}</dd><dt>Support</dt><dd>{product.support}</dd></dl>{product.access === 'free' ? <><p>This resource requires no purchase, email address or newsletter signup.</p>{product.downloadApproved ? <button type="button" className="modern-button" disabled={busy} onClick={() => freeDownload(product.productId, product.version)}>Download free resource<span className="modern-sr-only">: {product.title}</span></button> : <p>Download availability is awaiting review.</p>}</> : <p>Use your authorized resource-access link when supplied. No purchase or payment is taken on this page.</p>}</Card>)}</CardGrid></Section>;
}

export function ResourceAccess() {
  const tokenRef = useRef('');
  const accessLinkSeen = useRef(false);
  const accessGeneration = useRef(0);
  const [token, setToken] = useState('');
  const [downloads, setDownloads] = useState<EntitledDownload[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const capture = (initial = false) => {
      const fragment = new URLSearchParams(location.hash.slice(1));
      if (fragment.has('token')) {
        accessLinkSeen.current = true; accessGeneration.current++;
        const value = fragment.get('token') || '';
        tokenRef.current = tokenPattern.test(value) ? value : '';
        history.replaceState(null, '', location.pathname + location.search);
      } else if (!initial || !accessLinkSeen.current) return;
      // StrictMode replays effects after cleanup; retain only the in-memory
      // value. A later same-page access link also replaces any earlier claim.
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setToken(tokenRef.current); setDownloads([]); setBusy(false);
        setMessage(tokenRef.current ? '' : 'This access link is incomplete. Request a current link from the service team.');
      });
    };
    const changed = () => capture();
    capture(true);
    window.addEventListener('hashchange', changed);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('hashchange', changed); };
  }, []);
  async function claim() {
    if (busy || !token) return;
    const generation = accessGeneration.current;
    setBusy(true); setMessage('');
    try {
      const response = await post({ action: 'claim', token });
      if (!/^application\/json(?:;|$)/i.test(response.headers.get('content-type') || '')) throw new Error();
      const data = JSON.parse(await (await readResponse(response, 16384)).text());
      if (generation !== accessGeneration.current) return;
      if (data.ok !== true || data.status !== 'ready' || !Array.isArray(data.downloads) || data.downloads.length < 1 || data.downloads.length > 20 || data.downloads.some((item: EntitledDownload) => typeof item.productId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(item.productId) || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(item.version) || !tokenPattern.test(item.token) || typeof item.title !== 'string' || !item.title.trim() || item.title.length > 160 || !Number.isFinite(Date.parse(item.expiresAt)) || Date.parse(item.expiresAt) <= Date.now())) throw new Error();
      setDownloads(data.downloads); setToken(''); tokenRef.current = '';
      setMessage('Access was verified for the resources below. Choose a resource to request its download.');
    } catch { if (generation === accessGeneration.current) setMessage('Access could not be confirmed. The link may be unavailable, expired or no longer authorized. No resource has been delivered.'); }
    finally { if (generation === accessGeneration.current) { setBusy(false); requestAnimationFrame(() => result.current?.focus()); } }
  }
  async function download(item: EntitledDownload) {
    if (busy) return;
    setBusy(true); setMessage('');
    try { await deliver({ action: 'download', token: item.token, productId: item.productId, version: item.version }); setMessage('The authorized resource was delivered to your browser. Check your downloads.'); }
    catch { setMessage('The resource could not be delivered. Access may have expired or changed. Please use a current link or contact the service team.'); }
    finally { setBusy(false); requestAnimationFrame(() => result.current?.focus()); }
  }
  if (!token && !downloads.length && !message) return null;
  return <Section id="resource-access" eyebrow="Your resource access" title="Request your authorized resources."><div className="modern-prose"><p>Opening this page makes no changes and downloads nothing. Access and the current resource version are checked by the server when you choose an action.</p><div ref={result} tabIndex={-1} role="status" aria-live="polite">{message && <p>{message}</p>}</div>{token && <button className="modern-button" type="button" disabled={busy} onClick={claim}>{busy ? 'Checking access…' : 'Check resource access'}</button>}<ul>{downloads.map(item => <li key={`${item.productId}@${item.version}`}><p><strong>{item.title}</strong> · Version {item.version}</p><button className="modern-button-secondary" type="button" disabled={busy} onClick={() => download(item)}>Download resource<span className="modern-sr-only">: {item.title}</span></button></li>)}</ul><p>For help, contact <a href={`mailto:${contactMailboxes.sales}`}>{contactMailboxes.sales}</a>. Keep your access link private. No newsletter subscription is required.</p></div></Section>;
}
