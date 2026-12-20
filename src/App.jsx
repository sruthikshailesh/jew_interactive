import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { Engine } from './three/engine.js'
import { outlinePath } from './three/cuts.js'
import { PIECES, STUDIO, CUTS, GEMS, METALS, priceOf, money } from './data.js'
import { setSound, ping } from './sound.js'

const NAME = 'Aurelia' // change the brand here
const TYPES = ['All', 'Rings', 'Necklaces', 'Earrings', 'Bracelets', 'Headpieces']
const img = n => new URL(`./img/${n}.jpg`, import.meta.url).href
const SHAPES = [['Rings', 'k3'], ['Necklaces', 'k5'], ['Earrings', 'k8'], ['Bracelets', 'brace']]
const SLIDES = [['k1', '50% 42%'], ['k4', '50% 60%'], ['k7', '50% 62%'], ['k2', '50% 50%']]
const FACTS = ['18k solid gold', 'Ethical diamonds', 'Handcrafted in Paris', 'Lifetime care']
const ICON = {
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.3 15.3 20 20',
  user: 'M12 12.2a4.1 4.1 0 1 0 0-8.2 4.1 4.1 0 0 0 0 8.2ZM4.5 20.5c.6-4 3.6-5.8 7.500-5.800s6.900 1.800 7.500 5.800',
  bag: 'M5 8.5h14v11.5H5ZM8.8 8.5V7a3.2 3.2 0 0 1 6.4 0v1.5',
}
const Icon = ({ n }) => <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d={ICON[n]} /></svg>
const inType = (p, t) => t === 'All' || (t === 'Bracelets' ? p.type === 'Bangle' : t === 'Headpieces' ? ['Tiara', 'Headpiece', 'Brooch'].includes(p.type) : p.type.replace(/s$/, '') === t.replace(/s$/, ''))

// The house mark: a four-point star
const Mark = () => <svg className="mark" viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-12C1.1-3.6 3.6-1.1 12 0 3.6 1.1 1.1 3.6 0 12-1.1 3.6-3.6 1.1-12 0-3.6-1.1-1.1-3.6 0-12Z" /></svg>

const START = { cut: 'round', stone: 'diamond', metal: 'gold', carat: 1.2, engraving: '' }
const base = p => p.sizes[p.sizes.length > 2 ? 1 : 0]
const byId = (l, id) => l.find(x => x.id === id)

// The cutter's plan: the stone from above, drawn facet by facet as it is cut
const pt = (r, a) => [r * Math.sin(a), -r * Math.cos(a)].map(n => n.toFixed(1)).join(' ')
const Plan = ({ r }) => {
  const S = Math.PI / 4, k = [...Array(8).keys()]
  const lines = [
    k.map(i => `M${pt(53, i * S)}L${pt(53, (i + 1) * S)}`).join(''),
    k.map(i => `M${pt(100, i * S)}L${pt(75, (i + .5) * S)}L${pt(100, (i + 1) * S)}M${pt(75, (i + .5) * S)}L${pt(100, (i + .5) * S)}`).join(''),
    k.map(i => `M${pt(53, i * S)}L${pt(75, (i + .5) * S)}L${pt(53, (i + 1) * S)}`).join(''),
  ]
  return <svg ref={r} className="plan" viewBox="-104 -104 208 208" aria-hidden="true"><circle r="100" />{lines.map((d, i) => d.split('M').filter(Boolean).map((q, j) => <path key={i + '-' + j} d={'M' + q} pathLength="1" style={{ strokeDashoffset: `calc(1 - var(--s${i}, 1))` }} />))}</svg>
}

// Buttons lean toward the light
function Btn({ kind = 'solid', className = '', ref2, ...p }) {
  const own = useRef(), ref = ref2 ?? own
  const lean = e => {
    if (e.pointerType !== 'mouse') return
    const r = ref.current.getBoundingClientRect()
    gsap.to(ref.current, { x: (e.clientX - r.left - r.width / 2) * 0.16, y: (e.clientY - r.top - r.height / 2) * 0.28, duration: 0.3 })
    ref.current.style.setProperty('--bx', e.clientX - r.left + 'px')
  }
  return <button ref={ref} type="button" className={`btn ${kind} ${className}`} onPointerMove={lean}
    onPointerLeave={() => gsap.to(ref.current, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1,.45)' })} {...p} />
}

function Count({ to }) {
  const ref = useRef()
  useEffect(() => {
    const io = new IntersectionObserver(([x]) => { if (!x.isIntersecting) return; io.disconnect(); const o = { v: 0 }; gsap.to(o, { v: to, duration: 2, ease: 'power3.out', onUpdate: () => { if (ref.current) ref.current.textContent = Math.round(o.v) } }) })
    io.observe(ref.current); return () => io.disconnect()
  }, [to])
  return <span ref={ref}>{to}</span>
}

function Rolling({ value }) {
  const ref = useRef(), was = useRef(value)
  useEffect(() => {
    const o = { v: was.current }
    const t = gsap.to(o, { v: value, duration: 0.7, ease: 'power3.out', onUpdate: () => { was.current = o.v; if (ref.current) ref.current.textContent = money(Math.round(o.v / 10) * 10) } })
    return () => t.kill()
  }, [value])
  return <span ref={ref}>{money(value)}</span>
}

export default function App() {
  const canvas = useRef(), lamp = useRef(), count = useRef(), plan = useRef(), bagBtn = useRef(), eng = useRef(), lenis = useRef(), bagClose = useRef(), detailClose = useRef()
  const [ready, setReady] = useState(false), [open, setOpen] = useState(false), [dead, setDead] = useState(false)
  const [piece, setPiece] = useState(0), [detail, setDetail] = useState(false), [size, setSize] = useState({})
  const [d, setD] = useState(START), [bag, setBag] = useState([]), [bagOpen, setBagOpen] = useState(false)
  const [vault, setVault] = useState(false), [type, setType] = useState('All'), [pics, setPics] = useState({}), vaultClose = useRef(), index = useRef(), land = useRef()
  const [top, setTop] = useState(true), [slim, setSlim] = useState(false), [slide, setSlide] = useState(0), [held, setHeld] = useState(false), [view, setView] = useState(null), par = useRef(), micro = useRef(), viewClose = useRef()
  const [gift, setGift] = useState(false), hit = useRef(), press = useRef([0, 0]), giftBtn = useRef(), wasGift = useRef(false)
  const openVault = t => { setType(t); setVault(true) }
  const [sound, setSnd] = useState(false), [note, setNote] = useState('')
  const now = PIECES[piece], price = priceOf(d)

  useEffect(() => {
    let e
    const l = (lenis.current = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, anchors: false, autoRaf: false }))
    scrollTo(0, 0)
    try {
      e = eng.current = new Engine(canvas.current, {
        opened: () => setOpen(true),
        still: () => { lamp.current.style.opacity = 0 },
        piece: setPiece,
        giftClose: () => setGift(false),
        box: ({ ready, x, y, w, h, sx, sy }) => {
          const b = hit.current; if (!b) return
          if (b._on !== ready) { b._on = ready; b.classList.toggle('on', ready); b.inert = !ready }
          b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; b.style.width = w.toFixed(0) + 'px'; b.style.height = h.toFixed(0) + 'px'
          b.style.setProperty('--sx', (sx - x).toFixed(1) + 'px'); b.style.setProperty('--sy', (sy - y).toFixed(1) + 'px')
        },
        tick: ({ lx, ly, facets, flare, cut }) => {
          if (plan.current && plan.current._c !== cut) { plan.current._c = cut; for (let i = 0; i < 3; i++) plan.current.style.setProperty('--s' + i, Math.min(1, Math.max(0, cut - i)).toFixed(3)) }
          lamp.current.style.opacity = 1; lamp.current.style.transform = `translate(${lx}px,${ly}px) scale(${1 + flare * 1.4})`
          if (count.current && count.current.textContent !== String(facets)) { count.current.textContent = facets; ping(facets) }
        },
      })
    } catch (err) { console.error(err); setDead(true); setReady(true); setOpen(true); return () => l.destroy() }
    e.lenis = l
    window.__aabha = e
    let live = true
    Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))]).then(() => {
      if (!live) return
      e.measure(); if (window.__still) e.frame(0.016, true); else e.warm(); setReady(true)
      if (!window.__still) { e.start(); e.open() }
    })
    return () => { live = false; e.dispose(); l.destroy() }
  }, [])

  useEffect(() => { eng.current?.setDesign(d) }, [d])
  useEffect(() => { eng.current?.setDetail(detail); if (detail) detailClose.current?.focus({ preventScroll: true }) }, [detail])
  useEffect(() => {
    const e = eng.current; if (!e) return
    if (gift) { e.openGift(); const t = setTimeout(() => giftBtn.current?.focus({ preventScroll: true }), e.calm ? 50 : 1900); wasGift.current = true; return () => clearTimeout(t) }
    e.closeGift(); if (wasGift.current) { wasGift.current = false; hit.current?.focus({ preventScroll: true }) }
  }, [gift])
  useEffect(() => { if (bagOpen) bagClose.current?.focus({ preventScroll: true }) }, [bagOpen])
  useEffect(() => { const l = lenis.current; detail || bagOpen || vault || view ? l?.stop() : l?.start(); document.documentElement.classList.toggle('held', !!(detail || bagOpen || vault || view)) }, [detail, bagOpen, vault, view])

  // Portraits are drawn by the same engine, one per frame, the first time the vault opens
  useEffect(() => {
    if (!vault) return
    vaultClose.current?.focus({ preventScroll: true })
    let i = 0, live = true
    const next = () => {
      if (!live || i >= PIECES.length) return
      const p = PIECES[i++]
      if (eng.current) setPics(x => (x[p.id] ? x : { ...x, [p.id]: eng.current.portrait(p.id) }))
      requestAnimationFrame(next)
    }
    const t = setTimeout(next, 350)
    return () => { live = false; clearTimeout(t) }
  }, [vault])
  useEffect(() => { const b = index.current?.children[piece]; if (b) index.current.scrollTo({ left: b.offsetLeft - index.current.clientWidth / 2 + b.clientWidth / 2, behavior: 'smooth' }) }, [piece])

  const go = useCallback((sec, p = 0) => {
    if (sec === 'top') { setDetail(false); setBagOpen(false); setVault(false); lenis.current.start(); lenis.current.scrollTo(0, { duration: eng.current?.calm ? 0 : 1.6, force: true }); return }
    const s = eng.current?.secs[sec]
    const y = s ? s.top + s.span * p : document.querySelector(`[data-scene="${sec}"]`).offsetTop
    setDetail(false); setBagOpen(false); setVault(false); lenis.current.start()
    lenis.current.scrollTo(y, { duration: eng.current?.calm ? 0 : 1.8, force: true })
  }, [])
  const goPiece = useCallback(i => {
    const s = eng.current?.secs.collection; if (!s) { setPiece(i); return }
    const p = 0.02 + 0.96 * (i / (PIECES.length - 1))
    lenis.current.scrollTo(s.top + s.span * Math.min(0.975, Math.max(0.025, p)), { duration: 1.1, force: true })
  }, [])

  useEffect(() => {
    const k = e => {
      if (e.key === 'Escape') { setDetail(false); setBagOpen(false); setVault(false); setView(null); if (!bagOpen && !vault && !view) setGift(false) }
      if (e.target.matches?.('input') || bagOpen || vault || view) return
      const q = eng.current?.progress('collection') ?? -1
      if (q > -0.05 && q < 1.02 && !detail) {
        if (e.key === 'ArrowRight') goPiece(Math.min(PIECES.length - 1, piece + 1))
        if (e.key === 'ArrowLeft') goPiece(Math.max(0, piece - 1))
      }
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [piece, detail, bagOpen, vault, view, goPiece])

  useEffect(() => { if (held || !ready) return; const t = setTimeout(() => setSlide(s => (s + 1) % 4), 5200); return () => clearTimeout(t) }, [slide, held, ready])
  useEffect(() => { if (view) viewClose.current?.focus({ preventScroll: true }) }, [view])
  // The atelier film is the scroll itself, played for you
  const film = () => { const s = eng.current?.secs; if (!s?.make) return go('cut', 0.2); lenis.current.scrollTo(s.unbox.top, { duration: 1.6, force: true, onComplete: () => lenis.current.scrollTo(s.make.top + s.make.span * 0.95, { duration: 26, easing: t => t }) }) }

  // Landing page: reveal on sight, and let the pointer light the photographs
  useEffect(() => {
    const el = land.current, io = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { x.target.classList.add('seen'); io.unobserve(x.target) } }), { threshold: 0.18 })
    el.querySelectorAll('.see').forEach(x => io.observe(x))
    const scroll = () => { setTop(scrollY < el.offsetHeight - 70); setSlim(scrollY > 40); if (scrollY < innerHeight && par.current) { par.current.style.transform = `translateY(${scrollY * 0.07}px)`; micro.current.style.transform = `translateY(${scrollY * -0.1}px)` } }
    const move = e => { const g = e.target.closest?.('.glow'); if (!g) return; const b = g.getBoundingClientRect(); g.style.setProperty('--gx', ((e.clientX - b.left) / b.width) * 100 + '%'); g.style.setProperty('--gy', ((e.clientY - b.top) / b.height) * 100 + '%') }
    addEventListener('scroll', scroll, { passive: true }); el.addEventListener('pointermove', move, { passive: true }); scroll()
    return () => { io.disconnect(); removeEventListener('scroll', scroll); el.removeEventListener('pointermove', move) }
  }, [])

  const say = t => { setNote(t); clearTimeout(say.t); say.t = setTimeout(() => setNote(''), 2600) }
  const add = item => {
    const img = eng.current?.portrait(item.ref)
    const land = () => {
      setBag(b => [...b, { ...item, img, key: Date.now() }]); say(`${item.name} is in your bag`); ping(9, 0.08)
      gsap.fromTo(bagBtn.current, { scale: 1.35 }, { scale: 1, duration: 0.9, ease: 'elastic.out(1.1,.4)' })
    }
    eng.current ? eng.current.toBag(land) : land()
  }
  const quick = p => { setBag(b => [...b, { name: p.name, info: p.detail.join(', '), price: p.price, img: img(p.id), key: Date.now() }]); say(`${p.name} is in your bag`); ping(9, 0.08) }
  const addPiece = () => add({ ref: now.id, name: now.name, info: `${now.type}, ${(size[now.id] ?? base(now))}`, price: now.price })
  const addDesign = () => add({
    ref: 'own', name: d.engraving.trim() ? `“${d.engraving.trim()}” ring` : 'Your ring', price,
    info: `${byId(CUTS, d.cut).name} ${byId(GEMS, d.stone).name.toLowerCase()}, ${d.carat.toFixed(1)} ct, ${byId(METALS, d.metal).name.toLowerCase()}`,
  })
  const hasGift = bag.some(b => b.gift)
  const takeGift = () => {
    if (hasGift) return setBagOpen(true)
    setBag(b => [...b, { gift: true, name: 'First engraving', info: 'With our compliments. Code INLIGHT', price: 0, key: Date.now() }]); say('Your gift is in your bag'); ping(9, 0.08)
    gsap.fromTo(bagBtn.current, { scale: 1.35 }, { scale: 1, duration: 0.9, ease: 'elastic.out(1.1,.4)' })
  }
  const pick = (k, v) => { setD(x => ({ ...x, [k]: v })); ping(Math.random() * 8 | 0) }
  const shapes = useMemo(() => Object.fromEntries(CUTS.map(c => [c.id, outlinePath(c.id, 14)])), [])
  const total = bag.reduce((a, b) => a + b.price, 0)

  return <>
    <canvas ref={canvas} id="stage" role="img" aria-label="A 3D jewellery scene lit by your pointer" />
    <div ref={lamp} id="lamp" aria-hidden="true"><i /></div>
    <div id="veil" className={ready ? 'gone' : ''} aria-hidden="true"><div><Mark /><b>{NAME}</b></div></div>

    {dead && <p className="nogl">Your browser has 3D graphics turned off, so the pieces can’t be drawn. Everything else still works.</p>}
    <header className={`on ${top ? 'solid' : ''} ${slim ? 'slim' : ''}`}>
      <p className="ship">Complimentary insured shipping worldwide</p>
      <div className="bar">
      <nav aria-label="Main">
        <button type="button" onClick={() => go('collection', 0.025)}>Collections</button>
        <button type="button" onClick={() => openVault('Rings')}>Rings</button>
        <button type="button" onClick={() => openVault('Necklaces')}>Necklaces</button>
        <button type="button" onClick={() => go('atelier', 0.3)}>Atelier</button>
      </nav>
      <button type="button" className="logo" onClick={() => go('top')} aria-label={`${NAME}, back to the top`}><Mark /><b>{NAME}</b></button>
      <div className="tools">
        <button type="button" aria-pressed={sound} aria-label="Sound" onClick={() => { setSnd(!sound); setSound(!sound) }}>
          <svg viewBox="0 0 24 16" width="22" height="15" aria-hidden="true" className={sound ? 'wave live' : 'wave'}>{[3, 8, 13, 18].map((x, i) => <rect key={x} x={x} y="2" width="1.6" height="12" style={{ animationDelay: i * -0.23 + 's' }} />)}</svg>
        </button>
        <button type="button" aria-label="Browse all pieces" onClick={() => openVault('All')}><Icon n="search" /></button>
        <button type="button" className="acct" aria-label="Account" onClick={() => say('Accounts are not part of this design concept')}><Icon n="user" /></button>
        <button type="button" ref={bagBtn} onClick={() => setBagOpen(true)} aria-label={`Open bag, ${bag.length} items`}><Icon n="bag" />{bag.length > 0 && <em key={bag.length}>{bag.length}</em>}</button>
      </div></div>
    </header>

    <main id="main" className={`${detail ? 'detail' : ''} ${dead ? 'flat' : ''}`}>
      <div className={`land ${ready ? 'go' : ''}`} ref={land}>
        <section className="split">
          <div><p className="eyebrow">Autumn / Winter collection 2026</p>
            <h1><span><i>Sculpted</i></span><span><i><em>in Light</em></i></span></h1>
            <p>Heirloom 18k gold and ethically sourced diamonds, handcrafted by master Parisian goldsmiths.</p>
            <div className="row"><Btn onClick={() => go('collection', 0.025)}>Explore collection <span aria-hidden="true">→</span></Btn>
              <button type="button" className="film" onClick={film}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true"><circle cx="12" cy="12" r="10.500" /><path d="M10 8.300v7.400l6-3.700Z" /></svg>Watch atelier film</button></div>
            <div className="steps"><b>0{slide + 1}</b> / 04 <span role="group" aria-label="Choose a photograph">{SLIDES.map((_, i) => <button type="button" key={i} aria-label={`Photograph ${i + 1}`} aria-current={i === slide} onClick={() => { setSlide(i); setHeld(true) }}><i key={slide + '' + held} className={i < slide ? 'full' : i === slide ? (held ? 'full' : 'run') : ''} /></button>)}</span></div>
          </div>
          <figure><div className="slides glow" ref={par}>{SLIDES.map(([k, pos], i) => <img key={k} className={i === slide ? 'now' : ''} src={img(k)} width="1024" height="1024" style={{ objectPosition: pos }} alt={i === slide ? byId(STUDIO, k).spec : ''} />)}</div>
            <button type="button" className="micro" ref={micro} onClick={() => setView(byId(STUDIO, SLIDES[slide][0]))}><img key={slide} src={img(SLIDES[slide][0])} alt="" width="56" height="56" /><span key={'t' + slide}><b>{byId(STUDIO, SLIDES[slide][0]).name}</b>{money(byId(STUDIO, SLIDES[slide][0]).price)}</span><u aria-hidden="true">→</u></button></figure>
        </section>
        <div className="strip"><ul>{[0, 1, 2, 3].flatMap(k => FACTS.map(t => <li key={k + t} aria-hidden={k > 0}>{t}<Mark /></li>))}</ul></div>
        <section className="wrap shapes"><h2 className="see">Shop by Silhouette</h2>
          <div>{SHAPES.map(([t, f], i) => <button type="button" key={t} className="see arch" style={{ '--i': i }} onClick={() => openVault(t)}><span className="glow sheen"><img src={img(f)} width="1024" height="1024" alt="" loading="lazy" /></span>{t}</button>)}</div>
        </section>
        <section className="sand"><div className="wrap sign3">
          <header className="see"><h2>Signature Creations</h2><button type="button" onClick={() => openVault('All')}>View all</button></header>
          <div>{['k1', 'k4', 'k7'].map((id, i) => { const p = byId(STUDIO, id); return <article key={id} className="see" style={{ '--i': i }}>
            <button type="button" className="glow sheen" aria-label={`Quick view of ${p.name}`} onClick={() => setView(p)}><img src={img(id)} width="1024" height="1024" alt={p.spec} loading="lazy" /></button>
            {p.tag && <small>{p.tag}</small>}
            <button type="button" className="plus" aria-label={`Add ${p.name} to bag`} onClick={() => quick(p)}>+</button>
            <p><b>{p.name}</b><span>{money(p.price)}</span></p></article> })}</div>
        </div></section>
        <section className="dark"><figure className="glow"><img src={img('k6')} width="1024" height="1024" alt="The Riviera necklace, a line of graduated diamonds, on stone and silk" loading="lazy" /></figure>
          <div className="see"><h2>The Art of Brilliance</h2><p>A diamond gives back only the light its cutter taught it to hold. Scroll on and watch one go from rough crystal to finished stone, facet by facet.</p>
            <dl><div><dt>Hours</dt><dd><Count to={120} />+</dd></div><div><dt>Certified</dt><dd>GIA</dd></div><div><dt>Gold</dt><dd><span>18K</span></dd></div></dl>
            <Btn kind="line" onClick={() => go('cut', 0.2)}>Discover atelier</Btn></div></section>
        <section className="wrap opens"><h2 className="see">Worn as Memory</h2><div>
          <figure className="glow see"><img src={img('k3')} width="1024" height="1024" alt="The Aureole signet ring, engraved with the house star" loading="lazy" /></figure>
          <figure className="glow see" style={{ '--i': 1 }}><img src={img('boxshot')} width="1240" height="710" alt="A diamond ring standing in a curved ivory ring box" loading="lazy" /></figure>
          <figure className="glow see" style={{ '--i': 2 }}><img src={img('k2')} width="1024" height="1024" alt="The Celeste band standing in sunlight" loading="lazy" /></figure></div></section>
      </div>

      <section data-scene="unbox" className="unbox" aria-label="The ring box opens">
        <div className="pin">
          <div className="say cap" data-in=".46" data-out="1.02"><h2 className="lit rev">Nothing shines until you light it.</h2>
            <p className="rev d1">You are holding the light now. Move it across the ring, drag to turn it, and press to make it flare.</p></div>
        </div>
      </section>

      <section data-scene="cut" className="cut" aria-label="How a diamond is cut">
        <div className="pin">
          <div className="count cap" data-in=".13" data-out="1.06"><Plan r={plan} /><p><b ref={count}>57</b> facets</p></div>
          {[
            [0.13, 0.37, 'It starts out dull.', 'This is rough diamond. Light goes in, scatters, and gives almost nothing back.'],
            [0.41, 0.585, 'Seventeen cuts give it a shape.', 'The table, crown and pavilion come first. They decide how much light the stone can ever return.'],
            [0.625, 0.795, 'Forty-nine teach it to hold light.', 'Light that meets a facet from inside at more than 24.4 degrees cannot leave. It bounces on to the next one.'],
            [0.835, 1.06, 'Fifty-seven let it go.', 'Move your light now. Each flash of colour is white light, split on its way out. Drag to turn the stone.'],
          ].map(([a, b, h, t]) => <div key={h} className="say cap" data-in={a} data-out={b}><h2 className="lit rev">{h}</h2><p className="rev d1">{t}</p></div>)}
        </div>
      </section>

      <section data-scene="make" className="make" aria-label="How the ring is built">
        <div className="pin">
          <h2 className="lit rev cap top" data-in=".06" data-out="1.05">Everything else holds it up to the light.</h2>
          <div className="parts cap" data-in=".14" data-out=".8">
            <svg aria-hidden="true">{['stone', 'setting', 'pave', 'band'].map(k => <g key={k}><line data-line={k} /><circle data-line={k} r="3.5" /></g>)}</svg>
            <div className="part p1" data-anchor="setting"><h3>The claws</h3><p>Six, each thinner than a grain of rice, so the stone stays open on every side.</p></div>
            <div className="part p2" data-anchor="stone"><h3>The stone</h3><p>1.2 carats, seated last and by hand.</p></div>
            <div className="part p3" data-anchor="band"><h3>The band</h3><p>18k gold, rounded on the inside so it slides over the knuckle.</p></div>
            <div className="part p4" data-anchor="pave"><h3>The pavé</h3><p>Twenty small diamonds that carry the light down the finger.</p></div>
          </div>
        </div>
      </section>

      <section data-scene="collection" className="collection" aria-label="Collection" style={{ height: `${PIECES.length * 62 + 100}vh` }}>
        <div className="pin">
          <div className="cap piece" data-in="-.01" data-out="1.005">
            <div className="name" key={now.id}><h2 className="lit wipe">{now.name}</h2><p className="wipe d1">{now.type}. The name means {now.means}.</p></div>
            <div className="buy" key={now.id + 'b'}>
              <p className="wipe">{now.spec}</p>
              <p className="price wipe d1">{money(now.price)}</p>
              <div className="row"><Btn onClick={addPiece}>Add to bag</Btn><Btn kind="line" onClick={() => setDetail(true)}>Look closer</Btn></div>
              <button type="button" className="all" onClick={() => setVault(true)}>See all {PIECES.length + STUDIO.length} pieces</button>
            </div>
            <div className="index" ref={index} role="group" aria-label="Choose a piece">
              {PIECES.map((p, i) => <button type="button" key={p.id} aria-current={i === piece} onClick={() => goPiece(i)}><span>{p.name}</span></button>)}
            </div>
          </div>
        </div>
      </section>

      <section data-scene="atelier" className="atelier" aria-label="Make your own ring">
        <div className="pin">
          <div className="panel cap" data-in="-.45" data-out="1.3">
            <h2 className="lit rev">Make it yours.</h2>
            <fieldset><legend>Cut <span>{byId(CUTS, d.cut).name}</span></legend><div className="cuts">
              {CUTS.map(c => <button type="button" key={c.id} aria-pressed={d.cut === c.id} aria-label={c.name} onClick={() => pick('cut', c.id)}><svg viewBox="-17 -17 34 34" aria-hidden="true"><path d={shapes[c.id]} /><path d={shapes[c.id]} transform="scale(.55)" /></svg></button>)}
            </div></fieldset>
            <div className="two">
              <fieldset><legend>Stone <span>{byId(GEMS, d.stone).name}</span></legend><div className="dots">
                {GEMS.map(c => <button type="button" key={c.id} aria-pressed={d.stone === c.id} aria-label={c.name} style={{ '--c': c.dot }} onClick={() => pick('stone', c.id)} />)}
              </div></fieldset>
              <fieldset><legend>Metal <span>{byId(METALS, d.metal).name}</span></legend><div className="dots bars">
                {METALS.map(c => <button type="button" key={c.id} aria-pressed={d.metal === c.id} aria-label={c.name} style={{ '--c': c.dot }} onClick={() => pick('metal', c.id)} />)}
              </div></fieldset>
            </div>
            <div className="two">
              <label className="field">Carat <span>{d.carat.toFixed(1)}</span>
                <input id="carat" type="range" min=".5" max="3" step=".1" value={d.carat} style={{ '--f': (d.carat - 0.5) / 2.5 }} onChange={e => setD(x => ({ ...x, carat: +e.target.value }))} /></label>
              <label className="field">Engraving <span>{d.engraving.length}/18</span>
                <input id="engraving" type="text" maxLength="18" autoComplete="off" placeholder="Name or date" value={d.engraving}
                  onFocus={() => eng.current?.focusEngraving(true)} onBlur={() => eng.current?.focusEngraving(false)} onChange={e => setD(x => ({ ...x, engraving: e.target.value }))} /></label>
            </div>
            <div className="sum"><p className="price"><Rolling value={price} /></p><Btn onClick={addDesign}>Add to bag</Btn></div>
          </div>
        </div>
      </section>

      <section data-scene="close" className="close" aria-label="Closing">
        <div className="pin">
          <h2 className="lit rev cap top" data-in=".26" data-out=".64">Put it away. The light comes with you.</h2>
          <div className="cap foot" data-gift={gift} data-in=".74" data-out="9">
            <b className="giant" aria-hidden="true">{NAME}</b>
            <footer inert={gift}>
              <form onSubmit={e => { e.preventDefault(); e.target.reset(); say('Thank you. This is a design concept, so nothing was sent') }}>
                <h2>Join the Private Circle</h2>
                <label><input id="email" type="email" required placeholder="Enter your email" aria-label="Email" autoComplete="off" /><button type="submit" aria-label="Join">→</button></label>
              </form>
              <div className="cols">
                <div><h3>Collections</h3>{TYPES.slice(1, 5).map(t => <button type="button" key={t} onClick={() => openVault(t)}>{t}</button>)}</div>
                <div><h3>Atelier</h3><button type="button" onClick={() => go('atelier', 0.3)}>Design a ring</button><button type="button" onClick={() => go('make', 0.4)}>How it is built</button><button type="button" onClick={() => go('cut', 0.2)}>How it is cut</button></div>
                <div><h3>Services</h3><button type="button" onClick={() => go('unbox', 0.9)}>The ring box</button><button type="button" onClick={() => setBagOpen(true)}>Your bag</button><button type="button" onClick={() => go('top')}>Back to the top</button></div>
                <div><h3>Legal</h3><p>A concept house designed for The UI Challenge. Pieces, prices and claims are invented.</p></div>
              </div>
            </footer>
          </div>
        </div>
      </section>
    </main>

    <button ref={hit} type="button" className="boxhit" data-gift={gift} aria-expanded={gift} aria-label={gift ? 'Close the ring box' : 'Open the ring box'}
      onPointerDown={e => { press.current = [e.clientX, e.clientY] }} onPointerEnter={e => { if (e.pointerType === 'mouse' && eng.current && !gift) eng.current.peek = 1 }} onPointerLeave={() => { if (eng.current) eng.current.peek = 0 }}
      onClick={e => { if (e.detail && Math.hypot(e.clientX - press.current[0], e.clientY - press.current[1]) > 8) return; setGift(g => !g) }}><Mark /><span>Tap to open</span></button>
    <section className={`gift ${gift ? 'on' : ''}`} inert={!gift} aria-label="A gift from the atelier">
      <button type="button" className="x" onClick={() => setGift(false)}>Close</button>
      <Mark /><p>For you, from the atelier</p>
      <h2>{d.engraving.trim() ? <>“{d.engraving.trim()}” is engraved on us.</> : 'Your first engraving is on us.'}</h2>
      <p>A name, a date, a few words only one person will understand. We will cut it inside the band by hand.</p>
      <div className="code"><b>INLIGHT</b><span>{hasGift ? 'Saved in your bag' : 'Applied when you add it'}</span></div>
      <Btn ref2={giftBtn} onClick={takeGift}>{hasGift ? 'See it in my bag' : 'Add to my bag'}</Btn>
    </section>

    <aside className={`panel closer ${detail ? 'on' : ''}`} inert={!detail} aria-label={`${now.name} details`}>
      <button ref={detailClose} type="button" className="x" onClick={() => setDetail(false)}>Close</button>
      <h2>{now.name}</h2>
      <p>{now.spec}</p>
      <ul>{now.detail.map(t => <li key={t}>{t}</li>)}</ul>
      <fieldset><legend>{now.sizeName}</legend><div className="sizes">{now.sizes.map((s, i) => <button type="button" key={s} aria-pressed={(size[now.id] ?? base(now)) === s} onClick={() => { setSize(z => ({ ...z, [now.id]: s })); ping(i) }}>{s}</button>)}</div></fieldset>
      <div className="sum"><p className="price">{money(now.price)}</p><Btn onClick={addPiece}>Add to bag</Btn></div>
      <p className="hint">Drag the piece to turn it around.</p>
    </aside>

    <section className={`vault ${vault ? 'on' : ''}`} inert={!vault} role="dialog" aria-label="All pieces" data-lenis-prevent>
      <div className="head"><h2>The collection</h2><button ref={vaultClose} type="button" className="x" onClick={() => setVault(false)}>Close</button></div>
      <div className="types" role="group" aria-label="Filter by type">{TYPES.map(t => <button type="button" key={t} aria-pressed={type === t} onClick={() => { setType(t); ping(3) }}>{t}</button>)}</div>
      <ul key={type}>{STUDIO.map((p, i) => inType(p, type) && <li key={p.id} style={{ '--i': i }}><button type="button" onClick={() => setView(p)}>
        <span className="pic"><img src={img(p.id)} alt="" width="1024" height="1024" loading="lazy" /></span>
        <span className="cap2"><b>{p.name}</b><i>{p.type}</i></span><span className="amt">{money(p.price)}</span></button></li>)}{PIECES.map((p, i) => inType(p, type) && <li key={p.id} style={{ '--i': i }}><button type="button" onClick={() => { setVault(false); lenis.current.start(); goPiece(i) }}>
        <span className="pic" style={{ background: p.velvet }}>{pics[p.id] && <img src={pics[p.id]} alt="" width="360" height="360" />}</span>
        <span className="cap2"><b>{p.name}</b><i>{p.type}, in 3D</i></span><span className="amt">{money(p.price)}</span></button></li>)}</ul>
    </section>
    <div className={`shade over ${view ? 'on' : ''}`} onClick={() => setView(null)} />
    <section className={`view ${view ? 'on' : ''}`} inert={!view} role="dialog" aria-label={view ? view.name : 'Quick view'}>{view && <>
      <figure className="glow"><img src={img(view.id)} width="1024" height="1024" alt={view.spec} /></figure>
      <div><button ref={viewClose} type="button" className="x" onClick={() => setView(null)}>Close</button><h2>{view.name}</h2><p>{view.spec}</p><ul>{view.detail.map(t => <li key={t}>{t}</li>)}</ul>
        <div className="sum"><p className="price">{money(view.price)}</p><Btn onClick={() => { quick(view); setView(null) }}>Add to bag</Btn></div></div></>}
    </section>
    <div className={`shade ${bagOpen ? 'on' : ''}`} onClick={() => setBagOpen(false)} />
    <aside className={`drawer ${bagOpen ? 'on' : ''}`} inert={!bagOpen} role="dialog" aria-label="Your bag">
      <div className="head"><h2>Your bag</h2><button ref={bagClose} type="button" className="x" onClick={() => setBagOpen(false)}>Close</button></div>
      {bag.length ? <ul>{bag.map((b, i) => <li key={b.key} style={{ '--i': i }}>
        {b.gift ? <span className="gifttile"><Mark /></span> : <img src={b.img} alt="" width="88" height="88" />}<div><h3>{b.name}</h3><p>{b.info}</p><p className="amt">{b.gift ? 'A gift' : money(b.price)}</p></div>
        <button type="button" onClick={() => setBag(x => x.filter(y => y.key !== b.key))} aria-label={`Remove ${b.name}`}>Remove</button></li>)}</ul>
        : <div className="none"><p>Nothing in here yet. Pick a piece, or design a ring of your own.</p><Btn onClick={() => go('collection', 0.025)}>See the collection</Btn></div>}
      {bag.length > 0 && <div className="sum"><p className="price"><Rolling value={total} /></p><Btn onClick={() => say('This is a design concept, so checkout ends here')}>Check out</Btn></div>}
    </aside>
    <div className={`toast ${note ? 'on' : ''}`} role="status">{note}</div>
  </>
}
