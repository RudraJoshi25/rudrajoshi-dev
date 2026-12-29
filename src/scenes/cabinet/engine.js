import * as THREE from 'three';
import { release, closeRenderer } from '../shared';

/* One Stage = one room. Real-time frames while anything moves; once it settles,
   frames are averaged with a jittered sun, sky and lens, so the still picture
   gets true soft shadows, contact shading and a shallow focus. */
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export class Stage {
  constructor(canvas, { env, sun, wallTint, samples = 64, exposure = 1, aperture = 0.013 }) {
    this.canvas = canvas; this.samples = samples; this.paused = false; this.onresize = null; this.aperture = aperture;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = exposure;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(24, 1, 1, 80);
    this.baked = [softboxes(r, env), softboxes(r, env.metal, 0.004), softboxes(r, env, 0.004)]; [this.env, this.shine, this.gloss] = this.baked.map(b => b.texture); this.scene.environment = this.env; this.scene.environmentIntensity = 0.32;

    this.sunPos = new THREE.Vector3(...sun.pos); this.sunSize = sun.size;
    this.sun = light(sun.color, sun.intensity, 2048, 9); this.sun.position.copy(this.sunPos);
    this.sky = light(sun.sky, sun.skyIntensity, 1024, 9); this.skyRest = new THREE.Vector3(-4, 11, 13); this.skyI = sun.skyIntensity;
    this.sun.target.position.set(...sun.at); this.sky.target.position.set(...sun.at);
    this.at = new THREE.Vector3(...sun.at);
    this.scene.add(this.sun, this.sun.target, this.sky, this.sky.target, new THREE.HemisphereLight(0xffffff, wallTint, 1));

    this.view = null; this.goal = null; this.n = 0; this.j = 0; this.fresh = true; this.movers = new Set(); this.visible = false; this.last = 0;
    const mk = s => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: s });
    this.frame = mk(4); this.acc = mk(0);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
    this.mix = new THREE.ShaderMaterial({ uniforms: { t: { value: this.frame.texture }, a: { value: 1 } }, vertexShader: vs,
      fragmentShader: 'varying vec2 v;uniform sampler2D t;uniform float a;void main(){gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(3.)),a);}',
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    this.out = new THREE.ShaderMaterial({ uniforms: { t: { value: this.acc.texture } }, vertexShader: vs, depthTest: false,
      fragmentShader: `varying vec2 v;uniform sampler2D t;
        void main(){ gl_FragColor=vec4(texture2D(t,v).rgb,1.);
          #include <tonemapping_fragment>
          vec3 c=pow(max(gl_FragColor.rgb,0.),vec3(1.06)); float l=dot(c,vec3(.2126,.7152,.0722));
          gl_FragColor.rgb=clamp(l+(c-l)*1.02,0.,1.);
          #include <colorspace_fragment>
          float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5; gl_FragColor.rgb+=g/160.; }` });
    this.io = new IntersectionObserver(e => { this.visible = e.at(-1).isIntersecting; this.kick(); }, { rootMargin: '10%' }); this.io.observe(canvas);
    this.wake = () => this.kick(); document.addEventListener('visibilitychange', this.wake);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement);
  }
  dispose() {
    this.paused = true; cancelAnimationFrame(this.raf); this.io.disconnect(); this.ro.disconnect(); document.removeEventListener('visibilitychange', this.wake);
    release(this.scene); for (const t of [...this.baked, this.frame, this.acc]) t.dispose();
    this.quad.geometry.dispose(); this.mix.dispose(); this.out.dispose(); closeRenderer(this.renderer);
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement; if (!w || !h || (w === this.w && h === this.h)) return; this.w = w; this.h = h;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(this.w, this.h, false);
    this.frame.setSize(this.w * dpr, this.h * dpr); this.acc.setSize(this.w * dpr, this.h * dpr);
    this.onresize?.(this.w, this.h); if (this.view) this.render(true, true); /* a resize clears the canvas, so repaint at once */ this.dirty();
  }
  /* view: anchor (world), at [x,y] in pixels, ppu = pixels per unit there, yaw, eye = camera height over anchor */
  look(v, jump) { this.goal = v; if (!this.view || jump) { this.view = structuredClone(v); this.fresh = true; } this.dirty(); }
  dirty() { this.n = 0; this.kick(); }
  kick() { if (!this.raf && !this.paused && this.visible && !document.hidden) this.raf = requestAnimationFrame(t => this.tick(t)); }
  tick(t) {
    this.raf = 0; if (!this.w || !this.view || !this.visible || this.paused) return;
    const dt = Math.min((t - this.last) / 1000 || 0.016, 0.05); this.last = t;
    let moving = this.ease(dt); for (const m of this.movers) if (m(dt)) moving = true;
    if (moving) { this.n = 0; delete this.canvas.dataset.settled; }
    if (this.n < this.samples) this.render(moving || this.fresh, this.fresh || t - this.was > 45); this.was = t;
    if (moving || this.n < this.samples) this.kick(); else this.canvas.dataset.settled = '1';
  }
  ease(dt) {
    const v = this.view, g = this.goal; let move = false; const k = 1 - Math.exp(-dt * 3.2);
    const go = (a, b) => { const d = b - a; if (Math.abs(d) > 0.0015 * Math.max(1, Math.abs(b))) { move = true; return a + d * k; } return b; };
    for (const p of ['ppu', 'yaw', 'eye']) v[p] = go(v[p], g[p]);
    v.anchor = v.anchor.map((a, i) => go(a, g.anchor[i])); v.at = v.at.map((a, i) => go(a, g.at[i]));
    return move;
  }
  aim(jx, jy, lx, ly) {
    const c = this.camera, v = this.view, f = 1 / Math.tan(c.fov * Math.PI / 360);
    c.aspect = this.w / this.h; const d = (this.h / 2) * f / v.ppu;
    const s = Math.sin(v.yaw), k = Math.cos(v.yaw);
    c.position.set(v.anchor[0] + s * d + k * lx, v.anchor[1] + v.eye + ly, v.anchor[2] + k * d - s * lx);
    c.rotation.set(0, v.yaw, 0); c.updateMatrixWorld(); c.near = 2; c.far = d + 30; c.updateProjectionMatrix();
    const p = new THREE.Vector3(...v.anchor).applyMatrix4(c.matrixWorldInverse), m = c.projectionMatrix.elements;
    const x = m[0] * p.x / -p.z, y = m[5] * p.y / -p.z;
    m[8] = x - ((v.at[0] + jx) / this.w * 2 - 1); m[9] = y - (1 - (v.at[1] + jy) / this.h * 2);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  /* live: a moving frame, sun jittered over 8 frames and blended like motion blur. Otherwise: one more still sample. */
  render(live, cut) {
    const r = this.renderer, i = live ? (this.j++ % 8) + 1 : this.n + 1;
    this.sky.intensity = live ? this.skyI * 0.74 : this.skyI;
    if (live) { this.aim(0, 0, 0, 0); const q = 6.2832 * halton(i, 2), o = cut ? 0 : Math.sqrt(halton(i, 3)) * this.sunSize;
      this.sun.position.copy(this.sunPos).add(new THREE.Vector3(Math.cos(q) * o, Math.sin(q) * o, 0)); this.sun.shadow.radius = 5; this.sky.shadow.radius = 9; this.sky.position.copy(this.at).add(this.skyRest); }
    else {
      this.sun.shadow.radius = 2; this.sky.shadow.radius = 2;
      const a = halton(i, 2), b = halton(i, 3), c = halton(i, 5), e = halton(i, 7), th = 6.2832 * c, rd = Math.sqrt(e);
      this.aim(a - 0.5, b - 0.5, Math.cos(th) * rd * this.aperture * 3, Math.sin(th) * rd * this.aperture * 3);
      const q = 6.2832 * a, o = Math.sqrt(b) * this.sunSize;
      this.sun.position.copy(this.sunPos).add(new THREE.Vector3(Math.cos(q) * o, Math.sin(q) * o, 0));
      const ph = 6.2832 * halton(i, 11), z = 0.08 + 0.92 * halton(i, 13), s = Math.sqrt(1 - z * z); // front dome
      this.sky.position.copy(this.at).add(new THREE.Vector3(Math.cos(ph) * s, Math.abs(Math.sin(ph) * s) * 0.95 + 0.12, z).multiplyScalar(18));
    }
    r.setRenderTarget(this.frame); r.render(this.scene, this.camera);
    this.mix.uniforms.a.value = live ? (cut ? 1 : 0.3) : 1 / (this.n + 4); this.quad.material = this.mix;
    r.autoClear = false; r.setRenderTarget(this.acc); r.render(this.quad, this.quadCam);
    this.quad.material = this.out; r.setRenderTarget(null); r.render(this.quad, this.quadCam); r.autoClear = true;
    if (!live) this.n++; this.fresh = false;
  }
}

function light(color, intensity, size, half) {
  const l = new THREE.DirectionalLight(color, intensity); l.castShadow = true; l.shadow.mapSize.set(size, size);
  Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 60 });
  l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; l.shadow.radius = 2; return l;
}
function softboxes(r, { room, boxes }, blur = 0.02) {
  const s = new THREE.Scene(); s.background = new THREE.Color(room);
  for (const [x, y, z, w, h, i, c = '#ffffff'] of boxes) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  }
  const g = new THREE.PMREMGenerator(r); const t = g.fromScene(s, blur); g.dispose(); release(s); return t;
}

/* two scales of surface: `tooth` is the fine texture of baked powder, `peel` the slow orange-peel wave in the clear coat over it */
const maps = {};
function bumps(name, passes, gain) {
  if (maps[name]) return maps[name]; const n = 256; let a = new Float32Array(n * n), seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < n * n; i++) a[i] = rnd() - 0.5;
  const at = (x, y) => a[((y + n) % n) * n + (x + n) % n];
  for (let p = 0; p < passes; p++) { const o = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += at(x + i, y + j); o[y * n + x] = s / 9; } a = o; }
  const d = new Uint8Array(n * n * 4), c = v => Math.max(0, Math.min(255, 128 + v * gain));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = c(at(x + 1, y) - at(x - 1, y)); d[i + 1] = c(at(x, y + 1) - at(x, y - 1)); d[i + 2] = d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return maps[name] = t;
}
const tile = (t, rep) => { const c = t.clone(); c.repeat.set(rep[0], rep[1]); c.needsUpdate = true; return c; };
/* rep = [x, y] tiles over the face's own uv; env gives the coat something to mirror */
export const powder = (color, o = {}) => { const rep = o.rep || [2.5, 2.5], n = o.tooth ?? 0.16, m = new THREE.MeshPhysicalMaterial({ color, roughness: o.rough ?? 0.46, normalMap: tile(bumps('tooth', 2, 300), rep), normalScale: new THREE.Vector2(n, n), clearcoat: o.coat ?? 0.35, clearcoatRoughness: o.coatRough ?? 0.1, specularIntensity: o.spec ?? 1 });
  if (o.coat !== 0) { m.clearcoatNormalMap = tile(bumps('peel', 7, 1500), rep); m.clearcoatNormalScale.setScalar(o.peel ?? 0.018); }
  if (o.env) { m.envMap = o.env; m.envMapIntensity = o.envI ?? 0.6; } return m; };
export const matt = color => new THREE.MeshStandardMaterial({ color, roughness: 1, envMapIntensity: 0 });
export const alu = (env, turned) => new THREE.MeshPhysicalMaterial({ color: '#cdd1d2', metalness: 1, roughness: turned ? 0.23 : 0.2, anisotropy: turned ? 0.75 : 0, envMap: env, envMapIntensity: 1 });

export const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; };

export function rrect(w, h, r, S = THREE.Shape) { const s = new S(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
/* a sleeve of bent sheet steel: rounded outside, open at the front */
export function sleeve(w, h, d, t, r) { const s = rrect(w, h, r); s.holes.push(rrect(w - 2 * t, h - 2 * t, Math.max(0.02, r - t), THREE.Path));
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 4, curveSegments: 14 }); g.translate(0, 0, -d + 0.015); return g; }
export function sheet(w, h, r, t = 0.012) { const g = new THREE.ExtrudeGeometry(rrect(w, h, r), { depth: t, bevelEnabled: false, curveSegments: 8 }); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); return g; }

/* draw(ctx, w, h) in px; returns a printed plane */
export function print(w, h, ppu, draw, { bg = null, max = 16 } = {}) {
  const c = document.createElement('canvas'); c.width = w * ppu; c.height = h * ppu; const x = c.getContext('2d'); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); } draw(x, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = max; return t;
}
export function wrap(x, text, px, py, w, lh, max = 9) { let line = '', n = 0; for (const word of text.split(' ')) { const t = line ? line + ' ' + word : word; if (x.measureText(t).width > w && line) { x.fillText(line, px, py + n * lh); n++; line = word; if (n >= max) return n; } else line = t; } x.fillText(line, px, py + n * lh); return n + 1; }

/* damped spring, returns true while moving */
export class Spring { constructor(v = 0, k = 90, c = 17) { this.v = this.t = v; this.s = 0; this.k = k; this.c = c; }
  step(dt) { if (this.v === this.t && !this.s) return false; for (let i = 0; i < 4; i++) { const h = dt / 4; this.s += (this.k * (this.t - this.v) - this.c * this.s) * h; this.v += this.s * h; } if (Math.abs(this.t - this.v) < 5e-4 && Math.abs(this.s) < 5e-3) { this.v = this.t; this.s = 0; } return true; }
  jump() { this.v = this.t; this.s = 0; } }

/* a painted room: one skin from wall to floor through a coved skirting, the floor a paler, slightly glossier paint */
export function room(wall, floor, back, r = 1.3) {
  const pts = [[40, 0, 1]]; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI / 2; pts.push([back + r - Math.sin(a) * r, r - Math.cos(a) * r, 1 - i / 24]); } pts.push([back, 26, 0]);
  const pos = [], col = [], uv = [], ix = [], A = new THREE.Color(wall), B = new THREE.Color(floor), c = new THREE.Color(); let run = 0;
  pts.forEach(([z, y, k], i) => { if (i) run += Math.hypot(z - pts[i - 1][0], y - pts[i - 1][1]); c.lerpColors(A, B, k * k * (3 - 2 * k));
    for (const x of [-32, 32]) { pos.push(x, y, z); uv.push(x / 2, run / 2); col.push(c.r, c.g, c.b); } if (i) { const a = i * 2 - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
  const m = powder('#ffffff', { rough: 0.75, coat: 0, rep: [1, 1], tooth: 0.07 }); m.vertexColors = true; return mesh(g, m, 0, 0, 0, false);
}
/* soft occlusion on the floor, deepest under the body and at each foot */
export function contact(w, d, feet, tint) {
  const W = w + 2.4, L = d + 2.4, t = print(W, L, 60, (x, pw, ph) => { const k = 60;
    x.fillStyle = tint; x.filter = `blur(${0.42 * k}px)`; x.globalAlpha = 0.42; x.fillRect(1.2 * k, 1.2 * k, w * k, d * k);
    x.filter = `blur(${0.055 * k}px)`; x.globalAlpha = 0.75; for (const [a, b] of feet) { x.beginPath(); x.arc(pw / 2 + a * k, ph / 2 + b * k, 0.135 * k, 0, 7); x.fill(); } });
  const m = mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }), 0, 0.004, -d / 2, false); m.rotation.x = -Math.PI / 2; m.receiveShadow = false; return m;
}
/* turned aluminium knob: neck, chamfered rim, a lathe-cut face with one groove */
export function knob(s = 1) {
  const p = [[0.085, 0], [0.085, 0.012], [0.05, 0.016], [0.045, 0.075], [0.06, 0.1], [0.112, 0.112], [0.12, 0.118], [0.12, 0.158], [0.112, 0.168], [0.094, 0.168], [0.09, 0.161], [0.086, 0.166], [0.04, 0.158], [0.0005, 0.156]].map(a => new THREE.Vector2(a[0] * s, a[1] * s));
  const g = new THREE.LatheGeometry(p.flatMap((v, i) => i && i < p.length - 1 ? [v.clone().lerp(p[i - 1], 0.12), v.clone().lerp(p[i + 1], 0.12)] : [v]), 72); g.rotateX(Math.PI / 2); return g;
}
