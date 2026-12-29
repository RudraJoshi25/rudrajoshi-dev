import { useCallback, useEffect, useRef, useState } from 'react';
import { projects } from '../content';
import { calm, emit, on } from '../lib/bus';
import { art } from '../cards';
import Dossier from './Dossier';
import './Work.css';

const N = projects.length;
const mod = (n: number) => ((n % N) + N) % N;
/** Signed distance from the front, in cards: -N/2..N/2 */
const away = (i: number, p: number) => mod(i - p + N / 2) - N / 2;
const saving = () => !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
const tags = ['All', ...new Set(projects.flatMap(p => p.tags))];

/* Font width that makes each name fill the front card at one shared size. */
const WIDTH: Record<string, number> = { personaquery: 89, llmrouter: 119, 'cognitive-chair': 86, jobpilot: 150, healthecho: 113, 'deep-rl': 94 };

/* Cards stand on a ring seen from slightly above, its far side pulled in so the far cards show between the near ones. They lean outward but never show an edge or a blank reverse. */
function pose(i: number, p: number, dim = 0, float = 0, rx = 0, ry = 0) {
  const a = (away(i, p) * 2 * Math.PI) / N, s = Math.sin(a), c = 1 - Math.cos(a), f = (n: number) => n.toFixed(3);
  return `translate(-50%,-50%) translate3d(calc(var(--rx)*${f(s + .16 * Math.sin(2 * a))}),calc(var(--rise)*${f(-c)} + ${f(float * (8 + 6 * c))}px),calc(var(--r)*${f(-c - dim * .35)})) rotateY(${f(18 * s + ry)}deg) rotateX(${f(rx + float * 1.2)}deg) rotateZ(${f(float * (.4 + .8 * c))}deg)`;
}
const fog = (i: number, p: number, dim = 0) => Math.min(.88, (1 - Math.cos((away(i, p) * 2 * Math.PI) / N)) * .34 + dim * .6).toFixed(3);

export default function Work() {
  const [front, setFront] = useState(0);
  const [turned, setTurned] = useState<string | null>(null);
  const [tag, setTag] = useState('All');
  const [ready, setReady] = useState(false);   // hydrated: only now may hidden backs become inert
  const [live, setLive] = useState(false);     // on screen, not covered: loop and video may run
  const [touched, setTouched] = useState(false);
  const [film, setFilm] = useState(false);     // the ring has been touched or watched for 2 s: loops may download
  const [noArt, setNoArt] = useState<string[]>([]);
  const stage = useRef<HTMLDivElement>(null), ring = useRef<HTMLUListElement>(null);
  const cards = useRef<(HTMLLIElement | null)[]>([]);
  const seen = useRef(new Set<string>());
  // p: position in cards (unbounded), v: velocity, to: where the spring is pulling
  const m = useRef({ p: 0, v: 0, to: 0, drag: false, idle: true, hold: false, mx: 0, my: 0, tx: 0, ty: 0, dim: projects.map(() => 0), tag: 'All', turned: null as string | null, t: 0 }).current;
  m.tag = tag; m.turned = turned;
  const fits = useCallback((i: number) => m.tag === 'All' || projects[mod(i)].tags.includes(m.tag), [m]);

  const draw = useCallback(() => {
    const still = calm();
    projects.forEach((q, i) => {
      const el = cards.current[i]; if (!el) return;
      const isFront = Math.abs(away(i, m.p)) < .5, flat = still || m.turned === q.id;
      const float = flat ? 0 : Math.sin(m.t * .8 + i * 1.9);
      el.style.transform = pose(i, m.p, m.dim[i], float, isFront && !flat ? m.tx : 0, isFront && !flat ? m.ty : 0);
      el.style.setProperty('--fog', fog(i, m.p, m.dim[i]));
    });
    ring.current!.style.transform = still ? '' : `rotateX(${(m.tx * .5).toFixed(2)}deg) rotateY(${(m.ty * -.5).toFixed(2)}deg)`;   // the whole ring leans with the pointer
    setFront(mod(Math.round(m.p)));
  }, [m]);

  const settle = useCallback((to: number) => {
    m.to = to; m.idle = false;
    if (calm()) { m.p = to; m.v = 0; m.dim = projects.map((_, i) => (fits(i) ? 0 : 1)); draw(); }
  }, [m, draw, fits]);
  /** Nearest whole position to x that matches the filter. */
  const nearest = useCallback((x: number) => { const r = Math.round(x), s = Math.sign(x - r) || 1; for (let d = 0; d < N; d++) { if (fits(r + s * d)) return r + s * d; if (fits(r - s * d)) return r - s * d; } return r; }, [fits]);
  const step = (dir: number) => { setTouched(true); setTurned(null); let k = Math.round(m.to) + dir; while (!fits(k)) k += dir; settle(k); };
  const turn = (id: string) => {
    m.idle = false; setTouched(true);
    if (Math.abs(m.p - Math.round(m.p)) > .01 && !m.drag) settle(Math.round(m.p));
    if (turned === id) return setTurned(null);
    setTurned(id); seen.current.add(id);
    if (seen.current.size === 3) emit('quest', 'cards');
  };
  const open = (id: string) => { setTouched(true); emit('project', id); };

  useEffect(() => {
    setReady(true);
    const el = stage.current!;
    let seenNow = false, covered = false, raf = 0, last = 0, watch = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(.05, (now - last) / 1000); last = now; m.t += dt;
      if (m.idle && !m.hold && !m.drag) { m.p += dt * .1 * (1 - .85 * Math.cos(m.p * 2 * Math.PI)); m.to = Math.round(m.p); m.v = 0; }   // drifts, lingering on each card
      else if (!m.drag) for (let k = 0; k < 4; k++) { const h = dt / 4; m.v += (-46 * (m.p - m.to) - 11.5 * m.v) * h; m.p += m.v * h; }
      const e = 1 - Math.exp(-dt * 7);
      m.tx += (m.my * -5 - m.tx) * e; m.ty += (m.mx * 7 - m.ty) * e;
      m.dim = m.dim.map((d, i) => d + ((fits(i) ? 0 : 1) - d) * e);
      draw();
    };
    const run = () => {
      const go = seenNow && !covered && !document.hidden;
      setLive(go && !calm()); cancelAnimationFrame(raf);
      clearTimeout(watch); if (go) watch = window.setTimeout(() => setFilm(true), 2000);
      if (go && !calm()) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };
    const io = new IntersectionObserver(([x]) => { seenNow = x.isIntersecting; run(); }); io.observe(el);
    document.addEventListener('visibilitychange', run);
    const off = [
      on('cover', c => { covered = c; run(); }),
      on('project', id => {   // bring the card to the front so the dossier can grow out of it and shrink back into it
        const i = projects.findIndex(q => q.id === id); if (i < 0) return;
        if (!fits(i)) { m.tag = 'All'; setTag('All'); }
        m.p += away(i, m.p); m.p = Math.round(m.p); m.to = m.p; m.v = m.tx = m.ty = 0; m.idle = false; m.dim = m.dim.map(() => 0);
        setTurned(null); draw();
      }),
    ];
    // Sideways wheel only; vertical always belongs to the page.
    let quiet = 0;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault(); m.idle = false; m.drag = true; setTurned(null); m.p += e.deltaX / 420; draw();
      clearTimeout(quiet); quiet = window.setTimeout(() => { m.drag = false; settle(nearest(m.p)); }, 110);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => { cancelAnimationFrame(raf); clearTimeout(watch); clearTimeout(quiet); io.disconnect(); document.removeEventListener('visibilitychange', run); off.forEach(f => f()); el.removeEventListener('wheel', wheel); };
  }, [m, draw, fits, nearest, settle]);

  const grab = useRef<{ x: number; p: number; lx: number; lt: number; w: number; moved: boolean } | null>(null);
  const down = (e: React.PointerEvent) => {
    if (e.button || !e.isPrimary) return;
    m.idle = false; grab.current = { x: e.clientX, p: m.p, lx: e.clientX, lt: e.timeStamp, w: cards.current[0]!.offsetWidth * 1.5, moved: false };
  };
  const move = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') { const b = stage.current!.getBoundingClientRect(); m.mx = ((e.clientX - b.left) / b.width) * 2 - 1; m.my = ((e.clientY - b.top) / b.height) * 2 - 1; }
    const g = grab.current; if (!g) return;
    if (!g.moved) { if (Math.abs(e.clientX - g.x) < 7) return; g.moved = true; g.x = e.clientX; g.p = m.p; m.drag = true; setTouched(true); setTurned(null); stage.current!.setPointerCapture(e.pointerId); }
    const dt = Math.max(1, e.timeStamp - g.lt) / 1000;
    m.v = m.v * .6 - ((e.clientX - g.lx) / g.w / dt) * .4; g.lx = e.clientX; g.lt = e.timeStamp;
    m.p = g.p - (e.clientX - g.x) / g.w; if (calm()) draw();
  };
  const up = (e: React.PointerEvent) => {
    const g = grab.current; grab.current = null; if (!g) return;
    if (!g.moved) { if (e.type === 'pointercancel') settle(nearest(m.p)); return; }
    m.drag = false; if (e.timeStamp - g.lt > 80) m.v = 0;
    m.v = Math.max(-14, Math.min(14, m.v)); settle(nearest(m.p + m.v * .28));
    swallow.current = true; setTimeout(() => { swallow.current = false; }, 0);
  };
  const swallow = useRef(false);
  const hit = (i: number) => (e: React.MouseEvent) => {
    if (swallow.current || (e.target as Element).closest('a')) return;
    if (i === mod(Math.round(m.p))) turn(projects[i].id);
    else { setTouched(true); setTurned(null); if (!fits(i)) { m.tag = 'All'; setTag('All'); } settle(Math.round(m.p + away(i, m.p))); }
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.defaultPrevented || (e.target as Element).closest('dialog')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); }
    else if (e.key === 'Escape' && turned) { setTurned(null); if (stage.current!.contains(e.target as Node)) stage.current!.focus(); }
    else if (e.key === 'Enter' && e.target === stage.current) { e.preventDefault(); turn(projects[front].id); }
  };
  /* Every press moves the ring: when the front card already fits, the next one that fits comes round. */
  const pick = (t: string) => { m.tag = t; setTag(t); setTouched(true); setTurned(null); const r = Math.round(m.to); if (t === 'All' || !fits(r)) return settle(nearest(m.to)); let k = r + 1; while (!fits(k)) k++; settle(k); };

  const f = projects[front], over = turned === f.id;
  const flip = <button className={f.scene ? 'btn line' : 'btn'} aria-pressed={over} onClick={() => turn(f.id)}>{over ? 'Turn it back' : 'Turn it over'}</button>;
  return (
    <section id="work" className="section work" aria-labelledby="work-h" onKeyDown={key}
      onFocus={() => { m.hold = true; }} onBlur={() => { m.hold = false; }}>
      <header className="work-head">
        <h2 id="work-h">Six projects</h2>
        <div className="work-filter" role="group" aria-label="Filter projects by tag">
          {tags.map(t => <button key={t} aria-pressed={tag === t} onClick={() => pick(t)}>{t}</button>)}
        </div>
      </header>

      <div ref={stage} className="work-stage" tabIndex={0} role="group" aria-roledescription="carousel"
        aria-label="Project cards. Left and right arrows spin the ring, Enter turns the front card over, Escape turns it back."
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onPointerEnter={e => { if (e.pointerType === 'mouse') m.hold = true; }} onPointerLeave={() => { m.hold = false; m.mx = m.my = 0; }}>
        <ul ref={ring} className="work-ring">
          {projects.map((p, i) => (
            <li key={p.id} ref={el => { cards.current[i] = el; }} data-card={p.id} data-front={i === front || undefined}
              style={{ transform: pose(i, 0), ['--fog' as string]: fog(i, 0) }} onClick={hit(i)}>
              <article className="work-card" data-over={turned === p.id || undefined}>
                <div className="work-face work-front">
                  <div className="work-art">
                  {!noArt.includes(p.id) && <img src={art(p.id)} alt="" width={900} height={1125} loading="lazy" draggable={false} decoding="async"
                    ref={el => { if (el?.complete && !el.naturalWidth) setNoArt(a => a.includes(p.id) ? a : [...a, p.id]); }}
                    onError={() => setNoArt(a => [...a, p.id])} />}
                  {i === front && live && (film || touched) && !saving() && <Loop id={p.id} />}
                  </div>
                  <h3 style={{ ['--full' as string]: `${WIDTH[p.id] ?? 80}%` }}>{p.name}</h3>
                </div>
                <div className="work-face work-back" inert={ready && turned !== p.id}>
                  <p className="work-kind">{p.kind}</p>
                  <dl>
                    <dt>Problem</dt><dd>{p.problem}</dd>
                    <dt>Approach</dt><dd>{p.approach}</dd>
                    <dt>Result</dt><dd>{p.result}</dd>
                  </dl>
                  <p className="work-foot">{p.links.map(l => <a key={l.href} href={l.href} target="_blank" rel="noreferrer">{l.label}</a>)}</p>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>

      <div className="work-cap">
        <div className="work-what" aria-live={touched ? 'polite' : 'off'}>
          <p className="sr">{f.name}</p>
          <p className="work-meta">{f.status}</p>
        </div>
        <p className="work-line">{f.line}</p>
        <div className="work-act">
          {f.scene ? <><button className="btn" onClick={() => open(f.id)}>Play with it</button>{flip}</> : <>{flip}<button className="btn line" onClick={() => open(f.id)}>Open project</button></>}
        </div>
        <div className="work-arrows">
          {[-1, 1].map(d => <button key={d} aria-label={d < 0 ? 'Previous project' : 'Next project'} onClick={() => step(d)}>
            <svg viewBox="0 0 32 16" width="32" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d={d < 0 ? 'M31 8H2M9 1 2 8l7 7' : 'M1 8h29M23 1l7 7-7 7'} /></svg></button>)}
        </div>
      </div>
      <Dossier />
    </section>
  );
}

function Loop({ id }: { id: string }) {
  const [on, set] = useState(false);
  return <video src={art(id, 'mp4')} poster={art(id)} muted playsInline loop autoPlay preload="none" aria-hidden="true" data-on={on || undefined} onPlaying={() => set(true)} onError={() => set(false)} />;
}
