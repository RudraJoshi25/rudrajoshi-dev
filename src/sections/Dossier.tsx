import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { projects } from '../content';
import { calm, emit, on } from '../lib/bus';
import { art } from '../cards';
import type { Options, Scene } from '../scenes/shared';
import './Dossier.css';

type Mount = (host: HTMLElement, o: Options) => Scene;
const scenes = import.meta.glob<{ default: Mount }>('../scenes/*/index.ts');
const fromHash = () => projects.find(p => '#' + p.id === location.hash)?.id ?? null;
const ease = 'cubic-bezier(.3,.9,.25,1)';

/* The address decides what is open: opening pushes #id, Back or close removes it, next and previous replace it. */
export default function Dossier() {
  const [{ id, run }, setShown] = useState<{ id: string | null; run: number }>({ id: null, run: 0 });   // run: every opening counts, also of the same project while it is still closing
  const show = (next: string | null) => setShown(s => ({ id: next, run: s.run + 1 }));
  const [state, setState] = useState<'wait' | 'live' | 'fail'>('wait');
  const dlg = useRef<HTMLDialogElement>(null), stage = useRef<HTMLDivElement>(null), poster = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null), story = useRef<HTMLDivElement>(null);
  const cur = useRef<string | null>(null), stop = useRef(() => {}), question = useRef('');

  useEffect(() => {
    const off = on('project', next => {
      if (next === cur.current || (next && !projects.some(p => p.id === next))) return;
      if (next) {
        if (!cur.current) history.scrollRestoration = 'manual';   // Back must not move the page under the dossier
        if (fromHash() !== next) history[cur.current ? 'replaceState' : 'pushState'](cur.current ? history.state : { dossier: true }, '', '#' + next);
        cur.current = next; show(next);
      } else {
        cur.current = null;
        if (fromHash()) {
          if (history.state?.dossier) history.back();
          else { history.replaceState(null, '', '#work'); history.scrollRestoration = 'auto'; document.getElementById('work')?.scrollIntoView({ behavior: 'instant' }); }
        }
        leave();
      }
    });
    const sync = () => { emit('project', fromHash()); setTimeout(() => { if (!cur.current) history.scrollRestoration = 'auto'; }, 400); };   // once Back has settled, reloads may restore again
    addEventListener('popstate', sync);
    queueMicrotask(() => { if (fromHash()) sync(); });   // after the ring has mounted and is listening
    return () => { off(); removeEventListener('popstate', sync); stop.current(); document.documentElement.style.overflow = ''; };
  }, []);

  /** Inset that puts the poster exactly over its card, or null when the card is off screen. */
  const over = (card: string) => {
    const c = document.querySelector(`[data-card="${card}"] .work-art`)?.getBoundingClientRect(), s = stage.current!.getBoundingClientRect();
    if (!c || calm() || c.bottom < 80 || c.top > innerHeight - 80) return null;
    return { inset: `${c.top - s.top}px ${s.right - c.right}px ${s.bottom - c.bottom}px ${c.left - s.left}px`, borderRadius: '14px' };
  };

  const shut = () => {
    const d = dlg.current; if (!d) return;
    stop.current(); if (d.open) d.close();
    d.getAnimations({ subtree: true }).forEach(a => a.cancel());
    document.documentElement.style.overflow = ''; cur.current = null; show(null); emit('cover', false);
    if (question.current) { emit('ask', question.current); question.current = ''; }
    else if (document.activeElement === document.body) document.querySelector<HTMLElement>('.work-stage')?.focus({ preventScroll: true });
  };
  const leave = () => {
    const d = dlg.current!; if (!d.open) return;
    const shown = d.dataset.dos!, to = d.scrollTop < 40 && !question.current ? over(shown) : null;
    stop.current(); setState('wait');
    const t = { duration: to ? 420 : 200, easing: ease, fill: 'forwards' as const };
    if (calm() || question.current) return shut();
    d.dataset.fly = '';
    const last = d.animate({ backgroundColor: 'transparent' }, t);
    d.querySelectorAll('.dos-bar, .dos-line, .dos-foot, .dos-story').forEach(e => e.animate({ opacity: 0 }, { ...t, duration: 160 }));
    poster.current!.animate(to ?? { opacity: 0 }, t);
    last.onfinish = () => { if (!cur.current) shut(); };
  };

  useLayoutEffect(() => {
    if (!id || cur.current !== id) return;
    const d = dlg.current!, p = projects.find(x => x.id === id)!, first = !d.open;
    let dead = false, scene: Scene | undefined, io: IntersectionObserver | undefined;
    d.getAnimations({ subtree: true }).forEach(a => a.cancel()); setState('wait');
    const t = { duration: 620, easing: ease };
    let grown: Promise<unknown> = Promise.resolve();
    if (first) {
      d.showModal(); d.querySelector<HTMLElement>('.dos-x')!.focus(); document.documentElement.style.overflow = 'hidden'; emit('cover', true);
      const from = over(id);
      if (!calm()) {
        d.dataset.fly = '';
        d.animate({ backgroundColor: ['transparent', '#08090b'] }, t);
        d.querySelectorAll('.dos-bar, .dos-line, .dos-foot, .dos-story').forEach(e => e.animate({ opacity: [0, 0, 1] }, t));
        grown = poster.current!.animate(from ? [from, { inset: '0px', borderRadius: '0px' }] : { opacity: [0, 1] }, t).finished.catch(() => {});
      }
    }
    d.scrollTop = 0;
    const load = p.scene && scenes[`../scenes/${p.scene}/index.ts`];
    const ready = load ? load() : Promise.reject(new Error('no scene'));
    ready.catch(() => {});
    let inView = true;
    const sync = () => { if (inView && !document.hidden) scene?.resume(); else scene?.pause(); };
    stop.current = () => { if (dead) return; dead = true; io?.disconnect(); document.removeEventListener('visibilitychange', sync); try { scene?.destroy(); } catch (e) { console.warn(e); } };
    grown.then(async () => {
      if (dead) return;
      delete d.dataset.fly;
      if (!p.scene) return;
      try {
        const mod = await ready; if (dead) return;
        scene = mod.default(host.current!, { calm: calm(), drawn: () => requestAnimationFrame(() => { if (!dead) setState('live'); }) });
        io = new IntersectionObserver(([x]) => { inView = x.isIntersecting; sync(); }, { root: d }); io.observe(stage.current!);
        document.addEventListener('visibilitychange', sync);
      } catch { if (!dead) setState('fail'); }
    });
    return () => stop.current();
  }, [run]);

  const i = projects.findIndex(p => p.id === id), p = projects[Math.max(0, i)], n = projects.length;
  const next = projects[(i + 1) % n], prev = projects[(i - 1 + n) % n];
  const close = () => emit('project', null);
  return (
    <dialog ref={dlg} className="dos" aria-labelledby="dos-h" data-dos={p.id} data-still={!p.scene || undefined} data-state={state}
      onCancel={e => { if (e.target === e.currentTarget) { e.preventDefault(); close(); } }} onClose={e => { if (e.target === e.currentTarget && cur.current) close(); }}>
      {id && <>
        <div className="dos-bar">
          <h2 id="dos-h">{p.name}</h2>
          <button onClick={() => emit('project', prev.id)} aria-label={`Previous project, ${prev.name}`}>Previous</button>
          <button onClick={() => emit('project', next.id)} aria-label={`Next project, ${next.name}`}>Next</button>
          <button className="dos-x" onClick={close}>Close</button>
        </div>
        <div className="dos-body">
          <p className="dos-line">{p.line}</p>
          <div className="dos-stage" ref={stage}>
            {p.scene && <div className="dos-host" key={p.id} ref={host} />}
            <div className="dos-poster" ref={poster} data-gone={state === 'live' || undefined}><img key={p.id} src={art(p.id)} alt="" onError={e => { e.currentTarget.hidden = true; }} />{p.scene && <p className="dos-wait">Loading the live version.</p>}</div>
            {state === 'fail' && <p className="dos-fail" role="status">The live version didn’t load, so this is a still.</p>}
          </div>
          <div className="dos-foot"><p>{p.kind}. {p.status}.</p>
            <button onClick={() => story.current!.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' })}>How it works</button></div>
          <div className="dos-story" ref={story}>
            <dl>
              <div><dt>Problem</dt><dd>{p.problem}</dd></div>
              <div><dt>Approach</dt><dd>{p.approach}</dd></div>
              <div><dt>Result</dt><dd>{p.result}</dd></div>
            </dl>
            <div className="dos-act">
              {p.links.map(l => <a key={l.href} className="btn" href={l.href} target="_blank" rel="noreferrer">{l.label}</a>)}
              <button className="btn line" onClick={() => { question.current = `What is ${p.name}, and how does it work?`; close(); }}>Ask my AI about this</button>
            </div>
            <button className="dos-next" onClick={() => emit('project', next.id)}><span>Next project</span><b>{next.name}</b></button>
          </div>
        </div>
      </>}
    </dialog>
  );
}
