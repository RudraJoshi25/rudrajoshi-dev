import { useEffect, useRef, useState } from 'react';
import { path } from '../content';
import { calm } from '../lib/bus';
import { bez, blob, limb, line, normal, seeded, type P } from '../chat/limb';
import './Path.css';

type Sheath = { d: string; loops: string; hatch: string; core: string };
type Nerve = { w: number; h: number; axon: string; soma: string; ends: string; knobs: string; endLines: string[]; sheaths: Sheath[]; nodes: { x: number; y: number; r: number }[]; stops: number[]; k: number };

/* An axon drawn to fit the text: it bends beside every stop, so the geometry follows the real layout at any width. */
function draw(w: number, h: number, start: P, bends: P[], k: number): Nerve {
  const rand = seeded(7);
  const all = [start, ...bends];
  const pts: P[] = [], turn: number[] = [];
  for (let i = 1; i < all.length; i++) {
    const [a, b] = [all[i - 1], all[i]], dy = b[1] - a[1];
    pts.push(...bez(a, [a[0], a[1] + dy * 0.79], [b[0], b[1] - dy * 0.79], b, 90).slice(i > 1 ? 1 : 0)); turn.push(pts.length - 1);
  }
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const at = (s: number) => { let i = len.findIndex((l) => l >= s); if (i < 1) i = i < 0 ? pts.length - 1 : 1; const t = (s - len[i - 1]) / (len[i] - len[i - 1] || 1), a = pts[i - 1], b = pts[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as P; };
  const total = len[len.length - 1];
  const thick = (s: number) => k * (24 + 7 * Math.sin(s / (k * 420) + 0.6)); // nearer and farther
  const cut = (s0: number, s1: number, n: number) => Array.from({ length: n + 1 }, (_, i) => at(s0 + ((s1 - s0) * i) / n));

  const sheaths: Sheath[] = [], nodes: Nerve['nodes'] = [], stops: number[] = [];
  let from = 0;
  turn.forEach((ti) => {
    const to = len[ti], n = Math.max(1, Math.round((to - from) / (k * 235)));
    for (let j = 0; j < n; j++) {
      const a = from + ((to - from) * j) / n, b = from + ((to - from) * (j + 1)) / n, gap = k * 9;
      const s0 = a + gap + (sheaths.length ? 0 : k * 40), s1 = b - gap, L = s1 - s0, p = cut(s0, s1, 40), H = thick((a + b) / 2);
      const half = (t: number) => { const e = Math.min(t, 1 - t) * L / (H * 0.9); return H * (e < 1 ? 0.3 + 0.7 * Math.sqrt(1 - (1 - e) ** 2) : 1) * (1 + 0.035 * Math.sin(t * 9 + a)); };
      // engraver's lines: short curved strokes that turn round the far side of the tube
      let hatch = '', loops = '';
      const ring = (s: number, u0: number, u1: number, bow: number) => {
        const q: P[] = [], c = cut(Math.max(0, s - 2), Math.min(total, s + 2), 2), nn = normal(c, 1), hw = half((s - s0) / L), dir: P = [nn[1], -nn[0]];
        for (let i = 0; i <= 5; i++) { const u = u0 + ((u1 - u0) * i) / 5, f = Math.sqrt(Math.max(0, 1 - u * u)) * bow; q.push([c[1][0] + nn[0] * hw * u + dir[0] * f, c[1][1] + nn[1] * hw * u + dir[1] * f]); }
        return line(q);
      };
      for (let s = s0 + H * 0.9; s < s1 - H * 0.9; s += k > 0.7 ? 7 : 5) { // light from above: hatch the lower side, and thin it out where the tube turns
        const nn = normal(cut(s - 2, s + 2, 2), 1), lit = nn[1] * 0.94 + nn[0] * 0.34, reach = (0.42 + rand() * 0.5) * Math.sqrt(Math.abs(lit)), side = Math.sign(lit);
        hatch += ring(s, 0.99 * side, (0.99 - reach) * side, H * 0.3);
      }
      for (let i = 1; i < 5; i++) loops += ring(s0 + i * H * 0.17, -0.96, 0.96, -H * 0.16) + ring(s1 - i * H * 0.17, -0.96, 0.96, H * 0.16);
      sheaths.push({ d: limb(p, half), loops, hatch, core: line(cut(a, b, 40)) });
      const [x, y] = at(b); nodes.push({ x, y, r: H * 0.62 });
    }
    stops.push(sheaths.length); from = to;
  });

  // cell body
  let soma = ''; const grow = seeded(23); // its own, so the cell is the same cell at every width
  const branch = (p: P, a: number, l: number, r: number, deep: number) => {
    const b = a + (grow() - 0.5) * 0.9, q: P = [p[0] + Math.cos(b) * l, p[1] + Math.sin(b) * l];
    soma += limb(bez(p, [p[0] + Math.cos(a) * l * 0.4, p[1] + Math.sin(a) * l * 0.4], [q[0] - Math.cos(b) * l * 0.3, q[1] - Math.sin(b) * l * 0.3], q, 10), (t) => r * (1 - 0.45 * t));
    if (deep) { branch(q, b - 0.25 - grow() * 0.5, l * 0.72, r * 0.55, deep - 1); branch(q, b + 0.25 + grow() * 0.5, l * (0.6 + grow() * 0.3), r * 0.55, deep - 1); }
  };
  for (const a of [-2.95, -2.35, -1.75, -1.2, -0.65, -0.15, 0.3, 2.8]) branch([start[0] + Math.cos(a) * 26 * k, start[1] + Math.sin(a) * 22 * k], a, (58 + grow() * 34) * k, 8.5 * k, 3);
  soma += blob(start[0], start[1], 46 * k, rand, 8) + limb(cut(0, 60 * k, 8), (t) => k * (30 - 23 * t));

  // terminals
  let ends = '', knobs = ''; const endLines: string[] = [], last = pts[pts.length - 1], drop = h - last[1], big = k > 0.7;
  const fork: P = [last[0], last[1] + drop * (big ? 0.4 : 0.3)];
  ends += limb([last, [last[0], last[1] + drop * 0.15], fork], () => 6.5 * k);
  const arms = big ? [[0.03, 0.12, 0.2], [0.31, 0.4, 0.48], [0.58, 0.67, 0.76], [0.86, 0.95]] : [[0.04, 0.17], [0.33, 0.47, 0.6], [0.77, 0.93]];
  arms.forEach((tips) => {
    const mx = tips.reduce((a, b) => a + b) / tips.length * w, f: P = [fork[0] + (mx - fork[0]) * 0.72, fork[1] + drop * (0.12 + 0.08 * rand())];
    const arm = bez(fork, [fork[0] + (f[0] - fork[0]) * 0.1, fork[1] + drop * 0.07], [f[0] - (f[0] - fork[0]) * 0.45, f[1] - drop * 0.06], f, 24);
    ends += limb(arm, (t) => k * (6 - 2.6 * t));
    for (const u of tips) {
      const x = u * w + (rand() - 0.5) * 24 * k, y = last[1] + drop * (0.78 + 0.16 * Math.sin(u * 2.7 + 0.2) - rand() * 0.1);
      const tip = bez(f, [f[0] + (x - f[0]) * 0.5, f[1] + drop * 0.03], [x, y - drop * 0.15], [x, y], 18), m = tip[9 + Math.floor(rand() * 4)], e: P = [m[0] + (rand() - 0.5) * 80 * k, m[1] + (34 + rand() * 40) * k];
      ends += limb(tip, (t) => k * (3.4 - 1.9 * t)) + limb(bez(m, [m[0], m[1] + 14 * k], [e[0], e[1] - 18 * k], e, 10), (t) => k * (2.4 - 1.2 * t));
      knobs += blob(x, y, (8 + rand() * 4) * k, rand, 7) + blob(e[0], e[1], 6 * k, rand, 7);
      endLines.push(line([last, ...arm, ...tip.slice(1)]));
    }
  });
  return { w, h, axon: limb(pts, () => 6.5 * k), soma, ends, knobs, endLines, sheaths, nodes, stops, k };
}

export default function Path() {
  const box = useRef<HTMLDivElement>(null), ran = useRef(false), svg = useRef<SVGSVGElement>(null);
  const [nerve, setNerve] = useState<Nerve | null>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = box.current!;
    let size = '', timer = 0;
    const fit = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (size === (size = `${w} ${h}`)) return;
      const narrow = matchMedia('(max-width: 791px)').matches, k = narrow ? 0.46 : Math.min(1, 0.55 + w / 3000), left = el.getBoundingClientRect().left;
      const items = [...el.querySelectorAll('li')], tops = [...new Set(items.map((li) => li.offsetTop))];
      const rows = tops.map((t) => items.filter((li) => li.offsetTop === t)), y0 = items[0].parentElement!.offsetTop;
      const n = draw(w, h, narrow ? [w * 0.77, 136] : [w * 0.72, 130], rows.map((r, i) => [narrow ? (i % 2 ? 62 : 24) : w * (i % 2 ? 0.88 : 0.12), y0 + tops[i] + r[0].offsetHeight / 2]), k);
      /* One stop to a row wakes at the bend. Where several share a row, each wakes as the signal passes it on the crossing. */
      const bend = n.stops;
      n.stops = rows.flatMap((r, i) => r.map((li, j) => {
        if (j === (i % 2 ? r.length - 1 : 0)) return bend[i];
        const x = li.getBoundingClientRect().left - left + 60, from = i % 2 ? bend[i - 1] : bend[i], over = n.nodes.slice(from, i % 2 ? bend[i] : bend[i + 1]).map((o) => Math.abs(o.x - x));
        return from + over.indexOf(Math.min(...over)) + 1;
      }));
      setNerve(n);
    };
    setLive(!calm()); fit();
    const ro = new ResizeObserver(() => { clearTimeout(timer); timer = window.setTimeout(fit, 220); }); // once, when the resizing stops
    ro.observe(el); return () => { ro.disconnect(); clearTimeout(timer); };
  }, []);

  /* Saltatory conduction: scroll sets the target, the signal gets there one node at a time. */
  useEffect(() => {
    if (!nerve || !live || !svg.current) return;
    const sheaths = [...svg.current.querySelectorAll<SVGGElement>('.pa-seg')], items = [...box.current!.querySelectorAll('li')], last = nerve.stops.length - 1;
    let at = 0, want = 0, timer = 0, near = false;
    const paint = () => {
      sheaths.forEach((g, i) => { const s = i < at - 1 ? 'past' : i === at - 1 ? 'now' : ''; if (g.dataset.s !== s) g.dataset.s = s; });
      items.forEach((li, i) => li.toggleAttribute('data-on', at >= nerve.stops[i]));
      svg.current?.toggleAttribute('data-end', at >= nerve.stops[last]);
    };
    const hop = () => { timer = 0; if (at === want) return; at += Math.sign(want - at); paint(); timer = window.setTimeout(hop, Math.max(24, 110 - Math.abs(want - at) * 9)); };
    const aim = () => {
      if (!box.current) return;
      const top = box.current!.getBoundingClientRect().top, y = innerHeight * 0.66 - top;
      // count along the fibre, not down the page: neighbours on a crossing sit at nearly the same height
      want = 0; for (let i = 0; i < nerve.nodes.length && nerve.nodes[i].y <= y; i++) want = i + 1;
      if (ran.current) { at = want; ran.current = false; paint(); } // redrawn after a resize: stay where it was
      if (!timer) hop();
    };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting === near) return; near = e.isIntersecting; if (near) { addEventListener('scroll', aim, { passive: true }); aim(); } else removeEventListener('scroll', aim); }, { rootMargin: '20%' });
    io.observe(box.current!); if (ran.current) aim(); else paint();
    return () => { ran.current = true; io.disconnect(); clearTimeout(timer); removeEventListener('scroll', aim); };
  }, [nerve, live]);

  return (
    <section className="section pa" id="path" aria-labelledby="path-h">
      <div className="pa-box" ref={box} data-live={live || undefined}>
        <h2 id="path-h">The path so far</h2>
        {nerve && <svg ref={svg} className="pa-nerve" width={nerve.w} height={nerve.h} viewBox={`0 0 ${nerve.w} ${nerve.h}`} aria-hidden="true">
          <path className="pa-ice" d={nerve.axon} />
          <path className="pa-ice" d={nerve.ends} />
          {nerve.endLines.map((d, i) => <path key={i} className="pa-out" d={d} pathLength={1} style={{ transitionDelay: `${0.1 + i * 0.05}s` }} />)}
          <path className="pa-ice pa-knobs" d={nerve.knobs} />
          {nerve.sheaths.map((s, i) => <g key={i} className="pa-seg" strokeWidth={Math.max(1, nerve.k * 1.6)}>
            <path className="pa-skin" d={s.d} /><path className="pa-hatch" d={s.hatch} /><path className="pa-loops" d={s.loops} />
            <path className="pa-core" d={s.core} pathLength={1} strokeWidth={nerve.k * 7} />
            <circle className="pa-node" cx={nerve.nodes[i].x} cy={nerve.nodes[i].y} r={nerve.nodes[i].r} />
          </g>)}
          <path className="pa-ice" d={nerve.soma} />
        </svg>}
        <ol>{path.map((p) => (
          <li key={p.when + p.what} className={p.big ? 'pa-big' : undefined}>
            <div><p className="pa-when">{p.when}</p><h3>{p.what}</h3><p className="pa-where">{p.where}</p>{p.note && <p className="pa-note">{p.note}</p>}</div>
          </li>))}</ol>
      </div>
    </section>
  );
}
