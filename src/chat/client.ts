/* PersonaQuery over HTTP. Everything the page knows about the endpoint is in this file: swap it to stream. */
import { me } from '../content.ts';
export type Part = string | number;                       // text, or the number of a source
export type Source = { n: number; card: number; title: string; file: string; snippet: string };
export type Reply = { kind: 'answer'; parts: Part[]; sources: Source[]; raw: boolean } | { kind: 'refused'; text: string };
export type Code = 'limited' | 'rejected' | 'server' | 'timeout' | 'offline' | 'cancelled';
export class AskError extends Error {
  code: Code; retryAfter: number | null;
  constructor(code: Code, retryAfter: number | null = null) { super(code); this.code = code; this.retryAfter = retryAfter; }
}
export const MAX = 300;
const BASE = (import.meta.env?.VITE_PERSONAQUERY_URL || 'https://personaquery-kdxbf45ouq-ts.a.run.app').replace(/\/+$/, '');
/* The CV passage carries a private address: no address may reach the page. A cut-off address at the end counts too.
   Phone shapes: +country, leading 0, ten or eleven digits, 3-3-4 and 5-5. Years, dates and the 12-digit patent number are not phone numbers. */
const MAIL = /[\w.%+-]+\s?(?:@|[([{]\s?at\s?[)\]}])\s?(?:[\w-]+(?:\.|\s?[([{]\s?dot\s?[)\]}]\s?))+[a-z]{2,}|(?<![\w.%+-])(?!(?:recall|precision|hit|hit-rate)@)[\w.%+-]+@[\w.-]*(?=(?:…|\.{3})?(?:$|\s*\[\[cite))/gi;
const PHONE = /(?<![\w./-])(?:\+\s?\(?\d[\d\s().-]{6,}\d|\(?0(?!\.)[\d\s().-]{7,}\d|\d{10,11}|(?:61|91)[\s-]?\d(?:[\s-]?\d){8,9}|\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{3,4}|\d{5}[\s-]\d{5})(?!\d)/g;
/* RJ's own address on the CV becomes the public one, so "how do I contact him" still has an answer. */
export const scrub = (s: string) => s.replace(MAIL, (m) => /^rudra[._]?joshi/i.test(m) ? me.email : '[address removed]').replace(PHONE, '[number removed]');
const plain = (s: unknown) => scrub((typeof s === 'string' ? s : '').replace(/\*\*|^#+ /gm, '').trim());

/** The server answers 200 for refusals too: a blocked question or "Not stated in the documents" arrives with no sources. */
export function parse(data: any, cardOf: (snippet: string) => number = () => 0): Reply {
  const text = plain(data?.answer);
  if (!text) throw new AskError('server');
  const byId = new Map<number, any>((Array.isArray(data.sources) ? data.sources : []).map((s: any) => [s?.id, s]));
  const parts: Part[] = [], order: number[] = [];
  text.split(/\s*\[\[cite:([0-9,\s]+)\]\]/).forEach((bit, i) => {
    if (i % 2 === 0) { if (bit) parts.push(bit); return; }
    for (const id of bit.split(',').map(Number)) {
      if (!byId.has(id)) continue;
      if (!order.includes(id)) order.push(id);
      parts.push(order.indexOf(id) + 1);
    }
  });
  const raw = data.degraded === true || /^I'm having trouble/.test(text); // quoted passages, or an apology: not a written answer
  if (!order.length) {
    if (raw) throw new AskError('server');
    const known = /^(Not stated in the documents|Prompt injection detected|Question blocked|Request blocked|Empty question)/.test(text);
    return { kind: 'refused', text: known ? parts.join('') : 'The answer came back without a source, so I’m not showing it.' };
  }
  const sources = order.map((id, i) => {
    const s = byId.get(id), snippet = typeof s.snippet === 'string' ? s.snippet : '';
    const title = plain(s.section), body = plain(snippet); // every passage opens with its own heading: show that once
    return { n: i + 1, card: cardOf(snippet), title: title || 'Untitled passage', file: plain(s.file_name) || 'Unknown document', snippet: title && body.startsWith(title) ? body.slice(title.length).trim() : body };
  });
  return { kind: 'answer', parts, sources, raw };
}

export async function ask(question: string, o: { signal?: AbortSignal; base?: string; timeout?: number; cardOf?: (s: string) => number } = {}): Promise<Reply> {
  const stop = new AbortController();
  let late = false;
  const cancel = () => stop.abort();
  const timer = setTimeout(() => { late = true; stop.abort(); }, o.timeout ?? 60_000);
  o.signal?.addEventListener('abort', cancel);
  try {
    if (o.signal?.aborted) throw new AskError('cancelled');
    const res = await fetch((o.base ?? BASE) + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question }), signal: stop.signal });
    if (res.status === 429) { const s = Number.parseInt(res.headers.get('Retry-After') ?? '', 10); throw new AskError('limited', s > 0 ? s : null); }
    if (res.status === 422) throw new AskError('rejected');
    if (!res.ok) throw new AskError('server');
    const body = await res.text();
    let data; try { data = JSON.parse(body); } catch { throw new AskError('server'); }
    return parse(data, o.cardOf);
  } catch (e) {
    if (o.signal?.aborted) throw new AskError('cancelled');
    if (late) throw new AskError('timeout');
    throw e instanceof AskError ? e : new AskError('offline');
  } finally { clearTimeout(timer); o.signal?.removeEventListener('abort', cancel); }
}
