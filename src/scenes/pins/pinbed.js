// A bed of machined pins. Heights live on the CPU as damped springs; the GPU gets
// two floats per pin (own height, mean height of its neighbours) and does the rest.
import * as THREE from 'three';
import { release, closeRenderer } from '../shared';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const ROW = 0.866;
const C = (h) => new THREE.Color(h);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* A cut length of ground rod: straight shaft, tiny chamfer, flat face. Hard edges, so each band owns its normals. */
function pinGeometry(seg) {
  const r = 0.44, c = 0.055, pos = [], nor = [], idx = [];
  const band = (r0, y0, r1, y1, nr, ny) => {
    const o = pos.length / 3;
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a); pos.push(x * r0, y0, z * r0, x * r1, y1, z * r1); nor.push(x * nr, ny, z * nr, x * nr, ny, z * nr); }
    for (let i = 0; i < seg; i++) { const k = o + i * 2; idx.push(k, k + 2, k + 1); if (r1 > 0) idx.push(k + 1, k + 2, k + 3); }
  };
  band(r, -5.6, r, -c, 1, 0); band(r, -c, r - c, 0, Math.SQRT1_2, Math.SQRT1_2); band(r - c, 0, 0, 0, 0, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}

// The room, stored as a mask: red = the gelled light, green = neutral room and overhead softbox,
// blue = the cool white strips. The shader colours the red channel, so a gel change never re-bakes.
function studio(renderer) {
  const s = new THREE.Scene();
  const card = (az, el, w, h, ...k) => { // degrees: azimuth from the camera side, clockwise to the right
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...k), side: THREE.DoubleSide }));
    const a = az * Math.PI / 180, e = el * Math.PI / 180;
    m.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(18); m.lookAt(0, 0, 0); s.add(m);
  };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0.045, 0), side: THREE.BackSide })));
  card(180, 65, 34, 15, 0, 1.45, 0);     // overhead softbox: what a level face reflects
  card(180, 20, 40, 13, 0, 0.5, 0);     // dim wall behind, below a black gap
  card(-78, -38, 15, 20, 3.4, 0, 0);    // gelled light, seen by the left flank of every shaft
  card(-100, 24, 16, 8, 6, 0, 0);
  card(-8, -40, 2.2, 22, 0, 0, 3.2);    // one narrow streak down the front of the shaft
  card(118, -34, 5, 20, 0, 0, 1.1);     // thin cool rim on the right
  const g = new THREE.PMREMGenerator(renderer);
  const t = g.fromScene(s, 0.012); g.dispose(); release(s);
  return t;
}

export class PinBed {
  constructor(canvas, opt) {
    this.canvas = canvas; this.opt = opt;
    this.still = opt.still;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = opt.exposure ?? 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.room = studio(r); this.scene.environment = this.room.texture;
    this.camera = new THREE.PerspectiveCamera(opt.fov ?? 20, 1, 1, 2000);
    this.key = new THREE.DirectionalLight(0xffffff, opt.key ?? 7); this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.05; this.key.shadow.radius = 1.6;
    this.fill = new THREE.DirectionalLight(0xe9f4ff, 0.7);
    this.scene.add(this.key, this.key.target, this.fill, this.fill.target);
    this.u = { uKey: { value: C('#fff') }, uSun: { value: new THREE.Vector3() }, uBend: { value: new THREE.Vector2(0.0008, 0.0024) }, uAO: { value: opt.ao ?? 0.5 }, uHalf: { value: new THREE.Vector2(60, 25) }, uTip: { value: new THREE.Vector2(...(opt.tip ?? [0.28, -0.05])) }, uSplit: { value: new THREE.Vector2(1.3, 3.2) } };
    this.gel = null; this.gelT = null;
    this.pointer = null; this.visible = true; this.paused = false; this.running = false; this.time = 0;
    this.press = opt.press ?? 6.5;
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1);
    this.resize();
    const off = this.off = new AbortController(), on = { signal: off.signal };
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement);
    this.io = new IntersectionObserver((es) => { this.visible = es.at(-1).isIntersecting; this.wake(); }, { rootMargin: '80px' }); this.io.observe(canvas);
    document.addEventListener('visibilitychange', () => this.wake(), on);
    const host = opt.host ?? canvas;
    host.addEventListener('pointermove', (e) => this.aim(e.clientX, e.clientY), on);
    host.addEventListener('pointerdown', (e) => this.aim(e.clientX, e.clientY), on);
    host.addEventListener('pointerleave', () => { this.pointer = null; this.wake(); }, on);
    host.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') { this.pointer = null; this.wake(); } }, on);
    host.addEventListener('pointercancel', () => { this.pointer = null; this.wake(); }, on);
  }

  dispose() {
    this.paused = true; cancelAnimationFrame(this.raf); this.off.abort(); this.ro.disconnect(); this.io.disconnect();
    release(this.scene); this.room.dispose(); closeRenderer(this.renderer);
  }

  aim(cx, cy) {
    const b = this.canvas.getBoundingClientRect();
    const n = new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1);
    this.ray.setFromCamera(n, this.camera);
    const p = this.ray.ray.intersectPlane(this.plane, new THREE.Vector3());
    this.pointer = p && Math.abs(p.z) < this.depth / 2 + 4 ? p : null;
    this.wake();
  }

  resize() {
    const w = this.canvas.parentElement.clientWidth, h = this.canvas.parentElement.clientHeight;
    if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.setSize(w, h, false);
    const L = this.opt.layout(w, h); this.L = L;
    const cam = this.camera; cam.aspect = w / h; cam.fov = L.fov; cam.updateProjectionMatrix();
    const D = L.visW / 2 / (Math.tan((L.fov * Math.PI) / 360) * cam.aspect);
    const e = (L.elev * Math.PI) / 180;
    this.depth = L.depth ?? (L.visW / cam.aspect / Math.sin(e)) * L.fill;
    const place = (cz) => { cam.position.set(L.yaw ? Math.sin(L.yaw) * D * Math.cos(e) : 0, D * Math.sin(e), cz + Math.cos(L.yaw || 0) * D * Math.cos(e)); cam.lookAt(0, 0, cz); cam.updateMatrixWorld(); };
    let lo = -this.depth * 2, hi = this.depth * 2;
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; place(m); const y = new THREE.Vector3(0, L.anchorY ?? 1, L.anchor === 'front' ? this.depth / 2 : -this.depth / 2).project(cam).y; if (y > L.ndc) hi = m; else lo = m; }
    this.build(D, e);
    this.setShape(this.shape, true);
    if (this.shape) this.draw(); // a resize clears the canvas, so repaint at once
  }
  draw() { this.neighbours(); this.aH.needsUpdate = this.aN.needsUpdate = true; this.renderer.render(this.scene, this.camera); }

  build(D, e) {
    const L = this.L;
    if (this.mesh) { this.scene.remove(this.mesh, this.plate); this.mesh.dispose(); this.mesh.geometry.dispose(); this.plate.geometry.dispose(); }
    const rows = this.rows = Math.max(8, Math.round(this.depth / ROW));
    const cols = this.cols = Math.ceil(L.visW * (1 + (this.depth / 2) * Math.cos(e) / D) * (L.over ?? 1.05)) + 2;
    const n = this.n = rows * cols;
    this.x = new Float32Array(n); this.z = new Float32Array(n); this.grain = new Float32Array(n);
    this.v = new Float32Array(n); this.p = new Float32Array(n); this.to = new Float32Array(n);
    this.H = new Float32Array(n); this.N = new Float32Array(n);
    const geo = pinGeometry(L.seg ?? 10);
    this.aH = new THREE.InstancedBufferAttribute(this.H, 1).setUsage(THREE.DynamicDrawUsage);
    this.aN = new THREE.InstancedBufferAttribute(this.N, 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aH', this.aH); geo.setAttribute('aN', this.aN);
    this.mat ??= this.material();
    const mesh = this.mesh = new THREE.InstancedMesh(geo, this.mat, n);
    mesh.customDepthMaterial = this.depthMat; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    const m = new THREE.Matrix4(); let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let j = 0, i = 0; j < rows; j++) for (let c = 0; c < cols; c++, i++) {
      this.x[i] = c - cols / 2 + (j % 2 ? 0.5 : 0); this.z[i] = (j - (rows - 1) / 2) * ROW; this.grain[i] = rnd();
      m.makeTranslation(this.x[i], 0, this.z[i]); mesh.setMatrixAt(i, m);
      this.H[i] = 0.5 + rnd() * 1.6;
    }
    const T = this.opt.rail ?? 5.4;
    const plateM = this.plateM ??= this.plateMaterial();
    this.plate = new THREE.Mesh(new RoundedBoxGeometry(cols + 6, T, this.depth + 2.6, 4, 0.55), plateM); this.plate.position.y = -0.8 - T / 2; this.plate.receiveShadow = true;
    // contact shadow, falling from the front rail onto the page
    if (!this.shade) {
      const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 64);
      l.addColorStop(0, 'rgba(255,255,255,.5)'); l.addColorStop(0.25, 'rgba(255,255,255,.2)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 4, 64);
      this.shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, toneMapped: false }));
      this.shade.rotation.x = -Math.PI / 2; this.scene.add(this.shade);
    }
    this.shade.scale.set(cols + 40, 3.6, 1); this.shade.position.set(0, -0.8 - T, this.depth / 2 + 1.3 + 1.7);
    this.scene.add(mesh, this.plate);
    this.u.uHalf.value.set(L.visW / 2, this.depth / 2);
    const k = this.key, S = Math.max(cols, this.depth) / 2 + 6; const c = k.shadow.camera;
    k.position.set(...(L.key ?? [-0.86, 0.47, 0.16])).multiplyScalar(S * 1.6);
    c.left = -S; c.right = S; c.top = S * 0.72; c.bottom = -S * 0.72; this.u.uSun.value.copy(k.position).normalize(); c.near = 1; c.far = S * 4; c.updateProjectionMatrix();
    this.fill.position.set(...(L.fillDir ?? [0.8, 0.5, 0.5]));
  }

  /* Brushed bar: fine horizontal scratches, so the lookup smears along x. */
  plateMaterial() {
    const m = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.3, color: '#c3c9cc' });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec3 uKey; uniform vec2 uHalf; varying vec3 vP;
          float h1(float n){ return fract(sin(n*127.1)*43758.5453); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          float line = h1(floor((vP.y + vP.z) * 26.) + floor(vP.x * .05 + h1(floor((vP.y + vP.z) * 26.)) * 9.) * 3.) - .5;
          normal = normalize(normal + (viewMatrix * vec4(0., line * .16, line * .1, 0.)).xyz);`)
        .replace('#include <lights_fragment_end>', `float along = smoothstep(.15, -1.1, vP.x / uHalf.x);
          float room = 1. - .9 * along;
          radiance = (vec3(radiance.g) + radiance.b * vec3(.86, .95, 1.) * .7 + vec3(.16, .175, .185)) * room + uKey * along * (.45 + radiance.r + radiance.g * .5);
          #include <lights_fragment_end>`);
    };
    return m;
  }

  material() {
    const vert = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aH; attribute float aN; varying vec3 vL; varying float vWY; varying float vH; varying float vN; varying vec2 vXZ;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n// the foot of every pin stays seated in the plate, however far the head travels\nvL = position; transformed.y = position.y < -5. ? -1. : position.y + aH; if (position.y < -5.) vL.y = -1. - aH; vWY = transformed.y; vH = aH; vN = aN; vXZ = instanceMatrix[3].xz;');
    };
    const mat = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.3 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u); vert(sh);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec3 uKey, uSun; uniform vec2 uSplit, uBend, uHalf, uTip; uniform float uAO;
          varying vec2 vXZ; varying vec3 vL; varying float vWY; varying float vH; varying float vN;
          float gSh = 1.; float gAO = 1.;
          vec3 h3(vec2 p){ vec3 q = vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9))); return fract(sin(q) * 43758.5453); }`)
        .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
        .replace('#include <color_fragment>', `
          vec3 id = h3(vXZ);                                   // every pin is cut and worn a little differently
          float up = smoothstep(uSplit.x, uSplit.y, vH);
          float face = step(-.004, vL.y);
          float shaft = 1. - step(-.056, vL.y);
          diffuseColor.rgb = vec3(.80, .83, .85) * mix(.86, 1.06, id.x);
          gAO = exp(-max(0., vN - vWY + .1) * uAO);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.1, .34, id.y * id.y), mix(.2, .3, id.y), shaft);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          // faces are never quite level; raised ones tip into the softbox
          vec3 tip = vec3((id.x - .5) * .05 + vXZ.x * uBend.x, 0., (id.z - .5) * .06 + vXZ.y * uBend.y - mix(uTip.x, uTip.y, up));
          normal = normalize(normal + (viewMatrix * vec4(tip * (1. - shaft), 0.)).xyz);`)
        .replace('#include <lights_fragment_end>', `
          gSh = getShadowMask();
          vec2 at = vXZ / uHalf;
          float fall = mix(1.4, .75, smoothstep(-1., 1., at.x));
          float beam = mix(1., .1, smoothstep(-1.1, .35, at.x + at.y * .3)); beam *= beam;
          float low = 1. - smoothstep(.6, 1.6, max(up * 2., vH - vN)), hot = beam * low * gSh;   // the camera is exposed for the gel, so the room drops back inside it
          fall *= mix(1., beam, low);   // the gel fades as it crosses the bed
          vec3 cool = vec3(.93, .98, 1.);
          radiance = radiance.r * uKey * fall * mix(.05, 1., gSh) + (radiance.g * mix(1., .96 + .16 * at.x, .8) + radiance.b) * cool * mix(.42, 1., gSh) * (1. - .86 * smoothstep(0., .45, hot));
          // Turned faces carry circular tool marks: highlights are bow-ties across the grooves, not dots.
          vec3 V = normalize((vec4(normalize(vViewPosition), 0.) * viewMatrix).xyz);
          vec2 rad = normalize(vL.xz + 1e-4);
          float turned = face * smoothstep(.03, .14, length(vL.xz));
          vec2 Hb = normalize(V + vec3((id.x - .5) * .5, .8, -.6)).xz;
          float bx = dot(Hb, vec2(-rad.y, rad.x)) / max(length(Hb), .02);
          radiance *= mix(1., mix(.66, 1.28, exp(-bx * bx * 5.)), turned);
          irradiance = vec3(0.);
          #include <lights_fragment_end>
          reflectedLight.indirectSpecular *= gAO;
          reflectedLight.directSpecular *= mix(gAO, 1., .4) * fall;
          vec3 Hv = normalize(V + uSun);
          float ht = dot(Hv.xz, vec2(-rad.y, rad.x)), hr = dot(Hv.xz, rad);
          float bow = exp(-ht * ht / .007) * exp(-hr * hr / .5) * turned;
          reflectedLight.directSpecular += uKey * bow * gSh * fall * mix(2.4, .3, up) * mix(.5, 1.4, id.z);
          reflectedLight.directSpecular += uKey * face * gSh * fall * mix(.34, .0, up);`);
    };
    this.depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    this.depthMat.onBeforeCompile = vert;
    return mat;
  }

  setGel(g, now) {
    const t = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, typeof v === 'string' ? C(v) : v]));
    this.gelT = t; if (now || !this.gel) { this.gel = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.isColor ? v.clone() : v])); this.applyGel(1); }
    this.wake();
  }
  applyGel(a) {
    const g = this.gel, t = this.gelT; let d = 0;
    for (const k in t) if (t[k].isColor) { d += Math.abs(g[k].r - t[k].r) + Math.abs(g[k].g - t[k].g); g[k].lerp(t[k], a); }
    this.u.uKey.value.copy(g.key); this.key.color.copy(g.key); this.shade.material.color.set('#1b2327').lerp(g.key, 0.12);
    return d > 0.004;
  }

  /* shape(x, z, bed) -> 0..1 relief. `now` skips the noise. */
  setShape(shape, now) {
    if (!shape || !this.n) return; this.shape = shape;
    const f = shape(this);
    for (let i = 0; i < this.n; i++) this.to[i] = f(this.x[i], this.z[i], this.grain[i], i);
    this.t0 = this.time;
    this.settled = now || this.still;
    if (this.still) { this.H.set(this.to); this.v.fill(0); this.p.fill(0); }
    this.wake();
  }

  wake() { if (this.running || this.paused || !this.visible || document.hidden) return; this.running = true; this.last = performance.now(); this.raf = requestAnimationFrame((t) => this.frame(t)); }

  frame(now) {
    if (this.paused || !this.visible || document.hidden) { this.running = false; return; }
    const real = Math.min(0.4, Math.max(0.001, (now - this.last) / 1000)); this.last = now;
    const dt = Math.min(0.1, real); this.time += real; // at most four steps a frame: a slow device eases, it never piles up work
    let busy = false;
    const steps = Math.min(4, Math.ceil(dt / 0.0125)), h = dt / steps;
    for (let s = 0; s < steps; s++) busy = this.step(h) || busy;
    if (this.gelT) busy = this.applyGel(this.still ? 1 : 1 - Math.exp(-dt * 4)) || busy;
    this.draw();
    if (busy) this.raf = requestAnimationFrame((t) => this.frame(t)); else { this.running = false; this.canvas.dataset.settled = '1'; }
  }

  step(h) {
    const { H, v, p, to, x, z, grain, n } = this, T = this.time, age = T - this.t0, half = this.cols / 2;
    const P = this.pointer, R = this.press, floor = this.opt.floor ?? -0.62; let busy = false;
    for (let i = 0; i < n; i++) {
      let goal = to[i];
      if (!this.settled) {
        // restless first, then the line of meaning travels left to right
        const start = 0.5 + ((x[i] + half) / (2 * half)) * 0.9 + grain[i] * 0.25;
        if (age < start) { goal = 1.8 + Math.sin(T * (5 + grain[i] * 9) + grain[i] * 40) * 1.4; busy = true; }
      }
      let q = 0;
      if (P) { const dx = x[i] - P.x, dz = z[i] - P.z, d = Math.sqrt(dx * dx + dz * dz) / R; if (d < 1.5) q = 1 - smooth(0.55, 1.25, d); }
      p[i] = this.still ? q : q > p[i] ? mix(p[i], q, Math.min(1, h * 16)) : Math.max(q, p[i] - p[i] * h * 1.7 - h * 0.02);
      if (p[i] > 0) { goal = mix(goal, floor + grain[i] * 0.1, p[i]); if (!P) busy = true; }
      if (this.still) { H[i] = goal; continue; }
      v[i] += ((goal - H[i]) * 130 - v[i] * 15) * h; H[i] += v[i] * h;
      if (Math.abs(v[i]) > 0.01 || Math.abs(goal - H[i]) > 0.004) busy = true;
    }
    return busy;
  }

  neighbours() {
    const { H, N, cols, rows } = this;
    for (let j = 0; j < rows; j++) for (let c = 0; c < cols; c++) {
      const i = j * cols + c, l = c ? i - 1 : i, r = c < cols - 1 ? i + 1 : i, o = j % 2 ? 1 : -1;
      const u = j ? i - cols : i, d = j < rows - 1 ? i + cols : i, k = c + o >= 0 && c + o < cols ? o : 0;
      N[i] = (H[l] + H[r] + H[u] + H[u + (u !== i ? k : 0)] + (d !== i ? H[d] + H[d + k] : -H[i] * 2)) / 6; // the front row faces open air
    }
  }
}
