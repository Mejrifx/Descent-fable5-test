import { useLayoutEffect, useRef } from 'react'
import { gsap, ScrollTrigger, prefersReducedMotion } from '../lib/gsap'
import { depthFor } from '../lib/depth'
import Chapter from '../components/Chapter'
import WordReveal from '../components/WordReveal'

export function HeroChapter() {
  const wrap = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion() || !wrap.current) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.hero-line',
        { y: 48, opacity: 0 },
        { y: 0, opacity: 1, duration: 1.2, stagger: 0.12, ease: 'power3.out', delay: 0.3 },
      )
      gsap.to('.hero-copy', {
        yPercent: -30,
        opacity: 0,
        ease: 'none',
        scrollTrigger: { trigger: wrap.current, start: 'top top', end: '85% top', scrub: true },
      })
    }, wrap)
    return () => ctx.revert()
  }, [])

  return (
    <section ref={wrap} className="relative flex min-h-[100dvh] items-end">
      <div className="hero-copy mx-auto w-full max-w-6xl px-6 pb-28 will-change-transform md:px-10 md:pb-36">
        <h1 className="hero-line max-w-5xl text-[clamp(2.6rem,6vw,5.5rem)] leading-[0.98] font-medium tracking-tighter text-balance">
          The deepest place on Earth is a ten-kilometre fall.
        </h1>
        <p className="hero-line mt-8 max-w-xl text-base leading-relaxed text-white/70 md:text-lg">
          Scrolling is the dive. Every frame of this descent is yours to play, pause, and rewind,
          all the way to the floor of the Challenger Deep.
        </p>
      </div>
    </section>
  )
}

export function SunlightChapter() {
  return (
    <Chapter>
      <div className="max-w-xl">
        <div className="font-mono text-[11px] tracking-[0.22em] text-cyan-300/80 uppercase">
          0 - 200 m
        </div>
        <h2 className="mt-5 text-4xl leading-[1.02] font-medium tracking-tighter md:text-5xl">
          Everything you picture as the ocean happens here.
        </h2>
        <p className="mt-6 max-w-[55ch] leading-relaxed text-white/70">
          Sunlight, plankton, reefs, and nearly every fish you can name live in the first two
          hundred metres. It is a thin, bright lid on something far larger.
        </p>
      </div>
    </Chapter>
  )
}

export function TwilightChapter() {
  return (
    <Chapter height="min-h-[150vh]">
      <WordReveal
        text="By two hundred metres, photosynthesis fails. By one thousand, the last photon of sunlight is gone. From here down, the only light is the light life makes for itself."
        className="max-w-4xl text-3xl leading-[1.15] font-medium tracking-tight text-balance md:text-5xl"
      />
    </Chapter>
  )
}

export function WhaleChapter() {
  return (
    <Chapter>
      <div className="ml-auto max-w-xl md:text-right">
        <p className="text-xl leading-relaxed text-white/80 md:text-2xl">
          The shadow overhead is a sperm whale, hunting at two thousand metres on a single breath.
          Ninety minutes down and back, on one lungful of air.
        </p>
      </div>
    </Chapter>
  )
}

export function MidnightChapter() {
  return (
    <Chapter>
      <div className="max-w-xl">
        <div className="font-mono text-[11px] tracking-[0.22em] text-cyan-300/80 uppercase">
          1,000 - 4,000 m
        </div>
        <h2 className="mt-5 text-4xl leading-[1.02] font-medium tracking-tighter md:text-5xl">
          Most of the living world looks like this.
        </h2>
        <p className="mt-6 max-w-[55ch] leading-relaxed text-white/70">
          The midnight zone is the largest habitat on Earth. Permanently black, a few degrees
          above freezing, and patrolled by hunters that carry their own light.
        </p>
      </div>
    </Chapter>
  )
}

export function PressureChapter() {
  const numRef = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion()) {
      if (numRef.current) numRef.current.textContent = '1,086'
      return
    }
    // Tied to the same track as the footage, so the gauge always matches the water.
    const st = ScrollTrigger.create({
      trigger: '#dive-track',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        const bar = Math.max(1, Math.round(depthFor(self.progress) / 10) + 1)
        if (numRef.current) numRef.current.textContent = bar.toLocaleString('en-US')
      },
    })
    return () => st.kill()
  }, [])

  return (
    <Chapter height="min-h-[150vh]">
      <div className="text-center">
        <div className="font-mono text-7xl leading-none tracking-tighter text-cyan-300 tabular-nums md:text-9xl">
          <span ref={numRef}>1</span>
          <span className="text-3xl text-cyan-300/60 md:text-5xl"> bar</span>
        </div>
        <p className="mx-auto mt-10 max-w-xl leading-relaxed text-white/70">
          Pressure climbs by one atmosphere every ten metres. At full depth, every square
          centimetre of a hull carries more than a tonne of water.
        </p>
      </div>
    </Chapter>
  )
}

export function FinaleChapter() {
  return (
    <Chapter height="min-h-[160vh]" persist>
      <div className="text-center">
        <div className="font-mono text-6xl leading-none tracking-tighter tabular-nums md:text-8xl">
          10,935<span className="text-cyan-300"> m</span>
        </div>
        <p className="mx-auto mt-8 max-w-xl leading-relaxed text-white/70">
          The floor of the Challenger Deep. Four hours of falling from the surface. More people
          have flown to space than have stood here.
        </p>
      </div>
    </Chapter>
  )
}
