import * as THREE from 'three'

// Draped velvet that only shows where the light falls
export function backdrop() {
  const u = {
    uCol: { value: new THREE.Color() }, uPt: { value: new THREE.Vector2(0, 0) }, uAspect: { value: 1 },
    uTime: { value: 0 }, uPower: { value: 1 }, uDim: { value: 1 }, uDay: { value: 1 }, uNight: { value: new THREE.Color('#2f251b') },
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false, uniforms: u,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: /* glsl */ `
varying vec2 vP; uniform vec3 uCol, uNight; uniform float uDay; uniform vec2 uPt; uniform float uAspect, uTime, uPower, uDim;
float h(vec2 p){
  p = mat2(.82,-.57,.57,.82) * p;
  float t = uTime * .035;
  float w = sin(p.y * 1.1 + t) * .9 + sin(p.y * 2.3 - p.x * .7 - t * 1.3) * .35;
  float a = sin(p.x * 2.1 + w * 1.3), b = sin(p.x * 4.7 + w * 2.1 + 1.7);
  return a * .6 + b * .18 + .12 * sin(p.x * 9. + w * 3.);
}
float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 p = vP * vec2(uAspect, 1.) * 1.25, l = uPt * vec2(uAspect, 1.) * 1.25;
  float e = .012, c = h(p);
  vec3 n = normalize(vec3((c - h(p + vec2(e, 0.))) / e, (c - h(p + vec2(0., e))) / e, 3.1));
  vec3 L = vec3(l - p, .75); float d = length(L); L /= d;
  float at = 1. / (1. + d * d * 1.15);
  float df = max(dot(n, L), 0.);
  float rim = pow(1. - abs(dot(n, normalize(vec3(0., 0., 1.) + L))) * .5, 3.);
  vec3 col = uNight * (.26 + .06 * c + uPower * at * (1.2 * df * df + rim * 1.9 * df));
  col += uNight * .22 * (1. - smoothstep(0., 1.9, length(vP - vec2(.2, .5))));
  col *= 1. - .34 * smoothstep(.6, 1.6, length(vP));
  // Day: a plaster wall with window light falling across it
  vec2 w = vP * vec2(uAspect, 1.);
  float k = dot(w, vec2(.50, .86)) - uPt.x * .10 - uPt.y * .16;
  float soft = .07 + .05 * w.y;
  float sun = smoothstep(-.62 - soft, -.62 + soft, k) * (1. - smoothstep(.16 - soft, .16 + soft, k)) + smoothstep(.42 - soft, .42 + soft, k) * (1. - smoothstep(1.35 - soft, 1.35 + soft, k));
  float grain = (rnd(floor(gl_FragCoord.xy * .5)) - .5) * .008;
  vec3 day = uCol * mix(vec3(.90, .885, .865), vec3(1.015, 1.01, 1.), sun) + grain;
  day *= 1. - .07 * smoothstep(.7, 1.7, length(vP));
  col = mix(col, day, uDay);
  col *= uDim;
  col += (rnd(gl_FragCoord.xy + uTime) - .5) * .006;
  gl_FragColor = vec4(max(col, 0.), 1.);
}`,
  }))
  mesh.frustumCulled = false; mesh.renderOrder = -10
  return { mesh, u }
}

// Splinters of spectrum thrown on the wall behind the stone, on the side away from the light
export function fire(count = 64) {
  const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry()
  g.index = q.index; g.setAttribute('position', q.attributes.position)
  const ax = [], sd = []
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) / count) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996
    ax.push(r * Math.cos(a), y, r * Math.sin(a)); sd.push((i * 0.618) % 1)
  }
  g.setAttribute('aAxis', new THREE.InstancedBufferAttribute(new Float32Array(ax), 3))
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(sd), 1))
  g.instanceCount = count
  const u = { uGem: { value: new THREE.Vector3() }, uLight: { value: null }, uRot: { value: new THREE.Matrix3() }, uPower: { value: 1 }, uSize: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uDay: { value: 1 } }
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u,
    vertexShader: /* glsl */ `
attribute vec3 aAxis; attribute float aSeed; uniform vec3 uGem, uLight; uniform mat3 uRot; uniform float uPower, uSize;
varying vec2 vQ; varying float vA; varying float vS;
void main(){
  vec3 L = normalize(uLight - uGem), a = normalize(uRot * aAxis);
  vec3 r = normalize(a * 1.15 - L);
  float ok = (1. - smoothstep(-.4, -.12, r.z));
  float t = (-3.2 - uGem.z) / min(r.z, -.1);
  vec3 c = uGem + r * t;
  vec2 dir = normalize(c.xy - uGem.xy + 1e-4), nrm = vec2(-dir.y, dir.x);
  float far = length(c.xy - uGem.xy);
  float k = fract(aSeed * 7.3);
  float len = (.16 + .17 * far) * (.45 + aSeed) * uSize, wid = (.10 + .34 * k * k) * (.7 + far * .28) * uSize;
  c.xy += dir * position.x * len + nrm * position.y * wid;
  vQ = position.xy + .5; vS = aSeed; vA = ok * uPower * (.35 + .65 * fract(aSeed * 13.7)) / (1. + far * .28);
  gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.);
}`,
    fragmentShader: /* glsl */ `
varying vec2 vQ; varying float vA; varying float vS; uniform vec3 uTint; uniform float uDay;
void main(){
  float y = (vQ.y - .5) * 2., x = vQ.x + y * y * (.10 + .16 * vS);
  float w = mix(.15, .27, fract(vS * 5.1));
  vec3 q = (vec3(x) - vec3(.36, .54, .72)) / w;
  vec3 c = exp(-q * q * 1.6);
  float a = pow(max(1. - y * y, 0.), 1.6) * smoothstep(0., .12, vQ.x) * (1. - smoothstep(.86, 1., vQ.x));
  a *= .72 + .28 * sin(y * (5. + 9. * vS) + vS * 40.);
  float k = a * vA, m = max(c.r, max(c.g, c.b));
  vec3 hue = c / max(m, .05);
  gl_FragColor = vec4(mix(c * uTint * k * .5, (hue * 1.15 + .12) * m * min(k, 1.) * .62, uDay), uDay * m * min(k, 1.) * .62);
}`,
  }))
  mesh.frustumCulled = false; mesh.renderOrder = -5
  return { mesh, u }
}
