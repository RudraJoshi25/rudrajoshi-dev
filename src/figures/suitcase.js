/** Suitcase: somewhere else, packed flat. Pointer height works the lid; the nearest of the three places inside stands up tallest. The slider is the stagger, in ms. */
import { HL, hairline } from './kernel.js';
const { Cam, circ, clamp, facing, fit, hull, mk, open, pointer, poly, proj, rad, register, ringAt, rrect, run, disposer, seg, spring, stepS, tdone, tset, tval, tween } = HL;

const W = 104, D = 66, H = 25, LID = 12, T = 2.6, REST = 80;
const LR = (p) => (p[0][0] <= p[p.length - 1][0] ? p : p.slice().reverse());
const PLACES = [{ name: 'beach', x: 19, y: 34, rest: 0.85 }, { name: 'lighthouse', x: 47, y: 21, rest: 1 }, { name: 'boat', x: 83, y: 26, rest: 0.8 }];

function mount({ stage, svg, read }, value) {
  const bag = disposer(), C = Cam(45, 0.5, 1.72);
  let stag = value;
  fit(C, [[0, 0, 0], [W, D + 6, 0], [W, 0, 0], [0, D + 6, 0], [0, -8, H + D], [W, -8, H + D]], 200, 164);
  const P = proj(C), front = facing(C), g = mk('g', {}, svg);
  const path = (cls, parent = g, d = '') => mk('path', { class: cls, d }, parent);
  const outer = rrect(0, 0, W, D, 8, 6), inner = rrect(T, T, W - T, D - T, 5.4, 6);
  const lid = mk('g', {}, g), lidSil = path('sil', lid), lidIn = path('nf', lid), lidLo = path('nf lo', lid);
  path('sil', g, poly(hull(ringAt(P, outer, 0).concat(ringAt(P, outer, H)))));
  path('nf', g, poly(ringAt(P, inner, H)));
  path('nf lo', g, open(ringAt(P, run(inner, (q) => !front(q)), 3)));

  const spots = PLACES.map((s) => { const el = mk('g', {}, g); return { ...s, el, z: tween(s.rest), paths: Array.from({ length: 9 }, () => path('sil', el)) }; });
  /** A tapering round solid from z0 to z1 at (x, y). */
  const cone = (x, y, r0, z0, r1, z1) => { const c = circ(1, 28); return poly(hull([...c.map((q) => P(x + q.u * r0, y + q.v * r0, z0)), ...c.map((q) => P(x + q.u * r1, y + q.v * r1, z1))])); };
  const DRAW = {
    beach(x, y, s) {
      const top = 40 * s, bend = (t) => [x + 7 * t * t, y - 3 * t, 5 + (top - 5) * t], w = (t) => 1.9 - 0.8 * t;
      const side = (d) => Array.from({ length: 9 }, (_, k) => { const q = P(...bend(k / 8)); return [q[0] + d * w(k / 8) * C.S, q[1]]; });
      const [cx, cy, cz] = bend(1), leaf = (a, r, drop) => {
        const line = (d) => Array.from({ length: 9 }, (_, k) => { const t = k / 8, n = d * 3 * Math.sin(Math.PI * t ** 0.7); return P(cx + (r * t * Math.cos(a) - n * Math.sin(a)) * s, cy + (r * t * Math.sin(a) + n * Math.cos(a)) * s, cz + (7 * Math.sin(Math.PI * t * 0.8) - drop * t * t) * s); });
        return poly([...line(1), ...line(-1).reverse()]) + open(Array.from({ length: 9 }, (_, k) => { const t = k / 8; return P(cx + r * t * Math.cos(a) * s, cy + r * t * Math.sin(a) * s, cz + (7 * Math.sin(Math.PI * t * 0.8) - drop * t * t) * s); }));
      };
      return [cone(x + 1, y, 14, 3, 8, 3 + 4 * s), poly([...side(1), ...side(-1).reverse()]), ...[3.7, 4.9, 2.6, 0, 1.6, 0.8].map((a, k) => leaf(a, 17 + (k % 2) * 3, 10 + (k % 3) * 2))];
    },
    lighthouse(x, y, s) {
      const z = (v) => 3 + v * s, r = (v) => 8.5 - 3.4 * v / 38, c = circ(1, 28).filter((q) => front(q)).sort((a, b) => (a.u - a.v) - (b.u - b.v));
      const band = (v) => open(c.map((q) => P(x + q.u * r(v), y + q.v * r(v), z(v))));
      return [cone(x, y, 12, 3, 10, z(4)), cone(x, y, r(4), z(4), r(38), z(38)), band(14) + band(18) + band(26) + band(30), cone(x, y, 7.4, z(38), 7.4, z(40.5)), cone(x, y, 4, z(40.5), 4, z(48)), cone(x, y, 5.2, z(48), 0.4, z(54)), seg(P(x, y, z(54)), P(x, y, z(57)))];
    },
    boat(x, y, s) {
      const z = (v) => 3 + v * s, dir = [0.94, -0.34], q = (a, b, v) => P(x + dir[0] * a - dir[1] * b, y + dir[1] * a + dir[0] * b, z(v));
      const deck = Array.from({ length: 25 }, (_, k) => { const a = k / 24 * Math.PI * 2; return [15 * Math.cos(a), 5.4 * Math.sin(a) * (1 - 0.35 * Math.cos(a))]; });
      return [cone(x, y, 18, 3, 18, 3.4), poly(hull([...deck.map(([a, b]) => q(a, b, 9)), ...deck.map(([a, b]) => q(a * 0.7, b * 0.5, 1.5))])), poly(deck.map(([a, b]) => q(a * 0.94, b * 0.86, 9))), poly([q(-1.5, 0, 13), q(-13, 0, 13), q(-1.5, 0, 43)]), poly([q(1, 0, 12), q(14, 0, 11), q(1, 0, 38)]), seg(q(0, 0, 9), q(0, 0, 46))];
    },
  };
  // the near walls, painted over what the case holds
  const iF = LR(ringAt(P, run(inner, front), H)), oT = LR(ringAt(P, run(outer, front), H)), oB = LR(ringAt(P, run(outer, front), 0));
  path('fo', g, poly([...iF, oT[oT.length - 1], ...oB.slice().reverse(), oT[0]]));
  path('nf', g, open(iF)); path('nf sil', g, open(oT)); path('nf sil', g, open([oT[0], ...oB, oT[oT.length - 1]]));
  const wall = (x0, z0, x1, z1, r) => poly(rrect(x0, z0, x1, z1, r, 5).map((q) => P(q.u, D, q.v)));
  path('nf lo', g, seg(P(8, D, 6), P(W - 8, D, 6)) + seg(P(W, D - 8, 6), P(W, 8, 6)));
  for (const x of [20, W - 20]) { path('', g, wall(x - 4, 14, x + 4, H - 1, 1.5)); path('nf lo', g, seg(P(x - 1.5, D, 18), P(x + 1.5, D, 18))); }
  const grip = (r, d) => rrect(W / 2 - 14 + d, 9 + d, W / 2 + 14 - d, 19 - d, r, 6);
  path('', g, poly(hull(grip(4, 0).flatMap((q) => [P(q.u, D, q.v), P(q.u, D + 4, q.v)]))));
  const handle = path('nf hi', g, poly(grip(4, 0).map((q) => P(q.u, D + 4, q.v))));
  path('nf lo', g, poly(grip(2, 2.6).map((q) => P(q.u, D + 4, q.v))));

  const th = spring(REST);
  let shut = null;
  function drawLid() {
    const a = rad(th.x), c = Math.cos(a), s = Math.sin(a), at = (ring, w) => ring.map((q) => P(q.u, q.v * c - w * s, H + q.v * s + w * c));
    lidSil.setAttribute('d', poly(hull(at(outer, 0).concat(at(outer, LID)))));
    const inside = th.x > 40, strap = (x, w) => { const [p, q] = at([{ u: x, v: 4 }, { u: x, v: D - 4 }], w); return seg(p, q); };
    lidIn.setAttribute('d', inside ? poly(at(inner, 0)) : '');
    lidLo.setAttribute('d', inside ? poly(at(rrect(9, 9, W - 9, D - 9, 4, 6), 0)) : open(at(run(rrect(2, 2, W - 2, D - 2, 6, 6), front), LID)) + [24, 30, W - 30, W - 24].map((x) => strap(x, LID)).join(''));
    if (inside === shut) return;
    shut = inside;
    if (inside) g.prepend(lid); else g.append(lid);
  }
  let act = -1;
  const B = register(stage, (dt, now) => {
    let m = stepS(th, dt);
    drawLid();
    const lift = clamp((th.x - 40) / 40, 0, 1);
    for (const s of spots) {
      if (!tdone(s.z, now)) m = true;
      const v = tval(s.z, now) * lift, key = v.toFixed(3);
      if (key === s.key) continue;
      s.key = key;
      const d = v > 0.06 ? DRAW[s.name](s.x, s.y, v) : [];
      s.paths.forEach((p, i) => p.setAttribute('d', d[i] ?? ''));
    }
    return m;
  });
  bag.add(B.unregister);
  function choose(a) {
    if (a === act) return;
    const from = a < 0 ? act : a, now = performance.now();
    act = a;
    spots.forEach((s, i) => {
      tset(s.z, a < 0 ? s.rest : i === a ? 1.12 : 0.72 - 0.12 * Math.abs(i - a), now, Math.abs(i - from) * stag);
      s.paths.forEach((p) => p.classList.toggle('hi', i === a));
    });
    handle.classList.toggle('hi', a < 0);
  }
  bag.add(pointer(stage, {
    move: (p) => {
      th.t = clamp(8 + (285 - p[1]) * 0.85, 8, 104);
      const open2 = th.t > 52, i = spots.reduce((b, s, k) => (Math.abs(P(s.x, s.y, 3)[0] - p[0]) < Math.abs(P(spots[b].x, spots[b].y, 3)[0] - p[0]) ? k : b), 0);
      choose(open2 ? i : -1);
      read.textContent = open2 ? spots[i].name : 'lid';
      B.wake();
    },
    leave: () => { th.t = REST; choose(-1); read.textContent = 'rest'; B.wake(); },
  }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { stag = v; }, destroy: bag.dispose };
}

export default hairline({
  name: 'suitcase',
  means: 'An open suitcase with three places packed inside: the one nearest the pointer stands up.',
  rules: [1, 2, 6, 8],
  range: [0, 60, 120],
  tour: [[130, 130], [200, 120], [262, 150], [200, 276], null],
  mount,
});
