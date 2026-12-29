import { PinBed } from './pinbed.js';
import { trace } from './trace.js';
import solway from './solway-800.woff2?url';
import golos from './golos-400.woff2?url';
import golosBold from './golos-600.woff2?url';
import { card, loadFonts, type Options, type Scene } from '../shared';
import './pins.css';

const STEPS = [
  ['Sense', 'Electrodes on the scalp and around the eyes pick up faint, messy voltage.'],
  ['Decode', 'Features drawn from that trace show what the person intends.'],
  ['Act', 'One intent becomes one command to the motors.'],
];

export default function mount(host: HTMLElement, { calm, drawn }: Options): Scene {
  const root = document.createElement('div'); root.className = 'pin';
  root.innerHTML = `<div class="pin-stage"><canvas role="img" aria-label="A strip of metal pins seen from the side. On the left, jagged noise stands for the brain and eye signal. It settles into a clean wave, then rises to one steady level on the right: one movement command for the wheelchair."></canvas></div>
    <div class="pin-say" aria-live="polite"><h3></h3><p></p></div>
    <div class="pin-ends"><p>Brain and eye signal</p><p>One movement command for the wheelchair</p></div>
    <div class="pin-desk"><label>Filter the noise <input type="range" min="0" max="100" value="55"></label><span>Illustration, not recorded EEG.</span></div>`;
  host.append(root);
  const ready = () => { root.classList.add('pin-on'); drawn?.(); };   // until then the controls stay hidden
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const canvas = $<HTMLCanvasElement>('canvas'), range = $<HTMLInputElement>('input');
  let bed: PinBed | undefined, dead = false, held = false, step = -1;
  const shape = trace(() => +range.value / 100);
  const tell = () => {
    const v = +range.value, i = v < 34 ? 0 : v < 80 ? 1 : 2;
    range.style.setProperty('--pin-v', `${v}%`); range.setAttribute('aria-valuetext', `${v}% filtered`);
    if (i !== step) { step = i; $('h3').textContent = STEPS[i][0]; $('.pin-say p').textContent = STEPS[i][1]; }
  };
  range.addEventListener('input', () => { tell(); bed?.setShape(shape, true); }); tell();

  const flat = () => { // no WebGL: the same words beside a picture
    if (dead) return; bed?.dispose(); bed = undefined;
    const img = new Image(); img.src = card('cognitive-chair'); img.alt = canvas.getAttribute('aria-label')!; img.className = 'pin-still'; $('.pin-stage').replaceChildren(img); ready();
  };
  loadFonts([['Pin Slab', solway, '800'], ['Pin Text', golos, '400'], ['Pin Text', golosBold, '600']]);
  try {
    bed = new PinBed(canvas, {
      still: calm, press: 7, tip: [0.04, -0.32], floor: 0.4, ao: 0.17, rail: 2.6, exposure: 1,
      layout: (w: number, h: number) => (w / h < 0.9 ? { visW: 50, fov: 16, elev: 30, depth: 30, anchor: 'front', ndc: -1 + 440 / h, seg: 12, waves: 5 } : { visW: 112, fov: 16, elev: 27, depth: 34, anchor: 'front', ndc: -1 + 390 / h, seg: 12 }),
    });
    bed.u.uSplit.value.set(2.5, 9); bed.setGel({ key: '#00c44f' }, true); bed.setShape(shape); bed.draw(); ready();
    canvas.addEventListener('webglcontextlost', flat);
    if (held) bed.paused = true;
  } catch (e) { console.warn('No WebGL, showing the picture instead', e); flat(); }

  return {
    pause() { held = true; if (bed) bed.paused = true; },
    resume() { held = false; if (bed) { bed.paused = false; bed.wake(); } },
    destroy() { dead = true; bed?.dispose(); bed = undefined; root.remove(); },
  };
}
