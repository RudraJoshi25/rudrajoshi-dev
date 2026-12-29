import { hero } from './hero.js';
import { QUESTIONS, TITLES, STOCK, CARDS, DRAWERS } from './data.js';
import besley from './besley-var.woff2?url';
import publicSans from './public-sans-var.woff2?url';
import { card, loadFonts, type Options, type Scene } from '../shared';
import './cabinet.css';

type Reply = { title: string; text?: string; cards: number[]; raise: number[]; note: string; shut: string };
const info = CARDS as Record<number, { title: string; text: string }>;
const slot = { x: 0, y: 0.16, z: -0.13, s: 1.25 };

export default function mount(host: HTMLElement, { calm, drawn }: Options): Scene {
  const root = document.createElement('div'); root.className = 'cab';
  root.innerHTML = `<canvas role="img" aria-label="A red steel cabinet of twelve drawers holding 58 numbered cards. The drawers an answer needs slide open and the cards it cites rise out of them."></canvas>
    <div class="cab-ask"><p class="cab-lead">Pick a sample question and see which cards the answer uses.</p>
      <div class="cab-qs" role="group" aria-label="Sample questions">${QUESTIONS.map(k => `<button type="button">${k.q}</button>`).join('')}</div>
      <label class="cab-pick"><span>Or open a drawer</span><select><option value="">Choose one</option>${DRAWERS.map((d, i) => `<option value="${i}">${d.from} to ${d.to}: ${d.name}</option>`).join('')}</select></label></div>
    <section class="cab-reply" tabindex="-1" hidden><h3></h3><p class="cab-text"></p><ul></ul><p class="cab-note"></p><button type="button" class="cab-shut"></button></section>`;
  host.append(root);
  const ready = () => { root.classList.add('cab-on'); drawn?.(); };   // until then the controls stay hidden
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const canvas = $<HTMLCanvasElement>('canvas'), ask = $('.cab-ask'), reply = $('.cab-reply'), shut = $('.cab-shut'), select = $<HTMLSelectElement>('select');
  let cab: ReturnType<typeof hero> | undefined, now: Reply | null = null, openDrawer = -1, from: HTMLElement | null = null, dead = false, held = false;

  function show(r: Reply | null, drawer = -1) {
    now = r; openDrawer = drawer; ask.hidden = !!r; reply.hidden = !r; root.classList.toggle('cab-open', !!r);
    if (r) {
      reply.setAttribute('aria-label', r.title); $('h3').textContent = r.title; $('.cab-note').textContent = r.note; shut.textContent = r.shut;
      const text = $('.cab-text'); text.textContent = r.text ?? ''; text.hidden = !r.text;
      const list = $('ul'); list.setAttribute('aria-label', r.text ? 'Cards cited' : 'Cards in this drawer');
      list.replaceChildren(...r.cards.map(n => {
        const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = String(n); s.textContent = r.text ? info[n].title : TITLES[n - 1][1];
        li.style.setProperty('--cab-stock', STOCK[TITLES[n - 1][0] as keyof typeof STOCK]); li.append(b, s); return li;
      }));
      reply.scrollTop = 0; reply.focus({ preventScroll: true });
    }
    if (!cab) return;
    if (r) cab.show(r.raise.map(id => ({ id, slot })), calm); else cab.close(calm);
    frame(calm);
  }
  const answer = (i: number) => { const k = QUESTIONS[i]; show({ title: k.q, text: k.a, cards: k.cards, raise: k.cards, note: 'Sample answer, written from my own documents.', shut: 'Close the drawers' }); };
  function drawer(i: number) {
    const d = DRAWERS[i], cards = Array.from({ length: d.to - d.from + 1 }, (_, n) => d.from + n);
    show({ title: d.name, cards, raise: [cards.find(n => n in info) ?? d.from], note: 'Each card is one passage from my own documents.', shut: 'Close the drawer' }, i);
  }
  function close() { show(null); select.value = ''; (from ?? ask.querySelector('button')!).focus({ preventScroll: true }); from = null; }

  /* composition in pixels: wide keeps the text on the bare wall, tall stacks text and cabinet */
  function frame(jump: boolean) {
    const { stage, dims } = cab!, { w, h } = stage as { w: number; h: number }; if (!w) return;
    const mid = dims.LEG + dims.OH / 2, tall = w <= 760 || w / h <= 0.9;
    if (tall && !now) {
      const top = ask.offsetHeight, room = h - top, ppu = Math.min(w / 6.35, room / 5.2);
      stage.look({ anchor: [0, 0, 0], at: [w * 0.515, h - Math.max(26, (room - ppu * 4.75) / 2)], ppu, yaw: -0.3, eye: 5.2 }, jump);
    } else if (tall) {
      const i = DRAWERS.findIndex(d => now!.raise[0] <= d.to), x = (i % 3 - 1) * 1.75, y = 4.2 - Math.floor(i / 3) * 1.01, top = h - reply.offsetHeight;
      stage.look({ anchor: [x, y + 0.45, 0.6], at: [w / 2, top * 0.56], ppu: Math.min(w / 2.35, top / 2.55), yaw: -0.14, eye: 1.1 }, jump);
    } else {
      const box = Math.min(w, 1680), s = Math.min(box / 1440, h / 860);
      stage.look(now ? { anchor: [0, mid, 0], at: [w / 2 + box * 0.19, h * 0.565], ppu: 133 * s, yaw: -0.25, eye: 3.5 }
        : { anchor: [0, mid, 0], at: [w / 2 + box * (w < 1000 ? 0.225 : 0.205), h * 0.52], ppu: 138 * s, yaw: -0.42, eye: 3.1 }, jump);
    }
  }

  ask.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { from = b; answer(i); }));
  select.addEventListener('change', () => { if (select.value) { from = select; drawer(+select.value); } });
  shut.addEventListener('click', close);
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && now) { e.preventDefault(); e.stopPropagation(); close(); } });

  const flat = () => { // no WebGL: the same words beside a picture
    if (dead) return; cab?.dispose(); cab = undefined; const img = new Image(); img.src = card('personaquery'); img.alt = canvas.getAttribute('aria-label')!; img.className = 'cab-still'; canvas.replaceWith(img); ready();
  };
  loadFonts([['Besley', besley, '400 900'], ['Public Sans', publicSans, '100 900']]).then(() => {
    if (dead) return;
    try { cab = hero(canvas); } catch (e) { console.warn('No WebGL, showing the picture instead', e); flat(); return; }
    const c = cab, at = (e: MouseEvent) => { const r = canvas.getBoundingClientRect(); return c.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
    c.stage.paused = held; c.stage.onresize = () => frame(true); c.stage.resize();
    if (now) show(now, openDrawer);
    ready();
    canvas.addEventListener('webglcontextlost', flat);
    canvas.addEventListener('pointermove', e => { if (e.pointerType === 'touch' || held) return; const i = at(e); canvas.style.cursor = i < 0 ? '' : 'pointer'; c.hover(i); });
    canvas.addEventListener('pointerleave', () => c.hover(-1));
    canvas.addEventListener('click', e => { const i = at(e); if (i < 0) return; if (i === openDrawer) close(); else drawer(i); });
  });

  return {
    pause() { held = true; if (cab) cab.stage.paused = true; },
    resume() { held = false; if (cab) { cab.stage.paused = false; cab.stage.kick(); } },
    destroy() { dead = true; cab?.dispose(); cab = undefined; root.remove(); },
  };
}
