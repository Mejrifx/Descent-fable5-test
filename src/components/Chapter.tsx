import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { gsap, prefersReducedMotion } from '../lib/gsap'

type Props = {
  children: ReactNode
  /** Tailwind min-height utility for how long this chapter holds on screen. */
  height?: string
  className?: string
  /** Skip the fade-out (for the final chapter). */
  persist?: boolean
}

/** Text block that floats over the footage, fading in and out with scroll. */
export default function Chapter({
  children,
  height = 'min-h-[130vh]',
  className = '',
  persist = false,
}: Props) {
  const wrap = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion() || !wrap.current) return
    const ctx = gsap.context(() => {
      const inner = wrap.current!.querySelector('.chapter-inner')
      gsap.fromTo(
        inner,
        { opacity: 0, y: 48 },
        {
          opacity: 1,
          y: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: wrap.current,
            start: 'top 80%',
            end: 'top 35%',
            scrub: true,
          },
        },
      )
      if (!persist) {
        gsap.fromTo(
          inner,
          { opacity: 1, y: 0 },
          {
            opacity: 0,
            y: -36,
            ease: 'none',
            immediateRender: false,
            scrollTrigger: {
              trigger: wrap.current,
              start: 'bottom 60%',
              end: 'bottom 25%',
              scrub: true,
            },
          },
        )
      }
    }, wrap)
    return () => ctx.revert()
  }, [persist])

  return (
    <section ref={wrap} className={`relative flex items-center ${height} ${className}`}>
      <div className="chapter-inner mx-auto w-full max-w-7xl px-6 will-change-transform md:px-10">
        {children}
      </div>
    </section>
  )
}
