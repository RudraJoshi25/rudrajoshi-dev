import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { projects, skillGroups, skills } from '../content';
import { calm, emit } from '../lib/bus';
import './Stack.css';

const GAP = 40, POINTS = 40, MAX = 5, SOMA = skills.length, BLACK = [8, 9, 11], BONE = [243, 240, 232];
/* Each group's stain, borrowed from the project scenes, the sector it grows into (0 is right, then clockwise by 60 degrees) and where its name sits. */
const STAIN: Record<string, { rgb: number[]; rest?: number[]; dir: number; tag: [number, number] }> = {
  AI: { rgb: [201, 184, 155], dir: 0, tag: [252, -62] },
  Research: { rgb: [104, 118, 96], dir: 1, tag: [50, 336] },
  'Cloud and tools': { rgb: [96, 108, 119], dir: 2, tag: [-150, 336] },
  Backend: { rgb: [150, 96, 74], dir: 3, tag: [-250, 66] },
  Mobile: { rgb: [166, 128, 124], dir: 4, tag: [-100, -250] },
  Web: { rgb: [184, 181, 174], rest: [92, 86, 76], dir: 5, tag: [150, -250] },
};
type P = [number, number];
type Cell = { id: number; name: string; group: string; proof: string; at: P; near: number[]; shape: P[]; ring: number };
type Comb = { cells: Cell[]; bridges: { a: number; b: number; d: string }[]; box: [number, number, number, number] };

const DIR: P[] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const xy = (q: number, r: number): P => [100 * (q + r / 2), 86.6 * r];
/* A repeatable wobble for a point, so two cells that share a corner agree on where it is, on the server and in the browser. */
const wob = (x: number, y: number, k: number) => { const s = Math.sin(Math.round(x) * 12.9898 + Math.round(y) * 78.233 + k * 37.719) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
const f = (n: number) => n.toFixed(1);
/* A closed soft outline: every corner is rounded through the middles of its sides. */
const soft = (p: P[], k = 0.3) => p.map((c, i) => {
  const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], t = (o: P): P => [c[0] + (o[0] - c[0]) * k, c[1] + (o[1] - c[1]) * k], s = t(a), e = t(b);
  return `${i ? 'L' : 'M'}${f(s[0])} ${f(s[1])}Q${f(c[0])} ${f(c[1])} ${f(e[0])} ${f(e[1])}`;
}).join('') + 'Z';
const inset = (c: Cell, k: number): P[] => c.shape.map(([x, y]) => [c.at[0] + (x - c.at[0]) * k, c.at[1] + (y - c.at[1]) * k]);

function comb(narrow: boolean): Comb {
  const spots: { at: P; ring: number }[] = [];
  if (narrow) {
    // rows of three, every other row pushed half a cell along, with the soma first
    let slot = 1, y = 0;
    const own = skillGroups.flatMap((g) => skills.flatMap((s, id) => (s.group === g ? [id] : [])));
    const opens = (k: number) => k < own.length && k >= 0 && (k === 0 || skills[own[k]].group !== skills[own[k - 1]].group);
    own.forEach((id, k) => {
      const row = Math.floor(slot / 3), col = slot % 3;
      // a row where a group starts stands a little lower, so the group's name fits above its first cell
      if (!col) y += 86.6 + ([0, 1, 2].some((i) => opens(k + i)) ? GAP : 0);
      spots[id] = { at: [100 * (col + (row % 2) / 2), y], ring: row }; slot++;
    });
    spots[SOMA] = { at: [0, 0], ring: 0 };
  } else {
    for (const g of skillGroups) {
      const [dq, dr] = DIR[STAIN[g].dir], [eq, er] = DIR[(STAIN[g].dir + 2) % 6], own = skills.map((s, id) => ({ ...s, id })).filter((s) => s.group === g);
      const seats: [number, number][] = own.length === 4 ? [[1, 0], [2, 0], [2, 1], [3, 1]] : [[1, 0], [2, 0], [2, 1], [3, 0], [3, 1], [3, 2]];
      own.forEach((s, k) => { const [i, j] = seats[k]; spots[s.id] = { at: xy(i * dq + j * eq, i * dr + j * er), ring: i }; });
    }
    spots[SOMA] = { at: [0, 0], ring: 0 };
  }
  const cells: Cell[] = spots.map(({ at, ring }, id) => ({
    id, at, ring, ...(id === SOMA ? { name: 'Light everything', group: '', proof: '' } : skills[id]),
    near: spots.flatMap((o, k) => (k !== id && Math.hypot(o.at[0] - at[0], o.at[1] - at[1]) < 140 ? [k] : [])),
    shape: Array.from({ length: 6 }, (_, k): P => {
      const a = Math.PI / 6 + k * Math.PI / 3, x = at[0] + 57.7 * Math.cos(a), y = at[1] + 57.7 * Math.sin(a), j = narrow ? 3.5 : 6.5;
      return [x + j * wob(x, y, 1), y + j * wob(x, y, 2)];
    }),
  }));
  const bridges = cells.flatMap((c) => c.near.filter((n) => n > c.id).map((n) => {
    // a process from each cell, thick at its membrane and thin where the two meet
    const o = cells[n], [ax, ay] = c.at, ux = (o.at[0] - ax) / 100, uy = (o.at[1] - ay) / 100, w = (Math.hypot(ux, uy) > 1.1 ? 0.3 : 1) * (1 + 0.5 * wob(ax + o.at[0], ay + o.at[1], 3)), sh = 5 * wob(ax + o.at[0], ay + o.at[1], 4);
    const q = (t: number, s: number) => `${f(ax + ux * t - uy * (s + sh))} ${f(ay + uy * t + ux * (s + sh))}`;
    return { a: c.id, b: n, d: `M${q(36, 13 * w)}Q${q(45, 2.4 * w)} ${q(50, 2.2 * w)}Q${q(55, 2.4 * w)} ${q(64, 13 * w)}L${q(64, -13 * w)}Q${q(55, -2.4 * w)} ${q(50, -2.2 * w)}Q${q(45, -2.4 * w)} ${q(36, -13 * w)}Z` };
  }));
  const X = cells.map((c) => c.at[0]), Y = cells.map((c) => c.at[1]), x0 = Math.min(...X) - 54, y0 = Math.min(...Y) - (narrow ? 88 : 92);
  return { cells, bridges, box: [x0, y0, Math.max(...X) + 54 - x0, Math.max(...Y) + (narrow ? 56 : 90) - y0] };
}
const WIDE = comb(false), NARROW = comb(true);

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c: number[]) => `rgb(${c.join(' ')})`;
const lum = (c: number[]) => c.map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/* How strong the stain is after n points, and the ink that reads on it. A cell without points is already alive in its colour. */
function stain(group: string, n: number, open: boolean) {
  const base = STAIN[group].rgb, body = n ? mix(BLACK, base, [0, 0.62, 0.72, 0.82, 0.91, 1][n]) : STAIN[group].rest ?? mix(BLACK, base, lum(base) > 0.3 ? 0.42 : 0.46);
  const ink = contrast(body, BLACK) > contrast(body, BONE) ? BLACK : BONE;
  return { body: rgb(body), ink: rgb(ink), wall: rgb(n ? mix(base, BONE, 0.42) : mix(BLACK, mix(base, BONE, 0.42), open ? 1 : 0.7)), deep: rgb(mix(body, BLACK, 0.26)) };
}
const byId = new Map(projects.map((p) => [p.id, p]));

export default function Stack() {
  const [narrow, setNarrow] = useState(false), [spent, setSpent] = useState<number[]>(() => skills.map(() => 0));
  const [pick, setPick] = useState(0), [fire, setFire] = useState<{ from: number; n: number } | null>(null), [note, setNote] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const { cells, bridges, box } = narrow ? NARROW : WIDE;
  useEffect(() => {
    const m = matchMedia('(max-width: 900px)'), set = () => setNarrow(m.matches);
    set(); m.addEventListener('change', set);
    return () => m.removeEventListener('change', set);
  }, []);

  const total = spent.reduce((a, b) => a + b, 0), left = Math.max(0, POINTS - total);
  const isOpen = (id: number) => id === SOMA || spent[id] > 0 || cells[id].near.some((n) => n === SOMA || spent[n] > 0);
  const send = (from: number) => { if (!calm()) setFire((s) => ({ from, n: (s?.n ?? 0) + 1 })); };

  const add = (id: number) => {
    setPick(id);
    if (id === SOMA) return light();
    const name = skills[id].name;
    if (!isOpen(id)) return setNote(`${name} is closed. Fill a cell next to it first.`);
    if (spent[id] >= MAX) return setNote(`${name} is full.`);
    if (!left) return setNote('No points left. Take some back, or light everything.');
    setSpent(spent.map((v, i) => (i === id ? v + 1 : v)));
    setNote(''); send(id);
    if (total + 1 >= 10) emit('quest', 'skills');
  };
  const take = (id: number) => {
    setPick(id);
    if (id === SOMA || !spent[id]) return;
    setSpent(spent.map((v, i) => (i === id ? v - 1 : v))); setNote('');
  };
  const light = () => { setSpent(skills.map(() => MAX)); setPick(SOMA); setNote(''); send(SOMA); emit('quest', 'skills'); };
  const reset = () => { setSpent(skills.map(() => 0)); setFire(null); setNote(''); };

  /* Arrow keys go to the nearest cell that way across the comb. */
  const key = (e: KeyboardEvent, id: number) => {
    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '-') { e.preventDefault(); return take(id); }
    const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    let to = e.key === 'Home' ? SOMA : -1;
    if (v) {
      let best = 1e9;
      for (const c of cells) {
        const dx = c.at[0] - cells[id].at[0], dy = c.at[1] - cells[id].at[1], on = dx * v[0] + dy * v[1], off = Math.abs(dx * v[1] + dy * v[0]);
        if (on > 1 && on + off * 1.6 < best && off < on * 1.8) { best = on + off * 1.6; to = c.id; }
      }
    }
    if (!v && to < 0) return;
    e.preventDefault();
    if (to >= 0) root.current?.querySelector<HTMLElement>(`[data-cell="${to}"]`)?.focus();
  };

  const colours = useMemo(() => skills.map((s, i) => stain(s.group, spent[i], isOpen(i))), [spent, narrow]); // eslint-disable-line
  const place = (c: Cell): CSSProperties => {
    const w = WIDE.cells[c.id].at, n = NARROW.cells[c.id].at, pc = (v: number) => `${v.toFixed(2)}%`;
    const pos = (p: P, b: number[]) => [pc((p[0] - b[0]) / b[2] * 100), pc((p[1] - b[1]) / b[3] * 100)], [x, y] = pos(w, WIDE.box), [nx, ny] = pos(n, NARROW.box);
    return { '--x': x, '--y': y, '--nx': nx, '--ny': ny, '--late': `${fire?.from === SOMA ? c.ring * 130 : 0}ms`, color: c.id === SOMA ? undefined : colours[c.id].ink } as CSSProperties;
  };
  const button = (c: Cell) => <button type="button" data-cell={c.id} className={`stk-cell${c.id === SOMA ? ' stk-soma' : ''}`} style={place(c)} tabIndex={pick === c.id ? 0 : -1}
    aria-label={c.id === SOMA ? 'Light everything' : `${c.name}, ${spent[c.id]} of ${MAX} points, ${isOpen(c.id) ? 'open' : 'closed'}`}
    onClick={() => add(c.id)} onContextMenu={(e) => { e.preventDefault(); take(c.id); }} onFocus={() => { setPick(c.id); setNote(''); }} onKeyDown={(e) => key(e, c.id)}><span>{c.name}</span></button>;

  const here = cells[pick], proof = byId.get(here.proof), n = pick === SOMA ? 0 : spent[pick];
  const shot = fire && cells[fire.from];
  return <section id="stack" className="section stk" aria-labelledby="stk-title">
    <header className="stk-head">
      <h2 id="stk-title">What I work with</h2>
      <p>Tap a cell to light it.</p>
    </header>

    <div className="stk-play">
    <div className="stk-comb" ref={root} style={{ '--w': WIDE.box[2], '--h': WIDE.box[3], '--nw': NARROW.box[2], '--nh': NARROW.box[3] } as CSSProperties}>
      <svg className={narrow ? 'is-narrow' : ''} viewBox={box.map((v) => f(v)).join(' ')} aria-hidden="true">
        {bridges.map(({ a, b, d }) => { const live = [a, b].some((i) => i === SOMA || spent[i] > 0); return <path key={`${a}-${b}`} d={d} className={`stk-arm${live ? ' is-live' : ''}`} />; })}
        {shot && <g key={fire.n} className="stk-shots">{(fire.from === SOMA ? cells : shot.near.map((i) => cells[i])).flatMap((o) => (fire.from === SOMA ? o.near.filter((i) => cells[i].ring < o.ring || (cells[i].ring === o.ring && i < o.id)).map((i) => [cells[i], o] as const) : [[shot, o] as const])).map(([s, o]) =>
          <path key={`${s.id}-${o.id}`} pathLength={1} style={{ animationDelay: `${fire.from === SOMA ? s.ring * 130 : 0}ms` }} d={`M${f(s.at[0])} ${f(s.at[1])}L${f(o.at[0])} ${f(o.at[1])}`} />)}</g>}
        {cells.map((c) => {
          const [x, y] = c.at, v = c.id === SOMA ? 0 : spent[c.id], k = c.id === SOMA ? null : colours[c.id], kx = x + 15 * wob(x, y, 5), late = fire?.from === SOMA ? c.ring * 130 : 0;
          return <g key={c.id} className={`stk-body${c.id === SOMA ? ' is-soma' : ''}${pick === c.id ? ' is-pick' : ''}${shot?.near.includes(c.id) && v === 0 ? ' is-woken' : ''}`}
            style={{ '--body': k?.body, '--wall': k?.wall, '--ink': k?.ink, '--deep': k?.deep, '--late': `${late}ms` } as CSSProperties}>
            <path className="stk-wall" d={soft(inset(c, 0.87))} />
            {/* the far side of the cell, in shade */}
            <path className="stk-shade" d={`${soft(inset(c, 0.78))}${soft(inset(c, 0.78).map(([a, b]): P => [x + (a - x) * 0.94 - 3.4, y + (b - y) * 0.94 - 3.6]))}`} fillRule="evenodd" />
            {c.id === SOMA ? <circle className="stk-core" cx={x} cy={y - 21} r={8.5} /> : <>
              <path className="stk-nucleus" d={soft(Array.from({ length: 6 }, (_, i): P => { const a = i * Math.PI / 3 + 0.4, l = (i % 3 ? 8 : 10.5) + v * 0.6; return [kx + l * 1.25 * Math.cos(a), y - 25 + l * 0.82 * Math.sin(a) + 2 * wob(x, i, 6)]; }), 0.42)} />{[[-4, 1.5, 1.9], [3.5, -2, 2.4], [6.5, 3, 1.2]].map(([dx, dy, r], i) => <circle key={i} className="stk-grain" cx={kx + dx} cy={y - 25 + dy} r={r} />)}
              {Array.from({ length: MAX }, (_, i) => <circle key={i} className={`stk-dot${i < v ? ' is-on' : ''}`} cx={x + (i - 2) * 9} cy={y + 27} r={i < v ? 3.2 : 2.2} />)}
            </>}
          </g>;
        })}
      </svg>
      {button(cells[SOMA])}
      {skillGroups.map((g) => { const own = cells.filter((c) => c.group === g), sum = own.reduce((a, c) => a + spent[c.id], 0), [x, y] = STAIN[g].tag, [nx, ny] = NARROW.cells[own[0].id].at, pc = (v: number) => `${v.toFixed(2)}%`;
        return <div key={g} role="group" aria-label={g} className="stk-group">
          <h3 style={{ '--x': pc((x - WIDE.box[0]) / WIDE.box[2] * 100), '--y': pc((y - WIDE.box[1]) / WIDE.box[3] * 100), '--nx': pc((nx - NARROW.box[0]) / NARROW.box[2] * 100), '--ny': pc((ny - 68 - NARROW.box[1]) / NARROW.box[3] * 100),
            color: stain(g, 1, true).wall, fontStretch: `${88 + 24 * sum / (own.length * MAX)}%` } as CSSProperties}>{g}</h3>
          {own.map((c) => <span key={c.id} className="stk-slot">{button(c)}</span>)}
        </div>; })}
    </div>

    <aside className="stk-proof" aria-label="Where I used it">
      <div className="stk-what" aria-live="polite">
        <h3 style={{ fontStretch: `${80 + n * 11}%` }}>{here.name}</h3>
        {pick === SOMA ? <p>This one fills all {skills.length} cells at once.</p> : proof
          ? <><p className="stk-in">{here.group}. I used it in {proof.name}.</p></>
          : <><p className="stk-in">{here.group}</p><p className="stk-line">{here.proof}.</p></>}
        <p className="stk-mini">{pick === SOMA ? `All ${skills.length} at once` : proof ? <>{left}<span className="stk-pts"> points</span> left</> : here.proof}</p>
      </div>
      <p className="stk-note" aria-live="polite">{note}</p>
      <div className="stk-do">
        {pick !== SOMA && <div className="stk-step">
          <button type="button" onClick={() => take(pick)} disabled={!n} aria-label={`Take a point back from ${here.name}`}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" /></svg></button>
          <span>{n} of {MAX}</span>
          <button type="button" onClick={() => add(pick)} aria-disabled={!isOpen(pick) || n === MAX || !left} aria-label={`Add a point to ${here.name}`}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M10 4v12" /></svg></button>
        </div>}
        {proof && (proof.scene ? <button type="button" className="btn" aria-label={`Open ${proof.name}`} onClick={() => emit('project', proof.id)}><span className="stk-verb">Open&nbsp;</span>{proof.name}</button> : <a className="btn" href="#work" aria-label={`See ${proof.name}`}><span className="stk-verb">See&nbsp;</span>{proof.name}</a>)}
      </div>
    </aside>
    </div>
    <div className="stk-all"><span>{left} {left === 1 ? 'point' : 'points'} left</span><button type="button" onClick={light}>Light everything</button><button type="button" onClick={reset}>Reset</button></div>
  </section>;
}
