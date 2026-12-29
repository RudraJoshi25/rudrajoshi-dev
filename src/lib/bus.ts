/* One small event channel between the 3D parts and the page. */
export type Events = { 'intro:done': void; 'head:scatter': void; 'fire': void; 'specs': boolean; 'project': string | null; 'quest': QuestId; 'ask': string; 'cover': boolean };
/* 'head:scatter' reports that the head flew apart; 'fire' asks it to. */
export type QuestId = 'specs' | 'head' | 'cards' | 'skills' | 'ask';
const bus = new EventTarget();
export const emit = <K extends keyof Events>(k: K, ...d: Events[K] extends void ? [] : [Events[K]]) => { bus.dispatchEvent(new CustomEvent(k, { detail: d[0] })); };
export const on = <K extends keyof Events>(k: K, f: (d: Events[K]) => void) => {
  const h = (e: Event) => f((e as CustomEvent).detail); bus.addEventListener(k, h); return () => bus.removeEventListener(k, h);
};
/* Motion: the device's reduced-motion setting decides, unless the visitor switches it on here (kept in localStorage, applied by boot.js). */
export const calm = () => typeof document !== 'undefined' && !document.documentElement.classList.contains('moves');
export const asksCalm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const setMotion = (on: boolean) => { try { if (on) localStorage.setItem('motion', 'on'); else localStorage.removeItem('motion'); } catch { return; } scrollTo(0, 0); location.reload(); };
