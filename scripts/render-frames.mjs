/**
 * DESCENT footage renderer.
 *
 * Composites one continuous camera descent (surface light -> hadal floor) into
 * a sequence of frames. The site scrubs these frames on a <canvas> driven by
 * scroll position, Apple-product-page style.
 *
 * Usage:
 *   node scripts/render-frames.mjs            # full render to public/frames
 *   node scripts/render-frames.mjs --preview  # 11 spaced PNGs to scripts/preview
 */
import { createCanvas, loadImage } from 'canvas'
import sharp from 'sharp'
import { mkdirSync, rmSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

const W = 1600
const H = 900
const OUT_W = 1280
const OUT_H = 720
const FRAME_COUNT = 300
const PREVIEW = process.argv.includes('--preview')

// ---------- helpers ----------

const lerp = (a, b, t) => a + (b - a) * t
const clamp01 = (x) => Math.min(1, Math.max(0, x))

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function mixHex(c1, c2, t) {
  const a = hexToRgb(c1)
  const b = hexToRgb(c2)
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`
}

/** Trapezoid opacity window: fades in over `fade` after `start`, out before `end`. */
function windowAlpha(t, start, end, fade = 0.05) {
  if (t <= start || t >= end) return 0
  return clamp01(Math.min((t - start) / fade, (end - t) / fade, 1))
}

/** Deterministic PRNG so every render is identical. */
function mulberry32(seed) {
  return function () {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let z = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296
  }
}

// ---------- water color ramp (top/bottom of frame per scroll progress) ----------

const RAMP = [
  { t: 0.0, top: '#2e6f9e', bottom: '#123a5c' },
  { t: 0.18, top: '#19507c', bottom: '#0a2740' },
  { t: 0.36, top: '#0d3354', bottom: '#06182b' },
  { t: 0.55, top: '#061c30', bottom: '#030d18' },
  { t: 0.72, top: '#030b14', bottom: '#01050a' },
  { t: 0.88, top: '#010508', bottom: '#010204' },
  { t: 1.0, top: '#010204', bottom: '#000103' },
]

function rampAt(t) {
  let i = 0
  while (i < RAMP.length - 2 && RAMP[i + 1].t < t) i++
  const a = RAMP[i]
  const b = RAMP[i + 1]
  const k = clamp01((t - a.t) / (b.t - a.t))
  return { top: mixHex(a.top, b.top, k), bottom: mixHex(a.bottom, b.bottom, k) }
}

// ---------- particle fields (world-space, wrapped around the camera) ----------

const WORLD = H * 7 // how much vertical "water" the snow field travels across the dive

function makeSnow(count, seed, speed, sizeMin, sizeMax, alphaMax) {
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

function drawSnowLayer(ctx, particles, t, blur = 0) {
  const camY = t * WORLD
  ctx.save()
  if (blur > 0) ctx.filter = `blur(${blur}px)`
  for (const p of particles) {
    const span = H + 60
    let sy = (p.y * WORLD - camY * p.speed) % span
    sy = ((sy % span) + span) % span
    sy -= 30
    const sx = p.x * W + Math.sin(t * Math.PI * 2 * p.freq + p.phase) * p.amp
    ctx.globalAlpha = p.alpha
    ctx.fillStyle = '#dceaf2'
    ctx.beginPath()
    ctx.arc(sx, sy, p.size, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  ctx.globalAlpha = 1
}

function drawBioluminescence(ctx, t) {
  const fade = windowAlpha(t, 0.34, 0.95, 0.12)
  if (fade <= 0) return
  const camY = t * WORLD
  for (const g of GLOWS) {
    const span = H + 80
    let sy = (g.y * WORLD - camY * g.speed) % span
    sy = ((sy % span) + span) % span
    sy -= 40
    const sx = g.x * W + Math.sin(t * Math.PI * 2 + g.phase) * 18
    const pulse = 0.35 + 0.65 * Math.abs(Math.sin(t * g.pulse + g.phase))
    const r = g.size * 3.2
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, r)
    grad.addColorStop(0, `rgba(160, 244, 255, ${0.75 * pulse * fade})`)
    grad.addColorStop(0.35, `rgba(103, 232, 249, ${0.32 * pulse * fade})`)
    grad.addColorStop(1, 'rgba(103, 232, 249, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(sx, sy, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

// ---------- light from the surface ----------

function drawSurfaceLight(ctx, t) {
  const fade = windowAlpha(t, -1, 0.3, 0.14)
  if (fade <= 0) return

  // Glow of the sun disc far above.
  const glow = ctx.createRadialGradient(W * 0.5, -H * 0.2, 0, W * 0.5, -H * 0.2, H * 1.1)
  glow.addColorStop(0, `rgba(214, 240, 252, ${0.5 * fade})`)
  glow.addColorStop(0.5, `rgba(120, 190, 224, ${0.16 * fade})`)
  glow.addColorStop(1, 'rgba(120, 190, 224, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  // The sunlight photo layer carries the god rays; a soft pulsing halo on top
  // keeps the surface alive without hard-edged geometry.
  const flicker = 1 + Math.sin(t * Math.PI * 7) * 0.08
  const halo = ctx.createRadialGradient(W * 0.5, -H * 0.05, 0, W * 0.5, -H * 0.05, H * 0.75)
  halo.addColorStop(0, `rgba(225, 245, 255, ${0.28 * fade * flicker})`)
  halo.addColorStop(1, 'rgba(225, 245, 255, 0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, W, H)
}

// ---------- photo layers (the creatures and set pieces) ----------

/**
 * Photos composite onto the scene as floating layers; without a mask their
 * rectangular bounds are visible. This fades all four edges to transparency
 * while preserving the interior, so each layer melts into the water.
 */
function borderFeather(img, margin = 0.16) {
  const c = createCanvas(img.width, img.height)
  const cx = c.getContext('2d')
  cx.drawImage(img, 0, 0)
  const mx = img.width * margin
  const my = img.height * margin

  cx.globalCompositeOperation = 'destination-in'
  const gx = cx.createLinearGradient(0, 0, img.width, 0)
  gx.addColorStop(0, 'rgba(0,0,0,0)')
  gx.addColorStop(mx / img.width, 'rgba(0,0,0,1)')
  gx.addColorStop(1 - mx / img.width, 'rgba(0,0,0,1)')
  gx.addColorStop(1, 'rgba(0,0,0,0)')
  cx.fillStyle = gx
  cx.fillRect(0, 0, img.width, img.height)

  const gy = cx.createLinearGradient(0, 0, 0, img.height)
  gy.addColorStop(0, 'rgba(0,0,0,0)')
  gy.addColorStop(my / img.height, 'rgba(0,0,0,1)')
  gy.addColorStop(1 - my / img.height, 'rgba(0,0,0,1)')
  gy.addColorStop(1, 'rgba(0,0,0,0)')
  cx.fillStyle = gy
  cx.fillRect(0, 0, img.width, img.height)
  return c
}

/** Vertical feather for full-bleed layers whose bottom edge can enter the frame. */
function featherBottom(img, from = 0.6) {
  const c = createCanvas(img.width, img.height)
  const cx = c.getContext('2d')
  cx.drawImage(img, 0, 0)
  cx.globalCompositeOperation = 'destination-in'
  const grad = cx.createLinearGradient(0, 0, 0, img.height)
  grad.addColorStop(0, 'rgba(0,0,0,1)')
  grad.addColorStop(from, 'rgba(0,0,0,1)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  cx.fillStyle = grad
  cx.fillRect(0, 0, img.width, img.height)
  return c
}

function drawPhoto(ctx, img, { x, y, scale, rotation = 0, alpha, blend = 'screen', blur = 0 }) {
  if (alpha <= 0) return
  ctx.save()
  ctx.globalCompositeOperation = blend
  ctx.globalAlpha = alpha
  if (blur > 0) ctx.filter = `blur(${blur}px)`
  ctx.translate(x, y)
  ctx.rotate(rotation)
  const w = img.width * scale
  const h = img.height * scale
  ctx.drawImage(img, -w / 2, -h / 2, w, h)
  ctx.restore()
  ctx.globalAlpha = 1
}

function drawCoverPhoto(ctx, img, { zoom, yShift, alpha, blend = 'screen' }) {
  if (alpha <= 0) return
  const scale = Math.max(W / img.width, H / img.height) * zoom
  drawPhoto(ctx, img, { x: W / 2, y: H / 2 + yShift, scale, alpha, blend })
}

// ---------- main ----------

async function main() {
  const img = async (name) => loadImage(path.join(ROOT, 'public/img', name))
  const [sunlightRaw, jellyRaw, whaleRaw, anglerRaw, hadal] = await Promise.all([
    img('zone-sunlight.png'),
    img('zone-twilight.png'),
    img('whale-dive.png'),
    img('zone-midnight.png'),
    img('zone-hadal.png'),
  ])
  const sunlight = featherBottom(sunlightRaw, 0.55)
  const jelly = borderFeather(jellyRaw, 0.18)
  const whale = borderFeather(whaleRaw, 0.32)
  const angler = borderFeather(anglerRaw, 0.14)

  const outDir = PREVIEW ? path.join(__dirname, 'preview') : path.join(ROOT, 'public/frames')
  rmSync(outDir, { recursive: true, force: true })
  mkdirSync(outDir, { recursive: true })

  const canvas = createCanvas(W, H)
  const ctx = canvas.getContext('2d')

  const indices = PREVIEW
    ? Array.from({ length: 11 }, (_, i) => Math.round((i / 10) * (FRAME_COUNT - 1)))
    : Array.from({ length: FRAME_COUNT }, (_, i) => i)

  for (const i of indices) {
    const t = i / (FRAME_COUNT - 1)

    // 1. Water gradient.
    const ramp = rampAt(t)
    const bg = ctx.createLinearGradient(0, 0, 0, H)
    bg.addColorStop(0, ramp.top)
    bg.addColorStop(1, ramp.bottom)
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)

    // 2. The sunlit ceiling recedes upward and dims as we sink.
    drawCoverPhoto(ctx, sunlight, {
      zoom: 1.05 + t * 1.4,
      yShift: -t * H * 2.6,
      alpha: windowAlpha(t, -1, 0.26, 0.12) * 0.85,
    })
    drawSurfaceLight(ctx, t)

    // 3. Far and mid marine snow streams upward past the camera.
    drawSnowLayer(ctx, SNOW_FAR, t)
    drawSnowLayer(ctx, SNOW_MID, t)

    // 4. The shadow of a whale passes at the edge of visibility.
    {
      const a = windowAlpha(t, 0.36, 0.52, 0.05)
      if (a > 0) {
        const k = clamp01((t - 0.36) / 0.16)
        drawPhoto(ctx, whale, {
          x: lerp(W * 0.7, W * 0.3, k),
          y: lerp(-H * 0.15, H * 0.6, k),
          scale: (W / whale.width) * 0.95,
          rotation: lerp(-0.05, 0.05, k),
          alpha: a * 0.55,
          blend: 'multiply',
          blur: 7,
        })
      }
    }

    // 5. A jellyfish rises past us in the twilight zone.
    {
      const a = windowAlpha(t, 0.24, 0.42, 0.05)
      if (a > 0) {
        const k = clamp01((t - 0.24) / 0.18)
        drawPhoto(ctx, jelly, {
          x: lerp(W * 0.66, W * 0.38, k),
          y: lerp(H * 1.25, -H * 0.45, k),
          scale: (W / jelly.width) * 0.5,
          rotation: lerp(-0.1, 0.12, k),
          alpha: a * 0.95,
        })
      }
    }

    // 6. The anglerfish looms out of the midnight black, closing in.
    {
      const a = windowAlpha(t, 0.55, 0.73, 0.06)
      if (a > 0) {
        const k = clamp01((t - 0.55) / 0.18)
        drawPhoto(ctx, angler, {
          x: lerp(W * 0.64, W * 0.55, k),
          y: lerp(H * 0.62, H * 0.4, k),
          scale: (W / angler.width) * lerp(0.55, 0.95, k),
          alpha: a * 0.95,
        })
      }
    }

    // 7. Bioluminescent specks blink in once the dark takes over.
    drawBioluminescence(ctx, t)

    // 8. Near snow on top of everything for depth.
    drawSnowLayer(ctx, SNOW_NEAR, t, 1)

    // 9. The trench floor and light beam resolve at the very bottom.
    {
      const a = windowAlpha(t, 0.84, 1.01, 0.1)
      if (a > 0) {
        drawCoverPhoto(ctx, hadal, {
          zoom: lerp(1.14, 1.0, clamp01((t - 0.84) / 0.16)),
          yShift: 0,
          alpha: a,
        })
      }
    }

    // 10. Vignette.
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 1.05)
    vig.addColorStop(0, 'rgba(0,0,0,0)')
    vig.addColorStop(1, 'rgba(0,1,3,0.42)')
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, W, H)

    // Encode.
    const png = canvas.toBuffer('image/png')
    if (PREVIEW) {
      await sharp(png)
        .resize(OUT_W, OUT_H)
        .png()
        .toFile(path.join(outDir, `preview-${String(i).padStart(3, '0')}.png`))
    } else {
      await sharp(png)
        .resize(OUT_W, OUT_H)
        .webp({ quality: 72 })
        .toFile(path.join(outDir, `frame-${String(i + 1).padStart(3, '0')}.webp`))
    }
    if (i % 20 === 0) console.log(`rendered ${i + 1}/${FRAME_COUNT}`)
  }

  console.log(`done -> ${outDir}`)
}

main()
