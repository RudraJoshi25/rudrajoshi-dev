/* Face motion shared by the cells, their dendrites and the mask that hides the far side. */
const face = /* glsl */`
attribute vec3 aBlink, aSmile;
uniform float uBlink, uSmile, uBlinkScale, uSmileScale;
uniform vec4 uEye[2];
vec3 pose(vec3 p, float lift) {
  p += aBlink * uBlinkScale * uBlink + aSmile * uSmileScale * uSmile;
  if (dot(aBlink, aBlink) > .0002) { // lids ride over the eyeball instead of cutting through it
    vec4 e = p.x > 0. ? uEye[0] : uEye[1]; vec3 d = p - e.xyz; float l = length(d), r = e.w * lift;
    if (l < r && d.z > 0.) p = e.xyz + d / l * r;
  }
  return p;
}`;

export const maskVert = /* glsl */`${face}
attribute float aTone; varying float vTone;
void main() { vTone = aTone; gl_Position = projectionMatrix * modelViewMatrix * vec4(pose(position, 1.012), 1.); }`;
export const maskFrag = /* glsl */`
uniform float uSolid, uDim; varying float vTone;
void main() { // the membrane: a faint print of the face that the cells sit on
  float t = clamp((vTone - .05) / .62, 0., 1.); vec3 c = vec3(.031, .035, .043) + mix(vec3(.17, .15, .125), vec3(.60, .565, .51), t) * t * .72 * (1. - .4 * uDim);
  gl_FragColor = vec4(c * uSolid, uSolid);
}`;

export const eyeVert = /* glsl */`varying vec3 vDir, vNor; void main() { vDir = position; vNor = normalize(normalMatrix * position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const eyeFrag = /* glsl */`
uniform float uSolid, uBlink, uDim; uniform vec2 uIris, uGaze; varying vec3 vDir, vNor;
void main() { // sclera, iris and pupil under the cells
  vec3 d = normalize(vDir); vec2 g = uGaze + vec2(asin(uIris.x), -asin(uIris.y)); vec3 k = vec3(sin(g.x) * cos(g.y), -sin(g.y), cos(g.x) * cos(g.y));
  float r = acos(clamp(dot(d, k), -1., 1.)) / .376, lid = 1. - .7 * smoothstep(.0, .3, d.y) - .25 * smoothstep(.35, .62, abs(d.x));
  vec3 white = vec3(.49, .47, .43) * lid, brown = mix(vec3(.105, .078, .055), vec3(.042, .031, .022), smoothstep(.55, 1., r)) * (1. + .5 * smoothstep(0., -.3, d.y));
  vec3 c = mix(brown, white, smoothstep(.96, 1.08, r)); c = mix(vec3(.011, .010, .009), c, smoothstep(.36, .43, r)) * (1. - .5 * uDim);
  gl_FragColor = vec4(c * uSolid, uSolid);
}`;

export const cellVert = /* glsl */`${face}
attribute vec2 aOct, aTree;
attribute vec4 aInfo;
attribute vec3 aRoot;
uniform float uTime, uForm, uBurst, uPx, uLine, uDim, uTouch, uSizeK;
uniform vec3 uRayO, uRayD, uAt;
uniform vec2 uGaze, uSpan;
uniform vec4 uWave[4];
varying vec4 vColor;
varying float vSoma;
vec3 h3(float n) { return fract(sin(n * vec3(127.1, 311.7, 74.7)) * vec3(43758.5, 22578.1, 19642.3)); }
mat3 turn(vec3 a, float t) { float c = cos(t), s = sin(t), k = 1. - c; return mat3(c + a.x*a.x*k, a.x*a.y*k + a.z*s, a.x*a.z*k - a.y*s, a.x*a.y*k - a.z*s, c + a.y*a.y*k, a.y*a.z*k + a.x*s, a.x*a.z*k + a.y*s, a.y*a.z*k - a.x*s, c + a.z*a.z*k); }
void main() {
  float tone = aInfo.x / 255., size = aInfo.y / 255. * 4., reg = floor(aInfo.z + .5); vSoma = aInfo.w / 255.;
  vec3 n = vec3(aOct, 1. - abs(aOct.x) - abs(aOct.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.); n = normalize(n);
  bool eye = reg > 4.5 && reg < 6.5, glint = reg > 8.5;
  vec3 p = pose(position, 1.02);
  if (eye || glint) {
    vec4 e = p.x > 0. ? uEye[0] : uEye[1]; vec2 g = glint ? uGaze * .4 : uGaze; vec3 d = p - e.xyz;
    d = vec3(d.x * cos(g.x) + d.z * sin(g.x), d.y, d.z * cos(g.x) - d.x * sin(g.x)); d = vec3(d.x, d.y * cos(g.y) + d.z * sin(g.y), d.z * cos(g.y) - d.y * sin(g.y)); p = e.xyz + d;
  }
  if (reg == 7.) p.xz += vec2(sin(uTime * .7 + aTree.y * 40. + p.y * .35), cos(uTime * .6 + aTree.y * 30. + p.y * .3)) * .035 * aTree.x;
  if (reg == 1.) p += sin(uTime * .8 + aTree.y * 30. + p.yzx * .7) * .012 * aTree.x;

  // a neuron travels as one body: soma first, dendrites unfold once it is home
  vec3 r = h3(aTree.y * 971. + 1.), q = h3(aTree.y * 383. + 5.) * 2. - 1.;
  float late = r.x * .32 + .16 * smoothstep(-14., 16., -aRoot.y) * .6, trip = clamp((uForm - late) / .46, 0., 1.), home = 1. - pow(1. - trip, 3.);
  float grow = smoothstep(.0, 1., clamp((uForm - late - .24) / .34, 0., 1.));
  vec3 out3 = normalize(aRoot - uAt + q * 2.5), lost = vec3(q.xy * uSpan, q.z * 12.) + sin(uTime * (.25 + r) + r.yzx * 20.) * .7;
  float push = uBurst * (3. + 13. * r.y * r.y + 2. * r.z), loose = clamp(max(1. - home, uBurst), 0., 1.);
  vec3 arm = turn(normalize(q + .01), loose * (2. + uTime * .12) * (r.z - .5) * 3.) * (p - aRoot);
  p = mix(lost, aRoot, home) + out3 * push + sin(uTime * (.4 + r) + r * 20.) * .5 * uBurst + arm * mix(.32 + .3 * r.y, 1., grow * (1. - uBurst * .55));

  // pointer: shoulder the cells aside
  vec3 off = p - uRayO; off -= uRayD * dot(off, uRayD); float near = length(off), hit = uTouch * exp(-near * near / 3.2);
  vec3 nv = normalize(normalMatrix * n); float front = nv.z;
  if (!eye) p += (off / (near + .4) * .42 + n * .3) * hit * step(-.1, front);

  // firing: a pulse runs from the soma down its own dendrites, waves cross the whole head
  float span = 7. + 11. * r.z, clock = mod(uTime + aTree.y * 97., span) * 5.5, x = aTree.x - clock, fire = exp(-x * x * (x > 0. ? 9. : reg == 0. ? 5. : reg == 1. ? 3. : 1.6)) * step(aTree.x, 14.) * step(r.y, reg == 0. ? .3 : reg == 1. ? .16 : .5);
  if ((reg == 0. || reg == 2. || reg == 4.) && position.z > 6.) fire *= smoothstep(.9, 1.15, length((position.xy - vec2(0., .3)) / vec2(4.6, 5.8))); // no idle sparks on the features
  fire = max(fire * .9, hit * smoothstep(.45, 1., sin(uTime * 9. + aTree.y * 60. - aTree.x * 3.)) * 1.1);
  for (int i = 0; i < 4; i++) { float d = distance(p, uWave[i].xyz) - uWave[i].w * 15.; fire = max(fire, exp(-d * d * 1.6) * (1. - smoothstep(.5, 1.5, uWave[i].w)) * step(.45, r.y) * step(.0001, uWave[i].w)); }
  if (eye || reg > 7.5) fire = 0.;
  fire = smoothstep(.25, .8, fire) * smoothstep(.55, 1., uForm);

  vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
  gl_Position.z -= .0022 * gl_Position.w * (reg == 1. ? 2. : eye || glint ? .15 : 1.);

  float shut = eye || glint ? 1. - smoothstep(.72, .95, uBlink) * step(.9, uForm) : reg == 8. ? smoothstep(.85, 1., uForm) * (1. - smoothstep(.0, .1, uBurst)) : 1.;
  bool strand = reg == 1. || reg == 2. || reg == 3. || reg == 7.;
  float seen = reg == 1. ? smoothstep(-.3, .25, front) : reg == 7. ? .75 : smoothstep(-.02, .38, front); seen = mix(seen, .8, loose) * shut;
  float rim = pow(1. - clamp(front, 0., 1.), 3.) * (reg == 1. ? .26 : .12) * (1. - loose);
  float skin = reg == 0. || reg == 4. ? 1. : 0.;
  float t = clamp(tone, 0., 1.); t = skin > .5 || eye || reg == 8. ? clamp((t - .04) / .68, 0., 1.) : t;
  t = mix(t + rim, .55, loose * .7);
  vec3 deep = vec3(.20, .175, .15), ash = vec3(.80, .745, .66), bone = vec3(.965, .95, .915), col;
  if (strand) col = mix(deep, ash, clamp(t * 1.55, 0., 1.)); else col = t < .5 ? mix(deep, ash * .78, t * 2.) : mix(ash * .78, bone, t * 2. - 1.);
  col *= 1. - (eye || glint ? .5 : .4) * uDim;
  col = mix(col, vec3(.93, .70, .38), clamp(fire, 0., 1.));
  float a = seen * (strand ? .28 + .85 * t : .18 + .95 * t);
  a = mix(a, seen, clamp(fire * 1.4, 0., 1.));
  if (uLine > .5) a *= strand ? .95 : eye ? .8 : (.3 + .5 * t) * (1. - .4 * smoothstep(0., 5., aTree.x));
  vColor = vec4(col, clamp(a, 0., 1.));
  float s = size * uSizeK * (strand ? .085 : eye ? .15 : .05 + .075 * t) * (1. + fire * (reg == 0. ? .25 : .7)) * (1. + vSoma * loose * .5);
  gl_PointSize = clamp(s * uPx / -mv.z, 1., 40.);
}`;

export const cellFrag = /* glsl */`
uniform float uLine;
varying vec4 vColor;
varying float vSoma;
void main() {
  float a = vColor.a;
  if (uLine < .5) { float r = length(gl_PointCoord - .5) * 2.; a *= 1. - smoothstep(.62, 1., r); if (vSoma > .5) a *= .72 + .28 * smoothstep(.2, .5, r); }
  if (a < .012) discard;
  gl_FragColor = vec4(vColor.rgb * a, a);
}`;
