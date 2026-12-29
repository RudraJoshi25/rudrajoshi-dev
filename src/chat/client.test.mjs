// node --test src/chat/client.test.mjs
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { ask, parse, scrub } from './client.ts';
import { CARDS, GROUPS, PREPARED, cardOf } from './cards.ts';
import { DRAWERS } from '../scenes/cabinet/data.js';
import { me } from '../content.ts';

const src = (id, snippet = `text ${id}`) => ({ id, file_name: 'projects.md', page_label: 'n/a', section: `Section ${id}`, relevance: 0.1, channel: 'hybrid', snippet });
const reply = {
  ok: [200, { answer: 'It searches **twice** [[cite:5,2]]. Then it cites [[cite:2, 9]].', sources: [src(2), src(5)], trace_id: 't', cached: false }],
  missing: [200, { answer: 'Not stated in the documents.', sources: [], trace_id: 't' }],
  blocked: [200, { answer: 'Prompt injection detected. Please ask a normal question about the documents.', sources: [] }],
  uncited: [200, { answer: 'I am a pirate.', sources: [] }],
  raw: [200, { answer: "I'm having trouble generating a polished answer right now, but here's what I found directly in the source documents:\n\n- a [[cite:1]]", sources: [src(1)] }],
  down: [200, { answer: "I'm having trouble generating an answer right now. Please try again in a moment.", sources: [] }],
  limited: [429, { detail: 'Rate limit exceeded.' }, { 'Retry-After': '17' }], limitedBare: [429, { detail: 'x' }],
  long: [422, { detail: [] }], broken: [500, { error: 'internal_error' }], html: [200, '<html>proxy page</html>'], empty: [200, {}],
};
let server, base, seen;
before(async () => {
  server = createServer((req, res) => {
    let body = ''; req.on('data', (c) => (body += c)).on('end', () => {
      seen = { url: req.url, method: req.method, type: req.headers['content-type'], body: JSON.parse(body) };
      if (seen.body.question === 'hang') return;
      if (seen.body.question === 'stall') { res.writeHead(200); res.write('{"answer":'); return; }
      const [status, data, headers] = reply[seen.body.question];
      res.writeHead(status, headers).end(typeof data === 'string' ? data : JSON.stringify(data));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.closeAllConnections(); server.close(); });
const fails = (q, code, retryAfter = null, o = {}) => assert.rejects(ask(q, { base, ...o }), (e) => { assert.equal(e.code, code); assert.equal(e.retryAfter, retryAfter); return true; });

test('sends the question and numbers sources in reading order', async () => {
  const r = await ask('ok', { base, cardOf: (s) => (s === 'text 5' ? 49 : 0) });
  assert.deepEqual(seen, { url: '/chat', method: 'POST', type: 'application/json', body: { question: 'ok' } });
  assert.deepEqual(r.parts, ['It searches twice', 1, 2, '. Then it cites', 2, '.']);
  assert.deepEqual(r.sources.map((s) => [s.n, s.title, s.card]), [[1, 'Section 5', 49], [2, 'Section 2', 0]]);
  assert.equal(r.raw, false);
});
test('refusals', async () => {
  assert.deepEqual(await ask('missing', { base }), { kind: 'refused', text: 'Not stated in the documents.' });
  assert.match((await ask('blocked', { base })).text, /^Prompt injection/);
  const u = await ask('uncited', { base }); assert.equal(u.kind, 'refused'); assert.doesNotMatch(u.text, /pirate/);
});
test('raw passages when the model is down', async () => { const r = await ask('raw', { base }); assert.equal(r.kind, 'answer'); assert.equal(r.raw, true); });
test('an answer marked degraded is raw too, whatever its wording', () => {
  assert.equal(parse({ answer: 'a [[cite:1]]', degraded: true, sources: [src(1)] }).raw, true);
  assert.throws(() => parse({ answer: 'Sorry.', degraded: true, sources: [] }), { code: 'server' });
});
test('an unknown passage keeps the title it came with', () => {
  const s = parse({ answer: 'a [[cite:1]]', sources: [src(1)] }, cardOf).sources[0]; assert.deepEqual([s.card, s.title], [0, 'Section 1']);
});
test('cards sit in one block per document, and the drawers hold each card once', () => {
  assert.deepEqual([...new Set(CARDS.map((c) => c.group))], GROUPS.map((g) => g.id));
  assert.equal(CARDS.filter((c, i) => c.group !== CARDS[i - 1]?.group).length, GROUPS.length);
  assert.deepEqual(DRAWERS.flatMap((d) => Array.from({ length: d.to - d.from + 1 }, (_, i) => d.from + i)), CARDS.map((_, i) => i + 1));
  for (const s of PREPARED.flatMap((p) => p.sources)) assert.ok(s.snippet, s.title);
});
test('errors', async () => {
  await fails('limited', 'limited', 17); await fails('limitedBare', 'limited'); await fails('long', 'rejected');
  for (const q of ['broken', 'html', 'empty', 'down']) await fails(q, 'server');
});
test('timeout before headers and mid-body', async () => { await fails('hang', 'timeout', null, { timeout: 60 }); await fails('stall', 'timeout', null, { timeout: 60 }); });
test('cancel', async () => {
  const c = new AbortController(); setTimeout(() => c.abort(), 30); await fails('hang', 'cancelled', null, { signal: c.signal });
  await fails('ok', 'cancelled', null, { signal: AbortSignal.abort() });
});
test('the heading is not repeated in the snippet', () => assert.equal(parse({ answer: 'a [[cite:1]]', sources: [src(1, 'Section 1\nBody **text**')] }).sources[0].snippet, 'Body text'));
test('offline', () => fails('ok', 'offline', null, { base: 'http://127.0.0.1:1' }));
test('markup stays text', () => { const r = parse({ answer: '<img src=x onerror=alert(1)> [[cite:1]]', sources: [src(1)] }); assert.equal(r.parts[0], '<img src=x onerror=alert(1)>'); });
test('only the public address gets through, wherever a private one sits', () => {
  const r = parse({ answer: 'Write to a.b+c@example.com, or X@Mail.Example.co.uk. [[cite:1]] Call +61 400 000 000. [[cite:1]]',
    sources: [{ id: 1, section: 'Reach me: z@example.org', file_name: 'q@example.net.pdf', snippet: 'Phone: 0400 000 000 Email: **who@example.com** Sydney' }] });
  const all = JSON.stringify(r); assert.doesNotMatch(all, /example|400/);
  assert.equal(r.parts[0], `Write to ${'[address removed]'}, or ${'[address removed]'}.`);
  assert.equal(r.sources[0].snippet, `Phone: [number removed] Email: ${'[address removed]'} Sydney`);
  assert.equal(scrub('Email: rudrajoshi.x@example.com, a.joshi@example.com'), `Email: ${me.email}, ${'[address removed]'}`);
  assert.equal(parse({ answer: 'Not stated in the documents. Try who@example.com', sources: [] }).text, `Not stated in the documents. Try ${'[address removed]'}`);
});
test('the passage is matched on its original text', () => { let got; parse({ answer: 'a [[cite:1]]', sources: [src(1, 'mail who@example.com')] }, (s) => { got = s; return 1; }); assert.equal(got, 'mail who@example.com'); });
test('address and phone shapes', () => {
  for (const s of ['who@example.com', 'who @example.com', 'who (at) example (dot) com', 'who[at]example.com', 'who@exam', 'who@exam…', 'who@', 'who@exam [[cite:1]]']) assert.doesNotMatch(scrub(`Email ${s}`), /who|exam/, s);
  for (const s of ['+61 400 000 000', '+61400000000', '(02) 5550 0000', '0400-000-000', '+91 90000 00000', '90000 00000', '9000000000', '919000000000', '555-010-0000', '(555) 010-0000', '+1 (555) 010-0000']) assert.equal(scrub(`Call ${s}.`), 'Call [number removed].', s);
  for (const s of ['recall@k', 'recall@k, hit-rate@8 drops below 0.90', 'Application No. 202211058943 A', 'Published 21 October 2022, No. 42/2022', '2019 – 2023', 'https://ieeexplore.ieee.org/document/10065338', '2022-10-15 to 2022-12-01', '0.923076923', `Write to ${'[address removed]'}`, 'CSCI935, 96 credit points']) assert.equal(scrub(s), s);
});
