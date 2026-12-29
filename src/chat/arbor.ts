/* The 58 passages as one neuron: the question enters at the root, each document is a bough, each passage a cell. */
import { CARDS, GROUPS } from './cards';
import { bez, blob, limb, line, seeded, type P } from './limb';

export type Cell = { x: number; y: number; body: string; route: string };
export type Arbor = { w: number; h: number; limbs: string; boughs: string[]; cells: Cell[]; names: { label: string; x: number; y: number }[] };

/** wide: root on the left edge, fanning right. Otherwise the root is at the top and it fans down. */
export function grow(wide: boolean): Arbor {
  const rand = seeded(wide ? 11 : 5);
  const [w, h] = wide ? [720, 640] : [350, 430];
  const root: P = wide ? [0, 92] : [175, 0];
  const spread = wide ? 1.3 : 1.2;
  // u runs -1 to 1 across the fan, d is depth 0 to 1
  const at = (u: number, d: number): P => { const a = u * spread; return wide ? [70 + 545 * d * Math.cos(a * 0.78), 318 + 306 * (0.4 + 0.6 * d) * Math.sin(a) / Math.sin(spread)] : [175 + 162 * (0.4 + 0.6 * d) * Math.sin(a) / Math.sin(spread), 24 + 386 * d * Math.cos(a * 0.66)]; };
  const hub: P = wide ? [150, 250] : [175, 74];
  const trunk = bez(root, wide ? [90, 92] : [175, 30], wide ? [70, 240] : [168, 50], hub, 14);
  let limbs = limb(trunk, (t) => (wide ? 3 : 2.4) + 3 * t * t);
  limbs += blob(hub[0], hub[1], wide ? 17 : 12, rand);
  const boughs: string[] = [], names: Arbor['names'] = [], cells: Cell[] = [];
  const gap = 0.07, room = 2 - gap * (GROUPS.length - 1);
  const tufted: { c: P; knot: P; fork: P; stem: P[]; group: number }[] = [];
  let u0 = -1;
  for (const g of GROUPS) {
    const n = CARDS.filter((c) => c.group === g.id).length, du = (n / CARDS.length) * room, um = u0 + du / 2;
    const fork = at(um * 0.92, wide ? 0.42 : 0.4);
    const pull: P = [hub[0] + (fork[0] - hub[0]) * (wide ? 0.5 : 0.15), hub[1] + (fork[1] - hub[1]) * (wide ? 0.15 : 0.5)];
    const stem = bez(hub, pull, [fork[0] - (fork[0] - pull[0]) * 0.4, fork[1] - (fork[1] - pull[1]) * 0.3], fork, 14);
    limbs += limb(stem, (t) => (wide ? 5 : 3.6) * (1 - 0.6 * t));
    boughs.push(line([...trunk, ...stem.slice(1)]));
    const size = n > 11 ? 4 : 3, tufts = Math.ceil(n / size);
    for (let t = 0; t < tufts; t++) {
      const tn = Math.min(size, n - t * size), v0 = u0 + (t * size / n) * du, dv = (tn / n) * du, vm = v0 + dv / 2;
      const knot = at(vm, (wide ? 0.58 : 0.54) + (t % 2) * 0.11);
      const arm = bez(fork, [fork[0] + (fork[0] - pull[0]) * 0.18, fork[1] + (fork[1] - pull[1]) * 0.18], [knot[0] - (knot[0] - fork[0]) * 0.35, knot[1] - (knot[1] - fork[1]) * 0.15], knot, 10);
      limbs += limb(arm, (q) => (wide ? 2.6 : 1.9) * (1 - 0.35 * q));
      for (let i = 0; i < tn; i++) {
        const u = v0 + ((i + 0.5) / tn) * dv, c = at(u, (wide ? 0.72 : 0.68) + (t % 2) * 0.1 + (i % 2) * 0.1 + rand() * 0.05);
        tufted.push({ c, knot, fork, stem: [...trunk, ...stem.slice(1), ...arm.slice(1)], group: names.length });
      }
    }
    names.push({ label: g.label, x: 0, y: 0 });
    u0 += du + gap;
  }
  // nudge crowded cells apart, then hang each on its twig
  const min = wide ? 27 : 21;
  for (let k = 0; k < 40; k++) for (const a of tufted) for (const b of tufted) {
    const dx = b.c[0] - a.c[0], dy = b.c[1] - a.c[1], l = Math.hypot(dx, dy);
    if (a === b || l >= min) continue;
    const push = (min - l) / 4 / (l || 1); a.c = [a.c[0] - dx * push, a.c[1] - dy * push]; b.c = [b.c[0] + dx * push, b.c[1] + dy * push];
  }
  for (const { c, knot, fork, stem } of tufted) {
    const twig = bez(knot, [knot[0] + (knot[0] - fork[0]) * 0.22, knot[1] + (knot[1] - fork[1]) * 0.22], [c[0] - (c[0] - knot[0]) * 0.4, c[1] - (c[1] - knot[1]) * 0.05], c, 10);
    limbs += limb(twig, (q) => (wide ? 1.7 : 1.3) * (1 - 0.4 * q));
    cells.push({ x: Math.round(c[0] * 10) / 10, y: Math.round(c[1] * 10) / 10, body: blob(c[0], c[1], wide ? 8 : 6, rand, 7), route: line([...stem, ...twig.slice(1)]) });
  }
  names.forEach((n, g) => { // to the right of the group, level with its middle
    const mine = tufted.filter((t) => t.group === g), y = mine.reduce((s, t) => s + t.c[1], 0) / mine.length;
    n.y = Math.round(y) + 5; n.x = Math.round(Math.max(...mine.filter((t) => Math.abs(t.c[1] - y) < 26).map((t) => t.c[0]))) + 20;
  });
  return { w, h, limbs, boughs, cells, names };
}
