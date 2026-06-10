import { useLayoutEffect, useRef } from 'react'
import { ScrollTrigger } from '../lib/gsap'
import { depthFor } from '../lib/depth'

const ZONES: Array<[number, string]> = [
  [10, 'Surface'],
  [200, 'Sunlight zone'],
  [1000, 'Twilight zone'],
  [4000, 'Midnight zone'],
  [6000, 'Abyssal zone'],
  [Infinity, 'Hadal zone'],
]

function zoneFor(depth: number): string {
  for (const [limit, name] of ZONES) {
    if (depth < limit) return name
  }
  return 'Hadal zone'
}

/** Fixed gauge tying scroll progress through the dive track to depth in metres. */
export default function DepthHud() {
  const numRef = useRef<HTMLSpanElement>(null)
  const zoneRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const st = ScrollTrigger.create({
      trigger: '#dive-track',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        const depth = depthFor(self.progress)
        if (numRef.current) numRef.current.textContent = depth.toLocaleString('en-US')
        if (zoneRef.current) zoneRef.current.textContent = zoneFor(depth)
      },
    })
    return () => st.kill()
  }, [])

  return (
    <div className="pointer-events-none fixed right-5 bottom-5 z-40 text-right select-none md:right-8 md:bottom-8">
      <div className="font-mono text-2xl tracking-tight text-cyan-300 tabular-nums md:text-3xl">
        <span ref={numRef}>0</span>
        <span className="text-base text-cyan-300/60 md:text-lg"> m</span>
      </div>
      <div
        ref={zoneRef}
        className="mt-1 font-mono text-[10px] tracking-[0.22em] text-white/50 uppercase"
      >
        Surface
      </div>
    </div>
  )
}
