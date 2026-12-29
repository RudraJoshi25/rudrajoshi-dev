/** Wheel: a pot being thrown. The pointer's height picks a ring of clay and its distance from the middle sets how wide it is; the clay keeps the shape while the hand stays. The slider is how much of the wall one touch moves. */
import { HL, hairline } from './kernel.js';
const { Cam, circ, clamp, facing, fit, hull, mk, open, pointer, poly, proj, prism, put, register, disposer, flatDot, place, run, solid, spring, stepS } = HL;

const N = 19, STEP = 4.4, Z0 = 8, RW = 54;
const REST = [19, 20.5, 23, 25.8, 28.2, 30, 30.8, 30.4, 28.6, 25.6, 22, 18.6, 15.8, 14, 13.2, 13.4, 14.8, 17, 19.6];

function mount({ stage, svg, read }, value) {
  const bag = disposer(), C = Cam(45, 0.5, 1.95);
  let wide = value;
  fit(C, [[-38, 38, -26], [38, -38, -26], [38, 38, -26], [0, 0, Z0 + N * STEP + 4]], 200, 164);
  const P = proj(C), front = facing(C), g = mk('g', {}, svg), unit = circ(1, 64);
  const ring = (r, z, keep) => (keep ? run(unit, keep) : unit).map((q) => P(q.u * r, q.v * r, z));
  const disc = (r, z0, z1, b) => { const s = solid(g), c = circ(r, 72); put(s, prism(P, front, c, circ(r - b, 72), z0, z1)); return s; };
  disc(30, -30, -25, 1.6); disc(11, -25, -3, 1); disc(RW, -3, 3, 1.8); disc(32, 3, Z0, 1.4);
  const dots = Array.from({ length: 12 }, (_, k) => flatDot(g, C, k % 3 ? 0.8 : 1.5, k % 3 ? 'dot off' : 'dot m'));

  const sp = REST.map((r) => spring(r, { eps: 0.03 })), z = (i) => Z0 + i * STEP;
  const bands = sp.map(() => ({ clay: mk('path', { class: 'fo' }, g), line: mk('path', { class: 'nf lo' }, g), side: mk('path', { class: 'nf sil' }, g) }));
  const mouth = mk('path', { class: 'nf' }, g), lip = mk('path', { class: 'nf sil hi' }, g);
  const rate = spring(0);
  let turn = 0.4, act = -1;

  function draw() {
    bands.forEach((b, i) => {
      const r = sp[i].x, up = sp[Math.min(N - 1, i + 1)].x, top = z(Math.min(N - 1, i + 1)), low = ring(r, z(i));
      b.clay.setAttribute('d', poly(hull(low.concat(ring(up, top)))));
      b.line.setAttribute('d', open(ring(r, z(i), front)));
      const c = P(0, 0, z(i)), d = P(0, 0, top), e = r * C.S, f = up * C.S;
      b.side.setAttribute('d', `M${c[0] - e} ${c[1]}L${d[0] - f} ${d[1]}M${c[0] + e} ${c[1]}L${d[0] + f} ${d[1]}` + (i ? '' : open(ring(r, z(0), front))));
    });
    const r = sp[N - 1].x;
    lip.setAttribute('d', poly(ring(r, z(N - 1)))); mouth.setAttribute('d', poly(ring(Math.max(4, r - 3), z(N - 1) - 0.4)) + open(ring(Math.max(3, r - 5.5), z(N - 1) - 4, (q) => !front(q))));
    dots.forEach((el, k) => { const a = turn + k * Math.PI / 6; place(el, P(43 * Math.cos(a), 43 * Math.sin(a), 3)); });
  }
  const B = register(stage, (dt) => {
    let m = stepS(rate, dt);
    turn -= rate.x * dt * 5;
    for (const s of sp) if (stepS(s, dt)) m = true;
    draw();
    return m || rate.t > 0;
  });
  bag.add(B.unregister);
  function light(i) {
    if (i === act) return;
    act = i;
    bands.forEach((b, k) => { b.line.classList.toggle('hi', k === i); b.line.classList.toggle('lo', k !== i); });
    lip.classList.toggle('hi', i < 0 || i === N - 1);
  }
  const axis = P(0, 0, 0)[0], base = P(0, 0, Z0)[1], rise = base - P(0, 0, Z0 + STEP)[1];
  bag.add(pointer(stage, {
    move: (p) => {
      const i = Math.round((base - p[1]) / rise), off = Math.abs(p[0] - axis) / C.S;
      rate.t = 1;
      if (i < 0 || i >= N || off > 50) { light(-1); read.textContent = 'wheel'; B.wake(); return; }
      const want = clamp(off, 9, 42);
      sp.forEach((s, k) => { s.t += (want - s.t) * 0.34 * Math.exp(-((k - i) ** 2) / (2 * wide * wide)); });
      light(i); read.textContent = `ring ${i + 1}`;
      B.wake();
    },
    leave: () => { rate.t = 0; sp.forEach((s, k) => { s.t = REST[k]; }); light(-1); read.textContent = 'rest'; B.wake(); },
  }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { wide = v; }, destroy: bag.dispose };
}

export default hairline({
  name: 'wheel',
  means: 'A pot on a wheel, never quite finished: the pointer presses the wall in or draws it out.',
  rules: [1, 3, 5, 8],
  range: [1.2, 2.4, 4],
  tour: [[262, 170], [232, 120], [252, 80], null],
  mount,
});
