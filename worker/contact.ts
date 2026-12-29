/* POST /api/contact {name, email, message}: checks the note and mails it to RJ. The inbox is a secret (CONTACT_TO), never in this repository. */
export type Env = {
  CONTACT_TO: string; CONTACT_FROM: string;
  EMAIL: { send(m: { to: string; from: { email: string; name: string }; replyTo: string; subject: string; text: string }): Promise<unknown> };
  LIMIT: { limit(o: { key: string }): Promise<{ success: boolean }> };
};
const say = (status: number, error?: string) => Response.json(error ? { error } : { ok: true }, { status, headers: { 'Cache-Control': 'no-store' } });
const line = (s: unknown) => (typeof s === 'string' ? s : '').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').trim();   // one line only: this goes into mail headers
export async function contact(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  if (request.headers.get('Origin') !== new URL(request.url).origin) return say(403, 'origin');
  if (!/^application\/json\b/.test(request.headers.get('Content-Type') ?? '')) return say(415, 'type');
  if (!(await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' })).success) return say(429, 'limited');
  const raw = await request.text(); if (raw.length > 20000) return say(413, 'long');
  let d: Record<string, unknown> | null; try { d = JSON.parse(raw); } catch { return say(400, 'json'); }
  if (!d || typeof d !== 'object') return say(400, 'json');
  if (d.website) return say(200);   // a field people never see: only a bot fills it in
  const name = line(d.name), email = line(d.email), message = (typeof d.message === 'string' ? d.message : '').trim();
  if (!name || name.length > 80 || !message || message.length > 3000 || email.length > 254 || !/^[^\s@<>",;:]+@[^\s@<>",;:]+\.[^\s@<>",;:]+$/.test(email)) return say(422, 'fields');
  try {
    await env.EMAIL.send({ to: env.CONTACT_TO, from: { email: env.CONTACT_FROM, name: 'rudrajoshi.dev' }, replyTo: email, subject: `Message from ${name}`, text: `${message}\n\n${name}\n${email}` });
    return say(200);
  } catch (e) { console.error('contact', (e as { code?: string }).code ?? 'unknown'); return say(502, 'send'); }
}
