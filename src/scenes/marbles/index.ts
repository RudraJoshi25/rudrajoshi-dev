import { hero } from './hero.js';
import display from './special-gothic-expanded-one-latin-400-normal.woff2?url';
import body from './special-gothic-latin-standard-normal.woff2?url';
import { card, loadFonts, type Options, type Scene } from '../shared';
import './marbles.css';

export default function mount(host: HTMLElement, { calm, drawn }: Options): Scene {
  const root = document.createElement('div'); root.className = 'mar';
  root.innerHTML = `<canvas role="img" aria-label="A marble machine that works like LLMRouter. Steel balls roll to a weighing wheel. Heavy ones, the hard questions, take the red spiral marked strong model. Light ones take the short yellow slide marked cheap model. Both end in the same tray."></canvas>
    <div class="mar-desk"><p class="mar-say" aria-live="polite"></p>
    <div class="mar-acts"><button type="button" class="mar-block"></button><button type="button" class="mar-pause" aria-pressed="false">Pause</button></div></div>`;
  host.append(root);
  const ready = () => { root.classList.add('mar-on'); drawn?.(); };   // until then the controls stay hidden
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const canvas = $<HTMLCanvasElement>('canvas'), say = $('.mar-say'), block = $('.mar-block'), pause = $('.mar-pause');
  let machine: ReturnType<typeof hero> | undefined, down = false, paused = false, held = false, dead = false;

  const tell = () => {
    block.textContent = down ? 'Bring it back' : 'Take the strong model down';
    pause.setAttribute('aria-pressed', String(paused));
    const what = down ? 'The strong model is down. Hard questions drop to the cheap one and arrive marked with a red band.' : 'Heavy balls scored 0.5 or higher, so they go to the strong model. Light ones go to the cheap one.';
    say.textContent = paused ? `Paused. ${what}` : what;
  };
  block.addEventListener('click', () => { down = !down; machine?.block(down); tell(); });
  pause.addEventListener('click', () => { paused = !paused; machine?.pause(paused); tell(); });
  pause.hidden = calm; tell();

  const flat = () => { // no WebGL: the same words beside a picture
    if (dead) return; machine?.dispose(); machine = undefined; pause.hidden = true;
    const img = new Image(); img.src = card('llmrouter'); img.alt = canvas.getAttribute('aria-label')!; img.className = 'mar-still'; canvas.replaceWith(img); ready();
  };
  loadFonts([['Special Gothic Expanded One', display, '400'], ['Special Gothic', body, '400 700']]).then(() => {
    if (dead) return;
    try { machine = hero(canvas, { calm }); } catch (e) { console.warn('No WebGL, showing the picture instead', e); flat(); return; }
    canvas.addEventListener('webglcontextlost', flat);
    if (paused) machine.pause(true); if (down) machine.block(true); if (held) machine.hold(true);
    ready();
  });

  return {
    pause() { held = true; machine?.hold(true); },
    resume() { held = false; machine?.hold(false); },
    destroy() { dead = true; machine?.dispose(); machine = undefined; root.remove(); },
  };
}
