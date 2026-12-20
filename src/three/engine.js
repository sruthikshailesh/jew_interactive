import * as THREE from 'three'
import gsap from 'gsap'
import { shared, LiveStone, gemMaterial } from './gem.js'
import { smallPlanes, smooth, facetCount } from './cuts.js'
import { backdrop, fire } from './backdrop.js'
import { Post } from './post.js'
import * as J from './jewels.js'
import { PIECES, GEMS } from '../data.js'
import { ping } from '../sound.js'

const STORY = { cut: 'round', stone: 'diamond', metal: 'gold', carat: 1.2, engraving: '' }
const B2 = new THREE.Color('#1c140d')
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lerp = (a, b, t) => a + (b - a) * t
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt))
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const CAM = 9, FOV = 30, VH = 2 * CAM * Math.tan((FOV * Math.PI) / 360)

// Everything the scroll controls, at rest on the opening screen
const REST = { x: 0, y: 0, s: 1, piv: 0, rx: 0.3, ry: 0, sway: 1, drop: 0, sep: 0, cut: 3, box: 1, lid: 1, rise: 1, light: 1, fire: 0.7, hide: 0, coll: 0, at: 0, day: 1 }

export class Engine {
  constructor(canvas, hooks = {}) {
    this.hooks = hooks
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }))
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 40); this.camera.position.z = CAM
    this.makeStudio()

    this.back = backdrop(); this.shards = fire(this.calm ? 30 : 58)
    this.shards.u.uLight = shared.uLight; this.shards.mesh.material.uniforms.uLight = shared.uLight
    this.lamp = new THREE.PointLight(0xfffaf2, 60, 0, 2)
    this.scene.add(this.back.mesh, this.shards.mesh, this.lamp)
    this.makeRing(); this.makePieces()
    this.makeMotes(); this.makeShadow()

    this.ptr = { x: 0.25, y: 0.5, tx: 0.25, ty: 0.5, seen: 0, flare: 0, down: false }
    this.spin = { y: 0, x: 0, vy: 0, vx: 0 }
    this.intro = { lid: 1, rise: 1, light: 1 }
    this.fly = { k: 0 }
    this.gift = { move: 0, lid: 0, rise: 0, glow: 0 }; this.giftOn = false; this.peek = 0
    this.detail = 0; this.detailOn = false
    this.engr = 0; this.engrOn = false
    this.st = { ...REST }; this.vel = new THREE.Color('#efe8dc')
    this.keys = []; this.secs = {}; this.timed = []
    this.active = 0; this.time = 0; this.lastT = 0; this.facets = 57
    this.design = { ...STORY }; this.own = false

    this.post = new Post(r, this.scene, this.camera, (devicePixelRatio || 1) > 1.3 ? 4 : 8)
    this.dpr = Math.min(devicePixelRatio || 1, 2)
    this.sharp = Math.min(this.dpr, Math.max(1, this.dpr * 0.7))
    this.bind(); this.resize()
  }

  makeStudio() {
    const s = new THREE.Scene()
    const add = (col, k, w, h, p) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }))
      m.position.set(...p); m.lookAt(0, 0, 0); s.add(m)
    }
    s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: 'varying vec3 v; void main(){ float u = v.y*.5+.5; gl_FragColor = vec4(mix(vec3(.020,.016,.012), vec3(.27,.25,.23), u*u), 1.); }',
    })))
    add('#ffffff', 5, 7, 4, [1, 11, 3]); add('#ffffff', 4.2, 2.2, 10, [-11, 3, 4]); add('#fff3e2', 3.6, 1.6, 9, [11, 2, 3])
    add('#ffffff', 2.6, 9, 1, [0, 4, 12]); add('#fff6ea', 2.4, 5, 2, [-4, 7, -9]); add('#ffe9cf', 1.6, 6, 1, [3, -8, 6])
    for (let i = 0; i < 26; i++) {
      const y = 1 - ((i + 0.5) / 26) * 1.5, a = i * 2.4, r = Math.sqrt(Math.max(0, 1 - y * y))
      add(i % 3 ? '#ffffff' : '#fff0da', 15, 0.55, 0.55, [r * Math.cos(a) * 12, y * 12, r * Math.sin(a) * 12])
    }
    const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
    const tm = this.renderer.toneMapping; this.renderer.toneMapping = THREE.NoToneMapping
    new THREE.CubeCamera(0.1, 50, rt).update(this.renderer, s)
    shared.uEnv.value = rt.texture
    const p = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = p.fromScene(s, 0.01, 0.1, 50).texture
    this.renderer.toneMapping = tm
  }

  makeRing() {
    const rig = (this.rig = new THREE.Group()), ring = (this.ring = new THREE.Group()), pivot = (this.pivot = new THREE.Group())
    this.metal = J.metalMaterial('gold')
    this.metalTo = new THREE.Color(J.METAL.gold.color); this.warmTo = V(...J.METAL.gold.warm)
    this.band = new THREE.Group()
    this.band.add(new THREE.Mesh(J.bandGeometry({ width: 0.25, thick: 0.11, taper: 0.22 }), this.metal))
    this.paveMat = gemMaterial(smallPlanes('round', 9), 'diamond', { bounces: 2, glow: 2.6 })
    this.pave = J.pave(this.paveMat, { metal: this.metal, from: 0.27, to: 1.3, size: 0.056 })
    this.band.add(this.pave.group)
    // Engraving runs along the inside of the band
    const c = (this.ink = document.createElement('canvas')); c.width = 2048; c.height = 160
    this.inkTex = new THREE.CanvasTexture(c); this.inkTex.anisotropy = 8; this.inkTex.colorSpace = THREE.SRGBColorSpace
    const g = new THREE.BufferGeometry(), pos = [], uv = [], nor = [], idx = [], n = 60, r = 0.928
    for (let i = 0; i <= n; i++) {
      const a = Math.PI + (0.5 - i / n) * 2.0
      for (const v of [0, 1]) { pos.push(Math.sin(a) * r, Math.cos(a) * r, (0.5 - v) * 0.156); uv.push(i / n, v); nor.push(-Math.sin(a), -Math.cos(a), 0) }
      if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3)
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx)
    this.inkMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.inkTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }))
    this.inkMesh.renderOrder = 1
    this.band.add(this.inkMesh)

    this.stone = new LiveStone('round', 'diamond')
    this.head = new THREE.Group()
    ring.add(this.band, this.head, this.stone.mesh)
    this.band.traverse(o => { if (o.isMesh && o.material === this.metal) o.castShadow = true })
    pivot.add(ring); rig.add(pivot)
    this.box = J.makeBox(); rig.add(this.box.group)
    // Warm light that spills out when the visitor opens the box
    this.spill = new THREE.PointLight(0xffc98a, 0, 0, 2); this.spill.position.set(0, 0.55, 0.2); this.box.group.add(this.spill)
    this.scene.add(rig)
    this.size = this.sizeTo = 0.44; this.headCut = ''
    this.seat()
  }

  seat(cut = 'round') {
    const s = this.size
    if (this.headCut !== cut || Math.abs(this.headSize - s) > 0.006) {
      this.head.traverse(o => o.geometry?.dispose?.())
      this.head.clear(); this.head.add(J.setting(cut, s, this.metal)); this.head.traverse(o => { o.castShadow = o.isMesh }); this.headCut = cut; this.headSize = s
    }
    this.seatY = 1.03 + s * 0.95
  }

  // Dust that drifts through the beam
  makeMotes() {
    const n = 150, p = new Float32Array(n * 3), s = new Float32Array(n)
    for (let i = 0; i < n; i++) { p[i * 3] = ((i * 0.618) % 1) * 11 - 5.5; p[i * 3 + 1] = ((i * 0.381 + 0.1) % 1) * 6 - 3; p[i * 3 + 2] = ((i * 0.271) % 1) * 3.4 - 1.4; s[i] = (i * 0.73) % 1 }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1))
    this.motes = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uL: shared.uLight, uPx: { value: 1 }, uPower: shared.uPower, uDay: shared.uDay },
      vertexShader: `attribute float aS; uniform float uT, uPx, uPower, uDay; uniform vec3 uL; varying float vA;
void main(){ vec3 q = position; q.y = mod(q.y + 3. + uT * (.03 + .05 * aS), 6.) - 3.; q.x += sin(uT * .25 + aS * 40.) * .25;
  float d = length(q.xy - uL.xy); vA = (1. - uDay) * (.10 + 1.1 / (1. + d * d * 1.6)) * (.55 + .45 * sin(uT * (.8 + aS) + aS * 60.)) * min(uPower, 1.6);
  gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); gl_PointSize = uPx * (1.6 + 3.8 * aS * aS); }`,
      fragmentShader: `varying float vA; uniform float uDay; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = max(1. - r, 0.); gl_FragColor = vec4(mix(vec3(1.7, 1.4, 1.0), vec3(1.3), uDay), a * a * vA); }`,
    }))
    this.motes.frustumCulled = false; this.motes.renderOrder = 3; this.scene.add(this.motes)
  }

  // Everything on show throws a real shadow on the wall behind it
  makeShadow() {
    const l = (this.key = new THREE.DirectionalLight(0xfff6ea, 1.1))
    l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.radius = 5; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02
    Object.assign(l.shadow.camera, { left: -6, right: 6, top: 4.5, bottom: -4.5, near: 1, far: 22 })
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 18), new THREE.ShadowMaterial({ color: 0x3a2410, opacity: 0.3 }))
    this.wall.position.z = -1.75; this.wall.receiveShadow = true; this.wall.renderOrder = -8
    this.scene.add(l, l.target, this.wall)
  }

  makePieces() {
    const make = { kiran: J.solitaire, sandhya: J.trilogyRing, boond: J.dropEarrings, chandni: J.pendant, kamal: J.lotusStuds, tara: J.bangle, taj: J.crown, rani: J.queenNecklace, noor: J.bells, jamuni: J.cocktailRing, bindiya: J.browJewel, mayur: J.peacock }
    const pose = { kiran: [0.42, -0.5, 1.02], sandhya: [0.45, 0.42, 1.02], boond: [0.05, 0.12, 1.08], chandni: [0.05, -0.15, 1.15], kamal: [0.1, 0.1, 1], tara: [0.42, -1.02, 1], taj: [0.16, -0.16, 1.02], rani: [0.04, 0.1, 1.06], noor: [0.12, 0.1, 1.14], jamuni: [0.62, -0.5, 0.98], bindiya: [0.04, -0.1, 1.06], mayur: [0.04, 0.1, 1.06] }
    this.pieces = PIECES.map(p => {
      const o = make[p.id](); o.pose = pose[p.id]; o.vel = new THREE.Color(p.velvet); o.id = p.id
      o.pop = 0; o.group.visible = false; this.scene.add(o.group)
      return o
    })
  }

  // ---------- input ----------
  bind() {
    const ui = e => !e.target.closest?.('.boxhit') && e.target.closest?.('button, a, input, .panel, .drawer, header')
    this.off = []
    const on = (t, n, f, o) => { t.addEventListener(n, f, o); this.off.push(() => t.removeEventListener(n, f, o)) }
    const move = e => {
      const p = this.ptr
      p.tx = (e.clientX / innerWidth) * 2 - 1; p.ty = 1 - (e.clientY / innerHeight) * 2; p.seen = this.time
      if (p.down) {
        const dx = e.clientX - p.lx, dy = e.clientY - p.ly
        this.spin.y += dx * 0.0085; this.spin.x = clamp(this.spin.x + dy * 0.004, -0.7, 0.9)
        this.spin.vy = dx * 0.5
      }
      p.lx = e.clientX; p.ly = e.clientY
    }
    on(window, 'pointermove', move, { passive: true })
    on(window, 'pointerdown', e => {
      move(e)
      if (ui(e)) return
      this.ptr.down = true; document.documentElement.classList.add('grabbing')
      gsap.killTweensOf(this.ptr, 'flare'); gsap.to(this.ptr, { flare: 1, duration: 0.12 }); ping((Math.random() * 10) | 0)
    }, { passive: true })
    const up = () => {
      if (!this.ptr.down) return
      this.ptr.down = false; document.documentElement.classList.remove('grabbing')
      gsap.to(this.ptr, { flare: 0, duration: 1.1, ease: 'power3.out' })
    }
    on(window, 'pointerup', up); on(window, 'pointercancel', up); on(window, 'blur', up)
    on(window, 'resize', () => this.resize())
    on(document, 'visibilitychange', () => { this.lastT = 0 })
  }

  // ---------- scroll keyframes ----------
  resize() {
    const w = innerWidth, h = innerHeight
    this.w = w; this.h = h
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false)
    this.post.setSize(Math.round(w * this.dpr), Math.round(h * this.dpr))
    this.back.u.uAspect.value = w / h
    this.VW = VH * (w / h)
    this.measure()
  }

  measure() {
    document.querySelectorAll('[data-scene]').forEach(el => {
      const top = el.getBoundingClientRect().top + scrollY
      this.secs[el.dataset.scene] = { top, span: Math.max(1, el.offsetHeight - innerHeight), h: el.offsetHeight }
    })
    this.timed = [...document.querySelectorAll('[data-in]')].map(el => ({ el, sec: el.closest('[data-scene]').dataset.scene, a: +el.dataset.in, b: +el.dataset.out }))
    this.lits = [...document.querySelectorAll('.lit')]
    this.anchorEls = [...document.querySelectorAll('[data-anchor]')].map(el => ({ el, id: el.dataset.anchor, line: document.querySelector(`line[data-line="${el.dataset.anchor}"]`), dot: document.querySelector(`circle[data-line="${el.dataset.anchor}"]`) }))
    const tall = (this.tall = this.w / this.h < 0.85), VW = this.VW
    const right = clamp(VW * 0.22, 0.7, 1.9), big = tall ? VW / 1.28 : 2.75
    const S = tall ? Math.min(0.72, VW / 3.5) : Math.min(0.94, VW / 6.4)
    const k = [], add = (sec, p, set) => {
      const s = this.secs[sec]; if (!s) return
      k.push({ y: s.top + p * s.span, v: { ...(k.at(-1)?.v ?? REST), ...set } })
    }
        const mid = tall ? { x: 0, y: 0.35, s: S * 0.86 } : { x: right * 0.9, y: -0.1, s: S * 0.92 }
    add('unbox', -0.4, { ...mid, y: mid.y - 0.5, rx: 0.36, ry: -0.5, lid: 0, rise: 0, fire: 0, sway: 1 })
    add('unbox', 0.08, { y: mid.y })
    add('unbox', 0.42, { lid: 1, rx: 0.3 })
    add('unbox', 0.5, { rise: 0.12 })
    add('unbox', 0.82, { rise: 1, fire: 0.8 })
    add('unbox', 1, { ry: -0.36 })
    add('cut', -0.02, { box: 0, rx: 0.5, ry: -0.2 })
    add('cut', 0.1, { drop: 1, piv: 1, s: big * 0.8, x: tall ? 0 : right * 0.42, y: tall ? 0.85 : 0.28, rx: 0.5, cut: 2.6, fire: 0.6, day: 0 })
    add('cut', 0.2, { cut: 0, s: big, fire: 0 })
    add('cut', 0.33, { cut: 0, ry: 0.5 })
    add('cut', 0.48, { cut: 1, fire: 0.2 })
    add('cut', 0.56, {})
    add('cut', 0.7, { cut: 2, ry: 0.9, rx: 0.75, fire: 0.6 })
    add('cut', 0.76, {})
    add('cut', 0.88, { cut: 3, fire: 1.5 })
    add('cut', 1, { ry: 1.2 })
    add('make', 0.12, { day: 1, drop: 0, sep: 1, piv: 0.42, s: tall ? S * 0.74 : S * 0.8, x: 0, y: tall ? -0.12 : -0.32, rx: 0.34, ry: -0.5, fire: 0.6, sway: 0.5 })
    add('make', 0.62, { ry: 0.35 })
    add('make', 0.86, { sep: 0, piv: 0, rx: 0.4, fire: 1.3, s: S * 1.05 })
    add('make', 1, { ry: 0.1 })
    add('collection', -0.02, { y: 4.6, coll: 0, sway: 1, hide: 1 })
    add('collection', 0.02, { coll: 1 })
    add('collection', 0.98, { coll: 1, at: 1 })
    add('collection', 1, { x: tall ? 0 : -right * 0.82, y: -4.6, s: tall ? S * 0.8 : S * 1.12, rx: 0.42, ry: -0.45 })
    add('atelier', 0, { coll: 0, hide: 0, rx: 0.66, ry: -0.86, y: tall ? 1.18 : -0.05, piv: 0.03, fire: 1 })
    add('atelier', 1, {})
    const end = tall ? { x: 0, y: 1.22, s: S * 0.6 } : { x: 0, y: 1.12, s: S * 0.56 }
    add('close', 0.12, { ...end, box: 0, fire: 0.4, rx: 0.3, ry: -0.3 })
    add('close', 0.4, { y: end.y - (tall ? 0.5 : 0.72), box: 1, rise: 1, lid: 1, sway: 0, day: 1 })
    add('close', 0.62, { rise: 0, day: 1 })
    add('close', 0.8, { y: end.y, lid: 0, day: 0, light: 0.6, fire: 0, ry: 0 })
    add('close', 1, { light: 0.5, ry: 0.1 })
    this.keys = k
  }

  sample(y) {
    const k = this.keys; if (!k.length) return REST
    if (y <= k[0].y) return k[0].v
    for (let i = 1; i < k.length; i++)
      if (y < k[i].y) {
        const a = k[i - 1], b = k[i], t = (y - a.y) / (b.y - a.y || 1), e = smooth(t), o = {}
        for (const n in b.v) o[n] = lerp(a.v[n], b.v[n], n === 'at' ? t : e)
        return o
      }
    return k.at(-1).v
  }
  progress(sec, y = scrollY) { const s = this.secs[sec]; return s ? (y - s.top) / s.span : 0 }

  // ---------- public actions ----------
  open() { this.hooks.opened?.() }
  setDesign(d) { this.wish = { ...d }; if (this.own) this.apply(d) }
  // Above the collection the ring tells its own story; below it, it is the visitor's
  apply(d) {
    const o = this.design; this.design = { ...d }
    if (o.cut !== d.cut) { this.stone.setCut(d.cut); this.flash(0.8) }
    if (o.stone !== d.stone) { this.stone.setStone(d.stone); this.flash(0.8) }
    if (o.metal !== d.metal) { this.metalTo.set(J.METAL[d.metal].color); this.warmTo.set(...J.METAL[d.metal].warm); this.flash(0.4) }
    this.sizeTo = 0.44 * Math.cbrt(d.carat / 1.2) * { round: 1, cushion: 1, oval: 1.14, pear: 1.2, marquise: 1.34, emerald: 1.14 }[d.cut]
    if (o.engraving !== d.engraving) this.writeInk(d.engraving)
  }
  writeInk(text) {
    const c = this.ink, x = c.getContext('2d')
    x.clearRect(0, 0, c.width, c.height)
    x.font = 'italic 600 128px "Playfair Display Variable", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'
    x.fillStyle = 'rgba(255,244,214,.55)'; x.fillText(text, c.width / 2, 87)
    x.fillStyle = 'rgb(24,10,2)'; x.fillText(text, c.width / 2, 83)
    this.inkTex.needsUpdate = true
  }
  // The closing box is a present: lid first, then the light, then the ring
  openGift() {
    if (this.giftOn) return
    this.giftOn = true; this.peek = 0
    const g = this.gift, T = this.calm ? 0.01 : 1
    this.giftTl?.kill()
    this.giftTl = gsap.timeline()
      .to(g, { move: 1, duration: 1.1 * T, ease: 'power3.inOut' }, 0)
      .to(g, { lid: 1, duration: 1.3 * T, ease: 'power3.inOut' }, 0.35 * T)
      .to(g, { glow: 1, duration: 1.2 * T, ease: 'power2.out' }, 0.6 * T)
      .to(g, { rise: 1, duration: 1.5 * T, ease: 'power3.inOut' }, 0.95 * T)
      .call(() => { this.flash(1); ping(7, 0.07); setTimeout(() => ping(9, 0.07), 110) }, null, 1.9 * T)
    ping(2, 0.07)
  }
  closeGift() {
    if (!this.giftOn) return
    this.giftOn = false
    const g = this.gift, T = this.calm ? 0.01 : 1
    this.giftTl?.kill()
    this.giftTl = gsap.timeline()
      .to(g, { rise: 0, duration: 0.8 * T, ease: 'power2.inOut' }, 0)
      .to(g, { glow: 0, duration: 0.8 * T }, 0.3 * T)
      .to(g, { lid: 0, duration: 0.8 * T, ease: 'power2.inOut' }, 0.5 * T)
      .to(g, { move: 0, duration: 0.9 * T, ease: 'power3.inOut' }, 0.6 * T)
    ping(0, 0.06)
  }
  // The scroll position says where the box rests; an open gift brings it forward
  gifted(v) {
    const g = this.gift, m = g.move
    if (m < 0.001 && g.lid < 0.001 && !this.peek) return v
    const tall = this.tall, size = tall ? Math.min(0.52, this.VW / 4.9) : Math.min(0.78, this.VW / 8)
    return { ...v,
      x: lerp(v.x, tall ? 0 : -this.VW * 0.17, m), y: lerp(v.y, tall ? 1.2 : 0.02, m), s: lerp(v.s, size, m), ry: lerp(v.ry, tall ? -0.25 : 0.32, m),
      lid: Math.max(v.lid, g.lid, this.peek * 0.16), rise: Math.max(v.rise, g.rise),
      light: lerp(v.light, 1, g.glow), fire: lerp(v.fire, 1.3, g.glow * g.rise) }
  }
  flash(k = 1) { gsap.killTweensOf(this.ptr, 'flare'); gsap.fromTo(this.ptr, { flare: k }, { flare: 0, duration: 1.2, ease: 'power3.out' }) }
  setDetail(on) { this.detailOn = on; this.spin.vy = on ? 9 : -6 }
  focusEngraving(on) { this.engrOn = on }
  // Shrink the current piece into the bag, then bring it back
  toBag(done) {
    this.flash(0.9)
    gsap.timeline().to(this.fly, { k: 1, duration: this.calm ? 0.01 : 0.75, ease: 'power3.in', onComplete: done })
      .set(this.fly, { k: -1 }, '+=.15').to(this.fly, { k: 0, duration: 0.9, ease: 'power3.out' })
  }

  // ---------- frame ----------
  start() {
    const loop = t => {
      this.raf = requestAnimationFrame(loop)
      if (document.hidden) return
      const raw = this.lastT ? Math.min(0.05, (t - this.lastT) / 1000) : 0.016
      if (this.lastT) this.pace(t - this.lastT)
      this.lastT = t
      // Even out uneven frame times so motion glides
      this.sdt = lerp(this.sdt ?? raw, raw, 0.25)
      this.lenis?.raf(t)
      const u = this.secs.unbox
      if (u && scrollY < u.top - innerHeight * 1.02) { this.time += raw; this.hooks.still?.(this.ptr, this.w, this.h); return }
      this.frame(this.sdt)
    }
    this.raf = requestAnimationFrame(loop)
  }
  size2(d) {
    this.dpr = d; this.renderer.setPixelRatio(d); this.renderer.setSize(this.w, this.h, false)
    this.post.setSize(Math.round(this.w * d), Math.round(this.h * d))
  }
  // Before the curtain lifts: compile every shader, then time real frames and settle on one resolution
  warm() {
    const all = [], rt = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, samples: 2 })
    this.scene.traverse(o => { all.push([o, o.visible]); o.visible = true })
    this.renderer.setRenderTarget(rt); this.renderer.render(this.scene, this.camera); this.renderer.setRenderTarget(null)
    all.forEach(([o, v]) => (o.visible = v)); rt.dispose()
    this.frame(0.016, true)
    const gl = this.renderer.getContext(), px = new Uint8Array(4), done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    done()
    const t = performance.now(); for (let i = 0; i < 4; i++) { this.frame(0.001, true); done() }
    const ms = (performance.now() - t) / 4
    if (ms > 9) this.size2(Math.max(this.sharp, this.dpr * Math.sqrt(9 / ms)))
  }
  // Only ever step down, rarely, and never while the page is moving
  pace(ms) {
    if (ms > 500) return
    ms = Math.min(ms, 120)
    this.avg = lerp(this.avg ?? 14, ms, 0.03); this.n = (this.n ?? 0) + 1
    if (this.n < 150 || this.avg < 21 || this.dpr <= this.sharp + 0.01 || Math.abs(this.lenis?.velocity ?? 0) > 0.2) return
    this.size2(Math.max(this.sharp, this.dpr * 0.85)); this.n = 0; this.avg = 14
  }

  frame(dt, snap = false) {
    this.time += dt
    const t = this.time, K = snap ? 1e6 : 1, p = this.ptr, st = this.gifted(this.sample(scrollY)), s = this.st
    for (const n in st) s[n] = damp(s[n], st[n], 7 * K, dt)

    const own = scrollY > (this.secs.collection?.top ?? 1e9)
    if (own !== this.own) { this.own = own; this.apply(own && this.wish ? this.wish : STORY) }

    // Light: follows the pointer, wanders on its own until there is one
    if (t - p.seen > 5 || !p.seen) {
      if (!this.calm) { p.tx = Math.sin(t * 0.55) * 0.62 + 0.15; p.ty = Math.cos(t * 0.43) * 0.5 + 0.2 }
    }
    p.x = damp(p.x, p.tx, 7 * K, dt); p.y = damp(p.y, p.ty, 7 * K, dt)
    const power = s.light * this.intro.light * (1 + p.flare * 1.5)
    const L = shared.uLight.value.set(p.x * this.VW * 0.5, p.y * VH * 0.5, 3.4 - p.flare * 0.4)
    this.lamp.position.copy(L); this.lamp.intensity = 30 * power * (1 - 0.8 * this.engr); this.post.strength = (0.24 - 0.19 * s.day) * (1 - 0.75 * this.engr)
    shared.uPower.value = power; shared.uAmbient.value = 0.12 + 0.88 * Math.min(1, s.light * this.intro.light)
    this.scene.environmentIntensity = shared.uAmbient.value * (1.05 + 0.75 * s.day)
    this.scene.environmentRotation.y = p.x * 0.5; this.scene.environmentRotation.x = -p.y * 0.25
    shared.uDay.value = s.day
    this.key.position.set(p.x * 3.2 - 1.2, 2.3 + p.y * 1.3, 8); this.key.intensity = 1.15 * Math.min(1, power) * (0.45 + 0.55 * s.day) * (1 - 0.6 * this.engr)
    this.wall.material.opacity = (0.30 * s.day + 0.16) * (1 - this.engr)
    const B = this.back.u; B.uDay.value = s.day
    this.motes.material.uniforms.uT.value = this.calm ? 0 : t; this.motes.material.uniforms.uPx.value = this.dpr * (this.tall ? 1 : 1.4)
    B.uPt.value.set(p.x, p.y); B.uTime.value = t; B.uPower.value = power; B.uDim.value = 0.25 + 0.75 * Math.min(1, s.light * this.intro.light)

    // Drag to turn
    const sp = this.spin
    if (!p.down) {
      sp.y += sp.vy * dt; sp.vy = damp(sp.vy, 0, 2.4, dt)
      const rest = Math.round(sp.y / (Math.PI * 2)) * Math.PI * 2
      sp.y = damp(sp.y, rest, (this.detailOn || this.engrOn ? 0.5 : 1.1) * K, dt); sp.x = damp(sp.x, 0, 1.6 * K, dt)
    }

    this.engr = damp(this.engr, this.engrOn && s.coll < 0.5 ? 1 : 0, 4 * K, dt)
    this.drawRing(dt, t, s, K); this.drawPieces(dt, t, s, K); this.paint(s, dt, K)
    this.post.render()
    this.dom(t)
  }

  drawRing(dt, t, s, K) {
    const e = smooth(this.engr), rig = this.rig, show = s.hide < 0.98
    rig.visible = show; if (!show) return
    const f = this.fly.k, inAt = s.coll < 0.5, gone = inAt ? Math.max(0, f) : 0, back = inAt && f < 0 ? 1 + f : 1
    const sw = this.calm ? 0 : Math.sin(t * 0.42) * 0.42 * s.sway
    let sc = lerp(s.s, s.s * (this.tall ? 1.5 : 1.85), e) * (1 - gone) * back
    rig.position.set(lerp(s.x - (this.tall ? 0 : this.VW * 0.085 * e), this.VW * 0.46, gone), lerp(s.y, VH * 0.46, gone) + (this.calm ? 0 : Math.sin(t * 0.9) * 0.025 * s.sway), 0)
    rig.scale.setScalar(Math.max(sc, 1e-4))
    rig.rotation.set(lerp(s.rx + this.spin.x - this.ptr.y * 0.1 * s.sway, 0.92, e), lerp(s.ry + this.ptr.x * 0.16 * s.sway, 0, e), 0)

    this.size = damp(this.size, this.sizeTo, 8 * K, dt)
    this.seat(this.stone.morph > 0.45 || K > 1 ? this.design.cut : this.headCut)
    const sep = s.sep, drop = s.drop, rise = Math.min(s.rise, this.intro.rise), lid = Math.min(s.lid, this.intro.lid)
    const piv = lerp(0.2, this.seatY, s.piv)
    const boxed = smooth(s.box)
    rig.rotation.y += this.spin.y * boxed * (1 - e) + sw * 0.5 * boxed
    this.pivot.rotation.y = (sw + this.spin.y + (gone + (1 - back)) * 5) * (1 - boxed) * (1 - e) + clamp(this.spin.y - Math.round(this.spin.y / (Math.PI * 2)) * Math.PI * 2, -0.5, 0.5) * e
    this.pivot.position.y = -(1 - rise) * 1.08; this.pivot.scale.setScalar(lerp(0.85, 1, rise))
    this.ring.position.y = lerp(-piv, this.tall ? 0.7 : 0.88, e)
    const away = -Math.pow(drop, 1.5) * 5
    this.band.position.y = away - sep * 0.34; this.head.position.y = this.seatY + away * 0.8 + sep * 0.16
    const ds = 1 - smooth(drop * 1.15); this.band.scale.setScalar(Math.max(ds, 1e-3)); this.head.scale.setScalar(Math.max(ds, 1e-3))
    this.band.visible = this.head.visible = ds > 0.01
    this.stone.mesh.position.y = this.seatY + sep * 0.72; this.stone.mesh.scale.setScalar(this.size)
    if (this.sepWas !== sep) { this.pave.place(sep * 1.15); this.sepWas = sep }
    this.stone.update(K > 1 ? 5 : dt, s.cut > 2.995 ? 3 : s.cut)
    this.facets = facetCount(s.cut)
    const k = 1 - Math.exp(-dt * 5 * K)
    this.metal.color.lerp(this.metalTo, k)
    for (const m of [this.stone.mat, this.paveMat]) { const w = m.uniforms.uWarm.value; const q = m === this.stone.mat ? 1 - smooth(Math.max(drop, sep)) : 1; w.r = lerp(w.r, this.warmTo.x * q, k); w.g = lerp(w.g, this.warmTo.y * q, k); w.b = lerp(w.b, this.warmTo.z * q, k) }
    this.box.group.visible = s.box > 0.02
    this.box.group.position.y = -1.02 - (1 - s.box) * 5.8
    this.box.setLid(smooth(lid)); this.spill.intensity = 6 * this.gift.glow * sc * sc
    this.stone.mesh.getWorldPosition(this.shards.u.uGem.value)
    this.shards.u.uRot.value.setFromMatrix4(this.pivot.matrixWorld)
  }

  drawPieces(dt, t, s, K) {
    const on = s.coll > 0.02, n = this.pieces.length
    this.detail = damp(this.detail, this.detailOn && s.coll > 0.5 ? 1 : 0, 5 * K, dt)
    if (!on) { this.pieces.forEach(o => (o.group.visible = false)); return }
    const raw = s.at * (n - 1), i0 = Math.floor(raw), f = raw - i0
    const idx = i0 + smooth(clamp((f - 0.22) / 0.56)), d = smooth(this.detail)
    const near = clamp(Math.round(idx), 0, n - 1)
    if (near !== this.active) { this.active = near; this.hooks.piece?.(near); ping(near + 2) }
    const gap = this.tall ? this.VW * 1.05 : this.VW * 0.5
    const fl = this.fly.k, gone = Math.max(0, fl), back = fl < 0 ? 1 + fl : 1
    const enter = 1 - s.coll
    this.pieces.forEach((o, i) => {
      const off = i - idx, g = o.group
      g.visible = Math.abs(off) < 1.6 && !(d > 0.97 && i !== near)
      if (!g.visible) return
      const a = clamp(1 - Math.abs(off)), act = i === near ? 1 : 0
      const base = this.tall ? Math.min(0.62, this.VW / 3.6) : Math.min(0.92, this.VW / 5.9)
      const sc = base * o.pose[2] * lerp(0.5, 1, smooth(a)) * (1 + 0.22 * d * act * (this.tall ? 0 : 1))
      const x = off * gap * (1 + d * 1.4), y = this.tall ? 0.55 + d * 0.5 : lerp(0.36, 0, d)
      g.position.set(
        lerp(x - d * act * (this.tall ? 0 : this.VW * 0.17), this.VW * 0.46, gone * act),
        lerp(y + (1 - a) * 0.42 - enter * 4.5 + (this.calm ? 0 : Math.sin(t * 0.8 + i) * 0.03), VH * 0.46, gone * act), -(1 - a) * 1.6)
      g.scale.setScalar(Math.max(1e-4, sc * (act ? (1 - gone) * back : 1)))
      const sway = this.calm ? 0 : Math.sin(t * 0.5 + i * 1.7) * 0.28
      g.rotation.set(o.pose[0] + act * (this.spin.x - this.ptr.y * 0.14), o.pose[1] + sway + act * (this.spin.y + this.ptr.x * 0.3 + gone * 4) + off * 0.9, 0)
      o.tick(t, act * (clamp(this.spin.vy * 0.2, -2, 2) + (this.ptr.tx - this.ptr.x) * 2.2) + sway)
      if (act) { this.shards.u.uGem.value.copy(g.position); this.shards.u.uRot.value.setFromMatrix4(g.matrixWorld) }
    })
  }

  paint(s, dt, K) {
    const inColl = s.coll > 0.5, y = scrollY, a = this.secs.atelier
    let to
    if (inColl) to = this.pieces[this.active].vel
    else if (a && y > a.top - innerHeight * 0.6) to = (this._c ??= new THREE.Color()).set(GEMS.find(g => g.id === this.design.stone).velvet)
    else to = (this._h ??= new THREE.Color('#efe8dc'))
    const k = 1 - Math.exp(-dt * 3.2 * K)
    this.vel.lerp(to, k); this.back.u.uCol.value.copy(this.vel)
    const sh = this.shards.u
    sh.uPower.value = this.calm ? 0.5 : shared.uPower.value * s.fire * (inColl ? 0.9 : 1) * (1 - 0.8 * this.engr) * Math.min(1, this.intro.rise ** 3)
    sh.uDay.value = s.day
    sh.uSize.value = 1 + this.ptr.flare * 0.5
    const tint = { ruby: '#ff8a9c', sapphire: '#8fb0ff', emerald: '#8dffc6', citrine: '#ffd27a', amethyst: '#d7a2ff' }
    const which = inColl ? { sandhya: 'ruby', boond: 'emerald', chandni: 'sapphire', taj: 'amethyst', jamuni: 'amethyst' }[this.pieces[this.active].id] : this.design.stone
    sh.uTint.value.set(tint[which] ?? '#ffffff')
    const c = this._css ??= new THREE.Color()
    c.copy(B2).multiplyScalar(0.34).lerp(this.vel, smooth(clamp(s.day * 1.6 - 0.3)))
    const night = s.day < 0.5
    if (night !== this.night) { this.night = night; document.documentElement.classList.toggle('night', night) }
    const css = '#' + c.getHexString()
    if (css !== this.css) { this.css = css; document.documentElement.style.setProperty('--velvet', css) }
  }

  // Page text reacts to the same light and the same timeline
  dom() {
    const y = scrollY, p = this.ptr, lx = ((p.x + 1) / 2) * this.w, ly = ((1 - p.y) / 2) * this.h
    for (const o of this.timed) {
      const q = this.progress(o.sec, y), on = q >= o.a && q < o.b
      if (o.on !== on) { o.on = on; o.el.classList.toggle('on', on); o.el.inert = !on }
    }
    // Read every position first, then write, so the browser lays the page out once
    const seen = []
    for (const el of this.lits) if (el.closest('.cap.on')) { const r = el.getBoundingClientRect(); if (r.bottom > 0 && r.top < this.h) seen.push([el, lx - r.left, ly - r.top]) }
    for (const [el, x, y] of seen) if (!(Math.hypot(x - el._x, y - el._y) < 5)) { el._x = x; el._y = y; el.style.setProperty('--lx', x.toFixed(0) + 'px'); el.style.setProperty('--ly', y.toFixed(0) + 'px') }
    this.hooks.tick?.({ lx, ly, cut: this.st.cut, facets: this.facets, flare: p.flare })
    const q = this.progress('close', y), ready = q > 0.86
    if (this.giftOn && q < 0.8) this.hooks.giftClose?.()
    if (ready || this.wasReady) {
      const v = this._b ??= V(0, 0, 0), sc = this.rig.scale.x * (this.h / VH), up = this.gift.rise * 1.5
      v.set(0, 0.1, 1.28); this.box.group.localToWorld(v).project(this.camera)
      const cx = (this.rig.position.x / this.VW + 0.5) * this.w, top = (0.5 - (this.rig.position.y + (0.36 + up) * this.rig.scale.x) / VH) * this.h
      this.hooks.box?.({ ready, x: cx - 1.6 * sc, y: top, w: 3.2 * sc, h: (2.75 + up) * sc, sx: ((v.x + 1) / 2) * this.w, sy: ((1 - v.y) / 2) * this.h })
    }
    this.wasReady = ready
    const mk = this.progress('make', y)
    if (mk > 0.08 && mk < 0.86) {
      const w = this._v ??= V(0, 0, 0), s = this.st.sep
      for (const a of this.anchorEls) {
        if (a.id === 'stone') w.set(this.tall ? 0.2 : 0.4, this.seatY + s * 0.72, 0)
        if (a.id === 'setting') w.set(-0.2, this.seatY - 0.2 + s * 0.16, 0)
        if (a.id === 'pave') w.set(0.95, 0.95 - s * 0.2, 0)
        if (a.id === 'band') w.set(-0.9, -0.5 - s * 0.34, 0.05)
        if (!a.box || a.w !== this.w) { a.box = a.el.getBoundingClientRect(); a.w = this.w }
        this.ring.localToWorld(w).project(this.camera)
        const x = ((w.x + 1) / 2) * this.w, yy = ((1 - w.y) / 2) * this.h, r = a.box
        const left = r.left + r.width / 2 < x
        if (this.tall) { a.line.setAttribute('x1', r.left + r.width / 2); a.line.setAttribute('y1', yy > r.bottom ? r.bottom + 6 : r.top - 6) } else {
        a.line.setAttribute('x1', left ? r.right + 12 : r.left - 12); a.line.setAttribute('y1', r.top + 18) }
        a.line.setAttribute('x2', x); a.line.setAttribute('y2', yy); a.dot.setAttribute('cx', x); a.dot.setAttribute('cy', yy)
      }
    }
  }

  // Small portrait of a piece (or the current design) for the bag
  portrait(id) {
    const N = 360, rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.FloatType, samples: 4 }), cam = new THREE.PerspectiveCamera(30, 1, 0.5, 40)
    cam.position.z = 7.2
    const vis = this.scene.children.map(c => c.visible), light = shared.uLight.value.clone(), L = this.lamp.position.clone()
    const asp = this.back.u.uAspect.value, col = this.back.u.uCol.value.clone(), pt = this.back.u.uPt.value.clone()
    const o = this.pieces.find(x => x.id === id), g = o?.group ?? this.rig
    this.scene.children.forEach(c => { if (!c.isLight) c.visible = c === g || c === this.back.mesh })
    const day = shared.uDay.value; shared.uDay.value = this.back.u.uDay.value = 1
    const keep = [g.position.clone(), g.rotation.clone(), g.scale.clone(), this.pivot.rotation.y, this.ring.position.y, this.box.group.visible]
    g.position.set(0, 0, 0); g.scale.setScalar(o ? 0.95 * o.pose[2] : 1)
    if (o) g.rotation.set(o.pose[0], o.pose[1], 0)
    else { g.rotation.set(0.42, -0.45, 0); this.pivot.rotation.y = 0; this.ring.position.y = -0.36; this.box.group.visible = false }
    shared.uLight.value.set(1.2, 1.8, 3.5); this.lamp.position.set(1.2, 1.8, 3.5)
    this.back.u.uAspect.value = 1; this.back.u.uPt.value.set(0.4, 0.5); this.back.u.uCol.value.copy(o?.vel ?? new THREE.Color(GEMS.find(x => x.id === this.design.stone).velvet))
    const r = this.renderer, tm = r.toneMapping
    r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(rt); r.render(this.scene, cam)
    const px = new Float32Array(N * N * 4); r.readRenderTargetPixels(rt, 0, 0, N, N, px)
    r.setRenderTarget(null); r.toneMapping = tm; rt.dispose()
    this.scene.children.forEach((c, i) => (c.visible = vis[i]))
    g.position.copy(keep[0]); g.rotation.copy(keep[1]); g.scale.copy(keep[2]); this.pivot.rotation.y = keep[3]; this.ring.position.y = keep[4]; this.box.group.visible = keep[5]
    shared.uDay.value = this.back.u.uDay.value = day
    shared.uLight.value.copy(light); this.lamp.position.copy(L); this.back.u.uAspect.value = asp; this.back.u.uCol.value.copy(col); this.back.u.uPt.value.copy(pt)
    const c = document.createElement('canvas'); c.width = c.height = N
    const x = c.getContext('2d'), im = x.createImageData(N, N)
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = (j * N + i) * 4, b = ((N - 1 - j) * N + i) * 4
      for (let k = 0; k < 3; k++) { const v = Math.max(0, px[a + k]) * 0.62, m = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14); im.data[b + k] = 255 * Math.min(1, m) ** (1 / 2.2) }
      im.data[b + 3] = 255
    }
    x.putImageData(im, 0, 0)
    return c.toDataURL('image/jpeg', 0.86)
  }

  dispose() { cancelAnimationFrame(this.raf); this.off.forEach(f => f()); this.tl?.kill(); this.post.dispose(); this.renderer.dispose() }
}
