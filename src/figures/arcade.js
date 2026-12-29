/** Arcade: a fight stick. The ball-top leans towards the pointer; the button under it goes down and its neighbours follow a little. The slider is how far that spreads. */
import { HL, hairline } from './kernel.js';
const { Cam, circ, clamp, facing, fit, hull, mk, open, pointer, poly, proj, prism, put, register, rrect, disposer, solid, spring, stepS, unproj } = HL;

const W = 134, D = 84, H = 23, SX = 34, SY = 44, SH = 33, BR = 10.5, BUP = 5;
const KEYS = [[66, 43], [83, 34], [101, 32], [119, 35], [66, 63], [83, 54], [101, 52], [119, 55]];

function mount({ stage, svg, read }, value) {
  const bag = disposer(), C = Cam(45, 0.5, 1.88);
  let wide = value;
  fit(C, [[0, 0, -3], [W, D, -3], [W, 0, -3], [0, D, -3], [SX, SY - 12, H + SH + BR]], 200, 166);
  const P = proj(C), front = facing(C), g = mk('g', {}, svg);
  const line = (cls, d) => mk('path', { d, class: cls }, g);
  // the cable leaves the back of the case, so it is painted first
  line('nf sil', open(Array.from({ length: 30 }, (_, k) => { const t = k / 29; return P(96 + 26 * t + 5 * Math.sin(t * 9), -30 * t + 1, 5 * (1 - t) - 3 * t); })));
  const ring = rrect(0, 0, W, D, 9, 8), skirt = rrect(3, 3, W - 3, D - 3, 7, 8);
  put(solid(g), prism(P, front, skirt, null, -4, 2));
  put(solid(g), prism(P, front, ring, rrect(2, 2, W - 2, D - 2, 7, 8), 0, H));
  line('nf lo', poly(rrect(7, 7, W - 7, D - 7, 5, 8).map((q) => P(q.u, q.v, H))));
  line('nf lo', open([P(6, D, 7), P(W - 8, D, 7)]) + open([P(W, D - 8, 7), P(W, 8, 7)]));
  const disc = (x, y, r, b) => { const at = (R) => circ(R, 40).map((q) => ({ ...q, u: q.u + x, v: q.v + y })); return [at(r), at(r - b)]; };
  for (const x of [82, 92, 102]) { const [a, b] = disc(x, 15.5, 2.6, 0.8); put(solid(g), prism(P, front, a, b, H, H + 1.8)); }

  // everything on the lid, back to front
  const keys = KEYS.map(([x, y], i) => ({ x, y, i, sp: spring(i === 5 ? 0.75 : 0, { k: 260, c: 24 }) }));
  const parts = [...keys, { x: SX, y: SY }].sort((a, b) => a.x + a.y - b.x - b.y);
  let ball, shaft, boot;
  for (const k of parts) {
    if (k.i === undefined) { boot = solid(g); shaft = line('sil', ''); ball = { skin: line('sil hi', ''), shine: line('nf lo', '') }; put(boot, prism(P, front, ...disc(SX, SY, 11.5, 1.6), H, H + 1.6)); continue; }
    line('sil', poly(disc(k.x, k.y, 8, 1)[0].map((q) => P(q.u, q.v, H + 0.4))));
    [k.a, k.b] = disc(k.x, k.y, 6.3, 1.5); k.el = solid(g);
  }
  // the stick stands above every button, so it is painted last
  for (const el of [boot.g, shaft, ball.skin, ball.shine]) g.append(el);

  const LEAN = [6, 5], lx = spring(LEAN[0]), ly = spring(LEAN[1]);
  function draw() {
    for (const k of keys) { if (k.was === k.sp.x) continue; k.was = k.sp.x; put(k.el, prism(P, front, k.a, k.b, H, H + 0.8 + BUP * (1 - k.sp.x))); }
    const top = [SX + lx.x, SY + ly.x, H + SH - 0.02 * (lx.x ** 2 + ly.x ** 2)], a = P(SX, SY, H + 2), b = P(...top), R = BR * C.S;
    const nx = -(b[1] - a[1]), ny = b[0] - a[0], n = Math.hypot(nx, ny), w = 2.3 * C.S;
    const off = ([x, y], d, r = w) => [x + nx / n * d * r, y + ny / n * d * r];
    shaft.setAttribute('d', poly([off(a, 1, w * 1.5), off(b, 1), off(b, -1), off(a, -1, w * 1.5)]));
    const round = (r, from, to, dx = 0, dy = 0) => Array.from({ length: 41 }, (_, k) => { const t = from + (to - from) * k / 40; return [b[0] + dx + r * Math.cos(t), b[1] + dy + r * Math.sin(t)]; });
    ball.skin.setAttribute('d', poly(round(R, 0, Math.PI * 2)));
    ball.shine.setAttribute('d', open(round(R * 0.74, -2.7, -1.5)));
  }
  const B = register(stage, (dt) => {
    let m = stepS(lx, dt) | stepS(ly, dt);
    for (const k of keys) m |= stepS(k.sp, dt);
    draw();
    return !!m;
  });
  bag.add(B.unregister);
  function press(a) {
    for (const k of keys) {
      k.sp.t = a ? Math.exp(-((Math.hypot(k.x - a.x, k.y - a.y) / wide) ** 2)) : k.i === 5 ? 0.75 : 0;
      k.el.sil.classList.toggle('hi', k === a); k.el.cr.classList.toggle('hi', k === a);
    }
    ball.skin.classList.toggle('hi', !a);
  }
  bag.add(pointer(stage, {
    move: (p) => {
      // on the lid's own plane, raised to the buttons' rest height; neither ever moves
      const [x, y] = unproj(C, p[0], p[1], H + BUP), d = Math.hypot(x - SX, y - SY) || 1, r = clamp(d * 0.4, 0, 13);
      lx.t = (x - SX) / d * r; ly.t = (y - SY) / d * r;
      const a = keys.find((k) => Math.hypot(k.x - x, k.y - y) < 8);
      press(a);
      read.textContent = a ? `button ${a.i + 1}` : 'stick';
      B.wake();
    },
    leave: () => { [lx.t, ly.t] = LEAN; press(null); read.textContent = 'rest'; B.wake(); },
  }));
  press(null);
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { wide = v; }, destroy: bag.dispose };
}

export default hairline({
  name: 'arcade',
  means: 'An arcade stick: it leans towards the pointer, and the button underneath goes down.',
  rules: [1, 3, 4, 9],
  range: [8, 15, 26],
  tour: [[110, 150], [225, 150], [262, 196], null],
  mount,
});
