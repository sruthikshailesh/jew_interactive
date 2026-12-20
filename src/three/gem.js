import * as THREE from 'three'
import { cutPlanes, roughFor, smooth, facets, FULL } from './cuts.js'

// Shared by every stone: the studio, the visitor's light
export const shared = {
  uEnv: { value: null },
  uLight: { value: new THREE.Vector3(0, 2, 4) },
  uPower: { value: 1 },
  uAmbient: { value: 1 },
  uDay: { value: 1 },
}

export const STONES = {
  diamond: { absorb: [0.02, 0.01, 0], ior: 2.417, disp: 0.085 },
  ruby: { absorb: [0.02, 2.7, 1.25], ior: 2.1, disp: 0.04 },
  sapphire: { absorb: [2.7, 1.25, 0.08], ior: 2.1, disp: 0.03 },
  emerald: { absorb: [3.2, 0.34, 1.3], ior: 2.0, disp: 0.03 },
  amethyst: { absorb: [0.8, 2.5, 0.16], ior: 2.1, disp: 0.04 },
  citrine: { absorb: [0.03, 0.5, 2.6], ior: 2.1, disp: 0.03 },
}

const vert = /* glsl */ `
out vec3 vPos; flat out vec3 vCam; flat out vec3 vL; flat out mat3 vR; flat out vec4 vZ; flat out vec4 vW;
void main(){
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = M * instanceMatrix;
  #endif
  vCam = (inverse(M) * vec4(cameraPosition, 1.)).xyz;
  mat3 R = mat3(M); float s = length(R[0]); vR = R / max(s, 1e-5);
  vL = normalize(uLight - M[3].xyz);
  mat4 P = transpose(projectionMatrix * viewMatrix * M);
  vZ = P[2]; vW = P[3];
  vPos = position;
  gl_Position = projectionMatrix * viewMatrix * M * vec4(position, 1.);
}`

const frag = /* glsl */ `
in vec3 vPos; flat in vec3 vCam; flat in vec3 vL; flat in mat3 vR; flat in vec4 vZ; flat in vec4 vW;
uniform samplerCube uEnv; uniform vec4 uP[N];
uniform vec3 uAbsorb, uWarm; uniform float uBevel, uFill, uIor, uDisp, uPower, uAmbient, uRough, uGlow, uDay;

float lobe(vec3 d, float soft){
  float k = max(dot(d, vL), 0.);
  return uPower * (pow(k, 18.) * .6 + pow(k, 160. / (1. + soft)) * 8. + pow(k, 1500.) * 60. * exp(-soft));
}
vec3 env(vec3 d, float soft){
  vec3 w = vR * d;
  vec3 c = textureLod(uEnv, vec3(-w.x, w.yz), soft * 1.5).rgb * uAmbient;
  c *= .16 + .55 * smoothstep(.0, 2.4, c.g);
  c += uWarm * (1. - smoothstep(-.9, .15, w.y)) * .42 * uAmbient;
  // In the lavender rooms the stones also drink in the pale walls
  c += uDay * uAmbient * mix(vec3(.12,.11,.10), vec3(.66,.645,.62), smoothstep(-.7, .75, w.y + .35 * sin(w.x * 5.))) * .62 * uFill;
  c += (1. - uDay) * uAmbient * vec3(.055, .045, .036) * (1. + w.y);
  return c + lobe(w, soft);
}
float schlick(float c){ float f = pow(1. - clamp(c, 0., 1.), 5.); return .172 + .828 * f; }
float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }

vec4 trace(vec3 o, vec3 d, out float depth){
  depth = 1.;
  float tN = -1e9, t2 = -1e9, tF = 1e9; vec3 n = vec3(0.);
  for (int i = 0; i < N; i++) {
    float nd = dot(uP[i].xyz, d), t = (uP[i].w - dot(uP[i].xyz, o)) / nd;
    if (nd < 0.) { if (t > tN) { if (dot(n, uP[i].xyz) < .9995) t2 = tN; tN = t; n = uP[i].xyz; } else if (t > t2 && dot(n, uP[i].xyz) < .9995) t2 = t; } else tF = min(tF, t);
  }
  float m = tF - tN, edge = clamp(m / max(fwidth(m), 1e-5) + .5, 0., 1.);
  if (m <= 0.) return vec4(0.);

  vec3 p = o + d * tN;
  vec4 q = vec4(p, 1.);
  depth = clamp(dot(vZ, q) / dot(vW, q) * .5 + .5, 0., 1.);

  vec3 ng = n;
  if (uRough > .001) {
    vec3 w = p * 2.6;
    vec3 j = vec3(noise(w), noise(w + 7.), noise(w + 13.)) - .5;
    j += .5 * (vec3(noise(w * 4.), noise(w * 4. + 7.), noise(w * 4. + 13.)) - .5);
    n = normalize(n + j * .5 * uRough);
  }

  float F = schlick(dot(-d, n));
  vec3 col = env(reflect(d, n), .4) * F;
  vec3 r = refract(d, n, 1. / uIor), thr = vec3(1. - F);
  float len = 0.;
  for (int b = 0; b < BOUNCES; b++) {
    float sf = .5 + float(b) * .55;
    float t = 1e9; vec3 h = vec3(0.);
    for (int i = 0; i < N; i++) {
      float nd = dot(uP[i].xyz, r);
      if (nd > 1e-4) { float k = (uP[i].w - dot(uP[i].xyz, p)) / nd; if (k < t) { t = k; h = uP[i].xyz; } }
    }
    t = max(t, 0.); p += r * t; len += t;
    vec3 g = refract(r, -h, uIor);
    if (dot(g, g) > 0.) {
      float F2 = schlick(dot(g, h));
      vec3 a = refract(r, -h, uIor - uDisp), c = refract(r, -h, uIor + uDisp);
      if (dot(c, c) == 0.) c = g;
      vec3 s = vec3(env(a, sf).r, env(g, sf).g, env(c, sf).b);
      col += thr * (1. - F2) * s * exp(-uAbsorb * len);
      thr *= F2;
    }
    r = reflect(r, h);
    if (thr.g < .02) break;
  }
  col += thr * env(r, 3.) * .6 * exp(-uAbsorb * len);

  // The polished line where two facets meet
  float gap = tN - t2, line = 1. - smoothstep(0., 1.6, gap / max(fwidth(gap), 1e-5));
  col += line * uBevel * (1. - uRough) * exp(-uAbsorb * 1.1) * (vec3(.33, .32, .30) * uAmbient + env(reflect(d, normalize(n + vec3(0., .35, 0.))), 1.5) * .28);

  // Uncut stone: frosted skin, hardly any fire
  if (uRough > .001) {
    vec3 wn = normalize(vR * n);
    float df = max(dot(wn, vL), 0.);
    float grain = noise(p * 22.) * .5 + noise(p * 60.) * .5;
    float fres = pow(1. - abs(dot(d, ng)), 2.5);
    vec3 milk = vec3(.60, .575, .54) * (.16 * uAmbient + .62 * df * min(uPower, 1.6)) * (.82 + .3 * grain) + vec3(.50, .45, .37) * fres * .8;
    col = mix(col, milk + min(col, vec3(1.)) * .34, uRough * .86);
  }
  col *= uGlow;
  if (!(dot(col, col) < 1e8)) col = vec3(.2);
  return vec4(col / (1. + max(col.r, max(col.g, col.b)) * .13), edge);
}
void main(){
  vec3 o = vCam, v = vPos - vCam, d = normalize(v); float z0, z1;
  #if SS > 1
    vec3 j = dFdx(v) * .25 + dFdy(v) * .25;
    vec4 a = trace(o, normalize(v + j), z0), b = trace(o, normalize(v - j), z1);
    pc_fragColor = vec4((a.rgb * a.a + b.rgb * b.a) / max(a.a + b.a, 1e-4), (a.a + b.a) * .5); gl_FragDepth = min(z0, z1);
  #else
    pc_fragColor = trace(o, d, z0); gl_FragDepth = z0;
  #endif
  if (pc_fragColor.a < .01) discard;
}`

const box = new THREE.BoxGeometry(2.5, 2.1, 2.5)

export function gemMaterial(planes, stone = 'diamond', { bounces = 5, glow = 1, bevel = 0, ss = 1 } = {}) {
  const s = STONES[stone]
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: 'uniform vec3 uLight;\n' + vert,
    fragmentShader: frag.replace('in vec3 vPos;', 'layout(location = 0) out highp vec4 pc_fragColor;\nin vec3 vPos;'),
    defines: { N: planes.length, BOUNCES: bounces, SS: ss },
    transparent: true,
    uniforms: {
      ...shared,
      uP: { value: planes.map(p => new THREE.Vector4(...p)) },
      uAbsorb: { value: new THREE.Vector3(...s.absorb) },
      uIor: { value: s.ior }, uDisp: { value: s.disp },
      uWarm: { value: new THREE.Color(0.5, 0.32, 0.12) },
      uRough: { value: 0 }, uGlow: { value: glow }, uBevel: { value: bevel }, uFill: { value: stone === 'diamond' ? 1 : 0.5 },
    },
  })
  m.userData = { stone, planes }
  return m
}

export function gems(material, matrices) {
  const m = new THREE.InstancedMesh(box, material, matrices.length)
  matrices.forEach((x, i) => m.setMatrixAt(i, x))
  m.frustumCulled = false
  // Light passes through a stone, but its outline still lands on the wall
  const caster = new THREE.InstancedMesh(hull(material.userData.planes), ghost, matrices.length)
  matrices.forEach((x, i) => caster.setMatrixAt(i, x))
  caster.castShadow = true; caster.frustumCulled = false; caster.userData.ghost = true
  m.add(caster)
  return m
}
const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
export function hull(planes) {
  const pos = []
  for (const f of facets(planes)) for (let i = 1; i < f.length - 1; i++) pos.push(...f[0], ...f[i], ...f[i + 1])
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals()
  return g
}

// The one stone that can be re-cut and can return to rough
export class LiveStone {
  constructor(cut = 'round', stone = 'diamond') {
    const c = cutPlanes(cut)
    this.tag = c.tag
    this.now = c.planes.map(p => [...p])
    this.from = this.now.map(p => [...p]); this.to = c.planes
    this.rough = roughFor(cutPlanes('round').planes)
    this.morph = 1; this.stage = 3
    this.mat = gemMaterial(this.now, stone, { bounces: 5, glow: 1.4, bevel: 1, ss: (globalThis.devicePixelRatio || 1) < 1.5 ? 2 : 1 })
    this.mesh = gems(this.mat, [new THREE.Matrix4()])
    this.mesh.renderOrder = 2
    this.absorb = new THREE.Vector3(...STONES[stone].absorb)
    this.ior = STONES[stone].ior; this.fill = 1
  }
  setCut(cut) { this.from = this.now.map(p => [...p]); this.to = cutPlanes(cut).planes; this.morph = 0 }
  setStone(s) { this.absorb.set(...STONES[s].absorb); this.ior = STONES[s].ior; this.fill = s === 'diamond' ? 1 : 0.5; this.mat.uniforms.uDisp.value = STONES[s].disp }
  update(dt, stage) {
    const u = this.mat.uniforms, k = 1 - Math.exp(-dt * 5)
    u.uAbsorb.value.lerp(this.absorb, k)
    u.uFill.value += (this.fill - u.uFill.value) * k
    u.uIor.value += (this.ior - u.uIor.value) * k
    if (this.morph >= 1 && this.stage === stage) return
    this.morph = Math.min(1, this.morph + dt / 0.9); this.stage = stage
    const e = smooth(this.morph)
    const mix = (a, b, t, o) => {
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t
      const l = Math.hypot(x, y, z) || 1
      o[0] = x / l; o[1] = y / l; o[2] = z / l; o[3] = (a[3] + (b[3] - a[3]) * t) / (t > 0 && t < 1 ? l ** 0.5 : 1)
    }
    for (let i = 0; i < FULL; i++) {
      const n = this.now[i]
      mix(this.from[i], this.to[i], e, n)
      if (stage < 3) mix(this.rough[i], [...n], smooth(stage - this.tag[i]), n)
      u.uP.value[i].set(...n)
    }
    u.uRough.value = 1 - smooth(stage / 1.9)
  }
}
