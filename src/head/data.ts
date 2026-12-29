import full from './head.bin?url';
import small from './head-lite.bin?url';
import { BufferAttribute, BufferGeometry } from 'three';

/* Layout written by tools/head/pack.py; scripts/head-lite.py cuts the small one from the full one. */
export async function loadHead(few: boolean, signal: AbortSignal) {
  const r = await fetch(few ? small : full, { signal });
  if (!r.ok) throw new Error(`head.bin ${r.status}`);
  const buf = await r.arrayBuffer(), h = new Uint32Array(buf, 0, 8), f = new Float32Array(buf, 32, 20);
  const [n, lite, nBlink, nSmile, nv, nf] = h; let at = 112;
  const take = <T,>(C: new (b: ArrayBuffer, o: number, l: number) => T, len: number, bytes: number) => { const a = new C(buf, at, len); at += (len * bytes + 3) & ~3; return a; };
  const q = take(Uint16Array, n * 3, 2), parent = take(Uint16Array, n, 2), oct = take(Int8Array, n * 2, 1), tone = take(Uint8Array, n, 1), size = take(Uint8Array, n, 1), reg = take(Uint8Array, n, 1);
  const bs = take(Int8Array, nBlink * 3, 1), ss = take(Int8Array, nSmile * 3, 1);
  const oq = take(Uint16Array, nv * 3, 2), of = take(Uint16Array, nf * 3, 2), ob = take(Int8Array, nv * 3, 1), os = take(Int8Array, nv * 3, 1), ot = take(Uint8Array, nv, 1);
  const world = (a: Uint16Array) => Float32Array.from(a, (v, i) => f[i % 3] + v / 65535 * f[3 + i % 3]);
  const pos = world(q), blink = new Int8Array(n * 3), smile = new Int8Array(n * 3), info = new Uint8Array(n * 4), root = new Float32Array(n * 3), tree = new Float32Array(n * 2), links: number[] = [];
  let b = 0, s = 0, liteLinks = 0, seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    if (reg[i] & 16) { blink.set(bs.subarray(b, b + 3), i * 3); b += 3; }
    if (reg[i] & 32) { smile.set(ss.subarray(s, s + 3), i * 3); s += 3; }
    info.set([tone[i], size[i], reg[i] & 15, reg[i] & 64 ? 255 : 0], i * 4);
    const p = parent[i];
    if (p === 65535) { root.set(pos.subarray(i * 3, i * 3 + 3), i * 3); tree[i * 2 + 1] = rnd(); }
    else {
      root.copyWithin(i * 3, p * 3, p * 3 + 3); tree[i * 2 + 1] = tree[p * 2 + 1]; 
      tree[i * 2] = tree[p * 2] + Math.hypot(pos[i * 3] - pos[p * 3], pos[i * 3 + 1] - pos[p * 3 + 1], pos[i * 3 + 2] - pos[p * 3 + 2]);
      if ((reg[i] & 15) !== 5 && (reg[i] & 15) !== 9 || tree[i * 2] - tree[p * 2] < .2) links.push(p, i); // the pupil stays empty
    }
    if (i === lite - 1) liteLinks = links.length;
  }
  const attrs: [string, BufferAttribute][] = [['position', new BufferAttribute(pos, 3)], ['aOct', new BufferAttribute(oct, 2, true)], ['aInfo', new BufferAttribute(info, 4)], ['aBlink', new BufferAttribute(blink, 3, true)], ['aSmile', new BufferAttribute(smile, 3, true)], ['aRoot', new BufferAttribute(root, 3)], ['aTree', new BufferAttribute(tree, 2)]];
  const cells = new BufferGeometry(), axons = new BufferGeometry(), mask = new BufferGeometry();
  for (const [k, a] of attrs) { cells.setAttribute(k, a); axons.setAttribute(k, a); }
  axons.setIndex(new BufferAttribute(Uint16Array.from(links), 1));
  mask.setAttribute('position', new BufferAttribute(world(oq), 3)); mask.setAttribute('aBlink', new BufferAttribute(ob, 3, true)); mask.setAttribute('aSmile', new BufferAttribute(os, 3, true)); mask.setAttribute('aTone', new BufferAttribute(ot, 1, true)); mask.setIndex(new BufferAttribute(of, 1));
  return { cells, axons, mask, n, lite, links: links.length, liteLinks, eyes: [f.slice(6, 10), f.slice(10, 14)], blinkScale: f[14], smileScale: f[15], iris: [f.slice(16, 18), f.slice(18, 20)] };
}
