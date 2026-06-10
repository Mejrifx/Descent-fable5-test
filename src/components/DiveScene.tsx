import { useEffect, useRef } from 'react'
import { gsap, ScrollTrigger, prefersReducedMotion } from '../lib/gsap'

/**
 * The dive, rendered live. Instead of scrubbing pre-rendered frames, every
 * element (water color, light, snow, creatures, floor) is a continuous
 * function of scroll progress, composited onto the canvas each tick. There
 * are no frames, so there is nothing to step between: any scroll position
 * produces exactly that moment of the descent.
 *
 * Performance: layers are prepared once at load (feather masks, blur, glow
 * sprites), per-tick work is one gradient fill plus sprite/photo draws (all
 * GPU-composited), and the scene repaints only while the playhead moves.
 */

// ---------- math ----------

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

function windowAlpha(t: number, start: number, end: number, fade = 0.05) {
  if (t <= start || t >= end) return 0
  return clamp01(Math.min((t - start) / fade, (end - t) / fade, 1))
}

function mulberry32(seed: number) {
  return function () {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let z = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296
  }
}

// ---------- water color ramp ----------

const RAMP: Array<{ t: number; top: [number, number, number]; bottom: [number, number, number] }> =
  [
    { t: 0.0, top: [46, 111, 158], bottom: [18, 58, 92] },
    { t: 0.18, top: [25, 80, 124], bottom: [10, 39, 64] },
    { t: 0.36, top: [13, 51, 84], bottom: [6, 24, 43] },
    { t: 0.55, top: [6, 28, 48], bottom: [3, 13, 24] },
    { t: 0.72, top: [3, 11, 20], bottom: [1, 5, 10] },
    { t: 0.88, top: [1, 5, 8], bottom: [1, 2, 4] },
    { t: 1.0, top: [1, 2, 4], bottom: [0, 1, 3] },
  ]

function rampAt(t: number): { top: string; bottom: string } {
  let i = 0
  while (i < RAMP.length - 2 && RAMP[i + 1].t < t) i++
  const a = RAMP[i]
  const b = RAMP[i + 1]
  const k = clamp01((t - a.t) / (b.t - a.t))
  const mix = (u: [number, number, number], v: [number, number, number]) =>
    `rgb(${Math.round(lerp(u[0], v[0], k))},${Math.round(lerp(u[1], v[1], k))},${Math.round(lerp(u[2], v[2], k))})`
  return { top: mix(a.top, b.top), bottom: mix(a.bottom, b.bottom) }
}

// ---------- particle fields ----------

type Particle = {
  x: number
  y: number
  speed: number
  size: number
  amp: number
  freq: number
  phase: number
  alpha: number
}

function makeSnow(
  count: number,
  seed: number,
  speed: number,
  sizeMin: number,
  sizeMax: number,
  alphaMax: number,
): Particle[] {
  const rng = mulberry32(seed)
  return Array.from({ length: count }, () => ({
    x: rng(),
    y: rng(),
    speed: speed * lerp(0.85, 1.15, rng()),
    size: lerp(sizeMin, sizeMax, rng()),
    amp: lerp(4, 26, rng()),
    freq: lerp(0.6, 2.2, rng()),
    phase: rng() * Math.PI * 2,
    alpha: alphaMax * lerp(0.35, 1, rng()),
  }))
}

const SNOW_FAR = makeSnow(150, 101, 0.45, 0.8, 1.6, 0.22)
const SNOW_MID = makeSnow(95, 202, 0.9, 1.2, 2.4, 0.34)
const SNOW_NEAR = makeSnow(48, 303, 1.6, 2.0, 3.8, 0.45)

const GLOW_RNG = mulberry32(404)
const GLOWS = Array.from({ length: 26 }, () => ({
  x: GLOW_RNG(),
  y: GLOW_RNG(),
  speed: lerp(0.5, 1.1, GLOW_RNG()),
  size: lerp(2.5, 6, GLOW_RNG()),
  phase: GLOW_RNG() * Math.PI * 2,
  pulse: lerp(14, 40, GLOW_RNG()),
}))

// ---------- sprites and layer preparation ----------

function makeDotSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const cx = c.getContext('2d')!
  const g = cx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(220,234,242,1)')
  g.addColorStop(0.45, 'rgba(220,234,242,0.55)')
  g.addColorStop(1, 'rgba(220,234,242,0)')
  cx.fillStyle = g
  cx.fillRect(0, 0, 64, 64)
  return c
}

function makeGlowSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const cx = c.getContext('2d')!
  const g = cx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(160,244,255,0.85)')
  g.addColorStop(0.35, 'rgba(103,232,249,0.36)')
  g.addColorStop(1, 'rgba(103,232,249,0)')
  cx.fillStyle = g
  cx.fillRect(0, 0, 128, 128)
  return c
}

function toCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = img.naturalWidth
  c.height = img.naturalHeight
  c.getContext('2d')!.drawImage(img, 0, 0)
  return c
}

/** Fade all four edges to transparency so the layer melts into the water. */
function borderFeather(img: HTMLImageElement, margin: number): HTMLCanvasElement {
  const c = toCanvas(img)
  const cx = c.getContext('2d')!
  const mx = c.width * margin
  const my = c.height * margin
  cx.globalCompositeOperation = 'destination-in'
  const gx = cx.createLinearGradient(0, 0, c.width, 0)
  gx.addColorStop(0, 'rgba(0,0,0,0)')
  gx.addColorStop(mx / c.width, 'rgba(0,0,0,1)')
  gx.addColorStop(1 - mx / c.width, 'rgba(0,0,0,1)')
  gx.addColorStop(1, 'rgba(0,0,0,0)')
  cx.fillStyle = gx
  cx.fillRect(0, 0, c.width, c.height)
  const gy = cx.createLinearGradient(0, 0, 0, c.height)
  gy.addColorStop(0, 'rgba(0,0,0,0)')
  gy.addColorStop(my / c.height, 'rgba(0,0,0,1)')
  gy.addColorStop(1 - my / c.height, 'rgba(0,0,0,1)')
  gy.addColorStop(1, 'rgba(0,0,0,0)')
  cx.fillStyle = gy
  cx.fillRect(0, 0, c.width, c.height)
  return c
}

function featherBottom(img: HTMLImageElement, from: number): HTMLCanvasElement {
  const c = toCanvas(img)
  const cx = c.getContext('2d')!
  cx.globalCompositeOperation = 'destination-in'
  const g = cx.createLinearGradient(0, 0, 0, c.height)
  g.addColorStop(0, 'rgba(0,0,0,1)')
  g.addColorStop(from, 'rgba(0,0,0,1)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  cx.fillStyle = g
  cx.fillRect(0, 0, c.height ? c.width : 0, c.height)
  return c
}

/** Cheap, Safari-proof blur: downsample hard, upsample with smoothing. */
function softBlur(src: HTMLCanvasElement): HTMLCanvasElement {
  const small = document.createElement('canvas')
  small.width = Math.max(1, src.width >> 3)
  small.height = Math.max(1, src.height >> 3)
  small.getContext('2d')!.drawImage(src, 0, 0, small.width, small.height)
  const out = document.createElement('canvas')
  out.width = src.width
  out.height = src.height
  const oc = out.getContext('2d')!
  oc.imageSmoothingEnabled = true
  oc.imageSmoothingQuality = 'high'
  oc.drawImage(small, 0, 0, out.width, out.height)
  return out
}

// ---------- component ----------

type Layer = HTMLCanvasElement | null

export default function DiveScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const loaderRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduced = prefersReducedMotion()
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
    let W = 0
    let H = 0
    let target = 0
    let current = 0
    let lastKey = -1
    let disposed = false

    const dot = makeDotSprite()
    const glow = makeGlowSprite()

    const layers: Record<'sunlight' | 'jelly' | 'whale' | 'angler' | 'hadal', Layer> = {
      sunlight: null,
      jelly: null,
      whale: null,
      angler: null,
      hadal: null,
    }
    let loadedCount = 0
    const TOTAL = 5

    function loadLayer(
      key: keyof typeof layers,
      src: string,
      prepare: (img: HTMLImageElement) => HTMLCanvasElement,
    ) {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => {
        if (disposed) return
        layers[key] = prepare(img)
        loadedCount++
        lastKey = -1
        if (loaderRef.current) {
          if (loadedCount >= TOTAL) loaderRef.current.style.opacity = '0'
          else loaderRef.current.textContent = `loading the dive ${Math.round((loadedCount / TOTAL) * 100)}%`
        }
        if (reduced) drawScene(0)
      }
      img.src = src
    }

    loadLayer('sunlight', '/img/zone-sunlight.webp', (i) => featherBottom(i, 0.55))
    loadLayer('jelly', '/img/zone-twilight.webp', (i) => borderFeather(i, 0.18))
    loadLayer('whale', '/img/whale-dive.webp', (i) => softBlur(borderFeather(i, 0.32)))
    loadLayer('angler', '/img/zone-midnight.webp', (i) => borderFeather(i, 0.14))
    loadLayer('hadal', '/img/zone-hadal.webp', (i) => toCanvas(i))

    function resize() {
      W = window.innerWidth
      H = window.innerHeight
      canvas!.width = Math.round(W * dpr)
      canvas!.height = Math.round(H * dpr)
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      lastKey = -1
      if (reduced) drawScene(0)
    }

    function drawLayer(
      layer: Layer,
      opts: {
        x: number
        y: number
        scale: number
        rotation?: number
        alpha: number
        blend?: GlobalCompositeOperation
      },
    ) {
      if (!layer || opts.alpha <= 0) return
      ctx!.save()
      ctx!.globalCompositeOperation = opts.blend ?? 'screen'
      ctx!.globalAlpha = opts.alpha
      ctx!.translate(opts.x, opts.y)
      if (opts.rotation) ctx!.rotate(opts.rotation)
      const w = layer.width * opts.scale
      const h = layer.height * opts.scale
      ctx!.drawImage(layer, -w / 2, -h / 2, w, h)
      ctx!.restore()
    }

    function drawCoverLayer(
      layer: Layer,
      opts: { zoom: number; yShift: number; alpha: number },
    ) {
      if (!layer || opts.alpha <= 0) return
      const scale = Math.max(W / layer.width, H / layer.height) * opts.zoom
      drawLayer(layer, { x: W / 2, y: H / 2 + opts.yShift, scale, alpha: opts.alpha })
    }

    function drawSnow(particles: Particle[], t: number, sizeScale = 1) {
      const world = H * 7
      const unit = H / 900
      const span = H + 60
      for (const p of particles) {
        let sy = (p.y * world - t * world * p.speed) % span
        sy = ((sy % span) + span) % span
        sy -= 30
        const sx = p.x * W + Math.sin(t * Math.PI * 2 * p.freq + p.phase) * p.amp * unit
        const r = p.size * unit * sizeScale * 2.2
        ctx!.globalAlpha = p.alpha
        ctx!.drawImage(dot, sx - r, sy - r, r * 2, r * 2)
      }
      ctx!.globalAlpha = 1
    }

    function drawBioluminescence(t: number) {
      const fade = windowAlpha(t, 0.34, 0.95, 0.12)
      if (fade <= 0) return
      const world = H * 7
      const span = H + 80
      const unit = H / 900
      for (const g of GLOWS) {
        let sy = (g.y * world - t * world * g.speed) % span
        sy = ((sy % span) + span) % span
        sy -= 40
        const sx = g.x * W + Math.sin(t * Math.PI * 2 + g.phase) * 18 * unit
        const pulse = 0.35 + 0.65 * Math.abs(Math.sin(t * g.pulse + g.phase))
        const r = g.size * 3.2 * unit
        ctx!.globalAlpha = pulse * fade
        ctx!.drawImage(glow, sx - r, sy - r, r * 2, r * 2)
      }
      ctx!.globalAlpha = 1
    }

    function drawSurfaceLight(t: number) {
      const fade = windowAlpha(t, -1, 0.3, 0.14)
      if (fade <= 0) return
      const glow1 = ctx!.createRadialGradient(W * 0.5, -H * 0.2, 0, W * 0.5, -H * 0.2, H * 1.1)
      glow1.addColorStop(0, `rgba(214,240,252,${0.5 * fade})`)
      glow1.addColorStop(0.5, `rgba(120,190,224,${0.16 * fade})`)
      glow1.addColorStop(1, 'rgba(120,190,224,0)')
      ctx!.fillStyle = glow1
      ctx!.fillRect(0, 0, W, H)

      const flicker = 1 + Math.sin(t * Math.PI * 7) * 0.08
      const halo = ctx!.createRadialGradient(W * 0.5, -H * 0.05, 0, W * 0.5, -H * 0.05, H * 0.75)
      halo.addColorStop(0, `rgba(225,245,255,${0.28 * fade * flicker})`)
      halo.addColorStop(1, 'rgba(225,245,255,0)')
      ctx!.fillStyle = halo
      ctx!.fillRect(0, 0, W, H)
    }

    function drawScene(t: number) {
      // 1. Water gradient.
      const ramp = rampAt(t)
      ctx!.globalCompositeOperation = 'source-over'
      const bg = ctx!.createLinearGradient(0, 0, 0, H)
      bg.addColorStop(0, ramp.top)
      bg.addColorStop(1, ramp.bottom)
      ctx!.fillStyle = bg
      ctx!.fillRect(0, 0, W, H)

      // 2. The sunlit ceiling recedes upward and dims as we sink.
      drawCoverLayer(layers.sunlight, {
        zoom: 1.05 + t * 1.4,
        yShift: -t * H * 2.6,
        alpha: windowAlpha(t, -1, 0.26, 0.12) * 0.85,
      })
      drawSurfaceLight(t)

      // 3. Far and mid snow streams up past the camera.
      drawSnow(SNOW_FAR, t)
      drawSnow(SNOW_MID, t)

      // 4. The shadow of a whale passes at the edge of visibility.
      {
        const a = windowAlpha(t, 0.36, 0.52, 0.05)
        if (a > 0 && layers.whale) {
          const k = clamp01((t - 0.36) / 0.16)
          drawLayer(layers.whale, {
            x: lerp(W * 0.7, W * 0.3, k),
            y: lerp(-H * 0.15, H * 0.6, k),
            scale: (W / layers.whale.width) * 0.95,
            rotation: lerp(-0.05, 0.05, k),
            alpha: a * 0.55,
            blend: 'multiply',
          })
        }
      }

      // 5. A jellyfish rises past us in the twilight zone.
      {
        const a = windowAlpha(t, 0.24, 0.42, 0.05)
        if (a > 0 && layers.jelly) {
          const k = clamp01((t - 0.24) / 0.18)
          drawLayer(layers.jelly, {
            x: lerp(W * 0.66, W * 0.38, k),
            y: lerp(H * 1.25, -H * 0.45, k),
            scale: (W / layers.jelly.width) * 0.5,
            rotation: lerp(-0.1, 0.12, k),
            alpha: a * 0.95,
          })
        }
      }

      // 6. The anglerfish looms out of the midnight black, closing in.
      {
        const a = windowAlpha(t, 0.55, 0.73, 0.06)
        if (a > 0 && layers.angler) {
          const k = clamp01((t - 0.55) / 0.18)
          drawLayer(layers.angler, {
            x: lerp(W * 0.64, W * 0.55, k),
            y: lerp(H * 0.62, H * 0.4, k),
            scale: (W / layers.angler.width) * lerp(0.55, 0.95, k),
            alpha: a * 0.95,
          })
        }
      }

      // 7. Bioluminescence blinks in once the dark takes over.
      drawBioluminescence(t)

      // 8. Near snow on top for depth.
      drawSnow(SNOW_NEAR, t, 1.3)

      // 9. The trench floor and light beam resolve at the very bottom.
      {
        const a = windowAlpha(t, 0.84, 1.01, 0.1)
        if (a > 0) {
          drawCoverLayer(layers.hadal, {
            zoom: lerp(1.14, 1.0, clamp01((t - 0.84) / 0.16)),
            yShift: 0,
            alpha: a,
          })
        }
      }

      // 10. Vignette.
      const vig = ctx!.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 1.05)
      vig.addColorStop(0, 'rgba(0,0,0,0)')
      vig.addColorStop(1, 'rgba(0,1,3,0.42)')
      ctx!.globalCompositeOperation = 'source-over'
      ctx!.fillStyle = vig
      ctx!.fillRect(0, 0, W, H)
    }

    function tick(_time: number, deltaTime: number) {
      if (disposed) return
      // Exponential chase toward the scroll target, identical feel at any fps.
      const k = 1 - Math.exp(-(deltaTime / 1000) * 14)
      current += (target - current) * k
      if (Math.abs(target - current) < 0.00002) current = target
      // Skip repaints when the playhead is effectively still.
      const key = Math.round(current * 100000)
      if (key === lastKey) return
      drawScene(current)
      lastKey = key
    }

    resize()
    window.addEventListener('resize', resize)

    let st: ScrollTrigger | undefined
    if (!reduced) {
      st = ScrollTrigger.create({
        trigger: '#dive-track',
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => {
          target = self.progress
        },
      })
      gsap.ticker.add(tick)
    }

    return () => {
      disposed = true
      gsap.ticker.remove(tick)
      st?.kill()
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <>
      <canvas ref={canvasRef} className="fixed inset-0 z-0 h-full w-full" aria-hidden="true" />
      <div
        ref={loaderRef}
        className="pointer-events-none fixed bottom-5 left-5 z-40 font-mono text-[10px] tracking-[0.22em] text-white/40 uppercase transition-opacity duration-700 md:bottom-8 md:left-10"
      >
        loading the dive 0%
      </div>
    </>
  )
}
