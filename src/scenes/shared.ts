/* What the three project scenes have in common: fonts for text painted into textures, and a full GPU release. */
import type { Object3D, WebGLRenderer } from 'three';

const faces = new Map<string, Promise<unknown>>();
/* A font that fails to load must not stop the scene; the canvas falls back to the next family. */
export const loadFonts = (list: [family: string, url: string, weight: string][]) => Promise.all(list.map(([family, url, weight]) => {
  if (!faces.has(url)) { const f = new FontFace(family, `url(${url})`, { weight, display: 'swap' }); document.fonts.add(f); faces.set(url, f.load().catch(() => faces.delete(url))); }
  return faces.get(url);
}));

export function release(root: Object3D) {
  root.traverse((o: any) => {
    o.geometry?.dispose(); if (o.isLight || o.isInstancedMesh) o.dispose();
    for (const m of [o.material, o.customDepthMaterial].flat()) if (m) freeMaterial(m);
  });
}
export function freeMaterial(m: any) { for (const v of Object.values<any>(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
/* Dropping the context is what frees the slot: browsers allow about 16 per page. */
export function closeRenderer(r: WebGLRenderer) { r.setAnimationLoop(null); r.dispose(); r.forceContextLoss(); }

export { art as card } from '../cards';
/* `drawn` is called once there is something to look at: the first frame, or the picture that stands in for it. */
export type Options = { calm: boolean; drawn?: () => void };
export type Scene = { pause(): void; resume(): void; destroy(): void };
