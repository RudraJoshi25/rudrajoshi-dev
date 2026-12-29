import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { human } from '../content';
import { calm } from '../lib/bus';
import './Human.css';

const ALT: Record<string, string> = {
  guitar: 'Line drawing of an acoustic guitar. Strings bend and ring when touched.',
  basketball: 'Line drawing of a basketball hoop. Carry the ball over the ring and it drops through.',
  drawing: 'Line drawing of a sketchbook. The pencil draws where you move.',
  travel: 'Line drawing of an open suitcase with a palm tree, a lighthouse and a boat inside.',
  growth: 'Line drawing of a pot on a potter’s wheel. Press the clay to reshape it.',
  games: 'Line drawing of an arcade stick. It leans towards you and the buttons go down.',
};

/* A plucked string: a burst of noise in a short, leaking delay line. Low E to high E. */
const HZ = [82.41, 110, 146.83, 196, 246.94, 329.63];
function strings() {
  const ac = new AudioContext(), out = ac.createGain();
  out.gain.value = 0.16; out.connect(ac.destination);
  const notes = HZ.map((hz) => {
    const n = Math.round(ac.sampleRate / hz), b = ac.createBuffer(1, ac.sampleRate * 1.8, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = i < n ? Math.random() * 2 - 1 : 0.4975 * (d[i - n] + d[i - n + (i > n ? -1 : 0)] );
    for (let i = 0; i < d.length; i++) d[i] *= 1 - i / d.length;
    return b;
  });
  return { play(i: number) { const s = ac.createBufferSource(); s.buffer = notes[i]; s.connect(out); s.start(); }, close() { void ac.close(); } };
}

function Drawing({ id, pluck, on, lost }: { id: string; pluck(i: number): void; on: boolean; lost(): void }) {
  const stage = useRef<HTMLDivElement>(null), at = useRef<[number, number] | null>(null), [read, setRead] = useState(''), [live, setLive] = useState(false);
  const say = useRef(pluck); say.current = pluck;
  useEffect(() => {
    const el = stage.current;
    if (!on || !el) return;
    let stop = () => {}, gone = false;
    const still = calm();
    setLive(!still);
    void import('../figures').then(({ draw }) => { if (!gone) stop = draw(id, el, { lap: !still && matchMedia('(hover: none)').matches, read: setRead, pluck: (i) => say.current(i) }); }).catch(() => { if (!gone) { setLive(false); lost(); } });
    return () => { gone = true; stop(); };
  }, [id, on]); // eslint-disable-line

  /* The arrow keys walk a pointer across the drawing; the figures only ever hear pointer events. */
  const send = (type: string) => {
    const r = stage.current!.getBoundingClientRect(), [x, y] = at.current ?? [200, 160];
    stage.current!.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', bubbles: true, clientX: r.left + x / 400 * r.width, clientY: r.top + y / 320 * r.height }));
  };
  const key = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === 'Escape') { at.current = null; send('pointerleave'); }
    if (!step) return;
    e.preventDefault();
    const [x, y] = at.current ?? [200, 160], n = e.shiftKey ? 30 : 9;
    at.current = [Math.min(396, Math.max(4, x + step[0] * n)), Math.min(316, Math.max(4, y + step[1] * n))];
    send('pointermove');
  };
  return <div className="hum-obj">
    <div ref={stage} className={`hum-stage${live ? '' : ' is-still'}`} data-hairline="" role="img" aria-label={ALT[id] + (live ? ' Arrow keys move the pointer.' : '')}
      tabIndex={live ? 0 : undefined} onKeyDown={live ? key : undefined} onBlur={() => { if (at.current) { at.current = null; send('pointerleave'); } }} />
    <span className="sr" aria-live="polite">{at.current && read !== 'rest' ? read : ''}</span>
  </div>;
}

export default function Human() {
  const root = useRef<HTMLElement>(null), kit = useRef<ReturnType<typeof strings> | null>(null);
  const [on, setOn] = useState(false), [sound, setSound] = useState(false), [still, setStill] = useState(false), [plain, setPlain] = useState(false);
  useEffect(() => {
    setStill(calm());
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { rootMargin: '700px' });
    io.observe(root.current!);
    return () => { io.disconnect(); kit.current?.close(); };
  }, []);
  const toggle = () => { if (!sound) (kit.current ??= strings()).play(2); setSound(!sound); };
  return <section id="human" className={`section hum${plain ? ' is-plain' : ''}`} ref={root} aria-labelledby="hum-title">
    <header className="hum-head">
      <h2 id="hum-title">Off the clock</h2>
      {plain ? <p>The drawings didn’t load. This is what they were of.</p> : !still && <p>Touch them.</p>}
    </header>
    <div className="hum-spread">{human.map((h) => <figure key={h.id} className={`hum-fig hum-${h.id}`}>
      {!plain && <Drawing id={h.id} on={on} lost={() => setPlain(true)} pluck={(i) => { if (sound) kit.current?.play(i); }} />}
      <figcaption>
        <h3>{h.label}</h3>
        {h.line && <p>{h.line}</p>}
        {h.id === 'guitar' && !still && !plain && <button type="button" className="hum-sound" aria-pressed={sound} onClick={toggle}>{sound ? 'Turn the sound off' : 'Turn the sound on'}</button>}
      </figcaption>
    </figure>)}</div>
  </section>;
}
