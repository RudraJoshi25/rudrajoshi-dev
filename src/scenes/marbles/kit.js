// Shared studio: materials, softbox environment, swept tracks, shift-lens camera.
import * as THREE from 'three';
import { release } from '../shared';
export const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

export const PAL = {
  rose: '#e76a83', wine: '#5a0c26', cobalt: '#1d3fc4', yellow: '#ff9c00',
  red: '#c2160e', green: '#0b5a48', shell: '#f6dcd8', steel: '#d9dce2',
};

export function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .8;
  return r;
}

/* fine tooth for plaster and lacquer, so nothing is mathematically flat */
function noiseTex(size, octaves, rep) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, size, size);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const n of octaves) {
    const t = document.createElement('canvas'); t.width = t.height = n;
    const tg = t.getContext('2d'); const d = tg.createImageData(n, n);
    for (let i = 0; i < d.data.length; i += 4) { const v = rnd() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    tg.putImageData(d, 0, 0);
    g.globalAlpha = 1 / octaves.length; g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, size, size);
  }
  const x = new THREE.CanvasTexture(c); x.wrapS = x.wrapT = THREE.MirroredRepeatWrapping; x.repeat.set(rep, rep); x.anisotropy = 4;
  return x;
}
let plasterN;
export function plaster(color, o = {}) {
  plasterN ||= noiseTex(512, [512, 160, 36], 0.22);
  return new THREE.MeshStandardMaterial({ color, roughness: .82, bumpMap: plasterN, bumpScale: 1.1, envMapIntensity: .38, ...o });
}
export const lacquer = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .27, specularIntensity: 1, ior: 1.62, envMapIntensity: .8, ...o });
export const steel = (o = {}) => new THREE.MeshStandardMaterial({ color: '#c9ccd3', metalness: 1, roughness: .26, envMapIntensity: 1.15, ...o });
export function acrylic(color, o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: .06, transparent: true, opacity: .34, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.1, side: THREE.DoubleSide, depthWrite: false, ...o });
  m.onBeforeCompile = (s) => { // edges read denser than faces, as cast acrylic does
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float fr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.2);
      diffuseColor.a = clamp(mix(opacity, 1.0, fr*.8) + dot(outgoingLight, vec3(.333))*dot(outgoingLight, vec3(.333))*.10, 0.0, 1.0);
      #include <opaque_fragment>`);
  };
  return m;
}

/* softbox studio, rendered once into a PMREM */
export function studio(renderer, floorColor, wallColor) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(40, 30, 40), new THREE.MeshBasicMaterial({ color: '#2e2b31', side: THREE.BackSide }));
  s.add(room);
  const box = (w, h, x, y, z, i, c = '#fff') => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); return m;
  };
  box(16, 9, -9, 12, 10, 7, '#fff6ec');
  box(4, 16, 17, 3, 8, 5, '#eaf1ff');
  box(3, 14, -18, 0, 4, 3);
  box(26, 3, 0, 13, -6, 3);
  box(22, 5, -2, 7, 19, 2.6, '#fff8f2'); box(5, 5, 6, -7, 18, 1.2);
  box(40, 30, 0, 0, -19, .8, wallColor);
  box(40, 40, 0, -14, 0, .55, floorColor);
  const p = new THREE.PMREMGenerator(renderer); const rt = p.fromScene(s, .015); p.dispose();
  return { rt, scene: s };
}

/* polyline helpers */
export function dense(pts, step = .05) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); c.arcLengthDivisions = 1200;
  return c.getSpacedPoints(Math.max(8, Math.round(c.getLength() / step)));
}
const profile = (k) => { // groove bottom at (0,0); x across, y up
  const W = .5, lip = .2, bot = -.27, gr = .43, f = .085, w = .36, out = [];
  const arc = (cx, cy, r, a, b, n) => { for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n; out.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } };
  const a0 = Math.acos(w / gr);
  arc(0, gr, gr, -a0, -Math.PI + a0, 18 * k);                    // groove, right to left
  arc(-W + f, lip - f, f, Math.PI / 2, Math.PI, 5 * k);
  arc(-W + f, bot + f, f, Math.PI, 1.5 * Math.PI, 5 * k);
  arc(W - f, bot + f, f, 1.5 * Math.PI, 2 * Math.PI, 5 * k);
  arc(W - f, lip - f, f, 0, Math.PI / 2, 5 * k);
  return out;
};
const fine = profile(1), light = profile(.4);
/* every other point is enough on a small screen; the ends stay put */
const thin = (P) => P.filter((_, i) => i % 2 === 0 || i === P.length - 1);
export function frames(P) {
  const up = V(0, 1, 0);
  return P.map((p, i) => {
    const T = P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize();
    const B = T.clone().cross(up).normalize(); const N = B.clone().cross(T).normalize();
    return { p, T, B, N };
  });
}
export function track(P, mat, lo = false) {
  const F = frames(lo ? thin(P) : P), prof = lo ? light : fine, n = prof.length, pos = [], idx = [];
  const ring = (f, off, k) => { for (const [x, y] of prof) { const X = x * k, Y = -.05 + (y + .05) * k; pos.push(f.p.x + f.B.x * X + f.N.x * Y + f.T.x * off, f.p.y + f.B.y * X + f.N.y * Y + f.T.y * off, f.p.z + f.B.z * X + f.N.z * Y + f.T.z * off); } };
  const a = F[0], b = F[F.length - 1];
  ring(a, 0, .9); ring(a, .012, .965); ring(a, .045, 1);
  for (let i = 1; i < F.length - 1; i++) ring(F[i], 0, 1);
  ring(b, -.045, 1); ring(b, -.012, .965); ring(b, 0, .9);
  const R = pos.length / 3 / n;
  for (let r = 0; r < R - 1; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = r * n + i, B = r * n + j; idx.push(A, A + n, B, B, A + n, B + n); }
  const cap = THREE.ShapeUtils.triangulateShape(prof.map(([x, y]) => new THREE.Vector2(x, y)), []);
  for (const [i, j, k] of cap) { const o = (R - 1) * n; idx.push(i, k, j, o + i, o + j, o + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
export function slab(w, h, d, mat, bevel = .06, r = .06) {
  const s = new THREE.Shape(), x = w / 2 - bevel, y = h / 2 - bevel;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, 1.5 * Math.PI);
  return extrude(s, d, mat, bevel);
}
export function extrude(s, d, mat, bevel = .05, seg = 24) {
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: seg }); g.translate(0, 0, bevel);
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
export function rod(a, b, r, mat, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg, 1), mat);
  m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = m.receiveShadow = true; return m;
}
/* energy-honest roll along a groove: gravity on the slope, quadratic drag */
export function roll(P, v0, r, t0 = 0, stopAt = -Infinity) {
  const F = frames(P), out = []; let v = v0, t = t0;
  for (let i = 0; i < F.length; i++) {
    const c = F[i].p.clone().addScaledVector(F[i].N, r);
    out.push({ t, p: c });
    if (i === F.length - 1 || c.x < stopAt) break;
    const ds = F[i].p.distanceTo(F[i + 1].p), slope = (F[i].p.y - F[i + 1].p.y) / ds;
    v = Math.max(.9, Math.sqrt(Math.max(.4, v * v + 2 * ds * (9.8 * 5 / 7 * slope - .16 * v * v)))); t += ds / v;
  }
  return { s: out, v, t };
}
export function sample(S, t) {
  let a = 0, b = S.length - 1; if (t <= S[0].t) return S[0].p.clone(); if (t >= S[b].t) return S[b].p.clone();
  while (b - a > 1) { const m = (a + b) >> 1; S[m].t <= t ? a = m : b = m; }
  return S[a].p.clone().lerp(S[b].p, (t - S[a].t) / (S[b].t - S[a].t || 1));
}
/* shift lens: the picture plane stays square to the page while the eye sits off axis */
export function shiftCam(cam, eye, w) {
  const n = .5, f = 80, k = n / eye.z;
  cam.position.copy(eye);
  cam.projectionMatrix.makePerspective((w.l - eye.x) * k, (w.r - eye.x) * k, (w.t - eye.y) * k, (w.b - eye.y) * k, n, f);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
}
export function chromeFrom(renderer, scene, at) {
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true });
  const c = new THREE.CubeCamera(.4, 60, rt); c.position.copy(at); scene.add(c); c.update(renderer, scene); scene.remove(c);
  const p = new THREE.PMREMGenerator(renderer); const e = p.fromCubemap(rt.texture); p.dispose(); rt.dispose(); return e;
}
/* blurred silhouette of the machine, laid on the wall as contact shade */
export function contactShade(renderer, scene, box, hide, z, strength = .5) {
  const W = 512, H = Math.round(W * (box.t - box.b) / (box.r - box.l));
  const cam = new THREE.OrthographicCamera(box.l, box.r, box.t, box.b, .1, 50); cam.position.z = 30;
  const opt = { type: THREE.HalfFloatType }; const A = new THREE.WebGLRenderTarget(W, H, opt), B = new THREE.WebGLRenderTarget(W, H, opt);
  const bg = scene.background, env = scene.environment; scene.background = null; scene.environment = null;
  const white = scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: '#fff' }); hide.forEach((m) => (m.visible = false));
  const sh = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false;
  renderer.setRenderTarget(A); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam);
  scene.overrideMaterial = null; hide.forEach((m) => (m.visible = true)); scene.background = bg; scene.environment = env;
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, depthTest: false,
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){float s=0.,w=0.;for(int i=-14;i<=14;i++){float f=float(i),k=exp(-f*f/80.);s+=texture2D(t,u+d*f).r*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}' }));
  const qs = new THREE.Scene(); qs.add(q); const qc = new THREE.Camera();
  for (let i = 0; i < 2; i++) for (const [x, y] of [[1.6 / W, 0], [0, 1.6 / H]]) { const [src, dst] = x ? [A, B] : [B, A]; q.material.uniforms.t.value = src.texture; q.material.uniforms.d.value.set(x, y); renderer.setRenderTarget(dst); renderer.render(qs, qc); }
  renderer.setRenderTarget(null); renderer.shadowMap.enabled = sh; B.dispose(); release(q); white.dispose();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(box.r - box.l, box.t - box.b), new THREE.MeshBasicMaterial({ color: '#2a0410', alphaMap: A.texture, transparent: true, opacity: strength, depthWrite: false, toneMapped: false }));
  m.position.set((box.l + box.r) / 2, (box.t + box.b) / 2 - .22, z); m.renderOrder = -1; m.userData.rt = A; return m;
}
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

/* two polished wires let into the groove; the ball runs on these */
export function rails(P, mat, lo = false) {
  const F = frames(P).filter((_, i) => i % (lo ? 4 : 3) === 0 || i === P.length - 1);
  return [-.19, .19].map((x) => { const c = new THREE.CatmullRomCurve3(F.map((f) => f.p.clone().addScaledVector(f.B, x).addScaledVector(f.N, .055)));
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, F.length * (lo ? 1 : 2), .03, lo ? 5 : 8), mat); m.castShadow = false; m.receiveShadow = true; return m; });
}
/* turned steel: the fan of light a lathe leaves on a flat face */
export function spun() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), k = g.createConicGradient(.4, 256, 256);
  for (const [a, v] of [[0, 90], [.09, 255], [.2, 105], [.33, 70], [.47, 215], [.58, 255], [.7, 95], [.83, 160], [.93, 80], [1, 90]]) k.addColorStop(a, `rgb(${v},${v},${Math.min(255, v + 6)})`);
  g.fillStyle = k; g.fillRect(0, 0, 512, 512); g.lineWidth = 1;
  for (let i = 4; i < 256; i += 3) { g.strokeStyle = `rgba(${i % 2 ? 0 : 255},${i % 2 ? 0 : 255},${i % 2 ? 0 : 255},.09)`; g.beginPath(); g.arc(256, 256, i, 0, 7); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* the unlit side of the studio, as polished steel sees it */
export function cavern() {
  const g = new THREE.SphereGeometry(24, 48, 32), p = g.attributes.position, c = [];
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 24, z = p.getZ(i) / 24, v = .035 + .3 * Math.max(0, y) ** 2 + .16 * Math.max(0, 1 - Math.abs(z) * 2.2); c.push(v * 1.05, v * .98, v * 1.02); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const ix = [...g.index.array], keep = []; for (let i = 0; i < ix.length; i += 3) if ((p.getZ(ix[i]) + p.getZ(ix[i + 1]) + p.getZ(ix[i + 2])) > 9) keep.push(ix[i], ix[i + 1], ix[i + 2]); g.setIndex(keep); return g;
}

