import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Stage, powder, matt, alu, room, contact, knob, mesh, sleeve, sheet, print, wrap, Spring } from './engine.js';
import { DRAWERS, CARDS, TITLES, STOCK, FILES } from './data.js';
import { freeMaterial } from '../shared';

const W = 1.72, H = 0.98, GAP = 0.027, COLS = 3, ROWS = 4, T = 0.075, D = 2.5, LEG = 0.46;
const IW = COLS * W + (COLS + 1) * GAP, IH = ROWS * H + (ROWS + 1) * GAP, OW = IW + 2 * T, OH = IH + 2 * T;
const CW = 1.5, CH = 0.9, FX = OW / 2 - 0.36, FZ = D / 2 - 0.32, FEET = [[-FX, -FZ], [FX, -FZ], [-FX, FZ], [FX, FZ]];
export const PAL = { wall: '#96cbea', floor: '#b9dff3', body: '#b12c02', gap: '#170403', lining: '#eef4f5', print: '#fffdf8', dark: '#06293a', shade: '#06304c' };

export function hero(canvas, P = PAL) {
  const stage = new Stage(canvas, {
    exposure: 1, wallTint: P.wall,
    env: { room: '#3d5566', boxes: [[-9, 6, 6, 7, 9, 5.5, '#fff8ee'], [-3, 10, 3, 12, 5, 2.6, '#eaf4ff'], [3.35, 1.6, 11, 0.85, 8, 6, '#fff8ea'], [4.4, 1.6, 11, 0.85, 8, 6, '#fff8ea'], [6.6, 1.2, 10, 0.85, 8, 5, '#fff8ea'], [5, -9, 11, 14, 8, 0.25, '#2b5f80'], [-5, 3, -10, 14, 9, 0.35, '#e8d9c8'], [0, -8, 0, 20, 20, 0.5, P.floor]],
      metal: { room: '#4d7fa3', boxes: [[-8, 6, 7, 5, 8, 7, '#fffaf0'], [-3, 11, 4, 10, 4, 3, '#eaf4ff'], [8, 5, 8, 2.4, 9, 4, '#f4faff'], [2, 1, 13, 6, 9, 0.12, '#0b2c40'], [0, 0, -7, 26, 26, 0.75, P.body], [0, -8, 4, 20, 14, 0.6, P.floor]] } },
    sun: { pos: [-10, 13.5, 15], size: 0.55, color: '#fff3df', intensity: 3, sky: '#f1f7ff', skyIntensity: 2.3, at: [0, 2.4, 0] },
  });
  const S = stage.scene, enamel = { env: stage.gloss, coat: 0.7, envI: 0.27 }, red = powder(P.body, { ...enamel, rep: [3, 1.8] }), shell = powder(P.body, { ...enamel, rep: [1.6, 1.6], coatRough: 0.22, coat: 0.45, spec: 0.35 }), black = matt(P.gap), line = powder(P.lining, { rough: 0.6, coat: 0.1 }), metal = alu(stage.env), turned = alu(stage.shine, true);

  // room
  S.add(room(P.wall, P.floor, -D - 1), contact(OW, D, FEET, P.shade), windowFrame(stage.sun.shadow.camera));

  // sleeve, partitions, legs
  const cab = new THREE.Group(); cab.position.y = LEG; S.add(cab);
  const cy = OH / 2;
  cab.add(mesh(sleeve(OW, OH, D, T, 0.17), shell, 0, cy, 0), mesh(new THREE.BoxGeometry(IW, IH, 0.04), black, 0, cy, -D + 0.05));
  for (let c = 1; c < COLS; c++) cab.add(mesh(new THREE.BoxGeometry(0.022, IH, D - 0.2), black, -IW / 2 + c * (W + GAP) + GAP / 2, cy, -D / 2 - 0.06));
  for (let r = 1; r < ROWS; r++) cab.add(mesh(new THREE.BoxGeometry(IW, 0.022, D - 0.2), black, 0, T + r * (H + GAP) + GAP / 2, -D / 2 - 0.06));
  // gaskets: what you see through a shadow gap is shadow
  for (let c = 0; c <= COLS; c++) cab.add(mesh(new THREE.BoxGeometry(GAP + 0.05, IH, 0.02), black, -IW / 2 + c * (W + GAP) + GAP / 2, cy, -0.115));
  for (let r = 0; r <= ROWS; r++) cab.add(mesh(new THREE.BoxGeometry(IW, GAP + 0.05, 0.02), black, 0, T + r * (H + GAP) + GAP / 2, -0.115));
  for (const x of [-1, 1]) for (const z of [-0.32, -D + 0.32]) {
    S.add(mesh(new THREE.CylinderGeometry(0.055, 0.055, LEG, 28), metal, x * (OW / 2 - 0.36), LEG / 2, z), mesh(new THREE.CylinderGeometry(0.095, 0.1, 0.035, 28), metal, x * (OW / 2 - 0.36), 0.018, z));
  }

  // drawers
  const gFront = new RoundedBoxGeometry(W, H, 0.1, 5, 0.019), gSide = new THREE.BoxGeometry(0.02, H * 0.74, D - 0.35), gBase = new THREE.BoxGeometry(W - 0.12, 0.02, D - 0.35), gBack = new THREE.BoxGeometry(W - 0.12, H * 0.74, 0.02);
  const gKnob = knob();
  const gCard = sheet(CW, CH, 0.045);
  const paper = Object.fromEntries(Object.entries(STOCK).map(([k, c]) => [k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })]));
  const drawers = DRAWERS.map((d, i) => {
    const g = new THREE.Group(), c = i % COLS, r = Math.floor(i / COLS);
    g.position.set(-IW / 2 + GAP + W / 2 + c * (W + GAP), T + GAP + H / 2 + (ROWS - 1 - r) * (H + GAP), 0); cab.add(g); g.rotation.set(Math.sin(i * 7.3) * 0.004, Math.sin(i * 4.1 + 1) * 0.005, 0); // no two drawers hang quite true
    const front = mesh(gFront, red, 0, 0, -0.045); front.userData.i = i;
    const z = -0.09 - (D - 0.35) / 2;
    g.add(front, mesh(gSide, line, -W / 2 + 0.06, -0.1, z), mesh(gSide, line, W / 2 - 0.06, -0.1, z), mesh(gBase, line, 0, -H * 0.47, z), mesh(gBack, line, 0, -0.1, -D + 0.28));
    g.add(mesh(gKnob, turned, W / 2 - 0.24, H / 2 - 0.24, 0));
    const tex = print(W, H, 300, (x, w, h) => {
      x.fillStyle = P.print; x.textBaseline = 'alphabetic';
      x.font = `720 ${h * 0.3}px Besley`; x.fillText(d.from + '–' + d.to, w * 0.07, h * 0.72);
      x.font = `600 ${h * 0.12}px "Public Sans"`; x.fillText(d.name, w * 0.074, h * 0.88);
    });
    const label = mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshPhysicalMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.34, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0, 0.0065, false); g.add(label);
    // one card per chunk, packed front to back
    const cards = [];
    for (let n = d.from; n <= d.to; n++) { const k = n - d.from, m = mesh(gCard, paper[TITLES[n - 1][0]], 0, -0.02, -0.24 - k * 0.15); m.rotation.x = -0.1; m.visible = false; g.add(m); cards.push(m); }
    return { g, front, cards, slide: new Spring(0, 60, 15.5), i };
  });

  // cards that have been asked for
  const raised = [];
  function raise(id, slot, info, idx) {
    const [stock, title] = TITLES[id - 1], c = info || {}, dr = drawers.findIndex((_, i) => id >= DRAWERS[i].from && id <= DRAWERS[i].to), d = drawers[dr];
    const up = raised.find(o => o.id === id); if (up) { up.rise.t = 1; up.slot = slot; return dr; }
    const tex = print(CW, CH, 430, (x, w, h) => {
      const m = w * 0.06; x.fillStyle = PAL.dark; x.textBaseline = 'alphabetic';
      x.font = `720 ${h * 0.2}px Besley`; x.textAlign = 'right'; x.fillText(id, w - m, h * 0.235); x.textAlign = 'left';
      x.font = `700 ${h * 0.1}px "Public Sans"`; const n = wrap(x, c.title || (title.length > 48 ? title.split(', ')[0] : title), m, h * 0.165, w * (id > 9 ? 0.6 : 0.7), h * 0.112, 3);
      x.font = `600 ${h * 0.084}px "Public Sans"`; if (c.text) wrap(x, c.text, m, h * Math.max(0.42, 0.19 + n * 0.115), w - 2 * m, h * 0.106, 5);
      x.fillRect(m, h * 0.865, w - 2 * m, 2); x.font = `600 ${h * 0.068}px "Public Sans"`; x.fillText(FILES[stock], m, h * 0.945);
    }, { bg: STOCK[stock] });
    const g = new THREE.Group(), face = mesh(gCard, [new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), paper[stock]]); g.add(face); d.g.add(g);
    const own = d.cards[id - DRAWERS[dr].from];
    const o = { g, own, d, id, home: own.position.clone(), rise: new Spring(0, 42, 12.5), slot, wait: 0.42 + idx * 0.14, face }; o.rise.t = 1; raised.push(o); return dr;
  }
  stage.movers.add(dt => {
    let mv = false;
    for (const d of drawers) if (d.slide.step(dt)) { mv = true; d.g.position.z = d.slide.v; for (const c of d.cards) { c.visible = d.slide.v > 0.25; c.position.y = -0.02 + 0.15 * Math.min(1, d.slide.v / 1.4); } }
    for (let i = raised.length; i--;) { const o = raised[i];
      if (o.wait > 0 && o.rise.t) { o.wait -= dt; mv = true; o.g.visible = false; if (o.wait > 0) continue; }
      if (o.rise.step(dt)) mv = true;
      const u = o.rise.v; o.g.visible = u > 0.01; o.own.visible = !o.g.visible && o.d.slide.v > 0.25;
      const s = 1 + u * (o.slot.s - 1), e = u * u * (3 - 2 * Math.min(1, u));
      o.g.position.set(o.home.x + o.slot.x * e, o.home.y + (H / 2 + CH * o.slot.s / 2 + o.slot.y) * u, o.home.z + (o.slot.z - o.home.z) * e); o.g.scale.setScalar(s); o.g.rotation.set(-0.1 + 0.06 * u, (o.slot.r || 0) * e, 0);
      if (!o.rise.t && u < 0.012) { o.d.g.remove(o.g); o.own.visible = o.d.slide.v > 0.25; freeMaterial(o.face.material[0]); raised.splice(i, 1); }
    }
    return mv;
  });

  let open = new Set(), hover = -1;
  const set = () => { drawers.forEach((d, i) => { d.slide.t = open.has(i) ? 1.5 : i === hover ? 0.2 : 0; }); stage.dirty(); };
  const api = {
    stage, drawers,
    show(cards, jump) { for (const o of raised) { o.rise.t = 0; o.wait = 0; } open = new Set();
      cards.forEach((c, k) => { open.add(raise(c.id, c.slot || { x: 0, y: 0.1, z: 0.1, s: 1.12 }, c.id in CARDS ? CARDS[c.id] : null, k)); });
      set(); if (jump) api.jump(); },
    close(jump) { for (const o of raised) { o.rise.t = 0; o.wait = 0; } open = new Set(); set(); if (jump) api.jump(); },
    jump() { for (const d of drawers) { d.slide.jump(); d.slide.s = 1e-9; } for (const o of raised) { o.wait = 0; o.rise.jump(); o.rise.s = 1e-9; } stage.fresh = true; stage.dirty(); },
    hover(i) { if (i !== hover) { hover = i; set(); } },
    /* u, v: 0 to 1 across the canvas */
    pick(u, v) { const m = new THREE.Vector2(u * 2 - 1, 1 - v * 2); ray.setFromCamera(m, stage.camera); const h = ray.intersectObjects(drawers.map(d => d.front))[0]; return h ? h.object.userData.i : -1; },
    dispose() { Object.values(paper).forEach(freeMaterial); stage.dispose(); },
    dims: { OW, OH, LEG, D },
  };
  const ray = new THREE.Raycaster(); return api;
}

/* what the sun comes through: a tall window, out of frame */
function windowFrame(sunCam) {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const bar = (w, h, x, y) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), m); b.position.set(x, y, 0); b.castShadow = true; b.frustumCulled = false; g.add(b);
    // it blocks the sun, never the sky
    b.onBeforeShadow = (r, o, c, sc) => b.geometry.setDrawRange(0, sc === sunCam ? Infinity : 0); };
  // an 7 x 9 opening with two mullions and a transom, walls around it
  bar(20, 9, 0, 10); bar(20, 9, 0, -9.2); bar(10, 12, -9.2, 0); bar(10, 12, 9.4, 0); bar(0.26, 12, -1.3, 0); bar(0.26, 12, 1.5, 0); bar(9, 0.26, 0, 2.1);
  const sun = new THREE.Vector3(-10, 11.1, 15); g.position.copy(sun.multiplyScalar(0.62)).add(new THREE.Vector3(0.5, 2.4, 0)); g.lookAt(0.5, 2.4, 0); return g;
}
