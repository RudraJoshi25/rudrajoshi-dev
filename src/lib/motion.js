import { useEffect, useSyncExternalStore } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/** True when the visitor asked the OS for less motion — every scroll
 *  choreography in the site checks this and falls back to static layout. */
export const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Deck mode (one section on stage, wheel-driven) needs room and a mouse or
   trackpad. Phones, tablets and anyone asking for less motion get native
   scrolling instead. */
const DECK_QUERY = "(min-width: 900px) and (pointer: fine)";
const RM_QUERY = "(prefers-reduced-motion: reduce)";

export const isDeckMode = () =>
  typeof window !== "undefined" &&
  window.matchMedia(DECK_QUERY).matches &&
  !reducedMotion();

/* matchMedia change events cover resize, orientation flips and the OS
   reduced-motion toggle. */
const subscribe = (onChange) => {
  const lists = [DECK_QUERY, RM_QUERY].map((q) => window.matchMedia(q));
  lists.forEach((l) => l.addEventListener("change", onChange));
  return () => lists.forEach((l) => l.removeEventListener("change", onChange));
};

/** Live deck/scroll mode. App keys the Deck on it, so a flip remounts the
 *  sections cleanly instead of leaving deck transforms on scroll-mode DOM. */
export const useDeckMode = () => useSyncExternalStore(subscribe, isDeckMode, () => false);

/** A section's entrance, played once: when the deck puts it on stage, or in
 *  scroll mode when its top passes 75% of the viewport. `build` returns a
 *  timeline of from-tweens; it is built paused at mount so the content starts
 *  hidden (no flash of visible-then-hidden). Pass null to skip a mode.
 *  Reduced motion skips it entirely — content just shows. */
export const useSectionReveal = (ref, id, build) => {
  const deckMode = useDeckMode();
  useEffect(() => {
    if (!build || reducedMotion()) return;
    let tl;
    const ctx = gsap.context(() => {
      tl = build(deckMode).pause();
    }, ref);
    const play = () => tl.play();

    const onActive = (e) => {
      if (e?.detail?.id === id) play();
    };
    window.addEventListener("pq:deck-active", onActive);

    let st = null;
    if (!deckMode) {
      st = ScrollTrigger.create({ trigger: ref.current, start: "top 75%", once: true, onEnter: play });
      /* Loaded or resized with the section already past its start. */
      if (st.scroll() >= st.start) play();
    }

    return () => {
      window.removeEventListener("pq:deck-active", onActive);
      st?.kill();
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckMode, id]);
};

export { gsap, ScrollTrigger };
