/* The opening is pure CSS (styles/name.css) so it runs before the script arrives. This reads and hurries its clock. */
export const HOLD = 1500, LEAVE = 1650;
const clock = () => document.querySelector('.veil')?.getAnimations()[0];
const now = () => { const c = clock(); return !c || c.playState === 'finished' ? Infinity : Number(c.currentTime ?? 0); };

/** Resolves when the opening reaches `ms`, or at once when none is playing. */
export const introAt = (ms: number, signal: AbortSignal) => new Promise<void>(done => {
  const tick = () => { if (signal.aborted) return; if (now() >= ms) done(); else requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});

/** Any scroll, press or key runs the rest of the hold in a blink, so the name still moves in one piece. */
export function skippable() {
  const kinds = ['pointerdown', 'wheel', 'touchmove', 'keydown', 'scroll'];
  const stop = () => kinds.forEach(k => removeEventListener(k, skip));
  const rate = (r: number) => document.querySelectorAll('.veil, .nm, .hero-say').forEach(el => el.getAnimations({ subtree: true }).forEach(a => a.updatePlaybackRate(r)));
  function skip() {
    stop(); const left = LEAVE - now();
    if (left > 160) { rate(left / 160); const settle = () => { if (now() >= LEAVE) rate(1); else requestAnimationFrame(settle); }; requestAnimationFrame(settle); }
  }
  kinds.forEach(k => addEventListener(k, skip, { passive: true }));
  return stop;
}
