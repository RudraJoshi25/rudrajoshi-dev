import { useEffect, useRef, useState, type FormEvent } from 'react';
import { me } from '../content';
import { calm } from '../lib/bus';
import { reach } from '../lib/reach';
import './Talk.css';

const HEAD = 'Let’s talk';
type Field = 'name' | 'email' | 'message';

export default function Talk() {
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'fail' | 'limited'>('idle'), [err, setErr] = useState<Partial<Record<Field, string>>>({}), [mail, setMail] = useState('');
  const [ready, setReady] = useState(false);   // before this script runs, the button must not submit the form the old way
  const done = useRef<HTMLParagraphElement>(null);
  const root = useRef<HTMLElement>(null), head = useRef<SVGTextElement>(null), nerves = useRef<HTMLCanvasElement>(null);

  useEffect(() => reach(nerves.current!, root.current!, calm()), []);
  useEffect(() => setReady(true), []);
  useEffect(() => { if (state === 'sent') done.current?.focus({ preventScroll: true }); }, [state]);

  /* One wide spot moves through the letters, held to one total length. Under a mouse it follows the pointer, otherwise the scroll. */
  useEffect(() => {
    if (calm()) return;
    const el = head.current!, sec = root.current!, letters = [...el.children] as SVGTSpanElement[], n = letters.length;
    let goal = 0.5, now = 0.5, raf = 0, seen = false, mouse = false;
    const paint = () => {
      const w = letters.map((_, i) => 0.05 + Math.exp(-(((i + 0.5) / n - now) ** 2) / 0.022)), sum = w.reduce((a, b) => a + b);
      letters.forEach((l, i) => { l.style.fontStretch = `${(50 + Math.min(100, (w[i] / sum) * n * 38)).toFixed(1)}%`; });
    };
    const step = () => { raf = 0; now += (goal - now) * 0.14; paint(); if (seen && Math.abs(goal - now) > 0.001) raf = requestAnimationFrame(step); };
    const go = (v: number) => { goal = Math.min(1, Math.max(0, v)); if (seen && !raf) raf = requestAnimationFrame(step); };
    const move = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; mouse = true; const r = el.getBoundingClientRect(); go((e.clientX - r.left) / r.width); };
    const scroll = () => { if (mouse || !seen) return; const r = el.getBoundingClientRect(); go(1 - (r.top + r.height / 2) / innerHeight); };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) scroll(); }); io.observe(el);
    sec.addEventListener('pointermove', move); addEventListener('scroll', scroll, { passive: true }); paint();
    return () => { io.disconnect(); cancelAnimationFrame(raf); sec.removeEventListener('pointermove', move); removeEventListener('scroll', scroll); };
  }, []);

  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (state === 'busy') return;
    const form = e.currentTarget, d = Object.fromEntries(new FormData(form)) as Record<Field | 'website', string>, bad: typeof err = {};
    if (!d.name.trim()) bad.name = 'Add your name';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) bad.email = 'Add an email I can reply to';
    if (!d.message.trim()) bad.message = 'Add a message';
    setErr(bad); const first = Object.keys(bad)[0]; if (first) { (form.elements.namedItem(first) as HTMLElement).focus(); return; }
    setState('busy');
    try {
      const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), signal: AbortSignal.timeout(15000) });
      const sent = r.ok && (await r.json()).ok === true;   // a host without the endpoint may answer 200 with a page
      if (sent) { setState('sent'); nerves.current!.dispatchEvent(new Event('fire')); return; }
      if (r.status === 429) { setState('limited'); return; }
    } catch { /* falls through to the email app */ }
    setMail(`mailto:${me.email}?subject=${encodeURIComponent(`Message from ${d.name.trim()}`)}&body=${encodeURIComponent(d.message.trim().slice(0, 1500).replace(/\n/g, '\r\n'))}`); setState('fail');
  };
  const field = (id: Field, label: string, props: object) => {
    const Tag = id === 'message' ? 'textarea' : 'input';
    return <div className={`ta-field ta-${id}`}>
      <Tag id={`ta-${id}`} name={id} placeholder=" " aria-required="true" aria-invalid={err[id] ? true : undefined} aria-describedby={err[id] ? `ta-${id}-e` : undefined} readOnly={state === 'busy'} data-reach=""
        onChange={() => err[id] && setErr({ ...err, [id]: undefined })} {...props} />
      <label htmlFor={`ta-${id}`}>{label}</label>
      {err[id] && <p className="ta-err" id={`ta-${id}-e`}>{err[id]}</p>}
    </div>;
  };

  return (
    <section className="ta" id="talk" ref={root} aria-labelledby="talk-h">
      <canvas className="ta-nerves" ref={nerves} aria-hidden="true" />
      <h2 id="talk-h"><span className="sr">{HEAD}</span>
        <svg className="ta-head" viewBox="0 0 1000 176" aria-hidden="true"><text ref={head} x="-2" y="156" textLength="1011" xmlSpace="preserve">{[...HEAD].map((c, i) => <tspan key={i}>{c === ' ' ? '\u00a0' : c}</tspan>)}</text></svg></h2>
      {state === 'sent' ? <p className="ta-sent" ref={done} tabIndex={-1}>Got it. I’ll write back.</p>
        : <form className="ta-form" onSubmit={send} method="post" noValidate>
          {field('name', 'Your name', { autoComplete: 'name', maxLength: 80 })}
          {field('email', 'Your email', { type: 'email', autoComplete: 'email', maxLength: 254 })}
          {field('message', 'Message', { rows: 1, maxLength: 3000 })}
          <input className="ta-trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <button className="btn" type="submit" disabled={!ready} aria-disabled={state === 'busy'} data-reach="">{state === 'busy' ? 'Sending' : 'Send'}</button>
          <p className="ta-said" role="status">{state === 'limited' ? 'That’s a few in a row. Try again in a minute.' : state === 'fail' ? <>That didn’t send. <a href={mail}>Send it from your email app</a></> : ''}</p>
        </form>}
      <ul>
        <li><a href={me.linkedin} data-reach="">LinkedIn</a></li>
        <li><a href={me.github} data-reach="">GitHub</a></li>
      </ul>
      <a className="ta-small" href="./licenses.txt">Licences</a>
    </section>
  );
}
