// The router machine: entry track, weighing rotor, strong helix, cheap slide, fallback tube, one arrivals tray.
import * as THREE from 'three';
import { release, freeMaterial, closeRenderer } from '../shared';
import { V, PAL, makeRenderer, plaster, lacquer, steel, acrylic, studio, dense, track, slab, extrude, rod, roll, sample, shiftCam, chromeFrom, contactShade, cavern, rails, spun, damp, ease } from './kit.js';

const HEAVY = .36, LIGHT = .25, Z = 1.0;

function layout(tall) {
  const C = tall ? V(2.6, .05, Z) : V(1.95, 1.95, Z);
  const cx = tall ? 6.05 : 5.42, turns = 2, RH = 1.05;
  const y0 = C.y + .28, y1 = tall ? -4.0 : -2.3;
  const entry = [V(-12, C.y + 1.72, Z), V(-6, C.y + 1.12, Z), V(-2, C.y + .74, Z), V(0, C.y + .56, Z), V(C.x - 1.17, C.y + .44, Z)];
  const lead = [V(C.x + 1.14, y0, Z), V(C.x + 1.7, y0 - .1, Z), V(C.x + 2.3, y0 - .19, Z), V(cx - .6, y0 - .28, Z)];
  const hel = [], A = (2 * turns + 1) * Math.PI, n = 24 * turns;
  for (let i = 0; i <= n; i++) { const f = A * i / n; hel.push(V(cx + RH * Math.sin(f), y0 - .38 + (y1 - y0 + .38) * i / n, Z + RH - RH * Math.cos(f))); }
  const mx = tall ? 3.25 : 2.6, my = y1 - .36;
  const out = [V(cx - 1, y1 - .13, Z + 1.95), V(cx - 2, y1 - .24, Z + .9), V(mx, my, Z)];
  const tray = [V(mx - .02, my, Z), V(mx - 3, my - .16, Z), V(mx - 7, my - .37, Z), V(mx - 14, my - .74, Z)];
  const ty = (x) => my - (mx - x) * .053;
  const X = C.x;
  const slide = tall
    ? [V(X + 2.4, C.y - 1.42, Z), V(X + 1.7, C.y - 1.5, Z), V(X + .85, C.y - 1.63, Z), V(X, C.y - 1.92, Z), V(X - .66, C.y - 2.55, Z), V(X - 1.05, C.y - 3.4, Z), V(X - 1.4, ty(X - 1.4) + .98, Z), V(X - 1.9, ty(X - 1.9) + .7, Z)]
    : [V(X + 2.4, C.y - 1.42, Z), V(X + 1.7, C.y - 1.5, Z), V(X + .85, C.y - 1.63, Z), V(X, C.y - 1.92, Z), V(X - .72, C.y - 2.55, Z), V(X - 1.22, C.y - 3.35, Z), V(X - 1.75, ty(X - 1.75) + .98, Z), V(X - 2.4, ty(X - 2.4) + .72, Z)];
  return { C, cx, RH, y0, y1, entry, lead, hel, out, tray, slide, trapX: C.x + 1.61, queueX: tall ? .3 : -2.6, floorY: tall ? -5.35 : -3.72, tall };
}

/* `order` is the loop of prompts and `crop` a fixed picture edge; the card art sets both */
export function hero(canvas, { calm, order = ['heavy', 'light', 'heavy', 'heavy', 'light', 'light'], crop = null }) {
  const renderer = makeRenderer(canvas);
  const eye = V(-3.4, 8, 30); const par = { x: 0, y: 0 };
  let geoB, band, L, scene, baked = [], M, cam = new THREE.PerspectiveCamera(), win, parts, routes, balls = [], blocked = false, shape = '', key;

  function clear() {
    if (!scene) return; release(scene); [...Object.values(M), parts.ballMat, parts.bandMat].forEach(freeMaterial);
    for (const t of baked) t.dispose(); baked = []; scene = null;
  }
  function build(tall, lo) {
    clear(); L = layout(tall); scene = new THREE.Scene(); balls = [];
    const st = studio(renderer, PAL.rose, PAL.rose); baked.push(st.rt); scene.environment = st.rt.texture; scene.background = new THREE.Color(PAL.rose);
    const { C } = L; M = {
      wall: plaster(PAL.rose), panel: plaster(PAL.cobalt), floor: plaster(PAL.wine),
      entry: lacquer(PAL.green), strong: lacquer(PAL.red), cheap: lacquer(PAL.yellow), col: plaster(PAL.shell, { roughness: .6 }),
      disc: lacquer(PAL.wine), steel: steel(), brush: steel({ roughness: .38 }), spun: steel({ roughness: .5, map: spun() }), stop: lacquer(PAL.shell),
    };
    const add = (...m) => { m.forEach((x) => scene.add(x)); return m[0]; };
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 50), M.wall); wall.receiveShadow = true; add(wall);
    const px = C.x, ph = tall ? C.y + 2.15 - L.floorY : 40;
    const panel = slab(20, ph, .38, M.panel, .05, .02); panel.position.set(px + 10, L.floorY + ph / 2, 0); add(panel);
    const floor = slab(60, 8, 5.2, M.floor, .06, .02); floor.position.set(0, L.floorY - 4, 0); add(floor);

    const E = dense(L.entry), S = dense([...L.lead, ...L.hel, ...L.out]), T = dense(L.tray), K = dense(L.slide);
    const gapA = L.trapX - .47, gapB = L.trapX + .47;
    const iA = S.findIndex((p) => p.x > gapA), iB = S.findIndex((p) => p.x > gapB);
    add(track(E, M.entry, lo), track(S.slice(iB), M.strong, lo), track(T, M.entry, lo), track(K, M.cheap, lo));
    for (const p of [E, S.slice(iB), T, K]) add(...rails(p, M.steel, lo));

    /* column that carries the helix */
    const col = new THREE.Mesh(new THREE.CylinderGeometry(.52, .52, 1, 64), M.col); const ch = L.y0 + .55 - L.floorY;
    col.scale.y = ch; col.position.set(L.cx, L.floorY + ch / 2, Z + L.RH); col.castShadow = col.receiveShadow = true; add(col);
    const capR = new THREE.Mesh(new THREE.SphereGeometry(.52, 48, 24, 0, 7, 0, Math.PI / 2), M.col); capR.position.set(L.cx, L.floorY + ch, Z + L.RH); capR.castShadow = true; add(capR);

    /* steel standoffs from wall to track */
    const pin = (x, y, back = 0) => { add(rod(V(x, y - .06, back), V(x, y - .06, Z), .062, M.steel)); const r = rod(V(x, y - .06, back), V(x, y - .06, back + .07), .17, M.brush, 40); add(r); };
    for (const x of tall ? [.4] : [-6.4, -3.4, -.4]) { const p = E.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a); pin(x, p.y); }
    for (const x of tall ? [1.4] : [-6.9, -4.4, -1.9]) { const p = T.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a); pin(x, p.y); }
    for (const p of [K[Math.round(K.length * .08)], K[Math.round(K.length * .5)]]) pin(p.x, p.y, p.x > px ? .38 : 0);

    /* weighing rotor */
    const rot = new THREE.Group(); rot.position.copy(C); const R = 1.08, pr = .42, d = .95;
    const xi = (d * d + R * R - pr * pr) / (2 * d), yi = Math.sqrt(R * R - xi * xi), a = Math.atan2(yi, xi), b = Math.atan2(yi, xi - d);
    const sh = new THREE.Shape(); sh.absarc(0, 0, R - .05, a, 2 * Math.PI - a, false); sh.absarc(d, 0, pr + .05, -b, b, true); sh.closePath();
    const disc = extrude(sh, .86, M.disc, .05, 64); disc.position.z = -.43; rot.add(disc);
    const face = rod(V(0, 0, .43), V(0, 0, .49), .5, [M.steel, M.spun, M.spun], 64), hub = rod(V(0, 0, .45), V(0, 0, .62), .2, [M.steel, M.spun, M.spun], 48);
    rot.add(face, hub);
    for (let i = 0; i < 6; i++) { const f = i * Math.PI / 3 + .5; rot.add(rod(V(.36 * Math.cos(f), .36 * Math.sin(f), .48), V(.36 * Math.cos(f), .36 * Math.sin(f), .53), .045, M.steel, 16)); }
    const cw = rod(V(-.78, 0, .42), V(-.78, 0, .5), .14, [M.steel, M.spun, M.spun], 40); rot.add(cw);
    add(rot, rod(V(C.x, C.y, 0), V(C.x, C.y, Z), .16, M.steel));
    /* machined guard keeps a light ball in the pocket on its way down */
    const gs = new THREE.Shape(), g0 = Math.PI * 1.06, g1 = Math.PI * 1.36; gs.absarc(0, 0, 1.31, g0, g1, false); gs.absarc(0, 0, 1.24, g1, g0, true);
    const guard = extrude(gs, .8, M.steel, .015, 48); guard.position.set(C.x, C.y, Z - .4); add(guard);

    /* trapdoor, stop and fallback tube */
    const gy = S[iA].y - .02;
    const drawer = new THREE.Group(); drawer.add(track(S.slice(Math.max(0, iA - 1), iB - 1), M.strong, lo), ...rails(S.slice(Math.max(0, iA - 1), iB - 1), M.steel, lo)); add(drawer);
    const stop = new THREE.Group(); const pad = slab(.2, 1.05, .98, M.stop, .05, .04); pad.position.z = -.49; stop.add(pad, rod(V(0, .5, 0), V(0, tall ? .75 : 6, 0), .055, M.steel));
    stop.position.set(gapB + .08, gy + .52, Z); add(stop);
    const brk = rod(V(gapB + .08, gy + (tall ? 1.2 : 2.05), .38), V(gapB + .08, gy + (tall ? 1.2 : 2.05), Z + .2), .13, [M.steel, M.spun, M.spun], 32); add(brk);
    const kAt = K.reduce((p, q) => Math.abs(q.x - L.trapX) < Math.abs(p.x - L.trapX) ? q : p);
    const tTop = gy - .3, tBot = kAt.y + .62;
    const pts = [[.44, 0], [.44, 1], [.5, 1], [.5, 0], [.44, 0]].map(([x, y]) => new THREE.Vector2(x, y * (tTop - tBot)));
    const tube = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), acrylic(PAL.shell, { opacity: .24, envMapIntensity: 1.8 })); tube.position.set(L.trapX, tBot, Z); add(tube);
    for (const y of [tTop - .07, tBot + .07]) { const c = new THREE.Mesh(new THREE.TorusGeometry(.5, .06, 16, 64), M.steel); c.rotation.x = Math.PI / 2; c.position.set(L.trapX, y, Z); c.castShadow = true; add(c); }

    /* light */
    key = new THREE.DirectionalLight('#fff3e4', 2.9); key.position.set(-7, 13, 15); key.target.position.set(1, 0, 0); key.castShadow = true;
    const sc = key.shadow.camera; sc.left = -11; sc.right = 11; sc.top = 11; sc.bottom = -11; sc.near = 1; sc.far = 45; key.shadow.mapSize.setScalar(lo ? 1024 : 2048); key.shadow.radius = 5; key.shadow.bias = -.0012; key.shadow.normalBias = .045;
    const fill = new THREE.DirectionalLight('#dfe8ff', .5); fill.position.set(12, 4, 14);
    add(key, key.target, fill);

    /* wall lettering, painted so shadows fall over it */
    const word = (txt, x, y, h, col, z, align = 'left') => {
      const c = document.createElement('canvas'), g = c.getContext('2d'), f = `400 120px "Special Gothic Expanded One"`; g.font = f;
      const lines = txt.split('\n'), w = Math.max(...lines.map((t) => g.measureText(t).width)) + 20; c.width = w; c.height = 135 * lines.length + 20; g.font = f; g.fillStyle = '#fff'; g.textAlign = align; g.textBaseline = 'top';
      lines.forEach((t, i) => g.fillText(t, align === 'right' ? w - 10 : 10, 10 + i * 135));
      const t = new THREE.CanvasTexture(c); t.anisotropy = 8; const k = h / 135;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w * k, c.height * k), new THREE.MeshStandardMaterial({ color: col, alphaMap: t, transparent: true, roughness: .8, depthWrite: false }));
      m.position.set(x + (align === 'right' ? -1 : 1) * w * k / 2, y - c.height * k / 2, z); m.receiveShadow = true; add(m); return m;
    };
    parts = { rot, drawer, stop, stopY: stop.position.y, M, C };
    parts.words = [
      word('Strong\nmodel', C.x + .6, C.y - 2.95, tall ? .38 : .32, PAL.shell, .39),
      word('Cheap\nmodel', tall ? -.72 : -.42, C.y - (tall ? 2.0 : 2.7), tall ? .38 : .32, PAL.wine, .012),
    ];

    routes = makeRoutes(E, S, K, T, C, kAt);
    const chromeEnvAt = V(1.5, .4, 5);
    const shade = contactShade(renderer, scene, { l: -10, r: 10, t: 8, b: -9 }, [wall, panel, floor, key, ...parts.words], .4, .42); scene.add(shade); baked.push(shade.userData.rt);
    const env2 = (() => { const cave = new THREE.Mesh(cavern(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); st.scene.children[0].visible = false; st.scene.add(cave); const g = st.scene; g.position.set(0, 0, 0); scene.add(g); const back = g.children.filter((m) => m.position.z < -10 || m.position.y < -10); back.forEach((m) => m.visible = false); const e = chromeFrom(renderer, scene, chromeEnvAt); scene.remove(g); release(g); baked.push(e); return e.texture; })();
    for (const k of ['steel', 'brush', 'spun']) { M[k].envMap = env2; M[k].envMapIntensity = 1.35; }
    parts.ballMat = new THREE.MeshStandardMaterial({ color: '#f4f5f8', metalness: 1, roughness: .045, envMap: env2, envMapIntensity: 1.25 });
    parts.bandMat = lacquer(PAL.red);
    const [w, h] = lo ? [32, 20] : [64, 40]; geoB?.dispose(); band?.dispose();
    geoB = new THREE.SphereGeometry(1, w, h); band = new THREE.SphereGeometry(1.012, w, 12, 0, Math.PI * 2, Math.PI / 2 - .3, .6);
    sim.reset();
  }

  function makeRoutes(E, S, K, T, C, kAt) {
    const R = {};
    const cat = (...a) => a.flat();
    for (const [name, r] of [['heavy', HEAVY], ['light', LIGHT]]) {
      const e = roll(E, 1.9, r), pocket = (f) => V(C.x + .95 * Math.cos(f), C.y + .95 * Math.sin(f) - (.36 - r) * .8, Z);
      const A0 = 2.13, inT = e.t + .16, pre = [...e.s, { t: inT, p: pocket(A0) }];
      const hold = .42, turn = name === 'heavy' ? .5 : .62, A1 = name === 'heavy' ? .72 : 1.5 * Math.PI, rotS = [];
      for (let i = 0; i <= 20; i++) rotS.push({ t: inT + hold + turn * i / 20, p: pocket(A0 + (A1 - A0) * ease(i / 20)) });
      const rel = inT + hold + turn, merge = (k0, t0, v0) => {
                const last = K[K.length - 1], it = T.findIndex((p) => p.x < last.x - .55);
        const hop = []; for (let i = 1; i < 10; i++) { const u = i / 10; hop.push(V(last.x + (T[it].x - last.x) * u, last.y + (T[it].y - last.y) * u * u, Z)); }
        return roll([...K.slice(k0), ...hop, ...T.slice(it)], v0, r, t0, L.queueX);
      };
      const near = (x) => K.findIndex((p) => p.x <= x);
      const g = { r, inT, hold, turn, A0, A1, rel };
      if (name === 'light') {
        const k = near(C.x - .02), land = roll(K.slice(k, k + 3), 1, r).s[0].p, h = Math.max(.02, rotS[20].p.y - land.y), tf = Math.sqrt(2 * h / 9.8), fall = [];
        for (let i = 1; i <= 5; i++) { const u = i / 5; fall.push({ t: rel + tf * u, p: rotS[20].p.clone().lerp(land, u * u) }); }
        const m = merge(k, rel + tf, .6); R.cheap = { ...g, s: cat(pre, rotS, fall, m.s.slice(1)), kind: 'cheap' };
      } else {
        const m = roll([...S, ...T.slice(2)], 1.7, r, rel + .12, L.queueX);
        R.strong = { ...g, s: cat(pre, rotS, m.s), kind: 'strong' };
        const it = m.s.findIndex((q) => q.p.x > L.trapX - .02), at = m.s[it], k = near(L.trapX), land = roll(K.slice(k, k + 3), 1, r).s[0].p;
        const hit = V(L.trapX + .1, at.p.y, Z), back = V(L.trapX, at.p.y - .1, Z), h = back.y - land.y, tf = Math.sqrt(2 * h / 9.8), fall = [{ t: at.t + .04, p: hit }, { t: at.t + .16, p: back }];
        for (let i = 1; i <= 8; i++) { const u = i / 8; fall.push({ t: at.t + .16 + tf * u, p: V(back.x, back.y + (land.y - back.y) * u * u, Z) }); }
        const f = merge(k, at.t + .16 + tf, .7); R.strong.trapT = m.s[Math.max(0, it - 6)].t;
        R.fallback = { ...g, trapT: R.strong.trapT, s: cat(pre, rotS, m.s.slice(0, it), fall, f.s.slice(1)), kind: 'fallback' };
      }
    }
    return R;
  }

  function mkBall(kind) {
    const g = new THREE.Group(), m = new THREE.Mesh(geoB, parts.ballMat), b = new THREE.Mesh(band, parts.bandMat); m.castShadow = true; g.add(m, b); b.visible = false;
    const r = kind === 'light' ? LIGHT : HEAVY; g.scale.setScalar(r); g.rotation.set(.2, 0, .45); scene.add(g);
    return { g, b, r, t: 0, size: kind, route: routes[kind === 'light' ? 'cheap' : 'strong'], state: 'run', prev: null };
  }
  const axis = V(0, 0, 1), dq = new THREE.Quaternion();
  const sim = {
    clock: 0, next: 0, n: 0, theta: 2.13, flap: 0, queue: [], shift: 0, shiftV: 0,
    reset() {
      this.clock = 0; this.next = 0; this.n = 0; this.queue = []; this.theta = 2.13; this.flap = blocked ? 1 : 0; this.pend = 0;
      for (let i = 0; i < 9; i++) { const b = mkBall(['heavy', 'light', 'heavy', 'light', 'heavy', 'heavy'][i % 6]); if (blocked && (i === 1 || i === 4)) { b.b.visible = true; b.g.rotation.z = -.5 + i * .4; } b.state = 'rest'; this.queue.push(b); }
      this.place(0); const warm = blocked ? 28.36 : 26.55; for (let i = 0; i < warm * 60; i++) this.step(1 / 60);
    },
    trayY(x, r) { const T = L.tray, a = T[1], b = T[2]; const k = (a.y - b.y) / (a.x - b.x); return a.y + k * (x - a.x) + r; },
    place(off) { let x = L.queueX - off; this.queue.forEach((b) => { x -= b.r; this.to(b, V(x, this.trayY(x, b.r) + .005, Z)); x -= b.r; }); },
    to(b, p) { if (b.prev) { const d = p.clone().sub(b.prev), l = d.length(); if (l > 1e-5 && l < 1 && Math.abs(d.x) + Math.abs(d.z) > .3 * l) { axis.set(d.z, .0001, -d.x).normalize(); b.g.quaternion.premultiply(dq.setFromAxisAngle(axis, l / b.r)); } } b.g.position.copy(p); b.prev = p; },
    step(dt) {
      this.clock += dt;
      if (this.clock >= this.next - 1e-6) { balls.push(mkBall(order[this.n++ % order.length])); this.next += 2.5; }
      let want = 2.13;
      for (const b of balls) {
        b.t += dt; const R = b.route;
        if (b.t > R.inT && b.t < R.rel + .12) { const u = (b.t - R.inT - R.hold) / R.turn; want = R.A0 + (R.A1 - R.A0) * ease(u) + (u < 0 ? Math.sin((b.t - R.inT) * 22) * .03 * Math.exp(-(b.t - R.inT) * 7) : 0); this.theta = want; }
        if (R.kind === 'strong' && blocked && b.t < R.trapT) b.next = 1; else if (R.kind === 'strong') b.next = 0;
        if (b.next && b.t >= R.trapT - dt * 1.5) { b.route = routes.fallback; b.b.visible = true; }
        const S = b.route.s, end = S[S.length - 1].t;
        const p = sample(S, b.t); if (b.t < end) { this.to(b, p); }
        if (b.t >= end || (p.x < L.queueX + b.r && b.t > b.route.rel + 1)) { b.state = 'rest'; this.queue.unshift(b); this.pend += 2 * b.r; }
      }
      balls = balls.filter((b) => b.state === 'run');
      if (!balls.some((b) => b.t > b.route.inT && b.t < b.route.rel + .12)) this.theta = damp(this.theta, 2.13, 9, dt);
      this.pend = this.pend > .001 ? damp(this.pend, 0, 5, dt) : 0; this.place(-this.pend);
      while (this.queue.length > 14) scene.remove(this.queue.pop().g);
      this.flap = damp(this.flap, blocked ? 1 : 0, 9, dt);
      parts.rot.rotation.z = this.theta; parts.drawer.position.z = -1.12 * ease(this.flap); parts.stop.position.y = parts.stopY + (1 - this.flap) * .98;
    },
  };

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const tall = w / h < .95, lo = tall || w < 760;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.setSize(w, h, false);
    if (shape !== `${tall}${lo}`) { shape = `${tall}${lo}`; build(tall, lo); }
    if (tall) { const H = Math.max(10.6, 8.75 * h / w), W = H * w / h, b = -6.1 - H * .16; win = { l: 7.8 - W, r: 7.8, b, t: b + H }; }
    else { const u = Math.min(h / 9.2, w / 16), W = w / u, H = h / u, c = (5 - 4.35) / 2; win = { l: 7.95 - W, r: 7.95, t: c + H / 2, b: c - H / 2 }; }
    if (crop) win = crop;
    draw();
  }
  function draw() { shiftCam(cam, V(eye.x + par.x, eye.y + par.y, eye.z), win); renderer.render(scene, cam); }

  /* two reasons to stand still: the visitor pressed Pause, or the page covered the scene */
  let tx = 0, ty = 0, vis = false, last = 0, raf = 0, paused = false, held = false;
  const off = new AbortController(), on = { signal: off.signal }, box = canvas.parentElement;
  if (!calm && matchMedia('(pointer:fine)').matches) box.addEventListener('pointermove', (e) => { const r = box.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - .5) * 7; ty = ((e.clientY - r.top) / r.height - .5) * -4; }, on);
  const io = new IntersectionObserver((es) => { vis = es.at(-1).isIntersecting; kick(); }), ro = new ResizeObserver(resize);
  const kick = () => { if (!raf && !calm && !paused && !held && vis && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
  document.addEventListener('visibilitychange', kick, on);
  function loop(now) {
    raf = 0; if (!vis || document.hidden || paused || held) return;
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
    par.x = damp(par.x, tx, 3, dt); par.y = damp(par.y, ty, 3, dt);
    for (let i = 0; i < 2; i++) sim.step(dt / 2); draw(); raf = requestAnimationFrame(loop);
  }
  const settle = () => { balls.forEach((b) => scene.remove(b.g)); sim.queue.forEach((b) => scene.remove(b.g)); balls = []; sim.reset(); draw(); };
  resize(); io.observe(canvas); ro.observe(box);
  return {
    renderer, sim, draw,
    pause(v) { paused = v; kick(); },
    hold(v) { held = v; kick(); },
    /* standing still, the picture jumps to the settled state so it always agrees with the text */
    block(v) { blocked = v; if (calm || paused) settle(); },
    dispose() { off.abort(); io.disconnect(); ro.disconnect(); cancelAnimationFrame(raf); held = true; clear(); geoB.dispose(); band.dispose(); closeRenderer(renderer); },
  };
}
