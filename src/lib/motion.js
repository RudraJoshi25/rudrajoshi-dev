import { useSyncExternalStore } from "react";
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

export { gsap, ScrollTrigger };
