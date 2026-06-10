import { useLayoutEffect } from 'react'
import Lenis from 'lenis'
import { gsap, ScrollTrigger, prefersReducedMotion } from './lib/gsap'
import { setLenis } from './lib/lenis'
import Nav from './components/Nav'
import DiveScene from './components/DiveScene'
import DepthHud from './components/DepthHud'
import Footer from './components/Footer'
import {
  HeroChapter,
  SunlightChapter,
  TwilightChapter,
  WhaleChapter,
  MidnightChapter,
  PressureChapter,
  FinaleChapter,
} from './sections/Chapters'

const Drift = ({ h = 'h-[40vh]' }: { h?: string }) => <div className={h} aria-hidden="true" />

export default function App() {
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return

    // Lenis drives the scroll; GSAP's ticker drives Lenis. One clock, no jank.
    const lenis = new Lenis()
    setLenis(lenis)
    lenis.on('scroll', ScrollTrigger.update)
    const raf = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)

    return () => {
      gsap.ticker.remove(raf)
      lenis.destroy()
      setLenis(null)
    }
  }, [])

  return (
    <main className="relative w-full max-w-full overflow-x-clip">
      <DiveScene />
      <Nav />
      <DepthHud />

      {/* The footage spans exactly this track; chapters float over it. */}
      <div id="dive-track" className="relative z-10">
        <HeroChapter />
        <Drift />
        <SunlightChapter />
        <Drift />
        <TwilightChapter />
        <WhaleChapter />
        <Drift />
        <MidnightChapter />
        <Drift />
        <PressureChapter />
        <Drift />
        <FinaleChapter />
        <Drift h="h-[50vh]" />
      </div>

      <Footer />
    </main>
  )
}
