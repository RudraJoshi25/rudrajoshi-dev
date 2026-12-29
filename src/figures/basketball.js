/** Basketball: a hoop on its court. The ball follows the pointer above the rim; carried over the ring, it drops through the net and bounces. The slider is the bounce. */
import { HL, hairline } from './kernel.js';
const { Cam, circ, clamp, facing, fit, hull, mk, open, pointer, poly, proj, prism, put, register, ringAt, rings, rrect, disposer, seg, solid, spring, stepS, unproj, reducedMotion } = HL;

const RIM = 84, RX = 18, RR = 13.5, BR = 9.6, HOVER = 108, REST = [25, 6, RIM + 8.4];
const NET = [[0, RR], [7, 10.8], [14, 9], [21, 8.4]], K = 10;
/** The seams of a ball: two great circles and two bowed curves. */
const SEAMS = [(a) => [0, Math.cos(a), Math.sin(a)], (a) => [Math.cos(a), Math.sin(a), 0], ...[1, -1].map((d) => (a) => {
  const o = 0.72 - 0.26 * Math.cos(2 * a), n = Math.hypot(o, 1); return [d * o / n, Math.cos(a) / n, Math.sin(a) / n];
})];

function mount({ stage, svg, read }, value) {
  const bag = disposer(), C = Cam(45, 0.5, 1.72);
  let spring0 = value;
  fit(C, [[-26, 46, -5], [78, 46, -5], [78, -46, -5], [-26, -46, -5], [0, -30, 122], [0, 0, 128]], 200, 164);
  const P = proj(C), front = facing(C), g = mk('g', {}, svg), back = mk('g', {}, g);
  const slab = (x0, y0, x1, y1, r, z0, z1) => { const [a, b] = rings(x0, y0, x1, y1, r, Math.min(1.8, (y1 - y0) / 4)), s = solid(back); put(s, prism(P, front, a, b, z0, z1)); return s; };
  slab(-26, -46, 78, 46, 7, -5, 0);
  // the court: a lane and the arc at its end
  const arc = Array.from({ length: 25 }, (_, k) => { const a = -Math.PI / 2 + Math.PI * k / 24; return P(48 + 17 * Math.cos(a), 17 * Math.sin(a), 0); });
  mk('path', { d: open([P(-24, -17, 0), ...arc, P(-24, 17, 0)]) + seg(P(48, -17, 0), P(48, 17, 0)), class: 'nf lo' }, back);
  const mark = mk('path', { class: 'nf dash' }, back);
  slab(-20, -7, -6, 7, 3, 0, 5);
  slab(-15.5, -2.5, -10.5, 2.5, 2, 5, 96);
  put(solid(back), { sil: poly(hull([[-13, 92], [-13, 97], [0, 92], [0, 97]].flatMap(([x, z]) => [P(x, -2.5, z), P(x, 2.5, z)]))), crease: '' });
  // the board, standing: its face looks down the court
  const face = (y0, z0, y1, z1, r, x) => rrect(y0, z0, y1, z1, r).map((q) => P(x, q.u, q.v));
  mk('path', { d: poly(hull([...face(-31, 78, 31, 120, 4, 0), ...face(-31, 78, 31, 120, 4, 3)])), class: 'sil' }, back);
  mk('path', { d: poly(face(-31, 78, 31, 120, 4, 3)), class: 'nf lo' }, back);
  mk('path', { d: poly(face(-10, 88, 10, 105, 1, 3)), class: 'nf' }, back);
  mk('path', { d: poly(hull([P(3, -3, RIM + 2), P(3, 3, RIM + 2), P(3, 3, RIM - 4), P(3, -3, RIM - 4), P(6, -2, RIM), P(6, 2, RIM)])), class: 'sil' }, back);

  const at = (r, a, z) => P(RX + r * Math.cos(a), r * Math.sin(a), z);
  const near = (a) => front({ nu: Math.cos(a), nv: Math.sin(a) });
  const netB = mk('path', { class: 'nf lo' }, back), rimB = mk('path', { class: 'nf sil' }, back);
  const ball = mk('g', {}, g), rimline = mk('path', { class: 'sil hi' }, ball), seams = mk('path', { class: 'nf' }, ball);
  const fore = mk('g', {}, g), netF = mk('path', { class: 'nf' }, fore), rimF = mk('path', { class: 'nf sil' }, fore);
  const half = (keep, r, z) => { const R = circ(r, 60); const n = R.length, s = R.findIndex((q, i) => keep(q) && !keep(R[(i + n - 1) % n])); return open(Array.from({ length: 31 }, (_, k) => R[(s + k) % n]).map((q) => P(RX + q.u, q.v, z))); };
  for (const [el, keep] of [[rimB, (q) => !front(q)], [rimF, front]]) el.setAttribute('d', half(keep, RR, RIM) + half(keep, RR, RIM - 1.6));

  let M = [[1, 0, 0], [0, 0.8, -0.6], [0, 0.6, 0.8]];
  /** Rolls the ball by a, about the ground axis (u, v). */
  function roll(u, v, a) {
    const n = Math.hypot(u, v); if (!n || !a) return;
    const x = u / n, y = v / n, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
    const R = [[t * x * x + c, t * x * y, s * y], [t * x * y, t * y * y + c, -s * x], [-s * y, s * x, c]];
    M = R.map((r) => [0, 1, 2].map((j) => r[0] * M[0][j] + r[1] * M[1][j] + r[2] * M[2][j]));
  }
  const pos = REST.map((v) => spring(v, { eps: 0.04 }));
  let fall = null, armed = true, over = false, made = 0;

  function draw() {
    const [x, y, z] = pos.map((s) => s.x), c = P(x, y, z), R = BR * C.S;
    rimline.setAttribute('d', poly(Array.from({ length: 48 }, (_, k) => [c[0] + R * Math.cos(k * Math.PI / 24), c[1] + R * Math.sin(k * Math.PI / 24)])));
    let d = '';
    for (const f of SEAMS) {
      let part = [];
      for (let k = 0; k <= 48; k++) {
        const v = f(k * Math.PI / 24), w = M.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
        if ((w[0] + w[1]) * 0.612 + w[2] * 0.5 > 0) part.push(P(x + w[0] * BR, y + w[1] * BR, z + w[2] * BR)); else { d += open(part); part = []; }
      }
      d += open(part);
    }
    seams.setAttribute('d', d);
    mark.setAttribute('d', poly(ringAt(P, circ(BR * 0.8, 32), 0).map((p) => { const o = P(x, y, 0), q = P(0, 0, 0); return [p[0] + o[0] - q[0], p[1] + o[1] - q[1]]; })));
    // the net swells round the ball as it goes through
    const inside = Math.hypot(x - RX, y) < 5, rad = NET.map(([h, r]) => { const near2 = BR * BR - (RIM - h - z) ** 2; return inside && h && near2 > 0 ? Math.max(r, Math.sqrt(near2) + 1.2) : r; });
    let nb = '', nf = '';
    for (let r = 0; r < 3; r++) for (let k = 0; k < K; k++) for (const s of [0.5, -0.5]) {
      const a = (k + (r % 2) / 2) * 2 * Math.PI / K, b = a + s * 2 * Math.PI / K, l = seg(at(rad[r], a, RIM - NET[r][0]), at(rad[r + 1], b, RIM - NET[r + 1][0]));
      if (near((a + b) / 2)) nf += l; else nb += l;
    }
    netB.setAttribute('d', nb); netF.setAttribute('d', nf);
    const through = inside && z < RIM + 5 && z > RIM - 32;
    if (through) { if (ball.nextSibling !== fore) fore.before(ball); } else if (fore.nextSibling !== ball) fore.after(ball);
  }
  const [X, Y, Z] = pos;
  const B = register(stage, (dt) => {
    let m = false;
    if (fall && !reducedMotion()) {
      const x0 = X.x;
      fall.vz -= 330 * dt; Z.x += fall.vz * dt;
      if (Z.x < BR) { Z.x = BR; fall.vz = Math.abs(fall.vz) * spring0; if (!fall.hit) { fall.hit = true; fall.vx = 26; } if (fall.vz < 14) fall.vz = 0; }
      if (fall.hit) { X.x += fall.vx * dt; fall.vx *= Math.exp(-dt * 0.9); if (X.x > 62) fall.vx = 0; }
      roll(0, 1, (X.x - x0) / BR + (fall.hit ? 0 : dt * 5));
      m = !fall.hit || fall.vz > 0 || Math.abs(fall.vx) > 2;
      for (const s of pos) { s.t = s.x; s.v = 0; }
    } else {
      const [a, b] = [X.x, Y.x];
      for (const s of pos) if (stepS(s, dt)) m = true;
      roll(-(Y.x - b), X.x - a, Math.hypot(X.x - a, Y.x - b) / BR);
      if (over && armed && Math.hypot(X.x - RX, Y.x) < 4 && Z.x > RIM + 14) { fall = { vz: -20, vx: 0, hit: false }; X.x = X.t; armed = false; read.textContent = `in ${++made}`; m = true; }
    }
    draw();
    return m;
  });
  bag.add(B.unregister);
  const ring = P(RX, 0, RIM);
  bag.add(pointer(stage, {
    move: (p) => {
      let [x, y] = unproj(C, p[0], p[1], HOVER);
      x = clamp(x, 14, 70); y = clamp(y, -42, 42);
      // a hand aims at the ring it sees or just above it: both count, and neither moves
      over = Math.abs(p[0] - ring[0]) < 25 && p[1] < ring[1] + 12 && p[1] > ring[1] - 52;
      if (over) { x = RX; y = 0; } else armed = true;
      if (!armed) return;
      fall = null; X.t = x; Y.t = y; Z.t = HOVER;
      if (!over) read.textContent = 'ball';
      B.wake();
    },
    leave: () => { over = false; armed = true; fall = null; REST.forEach((v, i) => { pos[i].t = v; }); read.textContent = 'rest'; B.wake(); },
  }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { spring0 = v; }, destroy: bag.dispose };
}

export default hairline({
  name: 'basketball',
  means: 'A hoop on its court: carry the ball over the ring and it drops through the net.',
  rules: [1, 3, 5, 6],
  range: [0.45, 0.66, 0.82],
  tour: [[290, 120], [200, 78], [130, 110], null],
  mount,
});
