/* Drawing helpers for nerve fibres: Bézier samples, tapered limbs, a repeatable random. No DOM. */
export type P = [number, number];
const r1 = (n: number) => Math.round(n * 10) / 10;
export const seeded = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const bez = (a: P, b: P, c: P, d: P, n = 16): P[] => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [k[0] * a[0] + k[1] * b[0] + k[2] * c[0] + k[3] * d[0], k[0] * a[1] + k[1] * b[1] + k[2] * c[1] + k[3] * d[1]];
});
export const line = (p: P[]) => 'M' + p.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L');
export const normal = (p: P[], i: number): P => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
/** Closed outline around a centre line; `half` gives the half-width at 0 to 1. */
export const limb = (p: P[], half: (t: number) => number) => {
  const side = (s: number) => p.map(([x, y], i): P => { const n = normal(p, i), w = half(i / (p.length - 1)) * s; return [x + n[0] * w, y + n[1] * w]; });
  return line([...side(1), ...side(-1).reverse()]) + 'Z';
};
/** A slightly uneven closed cell body, wound the same way as a limb so overlaps stay solid. */
export const blob = (x: number, y: number, r: number, rand: () => number, n = 9) => {
  const q = Array.from({ length: n }, (_, i): P => { const a = (-i / n) * Math.PI * 2, k = r * (0.82 + rand() * 0.36); return [x + Math.cos(a) * k, y + Math.sin(a) * k]; });
  const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = mid(q[n - 1], q[0]);
  return `M${r1(s[0])} ${r1(s[1])}` + q.map((c, i) => { const m = mid(c, q[(i + 1) % n]); return `Q${r1(c[0])} ${r1(c[1])} ${r1(m[0])} ${r1(m[1])}`; }).join('') + 'Z';
};
