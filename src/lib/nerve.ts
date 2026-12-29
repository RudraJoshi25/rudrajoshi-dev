/* Drawing for the pair of neurons on the last screen. */
export const NERVE = '198,187,169', SPARK = '229,176,106';
type P = [number, number];
export const at = (a: P, b: P, c: P, d: P, t: number): P => { const u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [k[0] * a[0] + k[1] * b[0] + k[2] * c[0] + k[3] * d[0], k[0] * a[1] + k[1] * b[1] + k[2] * c[1] + k[3] * d[1]]; };
/** A process that thins from w0 to w1. `pulse` (0..1, outside = none) is where along it the signal is. */
export function limb(g: CanvasRenderingContext2D, a: P, b: P, c: P, d: P, w0: number, w1: number, alpha: number, pulse = -1, steps = 16) {
  const ink = `rgb(${[198, 187, 169].map(v => Math.round(v * alpha)).join()})`; let p = a;   // solid, so the joints don't add up to beads
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, q = at(a, b, c, d, t), lit = pulse < -.2 || pulse > 1.2 ? 0 : Math.exp(-(((t - pulse) / .13) ** 2));
    g.lineWidth = (w0 + (w1 - w0) * Math.sqrt(t)) * (1 + lit * .9);
    g.strokeStyle = ink; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
    if (lit > .05) { g.strokeStyle = `rgba(${SPARK},${lit})`; g.stroke(); }
    p = q;
  }
}
/** A soma: a soft, uneven body. */
export function soma(g: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number, fill: string) {
  g.beginPath();
  for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, k = r * (1 + .13 * Math.sin(a * 3 + seed) + .08 * Math.sin(a * 5 + seed * 2.3)); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k); }
  g.fillStyle = fill; g.fill();
}
