import guitar from './guitar.js';
import basketball from './basketball.js';
import drawing from './sketchbook.js';
import travel from './suitcase.js';
import growth from './wheel.js';
import games from './arcade.js';
import { HL } from './kernel.js';

type Stop = [number, number] | null;
type Declared = { means: string; range: number[]; tour: Stop[]; mount(o: { stage: HTMLElement; svg: SVGSVGElement; read: { textContent: string }; pluck?: (i: number) => void }, value: number): { destroy(): void } };
const figures = { guitar, basketball, drawing, travel, growth, games } as unknown as Record<string, Declared>;

/** Draws one figure into `stage`. `lap` plays its tour once, for hands that cannot hover. */
export function draw(id: string, stage: HTMLElement, o: { lap: boolean; read(s: string): void; pluck(i: number): void }) {
  const f = figures[id], svg: SVGSVGElement = HL.mk('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, stage);
  const handle = f.mount({ stage, svg, pluck: o.pluck, read: { set textContent(s: string) { o.read(s); }, get textContent() { return ''; } } }, f.range[1]);
  const walk = o.lap ? HL.tour(stage, f.tour, (i: number) => { if (i === f.tour.length - 1) walk.stop(); }) : null;
  return () => { walk?.stop(); handle.destroy(); svg.remove(); };
}
