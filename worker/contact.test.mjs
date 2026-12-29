import test from 'node:test';
import assert from 'node:assert/strict';
import { contact } from './contact.ts';
const good = { name: 'Ada', email: 'ada@example.com', message: 'Hello\nthere' };
const run = async (body, { headers = {}, method = 'POST', ok = true, fail = false } = {}) => {
  const sent = [], env = { CONTACT_TO: 'in@example.org', CONTACT_FROM: 'site@example.net', LIMIT: { limit: async () => ({ success: ok }) }, EMAIL: { send: async (m) => { if (fail) throw Object.assign(new Error('x'), { code: 'E_DELIVERY_FAILED' }); sent.push(m); } } };
  const r = await contact(new Request('https://site.test/api/contact', { method, headers: { Origin: 'https://site.test', 'Content-Type': 'application/json', ...headers }, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined }), env);
  return { status: r.status, sent };
};
test('sends a note, with replies going to the writer', async () => { const r = await run(good); assert.equal(r.status, 200); assert.deepEqual(r.sent, [{ to: 'in@example.org', from: { email: 'site@example.net', name: 'rudrajoshi.dev' }, replyTo: 'ada@example.com', subject: 'Message from Ada', text: 'Hello\nthere\n\nAda\nada@example.com' }]); });
test('a name cannot add mail headers', async () => { const r = await run({ ...good, name: 'Ada\r\nBcc: all@example.com' }); assert.equal(r.sent[0].subject, 'Message from Ada Bcc: all@example.com'); });
test('refuses missing, malformed and oversized fields', async () => { for (const bad of [{ name: '' }, { name: 5 }, { email: 'nope' }, { email: 'a@b.co, c@d.co' }, { message: '  ' }, { message: 'x'.repeat(3001) }, { name: 'x'.repeat(81) }]) { const r = await run({ ...good, ...bad }); assert.equal(r.status, 422, JSON.stringify(bad).slice(0, 40)); assert.equal(r.sent.length, 0); } });
test('refuses bad JSON, null and huge bodies', async () => { assert.equal((await run('{')).status, 400); assert.equal((await run('null')).status, 400); assert.equal((await run('x'.repeat(20001))).status, 413); });
test('refuses other sites, other types and other methods', async () => { assert.equal((await run(good, { headers: { Origin: 'https://evil.test' } })).status, 403); assert.equal((await run(good, { headers: { 'Content-Type': 'text/plain' } })).status, 415); assert.equal((await run(good, { method: 'GET' })).status, 405); });
test('rate limit, bots and a failed send', async () => { assert.equal((await run(good, { ok: false })).status, 429); const bot = await run({ ...good, website: 'spam' }); assert.deepEqual([bot.status, bot.sent.length], [200, 0]); assert.equal((await run(good, { fail: true })).status, 502); });
