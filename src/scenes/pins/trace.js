/* 30-odd rows of pins seen side on. Left of the edge is raw trace, right of it a wave that settles into one level.
   `clean` runs 0 to 1 and slides that edge across. The numbers are drawn, not recorded. */
const n1 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const ease = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
export const trace = (get) => (bed) => {
  const w = bed.L.visW, D = bed.depth, clean = get(), edge = 1.16 - clean * 1.32, turns = bed.L.waves ?? 7.2;
  return (x, z, grain) => {
    const u = x / w + 0.5, row = Math.round(z / 0.866);
    const k = 1 - ease(edge - 0.1, edge + 0.08, u);
    const wave = 4.6 + 3.9 * Math.sin((u - 0.33) * 6.283 * turns) * (1 - ease(0.66, 0.74, u));
    const go = ease(0.7, 0.8, u) * 4.4;
    const burst = 0.45 + 0.55 * Math.sin(u * 31) * Math.sin(u * 13 + 1);
    const spike = 1 + 11.5 * Math.pow(n1(Math.floor(x), row), 2.2) * (0.4 + 0.6 * burst) + 4.5 * n1(Math.floor(x / 3), 3);
    return (wave + go) * (1 - k) + spike * k + (grain - 0.5) * 0.25 - 1.2 * Math.pow(Math.abs(z) / (D / 2), 4) * k;
  };
};
