import * as THREE from 'three'

// Scene -> glow pyramid -> screen. The antialiased image is resolved once, and the glow never touches full size.
const LEVELS = 5
const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'
const pass = (frag, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: 'varying vec2 vUv;\n' + frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra })

export class Post {
  constructor(renderer, scene, camera, samples) {
    Object.assign(this, { renderer, scene, camera }); this.strength = 0.4
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples })
    this.mips = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }))
    const src = () => ({ t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } })
    this.down = pass(`uniform sampler2D t; uniform vec2 px; uniform float cut;
vec3 s(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(12.)); float m = max(c.r, max(c.g, c.b)); return cut > 0. ? c * smoothstep(cut * .8, cut * 1.5, m) / (1. + m * .12) : c; }
void main(){ gl_FragColor = vec4(s(vec2(0.)) * .5 + (s(vec2(-1.)) + s(vec2(1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.))) * .125, 1.); }`, src())
    this.up = pass(`uniform sampler2D t; uniform vec2 px;
void main(){ vec3 c = vec3(0.); c += texture2D(t, vUv + vec2(-2.,0.)*px).rgb + texture2D(t, vUv + vec2(2.,0.)*px).rgb + texture2D(t, vUv + vec2(0.,2.)*px).rgb + texture2D(t, vUv + vec2(0.,-2.)*px).rgb;
c += 2. * (texture2D(t, vUv + vec2(-1.,1.)*px).rgb + texture2D(t, vUv + vec2(1.,1.)*px).rgb + texture2D(t, vUv + vec2(1.,-1.)*px).rgb + texture2D(t, vUv - px).rgb);
gl_FragColor = vec4(c / 12. * .9, 1.); }`, src(), { blending: THREE.AdditiveBlending, transparent: true })
    this.out = pass(`uniform sampler2D t, g; uniform float k;
void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb + texture2D(g, vUv).rgb * k, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`, { t: { value: this.main.texture }, g: { value: this.mips[0].texture }, k: { value: 0 } }, { toneMapped: true })
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.out); this.quad.frustumCulled = false
    this.qs = new THREE.Scene().add(this.quad); this.qc = new THREE.Camera()
  }
  setSize(w, h) {
    this.main.setSize(w, h)
    this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))))
  }
  draw(mat, from, to, cut = 0) {
    if (from) { mat.uniforms.t.value = from.texture; mat.uniforms.px.value.set(1 / from.width, 1 / from.height); mat.uniforms.cut.value = cut }
    this.quad.material = mat; this.renderer.setRenderTarget(to); this.renderer.render(this.qs, this.qc)
  }
  render() {
    const r = this.renderer, m = this.mips
    r.setRenderTarget(this.main); r.render(this.scene, this.camera)
    r.autoClear = false
    for (let i = 0; i < LEVELS; i++) this.draw(this.down, i ? m[i - 1] : this.main, m[i], i ? 0 : 1.25)
    for (let i = LEVELS - 1; i > 0; i--) this.draw(this.up, m[i], m[i - 1])
    this.out.uniforms.k.value = this.strength; this.draw(this.out, null, null)
    r.autoClear = true
  }
  dispose() { this.main.dispose(); this.mips.forEach(x => x.dispose()) }
}
