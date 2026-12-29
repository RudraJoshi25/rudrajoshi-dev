/** Sketchbook: a pencil on a ring-bound pad. It draws where the pointer goes and lifts at the page's edge. The slider is how much line the page keeps. */
import { HL, hairline } from './kernel.js';
const { Cam, facing, fit, hull, mk, open, pointer, poly, proj, prism, put, register, rings, disposer, seg, solid, spring, stepS, unproj } = HL;

const W = 124, D = 96, H = 9, L = 78, M = 6;
/** The drawing already on the page: a nerve cell, its forking arms, and the long tail that ends at the pencil. */
const CELL = (() => {
  const out = [[]], [cx, cy] = [36, 47];
  for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 2, r = 7.4 + 1.5 * Math.cos(3 * a + 0.6); out[0].push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  out.push(Array.from({ length: 21 }, (_, k) => [cx - 1 + 2.4 * Math.cos(k * Math.PI / 10), cy + 1 + 2.4 * Math.sin(k * Math.PI / 10)]));
  /** An arm from p at angle a: it bends, then forks in two. */
  const arm = ([x, y], a, len, bend, deep) => {
    const line = [[x, y]];
    for (let k = 1; k <= 8; k++) { a += bend / 8; x += Math.cos(a) * len / 8; y += Math.sin(a) * len / 8; line.push([x, y]); }
    out.push(line);
    if (deep) { arm([x, y], a - 0.5, len * 0.66, 0.35, deep - 1); arm([x, y], a + 0.42, len * 0.56, -0.5, deep - 1); }
  };
  for (const [a, len, bend] of [[-2.7, 13, 0.4], [-1.75, 13, -0.3], [-0.75, 15, 0.5], [2.75, 12, -0.4], [1.75, 13, 0.4]]) arm([cx + 7 * Math.cos(a), cy + 7 * Math.sin(a)], a, len, bend, 2);
  out.push(Array.from({ length: 61 }, (_, k) => { const t = k / 60; return [cx + 7 + 58 * t, cy + 4 + 11 * t + 7 * t * Math.sin(t * 8)]; }));
  return out;
})();

function mount({ stage, svg, read }, value) {
  const bag = disposer(), C = Cam(45, 0.5, 1.72);
  let keep = value;
  fit(C, [[-5, -6, 0], [W + 5, D + 5, -4], [W + 5, -6, 0], [-5, D + 5, 0], [W * 0.95, 20, 72]], 200, 168);
  const P = proj(C), front = facing(C), g = mk('g', {}, svg);
  const slab = (x0, y0, x1, y1, r, z0, z1) => { const [a, b] = rings(x0, y0, x1, y1, r, 1.6); put(solid(g), prism(P, front, a, b, z0, z1)); };
  slab(-4, -4, W + 4, D + 4, 5, -3, 0);
  slab(0, 0, W, D, 2.5, 0, H);
  mk('path', { d: [3, 6].map((z) => open([P(1, D, z), P(W, D, z), P(W, 1, z)])).join(''), class: 'nf lo' }, g);
  // the wire: a hole in the page and a loop over the back edge
  for (let k = 0; k < 15; k++) {
    const x = 7 + k * (W - 14) / 14;
    mk('path', { d: open(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 1.25; return P(x, 5 - 5.5 + 5.5 * Math.cos(a), H + 5.2 * Math.sin(a)); })), class: 'nf sil' }, g);
  }
  const pt = ([x, y]) => P(x, y, H);
  const old = mk('path', { d: CELL.map((l) => open(l.map(pt))).join(''), class: 'nf hi' }, g), kept = mk('path', { class: 'nf sil' }, g), live = mk('path', { class: 'nf hi' }, g);
  const pencil = mk('g', {}, g), wood = mk('path', { class: 'sil' }, pencil), marks = mk('path', { class: 'nf' }, pencil), facet = mk('path', { class: 'nf lo' }, pencil);

  // stiffer than the default: ink has to keep up with a quick hand
  const HAND = { k: 900, c: 60 }, end = CELL[CELL.length - 1][60], sx = spring(end[0], HAND), sy = spring(end[1], HAND), up = spring(0);
  let strokes = [], down = false, over = false;

  function drawPencil() {
    // a tube round the lean axis: tip, sharpened cone, body, ferrule, rubber
    const d = [0.5, -0.36, 0.788], e = [0.584, 0.811, 0], f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
    const o = [sx.x, sy.x, H + up.x], ring = (t, r) => Array.from({ length: 24 }, (_, k) => { const a = k * Math.PI / 12, c = Math.cos(a) * r, s = Math.sin(a) * r; return P(...o.map((v, j) => v + d[j] * t + e[j] * c + f[j] * s)); });
    const lead = ring(3, 0.8), a = ring(13, 3.6), b = ring(L - 9, 3.6), c = ring(L, 3.4);
    wood.setAttribute('d', poly(hull([P(...o), ...lead, ...a, ...b, ...c])));
    const arc = (r) => open(Array.from({ length: 13 }, (_, k) => r[(k + 19) % 24]));
    marks.setAttribute('d', arc(lead) + arc(a) + arc(b) + arc(ring(L - 6, 3.6)));
    facet.setAttribute('d', seg(a[22], b[22]) + seg(a[4], b[4]));
  }
  let inked = '';
  function drawLines() {
    let n = 0;
    for (const s of strokes) n += s.length;
    while (n > keep && strokes.length) { strokes[0].shift(); n--; if (!strokes[0].length) strokes.shift(); }
    const last = strokes[strokes.length - 1], d = last ? open(last.map(pt)) : '';
    if (d === inked) return;
    inked = d;
    live.setAttribute('d', d); kept.setAttribute('d', strokes.slice(0, -1).map((s) => open(s.map(pt))).join(''));
  }
  const B = register(stage, (dt) => {
    const m = stepS(sx, dt) | stepS(sy, dt) | stepS(up, dt);
    if (over && !down && Math.hypot(sx.x - sx.t, sy.x - sy.t) < 7) { down = true; up.t = 0; strokes.push([]); }
    if (down && over) {
      const s = strokes[strokes.length - 1], q = s[s.length - 1];
      if (s && (!q || Math.hypot(q[0] - sx.x, q[1] - sy.x) > 0.7)) s.push([sx.x, sy.x]);
    }
    drawLines(); drawPencil();
    return !!m;
  });
  bag.add(B.unregister);
  const lift = () => { down = false; over = false; };
  bag.add(pointer(stage, {
    move: (p) => {
      const [x, y] = unproj(C, p[0], p[1], H), on = x > M && x < W - M && y > M + 4 && y < D - M;
      if (on) {
        if (!over) { over = true; up.t = 9; old.classList.remove('hi'); old.classList.add('lo'); }
        sx.t = x; sy.t = y; read.textContent = 'drawing';
      } else { lift(); up.t = 9; read.textContent = 'edge'; }
      B.wake();
    },
    leave: () => {
      lift(); up.t = 0; read.textContent = 'rest';
      if (!strokes.some((s) => s.length > 12)) { strokes = []; old.classList.add('hi'); old.classList.remove('lo'); [sx.t, sy.t] = end; }
      B.wake();
    },
  }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { keep = v; }, destroy: bag.dispose };
}

export default hairline({
  name: 'sketchbook',
  means: 'A pencil on a sketchbook: it draws where the pointer goes and lifts at the edge of the page.',
  rules: [1, 4, 5, 8],
  range: [150, 700, 1600],
  tour: [[150, 200], [205, 160], [262, 206], [200, 236], null],
  mount,
});
