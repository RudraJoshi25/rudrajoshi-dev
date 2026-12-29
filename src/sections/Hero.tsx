import { useEffect, useRef, useState } from 'react';
import { human, me } from '../content';
import { asksCalm, calm, setMotion, emit, on } from '../lib/bus';
import { HOLD, LEAVE, introAt } from '../lib/intro';
import type { Head } from '../head';
import stillUrl from '../head/still.webp';
import './Hero.css';

/* The two sure words are set wide and heavy, the unsure ones thin and narrow. */
const said = me.punchline.split(/(knows|doesn’t know)/);
const sure = (s: string) => (s === 'knows' ? 'hero-sure' : s === 'doesn’t know' ? 'hero-unsure' : undefined);

const what = 'A head made of neurons';

/** A dendrite from a label to the head: one bending stem that forks before it arrives. */
function dendrite(x: number, y: number, cx: number, cy: number, rx: number, ry: number) {
  const a = Math.atan2((y - cy) / ry, (x - cx) / rx), at = (da: number, k: number) => [cx + Math.cos(a + da) * rx * k * (1 - .28 * Math.max(0, Math.sin(a + da))), cy + Math.sin(a + da) * ry * k];
  const [ox, fy] = at(0, 1.16), side = Math.sign(cx - x), fx = side > 0 ? Math.max(ox, x + 14) : Math.min(ox, x - 14), bend = Math.abs(fx - x) * .55;
  const tip = (da: number) => { const [tx, ty] = at(da, .9 - Math.abs(fx - ox) / rx), [mx, my] = at(da * .35, 1 - Math.abs(fx - ox) / rx); return `M${fx} ${fy}Q${mx} ${my} ${tx} ${ty}`; };
  return `M${x} ${y}C${x + side * bend} ${y} ${fx - side * bend * .5} ${fy + (y - fy) * .15} ${fx} ${fy}${tip(-.2)}${tip(.05)}${tip(.26)}`.replace(/\d+\.\d+/g, n => (+n).toFixed(1));
}

export default function Hero() {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), head = useRef<Head>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'wait' | 'live' | 'calm' | 'still'>('wait'), still = mode === 'still';
  const [asked, setAsked] = useState(false);
  const [lines, setLines] = useState<string[]>([]);

  useEffect(() => {
    setAsked(asksCalm());
    const gone = new AbortController();
    let covered = false, onscreen = true;
    const sync = () => { if (covered || !onscreen || document.hidden) head.current?.pause(); else head.current?.resume(); };
    const seen = new IntersectionObserver(([e]) => { onscreen = e.isIntersecting; sync(); }); seen.observe(stage.current!);
    const offs = [on('cover', c => { covered = c; sync(); }), on('fire', () => head.current?.scatter()), on('specs', o => { setOpen(o); head.current?.specs(o); })];
    const el = canvas.current!, lost = () => setMode('still'), back = () => setMode(calm() ? 'calm' : 'live');
    el.addEventListener('webglcontextlost', lost); el.addEventListener('webglcontextrestored', back);
    document.addEventListener('visibilitychange', sync);
    (async () => {
      try {
        const [{ mountHead }] = await Promise.all([import('../head'), introAt(HOLD, gone.signal)]);   // set up while the name is holding still
        if (gone.signal.aborted) return;
        head.current = mountHead(el, { calm: calm() }); back(); sync();
        await introAt(LEAVE, gone.signal);
        await head.current.assemble();
      } catch (e) { if (!gone.signal.aborted) { console.warn('The head is showing as a still.', e); head.current?.destroy(); head.current = null; setMode('still'); } }
    })();
    return () => { gone.abort(); seen.disconnect(); offs.forEach(f => f()); document.removeEventListener('visibilitychange', sync); el.removeEventListener('webglcontextlost', lost); el.removeEventListener('webglcontextrestored', back); head.current?.destroy(); head.current = null; };
  }, []);

  useEffect(() => {
    if (!open) return;
    const box = stage.current!;
    const measure = () => {
      /* The head's own framing: 42 units tall, at least 28 wide, face 9.6 by 13 units, above the middle. Shrunk to .84 while open. */
      const s = box.getBoundingClientRect(), h = box.querySelector<HTMLElement>('.hero-head')!, u = Math.min(h.offsetHeight / 42, h.offsetWidth / 28) * .84;
      setLines([...box.querySelectorAll('.hero-specs li')].map(li => {
        const r = li.getBoundingClientRect(), left = r.left + r.width / 2 < s.left + s.width / 2;
        return dendrite((left ? r.right + 6 : r.left - 6) - s.left, r.top + r.height / 2 - s.top, s.width / 2, h.offsetTop + h.offsetHeight / 2 - 3.6 * u, 9.6 * u, 13 * u);
      }));
    };
    const size = new ResizeObserver(measure); size.observe(box);
    box.querySelectorAll('.hero-specs li').forEach(li => size.observe(li));   // the words widen as they open
    return () => size.disconnect();
  }, [open]);

  const toggle = () => { const next = !open; emit('specs', next); if (next) emit('quest', 'specs'); };

  return (
    <section className="hero" id="top">
      <div className="hero-say">
        <h1>{said.map((s, i) => <span className={sure(s)} key={i}>{s}</span>)}</h1>
        <p>{me.sub}</p>
        <div className="hero-do"><a className="btn" href="#work">See the work</a><a className="btn line" href="#ask">Ask my AI</a></div>
      </div>
      <div className={open ? 'hero-stage is-open' : 'hero-stage'} ref={stage}>
        <div className="hero-head">
          <canvas ref={canvas} hidden={still} aria-label={mode === 'live' ? `${what}. It looks at the pointer and blinks.` : what} role="img" />
          {still && <img src={stillUrl} alt={what} />}
          <noscript><img src={stillUrl} alt={what} /></noscript>
        </div>
        <svg className="hero-lines" aria-hidden="true">{open && lines.map((d, i) => <path d={d} key={i} pathLength={1} style={{ animationDelay: `${i * 60}ms` }} />)}</svg>
        <ul className="hero-specs" id="specs" inert={!open}>{human.map(h => <li className={`hero-${h.id}`} key={h.id}>{h.label}</li>)}</ul>
        <div className="hero-mess">
          <button className="btn line" aria-expanded={open} aria-controls="specs" onClick={toggle}>{open ? 'Hide specs' : 'Human specs'}</button>
          {(mode === 'wait' || mode === 'live') && <p style={mode === 'wait' ? { visibility: 'hidden' } : undefined}>Drag my head around, or click it.{asked && <> <button className="hero-motion" onClick={() => setMotion(false)}>Stop motion</button></>}</p>}
          {mode === 'calm' && asked && <button className="btn" onClick={() => setMotion(true)}>Turn on motion</button>}
        </div>
      </div>
    </section>
  );
}
