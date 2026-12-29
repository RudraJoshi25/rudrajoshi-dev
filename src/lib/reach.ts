import { NERVE, SPARK, at, limb, soma } from './nerve';

type P = [number, number];
const ARMS = 11;
/** Two neurons, one in each lower corner, stretch towards whoever is there. They go for the field or link in use and fire. */
export function reach(cv: HTMLCanvasElement, box: HTMLElement, still: boolean) {
  const g = cv.getContext('2d')!; if (!g) return () => {};
  let W = 0, H = 0, raf = 0, last = 0, t = 0, seen = false, mouse = false, x = 0, y = 0, hold = 0, link: Element | null = null, held: Element | null = null;   // held: the field being typed in keeps them
  const to: P = [0, 0], arms = [0, 1].flatMap(s => Array.from({ length: ARMS }, (_, i) => {
    const r = (k: number) => { const v = Math.sin((i + 1) * 12.9898 * k + s * 78.233) * 43758.5453; return v - Math.floor(v); };
    return { s, a: -Math.PI * (.02 + .62 * i / (ARMS - 1)) + (r(1) - .5) * .16, len: .5 + .5 * r(2), pull: .45 + .55 * r(3), bend: (r(4) - .5) * .9, ph: r(5) * 6.28, gap: r(6) * 6.28, pulse: 9, next: 1 + r(7) * 6 };
  }));
  const size = () => { const d = Math.min(devicePixelRatio, 2); W = box.clientWidth; H = box.clientHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); if (!x) { to[0] = x = W / 2; to[1] = y = H * .5; } draw(); };
  function draw() {
    g.clearRect(0, 0, W, H); g.lineCap = 'round';
    const big = Math.min(W * .62, H * .95), body = Math.max(13, Math.min(26, W * .018)), homes: P[] = [[W * .055, H * .86], [W * .945, H * .86]];
    for (const m of arms) {
      const [hx, hy] = homes[m.s], dir = m.s ? Math.PI - m.a : m.a, sway = Math.sin(t * .5 + m.ph) * .07, a = dir + (m.s ? -sway : sway), L = big * (.35 + .4 * m.len);
      const rest: P = [hx + Math.cos(a) * L, hy + Math.sin(a) * L], far = Math.hypot(to[0] - hx, to[1] - hy);
      const w = m.pull * (.35 + .65 * hold) * Math.min(1, big * 1.25 / far), gap = 16 + 46 * (1 - hold) * m.len, tip: P = [rest[0] + (to[0] + Math.cos(m.gap) * (gap + (link ? Math.min(330, link.clientWidth * .5 + 14) : 0) * hold) - rest[0]) * w, rest[1] + (to[1] + Math.sin(m.gap) * (gap * .7 + (link ? 16 : 0)) - rest[1]) * w];
      const D = Math.hypot(tip[0] - hx, tip[1] - hy), b: P = [hx + Math.cos(a) * D * .4, hy + Math.sin(a) * D * .4], k = m.bend * D * .3, nx = -(tip[1] - hy) / D, ny = (tip[0] - hx) / D, c: P = [hx + (tip[0] - hx) * .7 + nx * k, hy + (tip[1] - hy) * .7 + ny * k];
      limb(g, [hx, hy], b, c, tip, body * .3, .9, .42, m.pulse, 26);
      for (const [q, side, l] of [[.42, 1, .2], [.6, -1, .17], [.76, 1, .13], [.9, -1, .09], [.985, 1, .06]]) {   // twigs
        const p = at([hx, hy], b, c, tip, q), p2 = at([hx, hy], b, c, tip, Math.min(1, q + .015)), an = Math.atan2(p2[1] - p[1] || .01, p2[0] - p[0]) + side * (.55 + .2 * Math.sin(m.ph + q * 9)) + sway, e = D * l * (.7 + .5 * m.len);
        limb(g, p, [p[0] + Math.cos(an) * e * .4, p[1] + Math.sin(an) * e * .4], [p[0] + Math.cos(an - side * .25) * e * .75, p[1] + Math.sin(an - side * .25) * e * .75], [p[0] + Math.cos(an + side * .1) * e, p[1] + Math.sin(an + side * .1) * e], 1.2, .5, .34, (m.pulse - q) * 3, 7);
      }
    }
    homes.forEach(([hx, hy], i) => { soma(g, hx, hy, body, i * 2 + 1, `rgb(${NERVE})`); soma(g, hx + 2, hy - 1, body * .36, i + 4, `rgb(${SPARK})`); });
  }
  const step = (now: number) => {
    raf = requestAnimationFrame(step); const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
    if (link) { const r = link.getBoundingClientRect(), b = box.getBoundingClientRect(); x = r.left + r.width / 2 - b.left; y = r.top + r.height / 2 - b.top; }
    else if (!mouse) { x = W * (.5 + .3 * Math.sin(t * .42)); y = H * (.5 + .16 * Math.sin(t * .67)); }
    const e = 1 - Math.exp(-dt * 4.5); to[0] += (x - to[0]) * e; to[1] += (y - to[1]) * e; hold += ((link ? 1 : mouse ? .75 : .45) - hold) * e;
    for (const m of arms) { m.pulse += dt * 1.15; if (t > m.next) { m.next = t + (link ? .9 + m.len : 3 + 6 * Math.random()); m.pulse = -.15; } }
    draw();
  };
  const run = () => { cancelAnimationFrame(raf); raf = 0; if (seen && !still && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(step); } };
  const aim = (el: Element | null) => { if (el === link) return; link = el; if (el) arms.forEach((m, i) => { m.next = t + i % ARMS * .035; }); };
  const move = (e: PointerEvent) => { const b = box.getBoundingClientRect(); mouse = e.pointerType === 'mouse'; x = e.clientX - b.left; y = e.clientY - b.top; aim((e.target as Element).closest('[data-reach]') ?? held); };
  const leave = () => { mouse = false; aim(held); }, focus = (e: FocusEvent) => { held = (e.target as Element).closest('input, textarea'); aim((e.target as Element).closest('[data-reach]')); }, blur = () => { held = null; aim(null); };
  const fire = () => arms.forEach((m, i) => { m.pulse = -.15 - i % ARMS * .06; m.next = t + 3 + i * .2; });
  const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }); ro.observe(box); io.observe(box);
  if (!still) { box.addEventListener('pointermove', move); box.addEventListener('pointerleave', leave); box.addEventListener('focusin', focus); box.addEventListener('focusout', blur); cv.addEventListener('fire', fire); }
  document.addEventListener('visibilitychange', run);
  return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); box.removeEventListener('pointermove', move); box.removeEventListener('pointerleave', leave); box.removeEventListener('focusin', focus); box.removeEventListener('focusout', blur); cv.removeEventListener('fire', fire); document.removeEventListener('visibilitychange', run); };
}
