import { CustomBlending, Group, LineSegments, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, Points, Scene, ShaderMaterial, SphereGeometry, Vector2, Vector3, Vector4, WebGLRenderer } from 'three';
import { emit } from '../lib/bus';
import { loadHead } from './data';
import { cellFrag, cellVert, eyeFrag, eyeVert, maskFrag, maskVert } from './shaders';

export type Head = { assemble(): Promise<void>; scatter(at?: { x: number; y: number }): void; specs(open: boolean): void; pause(): void; resume(): void; destroy(): void };
/** Dev page only: hold any of these still while testing. */
export type HeadDebug = { hold?: { time?: number; form?: number; burst?: number; blink?: number; smile?: number; yaw?: number; pitch?: number; gaze?: [number, number]; lite?: boolean; quiet?: boolean }; draw?: () => void; ready?: Promise<unknown> };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (v: number, to: number, rate: number, dt: number) => to + (v - to) * Math.exp(-rate * dt);
const DIST = 110, MID = .4, TALL = 42, WIDE = 28, REST = .2; // how far RJ's lids sit closed

/** Throws when there is no WebGL; the caller shows the still. */
export function mountHead(canvas: HTMLCanvasElement, o: { calm: boolean; debug?: HeadDebug }): Head {
  const hold = o.debug?.hold ?? {};
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  gl.setClearColor(0, 0);
  const scene = new Scene(), head = new Group(), cam = new PerspectiveCamera(20, 1, 40, 220), stop = new AbortController(); scene.add(head);
  const waves = [0, 1, 2, 3].map(() => new Vector4(0, 0, 0, 0)); let wave = 0;
  const U = {
    uTime: { value: 0 }, uForm: { value: 0 }, uBurst: { value: 0 }, uBlink: { value: REST }, uSmile: { value: 0 }, uBlinkScale: { value: 1 }, uSmileScale: { value: 1 }, uEye: { value: [new Vector4(), new Vector4()] },
    uPx: { value: 1 }, uSizeK: { value: 1 }, uDim: { value: 0 }, uTouch: { value: 0 }, uSolid: { value: 0 }, uRayO: { value: new Vector3() }, uRayD: { value: new Vector3(0, 0, -1) }, uAt: { value: new Vector3() }, uGaze: { value: new Vector2() }, uSpan: { value: new Vector2(18, 18) }, uWave: { value: waves },
  };
  const blend = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
  const cellMat = new ShaderMaterial({ uniforms: { ...U, uLine: { value: 0 } }, vertexShader: cellVert, fragmentShader: cellFrag, ...blend });
  const lineMat = new ShaderMaterial({ uniforms: { ...U, uLine: { value: 1 } }, vertexShader: cellVert, fragmentShader: cellFrag, ...blend });
  const maskMat = new ShaderMaterial({ uniforms: U, vertexShader: maskVert, fragmentShader: maskFrag, ...blend, depthWrite: true });
  const eyeMats = [0, 1].map(() => new ShaderMaterial({ uniforms: { ...U, uIris: { value: new Vector2() } }, vertexShader: eyeVert, fragmentShader: eyeFrag, ...blend, depthWrite: true }));
  const ball = new SphereGeometry(1, 40, 28);
  let data: Awaited<ReturnType<typeof loadHead>> | null = null, points: Points | null = null, lines: LineSegments | null = null, dead = false;

  /* Small canvases and small machines get fewer cells. Once chosen it stays: the small file holds no more. */
  const few = () => canvas.clientWidth * canvas.clientHeight < 230000 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2;
  let lite = few(), slow = 0, W = 1, H = 1;
  const ready = loadHead(lite, stop.signal).then(d => {
    if (dead) return;
    data = d; U.uBlinkScale.value = d.blinkScale; U.uSmileScale.value = d.smileScale;
    const mask = new Mesh(d.mask, maskMat); mask.renderOrder = 0; head.add(mask);
    d.eyes.forEach((e, i) => { U.uEye.value[i].fromArray(e); const m = new Mesh(ball, eyeMats[i]); eyeMats[i].uniforms.uIris.value.fromArray(d.iris[i]).divideScalar(e[3]); m.position.set(e[0], e[1], e[2]); m.scale.setScalar(e[3] * .985); head.add(m); });
    lines = new LineSegments(d.axons, lineMat); points = new Points(d.cells, cellMat); lines.renderOrder = 1; points.renderOrder = 2; head.add(lines, points);
    for (const m of head.children) m.frustumCulled = false;
    size(); if (o.calm) { U.uForm.value = 1; draw(); }
  });
  ready.catch(() => {});   // assemble() reports it
  if (o.debug) o.debug.ready = ready;

  function detail() {
    if (!data || !points || !lines) return;
    const l = hold.lite ?? lite; data.cells.setDrawRange(0, l ? data.lite : data.n); data.axons.setDrawRange(0, l ? data.liteLinks : data.links); U.uSizeK.value = l ? 1.4 : 1;
  }
  function size() {
    if (!canvas.clientWidth) return;   // hidden behind the still
    W = canvas.clientWidth; H = canvas.clientHeight || 1; lite ||= few();
    gl.setPixelRatio(Math.min(devicePixelRatio, slow > 1 ? 1 : 1.75)); gl.setSize(W, H, false);
    const tall = Math.max(TALL, WIDE * H / W); cam.aspect = W / H; cam.fov = 2 * Math.atan(tall / 2 / DIST) * 180 / Math.PI; cam.position.set(0, MID, DIST); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    U.uPx.value = H * gl.getPixelRatio() * DIST / tall; U.uSpan.value.set(tall * W / H * .52, tall * .52); detail(); if (!raf) draw();
  }

  // motion state
  let raf = 0, last = 0, time = 0, formT = -1, formed = false, burstT = -1, specsOpen = false, nextWave = 0, resolveForm: (() => void) | null = null;
  let yaw = 0, pitch = 0, vy = 0, vp = 0, dragYaw = 0, dragPitch = 0, gx = 0, gy = 0, sx = 0, sy = 0, nextSaccade = 1, blinkT = -1, nextBlink = 3, again = false, grin = 0;
  const ptr = { x: 0, y: 0, on: false, over: false, t: -9 }; let drag: { id: number; x: number; y: number; x0: number; y0: number; t: number } | null = null;
  const inv = new Matrix4(), v = new Vector3();

  const toHead = (x: number, y: number, z = 6) => { v.set(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(cam).sub(cam.position).normalize(); const t = (z - cam.position.z) / v.z; return v.multiplyScalar(t).add(cam.position).clone().applyMatrix4(inv.copy(head.matrixWorld).invert()); };
  const overHead = (x: number, y: number) => { const s = H / (2 * DIST * Math.tan(cam.fov * Math.PI / 360)); return Math.hypot((x - W / 2) / s / 9.6, ((H / 2 - y) / s + MID - 4) / 13) < 1; };
  const ripple = (p: Vector3) => { waves[wave++ % 4].set(p.x, p.y, p.z, .0002); };
  const blink = () => { blinkT = 0; };

  function step(now: number) {
    raf = requestAnimationFrame(step);
    const raw = (now - last) / 1000, dt = clamp(raw, 0, .05); last = now; tick(dt);
    if (formed && raw < .5) { slow = raw > .034 ? slow + dt / 2 : Math.max(0, slow - dt); if (slow > 1.5 && !lite) { lite = true; size(); } }
  }
  function tick(dt: number) {
    time += dt; U.uTime.value = time;
    if (formT >= 0) { formT += dt / 2.2; U.uForm.value = Math.min(formT, 1); if (formT >= 1) { formT = -1; formed = true; blink(); resolveForm?.(); resolveForm = null; } }
    if (burstT >= 0) { // out fast, hang, regrow
      burstT += dt; const out = 1 - Math.pow(1 - clamp(burstT / .5, 0, 1), 4), back = clamp((burstT - 1.25) / 1.5, 0, 1); U.uBurst.value = out * (1 - back * back * (3 - 2 * back));
      if (burstT > 2.75) { burstT = -1; U.uBurst.value = 0; grin = 1.6; blink(); }
    }
    waves.forEach(w => { if (w.w > 0) w.w = w.w > 1.6 ? 0 : w.w + dt; });
    if (specsOpen && time > nextWave) { nextWave = time + 1.7; ripple(new Vector3(0, 3, 0)); }

    // eyes lead, head follows
    const live = ptr.on && time - ptr.t < 6, tx = live ? clamp((ptr.x - W / 2) / Math.max(W, 420), -1.1, 1.1) : 0, ty = live ? clamp((ptr.y - H * .42) / Math.max(H, 420), -1, 1) : 0;
    if (time > nextSaccade) { nextSaccade = time + .8 + Math.random() * 2.4; sx = (Math.random() - .5) * .07; sy = (Math.random() - .5) * .04; }
    if (!drag) { dragYaw += vy * dt; dragPitch += vp * dt; vy *= Math.exp(-2.2 * dt); vp *= Math.exp(-3 * dt); const home = Math.abs(vy) < .8 ? 1.5 : 0; dragYaw = ease(dragYaw, Math.round(dragYaw / (2 * Math.PI)) * 2 * Math.PI, home, dt); dragPitch = ease(dragPitch, 0, 2, dt); }
    const want = specsOpen ? -.42 : tx * .62; yaw = ease(yaw, want, 3.2, dt); pitch = ease(pitch, specsOpen ? 0 : ty * .26, 3.2, dt);
    gx = ease(gx, clamp((specsOpen ? 0 : tx * 1.05) - yaw, -.42, .42) + sx, 13, dt); gy = ease(gy, clamp(ty * .5 - pitch, -.22, .26) + sy, 13, dt);

    if (formed && blinkT < 0 && time > nextBlink) blink();
    if (blinkT >= 0) { blinkT += dt; const c = blinkT < .085 ? blinkT / .085 : blinkT < .125 ? 1 : 1 - (blinkT - .125) / .19; U.uBlink.value = REST + (1 - REST) * (c <= 0 ? 0 : c * c * (3 - 2 * c)); if (c <= 0) { blinkT = -1; again = !again && Math.random() < .22; nextBlink = time + (again ? .1 : 1.8 + Math.random() * 4.2); } }
    grin = Math.max(0, grin - dt); U.uSmile.value = ease(U.uSmile.value, grin > 0 ? .7 : ptr.over && live && !specsOpen ? .5 : 0, 5, dt);
    U.uTouch.value = ease(U.uTouch.value, ptr.over && live && burstT < 0 && formed ? 1 : 0, 7, dt); U.uDim.value = ease(U.uDim.value, specsOpen ? 1 : 0, 4, dt);
    draw();
  }
  function draw() {
    if (!data || dead) return;
    if (hold.time !== undefined) U.uTime.value = hold.time; if (hold.form !== undefined) U.uForm.value = hold.form; if (hold.burst !== undefined) U.uBurst.value = hold.burst; if (hold.blink !== undefined) U.uBlink.value = REST + (1 - REST) * hold.blink; if (hold.smile !== undefined) U.uSmile.value = hold.smile; if (hold.quiet) U.uTouch.value = 0;
    U.uSolid.value = Math.min(clamp((U.uForm.value - .82) / .16, 0, 1), 1 - clamp(U.uBurst.value * 14, 0, 1));
    const t = U.uTime.value, idle = o.calm || hold.quiet ? 0 : 1;
    head.rotation.set(hold.pitch ?? pitch + dragPitch + Math.sin(t * .55) * .012 * idle, hold.yaw ?? yaw + dragYaw + Math.sin(t * .38) * .035 * idle, Math.sin(t * .31) * .01 * idle); head.position.y = Math.sin(t * 1.25) * .11 * idle; head.updateMatrixWorld();
    U.uGaze.value.set(hold.gaze?.[0] ?? gx, -(hold.gaze?.[1] ?? gy));
    for (const m of head.children) if ((m as Mesh).isMesh) m.visible = U.uSolid.value > .01;
    if (ptr.on) { const a = toHead(ptr.x, ptr.y, 12), b = toHead(ptr.x, ptr.y, 0); U.uRayO.value.copy(a); U.uRayD.value.copy(b.sub(a).normalize()); }
    gl.render(scene, cam);
  }

  const local = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const move = (e: PointerEvent) => {
    if (!running) return; const p = local(e); if (drag && e.pointerId === drag.id) { const dx = p.x - drag.x, dy = p.y - drag.y, d = Math.max(.008, time - drag.t); dragYaw += dx * .008; dragPitch = clamp(dragPitch + dy * .005, -.7, .7); vy = clamp(dx * .008 / d, -9, 9); vp = clamp(dy * .005 / d, -4, 4); drag.x = p.x; drag.y = p.y; drag.t = time; }
    ptr.x = p.x; ptr.y = p.y; ptr.on = true; ptr.t = time; ptr.over = !drag && overHead(p.x, p.y); canvas.style.cursor = drag ? 'grabbing' : ptr.over ? 'grab' : '';
  };
  const down = (e: PointerEvent) => { if (e.button) return; const p = local(e); if (!overHead(p.x, p.y)) return; drag = { id: e.pointerId, ...p, x0: p.x, y0: p.y, t: time }; vy = vp = 0; canvas.setPointerCapture(e.pointerId); };
  const up = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return; const p = local(e), released = e.type === 'pointerup', tap = released && Math.hypot(p.x - drag.x0, p.y - drag.y0) < 7; if (released && !tap) emit('quest', 'head'); if (time - drag.t > .08) vy = vp = 0; drag = null; canvas.style.cursor = '';
    if (e.pointerType !== 'mouse') { ptr.on = ptr.over = false; } if (tap) api.scatter(p);
  };
  const leave = () => { ptr.on = ptr.over = false; };
  const lost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; };
  const back = () => { if (running) go(); else draw(); };
  let running = true; const go = () => { if (o.calm || raf || dead || document.hidden) return; last = performance.now(); raf = requestAnimationFrame(step); };
  const halt = () => { cancelAnimationFrame(raf); raf = 0; };
  const vis = () => { if (document.hidden) halt(); else if (running) go(); };
  if (!o.calm) {
    canvas.style.touchAction = 'pan-y'; addEventListener('pointermove', move, { passive: true }); canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); document.documentElement.addEventListener('pointerleave', leave);
  }
  document.addEventListener('visibilitychange', vis); canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back);
  const ro = new ResizeObserver(size); ro.observe(canvas);

  const api: Head = {
    async assemble() {
      try { await ready; } catch (e) { if (dead) return; throw e; } if (dead) return;
      if (o.calm) { U.uForm.value = 1; draw(); return; }
      formed = false; formT = 0; if (running) go(); return new Promise(r => { resolveForm = r; });
    },
    scatter(at) {
      if (o.calm || !data || burstT >= 0 || !formed) return;
      U.uAt.value.copy(at ? toHead(at.x, at.y, 9) : new Vector3(0, 3, 6)); ripple(U.uAt.value); burstT = 0; emit('head:scatter'); emit('quest', 'head');
    },
    specs(open) { specsOpen = open; nextWave = 0; if (o.calm) { U.uDim.value = open ? 1 : 0; yaw = open ? -.42 : 0; draw(); } },
    pause() { running = false; drag = null; ptr.on = ptr.over = false; halt(); }, resume() { running = true; go(); },
    destroy() {
      dead = true; halt(); stop.abort(); ro.disconnect(); resolveForm?.(); removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave); document.removeEventListener('visibilitychange', vis);
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', back);
      data?.cells.dispose(); data?.axons.dispose(); data?.mask.dispose(); ball.dispose(); for (const m of [cellMat, lineMat, maskMat, ...eyeMats]) m.dispose(); gl.dispose();
    },
  };
  if (o.debug) o.debug.draw = draw;
  return api;
}
