/** Guitar: an acoustic lying flat. The pick follows the pointer; a string it catches bends, slips off and rings. The slider is how long it rings. */
import { HL, hairline } from './kernel.js';
const { Cam, clamp, facing, fillet, fit, lerp, mk, open, pointer, poly, proj, prism, rrect, register, disposer, solid, put, seg, spring, stepS, unproj, reducedMotion } = HL;

const TOP = 14, NUT = 178, BRIDGE = 25, ZS = 19.5, U = (t) => (t - BRIDGE) / (NUT - BRIDGE);
const SIDE = [[0, 0], [3, 23], [14, 37], [30, 40.5], [46, 33], [59, 26], [70, 27], [82, 31], [94, 26], [100, 11]];
/** String i's resting place across the neck, at t along it. */
const across = (i, t) => (i - 2.5) * lerp(5.6, 2, clamp(U(t), 0, 1));

/** A closed curve through the points. */
function smooth(p, n = 6) {
  const m = p.length, out = [];
  for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) {
    const [a, b, c, d] = [p[(i + m - 1) % m], p[i], p[(i + 1) % m], p[(i + 2) % m]], t = k / n;
    out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
  }
  return out;
}

function mount({ stage, svg, read, pluck }, value) {
  const bag = disposer();
  let hold = value;
  // Higher than the usual camera, so there is room between the strings. Along the guitar is t, towards -y.
  const C = Cam(45, 0.66, 1.62);
  fit(C, [[-40, -28, 0], [40, -28, 0], [0, 0, 0], [-10, -210, TOP], [10, -210, TOP]], 200, 166);
  const Q = proj(C), P = (s, t, z) => Q(s, -t, z), front = facing(C);
  const g = mk('g', {}, svg);

  /** A slab of any outline, given as [s, t], from z0 to z1: far edges and foot bright, near top edge dim. */
  function slab(pts, z0, z1) {
    const area = pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0);
    let walls = '', sil = '', crease = '', was = null;
    const near = pts.map((p, i) => { const q = pts[(i + 1) % pts.length], o = Math.sign(area); return front({ nu: (q[1] - p[1]) * o, nv: (q[0] - p[0]) * o }); });
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length], a = P(...p, z0), b = P(...q, z0), c = P(...q, z1), d = P(...p, z1);
      was = near[(i + pts.length - 1) % pts.length];
      if (near[i] !== was) sil += seg(a, d);
      if (!near[i]) { sil += seg(d, c); return; }
      walls += poly((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0 ? [a, b, c, d] : [d, c, b, a]);
      sil += seg(a, b); crease += seg(d, c);
    });
    mk('path', { d: walls, class: 'fo' }, g); mk('path', { d: poly(pts.map((p) => P(...p, z1))), class: 'fo' }, g);
    mk('path', { d: crease, class: 'nf lo' }, g); mk('path', { d: sil, class: 'nf sil' }, g);
  }
  const box = (s0, t0, s1, t1, r, z0, z1) => slab(rrect(s0, t0, s1, t1, r).map((q) => [q.u, q.v]), z0, z1);
  const ring = (r, t, z) => poly(Array.from({ length: 48 }, (_, k) => P(r * Math.cos(k * Math.PI / 24), t + r * Math.sin(k * Math.PI / 24), z)));

  const peg = (i) => [i < 3 ? -1 : 1, 186 + (i < 3 ? 2 - i : i - 3) * 7.5];
  for (const i of [2, 1, 0]) { const [d, t] = peg(i); box(d * 17 - 3, t - 2.2, d * 17 + 3, t + 2.2, 2, 8, 12); mk('path', { d: seg(P(d * 14, t, 10), P(d * 8, t, 10)), class: 'nf sil' }, g); }
  slab(fillet([[-5.5, 177], [5.5, 177], [9, 184], [10.5, 208], [0, 205], [-10.5, 208], [-9, 184]], [0.5, 0.5, 5, 4, 5, 4, 5]), 7, 12);
  for (const i of [3, 4, 5]) { const [d, t] = peg(i); mk('path', { d: seg(P(d * 14, t, 10), P(d * 10, t, 10)), class: 'nf sil' }, g); box(d * 17 - 3, t - 2.2, d * 17 + 3, t + 2.2, 2, 8, 12); }
  box(-5.5, 94, 5.5, 180, 1, 6, TOP);
  slab(smooth([...SIDE, ...SIDE.slice(1).reverse().map(([t, s]) => [t, -s])]).map(([t, s]) => [s, t]), 0, TOP);
  mk('path', { d: ring(16.5, 52, TOP), class: 'nf lo' }, g); mk('path', { d: ring(13, 52, TOP), class: 'nf sil' }, g);
  slab([[-8, 68], [8, 68], [6, NUT], [-6, NUT]], TOP, 17);
  let frets = '';
  for (let n = 1; n < 16; n++) { const t = NUT - (NUT - BRIDGE) * (1 - 2 ** (-n / 12)), w = lerp(8, 6, (t - 68) / 110); frets += seg(P(-w, t, 17), P(w, t, 17)); }
  mk('path', { d: frets, class: 'nf lo' }, g); mk('path', { d: seg(P(-6, NUT, 18), P(6, NUT, 18)), class: 'nf sil' }, g);
  box(-21, 20, 21, 29, 3, TOP, 17.5);

  const strings = Array.from({ length: 6 }, (_, i) => {
    const [d, t] = peg(i);
    mk('path', { d: seg(P(across(i, NUT), NUT, 18), P(d * 5, t, 13)), class: 'nf' }, g);
    return { i, amp: 0, drawn: '', el: mk('path', { class: 'nf' }, g) };
  });
  const pick = solid(mk('g', {}, g)), sx = spring(9), st = spring(40);
  let held = -1, bend = 0, at = 40, prev = null, last = -1;

  function draw(now) {
    for (const s of strings) {
      const pts = held === s.i ? [BRIDGE, at, NUT].map((t) => P(across(s.i, t) + (t === at ? bend : 0), t, ZS))
        : Array.from({ length: s.amp ? 25 : 2 }, (_, k, u = k / (s.amp ? 24 : 1), t = lerp(BRIDGE, NUT, u)) => P(across(s.i, t) + s.amp * Math.sin(Math.PI * u) * Math.cos(now * 0.055 + s.i), t, ZS));
      const d = open(pts);
      if (d !== s.drawn) s.el.setAttribute('d', s.drawn = d);
    }
    const tri = fillet([[-7, 7], [7, 7], [0, -9]].map(([a, b]) => [sx.x + a, st.x + b]), [5, 5, 4], 8);
    const pts = tri.map(([u, v]) => ({ u, v: -v, nu: 0, nv: 1 }));
    put(pick, prism(Q, front, pts, null, 21, 22.6));
  }
  const B = register(stage, (dt, now) => {
    let m = stepS(sx, dt) | stepS(st, dt);
    for (const s of strings) if (s.amp) { s.amp *= Math.exp(-dt / hold); if (s.amp < 0.12 || reducedMotion()) s.amp = 0; m = 1; }
    draw(now);
    return !!m;
  });
  bag.add(B.unregister);

  function light(i) { last = i; strings.forEach((s) => s.el.classList.toggle('hi', s.i === i)); pick.sil.classList.toggle('hi', i < 0); }
  function release(i, force) { strings[i].amp = clamp(force, 1.6, 5); light(i); pluck?.(i); if (held === i) held = -1; }
  light(-1);
  bag.add(pointer(stage, {
    move: (p) => {
      const [s, y] = unproj(C, p[0], p[1], ZS), t = -y;
      sx.t = clamp(s, -44, 44); st.t = clamp(t, 4, 200);
      const on = t > BRIDGE + 4 && t < NUT - 4;
      if (held >= 0) {
        at = clamp(t, BRIDGE + 4, NUT - 4); bend = s - across(held, at);
        if (!on || Math.abs(bend) > 4.4) release(held, Math.abs(bend));
      } else if (on) {
        // strings the pointer jumped over ring as a strum; one it is close to is caught
        if (prev) for (const q of strings) { const a = across(q.i, t); if ((prev[0] - a) * (s - a) < 0 && Math.abs(s - a) > 2.2) release(q.i, 3); }
        const n = strings.find((q) => Math.abs(across(q.i, t) - s) < 1.3);
        if (n) { held = n.i; n.amp = 0; at = t; bend = s - across(n.i, t); light(n.i); }
      }
      prev = on ? [s, t] : null;
      read.textContent = last < 0 ? 'pick' : 'string ' + (6 - last);
      B.wake();
    },
    leave: () => { if (held >= 0) release(held, 3); prev = null; light(-1); sx.t = 9; st.t = 40; read.textContent = 'rest'; B.wake(); },
  }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { hold = v; }, destroy: bag.dispose };
}

export default hairline({
  name: 'guitar',
  means: 'A guitar lying flat: the pick follows the pointer, and each string it catches bends and rings.',
  rules: [1, 4, 6, 7],
  range: [0.2, 0.55, 1.2],
  tour: [[130, 196], [176, 232], [214, 150], [250, 158], null],
  mount,
});
