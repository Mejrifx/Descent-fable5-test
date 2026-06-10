import { useLayoutEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../lib/gsap'

type Props = {
  text: string
  className?: string
}

/** Paragraph whose words brighten one by one, scrubbed by scroll position. */
export default function WordReveal({ text, className = '' }: Props) {
  const ref = useRef<HTMLParagraphElement>(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion() || !ref.current) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ref.current!.querySelectorAll('.wr-word'),
        { opacity: 0.12 },
        {
          opacity: 1,
          stagger: 0.05,
          ease: 'none',
          scrollTrigger: {
            trigger: ref.current,
            start: 'top 80%',
            end: 'center 40%',
            scrub: true,
          },
        },
      )
    }, ref)
    return () => ctx.revert()
  }, [])

  return (
    <p ref={ref} className={className}>
      {text.split(' ').map((word, i) => (
        <span key={i}>
          <span className="wr-word">{word}</span>{' '}
        </span>
      ))}
    </p>
  )
}
