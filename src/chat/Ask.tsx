import { useEffect, useRef, useState, type FormEvent } from 'react';
import { calm, emit, on } from '../lib/bus';
import { me } from '../content';
import { grow, type Arbor } from './arbor';
import { CARDS, PREPARED, cardOf } from './cards';
import { ask, AskError, MAX, type Code, type Part, type Source } from './client';
import './Ask.css';

type View = { s: 'idle' } | { s: 'work'; q: string } | { s: 'answer'; q: string; prepared: boolean; raw: boolean; parts: Part[]; sources: Source[] }
  | { s: 'refused'; q: string; text: string } | { s: 'fail'; q: string; code: Code; wait: number | null };
const FAIL: Record<Exclude<Code, 'cancelled'>, string> = {
  limited: 'Too many questions at once.',
  rejected: 'PersonaQuery wouldn’t take that question. Try a shorter one.',
  server: 'PersonaQuery hit an error, so there is no answer to show.',
  timeout: 'No answer after a minute, so I stopped waiting.',
  offline: 'I can’t reach PersonaQuery right now. The four buttons above still work.',
};
const spoken = (parts: Part[]) => parts.map((p) => (typeof p === 'number' ? ` (source ${p})` : p)).join('');
/** Pairs each number with the word before it, so a line never starts with a source. */
const tie = (parts: Part[]) => parts.flatMap((p, i): (Part | [string, number])[] => {
  const next = parts[i + 1], before = parts[i - 1];
  if (typeof p === 'number') return typeof before === 'string' ? [] : [p];
  if (typeof next !== 'number') return [p];
  const cut = p.search(/\S{1,24}$/); return cut < 0 ? [p, next] : [p.slice(0, cut), [p.slice(cut), next]];
});
const PHONE = '(max-width: 860px)';

export default function Ask() {
  const [view, setView] = useState<View>({ s: 'idle' });
  const [text, setText] = useState('');
  const [slow, setSlow] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [wait, setWait] = useState(0);
  const root = useRef<HTMLElement>(null), input = useRef<HTMLTextAreaElement>(null), result = useRef<HTMLDivElement>(null), said = useRef<HTMLDivElement>(null);
  const flight = useRef<AbortController | null>(null), refocus = useRef(false);

  const send = async (raw: string) => {
    const q = raw.trim().slice(0, MAX);
    if (!q) { input.current?.focus(); return; }
    flight.current?.abort();
    const mine = (flight.current = new AbortController());
    if (said.current?.contains(document.activeElement) || matchMedia('(pointer: coarse)').matches) refocus.current = true; // on touch this also puts the keyboard away
    setText(q); setSlow(false); setOpen(null); setView({ s: 'work', q });
    const timer = setTimeout(() => setSlow(true), 8000);
    try {
      const r = await ask(q, { signal: mine.signal, cardOf });
      if (flight.current !== mine) return;
      if (r.kind === 'refused') setView({ s: 'refused', q, text: r.text });
      else { setView({ ...r, sources: r.sources.map((s) => (s.card ? { ...s, title: CARDS[s.card - 1].title } : s)), s: 'answer', q, prepared: false }); setOpen(null); emit('quest', 'ask'); }
    } catch (e) {
      if (flight.current !== mine) return;
      const { code, retryAfter } = e instanceof AskError ? e : new AskError('server');
      if (code === 'cancelled') { if (said.current?.contains(document.activeElement)) input.current?.focus({ preventScroll: true }); setView({ s: 'idle' }); }
      else { setView({ s: 'fail', q, code, wait: retryAfter }); setWait(retryAfter ?? 0); }
    } finally { clearTimeout(timer); }
  };
  const show = (i: number) => {
    flight.current?.abort(); flight.current = null;
    const p = PREPARED[i];
    refocus.current = true;
    setText(p.q); setView({ ...p, s: 'answer', prepared: true, raw: false }); setOpen(null); emit('quest', 'ask');
  };
  const latest = useRef(send); latest.current = send;

  useEffect(() => {
    const off = on('ask', (q) => { input.current?.focus({ preventScroll: true }); void latest.current(q); });
    return () => { off(); flight.current?.abort(); };
  }, []);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  useEffect(() => { // the field grows with the question; --form keeps the neuron's root on its underline
    const el = input.current; if (!el) return;
    const fit = () => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; root.current!.style.setProperty('--form', el.form!.offsetHeight + 'px'); root.current!.style.setProperty('--root', el.parentElement!.getBoundingClientRect().bottom - root.current!.querySelector('h2')!.getBoundingClientRect().top + 'px'); };
    fit(); addEventListener('resize', fit); void document.fonts?.ready.then(fit); return () => removeEventListener('resize', fit);
  }, [text]);
  useEffect(() => { // the question and what came back stay on screen together
    if (view.s === 'idle') return;
    if (refocus.current) { refocus.current = false; said.current?.focus({ preventScroll: true }); }
    const el = result.current!, y = el.getBoundingClientRect().top;
    if (y < Math.max(40, parseFloat(getComputedStyle(el).scrollMarginTop) - 60) || y > innerHeight * (matchMedia(PHONE).matches ? 0.3 : 0.55)) el.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
  }, [view]);

  const sources = view.s === 'answer' ? view.sources : [];
  const cite = (p: number, i: number) => <button key={i} type="button" className="ask-cite" aria-label={`Source ${p}: ${sources[p - 1].title}`} aria-expanded={open === p} aria-controls="ask-src" onClick={() => setOpen(open === p ? null : p)}>{p}</button>;
  const submit = (e: FormEvent) => { e.preventDefault(); if (view.s === 'work') flight.current?.abort(); else void send(text); };
  const live = view.s === 'work' ? (slow ? 'Waking up. This can take a minute.' : 'Searching.')
    : view.s === 'answer' ? `${view.prepared ? '' : ''}${spoken(view.parts)}`
    : view.s === 'refused' ? `No answer. ${view.text}` : view.s === 'fail' ? FAIL[view.code as keyof typeof FAIL] : '';

  return (
    <section className="section ask" id="ask" ref={root} aria-labelledby="ask-h" data-s={view.s}>
      <h2 id="ask-h">Ask my AI</h2>

      <form className="ask-form" onSubmit={submit}>
        <label className="sr" htmlFor="ask-q">Your question</label>
        <div className="ask-line">
          <textarea id="ask-q" ref={input} rows={1} maxLength={MAX} value={text} placeholder="Anything about me" enterKeyHint="send" readOnly={view.s === 'work'}
            onChange={(e) => setText(e.target.value.replace(/\n/g, ' '))}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); if (view.s !== 'work') void send(text); } }} />
          <button className="btn ask-go" type="submit">{view.s === 'work' ? 'Cancel' : 'Ask'}</button>
        </div>
        <ul className="ask-try">{PREPARED.map((p, i) => <li key={p.q}><button type="button" aria-label={p.q} aria-pressed={view.s === 'answer' && view.q === p.q} onClick={() => show(i)}>{p.chip}</button></li>)}</ul>
      </form>

      <div className="ask-out" ref={result}>
        {view.s !== 'idle' && <div className="ask-say" ref={said} tabIndex={-1} role="group" aria-label="Result">
          <p className="ask-q" data-same={text === view.q || undefined}>{view.q}</p>
          {view.s === 'work' && <p className="ask-text">{slow ? 'Waking up. This can take a minute.' : 'Searching.'}</p>}

          {view.s === 'answer' && <>
            {view.raw && <p className="ask-note">No written answer this time, so these are the raw passages.</p>}
            <p className="ask-text">{tie(view.parts).map((p, i) => typeof p === 'string' ? p
              : Array.isArray(p) ? <span key={i} className="ask-tie">{p[0]}{cite(p[1], i)}</span> : cite(p, i))}</p>
            <div id="ask-src">{open !== null && sources[open - 1] && <blockquote className="ask-src"><p>{sources[open - 1].snippet}</p><cite>{sources[open - 1].title}</cite></blockquote>}</div>
            {view.prepared && <p className="ask-note">Written ahead of time. <button type="button" onClick={() => void send(view.q)}>Ask it live</button></p>}
          </>}

          {view.s === 'refused' && <p className="ask-text">{view.text}</p>}

          {view.s === 'fail' && <>
            <p className="ask-text">{FAIL[view.code as keyof typeof FAIL]}</p>
            <button className="btn line" type="button" disabled={wait > 0} onClick={() => void send(view.q)}>{wait > 0 ? `Retry in ${wait} s` : 'Retry'}</button>
          </>}
        </div>}
      </div>

      <Neuron view={view.s} sources={sources} open={open} pick={setOpen} />
      <p className="ask-nojs">This part needs JavaScript. Without it, find me on <a href={me.linkedin}>LinkedIn</a>.</p>
      <p className="sr" role="status">{live}</p>
    </section>
  );
}

function Neuron({ view, sources, open, pick }: { view: string; sources: Source[]; open: number | null; pick: (n: number) => void }) {
  const [over, setOver] = useState<number | null>(null);
  const [a, setArbor] = useState<Arbor | null>(null); // drawn after mount, one shape only; the CSS holds its place
  useEffect(() => {
    const m = matchMedia(PHONE), draw = () => setArbor(grow(!m.matches));
    draw(); m.addEventListener('change', draw); return () => m.removeEventListener('change', draw);
  }, []);
  const lit = new Map(sources.filter((s) => s.card).map((s) => [s.card - 1, s.n]));
  return (
    <figure className="ask-fig" aria-hidden="true">
      <div className="ask-draw">{a && <svg viewBox={`0 0 ${a.w} ${a.h}`} onPointerLeave={() => setOver(null)}
        onPointerOver={(e) => { const i = (e.target as Element).closest('[data-i]')?.getAttribute('data-i'); setOver(i ? +i : null); }}>
        <path className="ask-limbs" d={a.limbs} />
        {view === 'work' && a.boughs.map((d, i) => <path key={i} className="ask-pulse" d={d} pathLength={1} style={{ animationDelay: `${i * 0.17}s` }} />)}
        {[...lit].map(([i, n]) => <path key={`${sources[0].title}${i}`} className="ask-route" data-open={open === n || undefined} d={a.cells[i].route} pathLength={1} />)}
        {a.cells.map((c, i) => { const n = lit.get(i); return (
          <g key={i} data-i={i} data-lit={n ? '' : undefined} data-over={over === i || undefined} className="ask-cell" onClick={() => n && pick(n)}>
            <circle cx={c.x} cy={c.y} r={14} fill="transparent" />
            <path d={c.body} style={{ transformOrigin: `${c.x}px ${c.y}px` }} />
            {n && <text x={c.x} y={c.y} dy=".35em">{n}</text>}
          </g>); })}
      </svg>}</div>
      <figcaption>{over === null ? '' : CARDS[over].title}</figcaption>
    </figure>
  );
}
