import { scrollToTop } from '../lib/lenis'

export default function Footer() {
  return (
    <footer className="relative z-10 px-6 pt-24 pb-14 md:px-10">
      <div className="mx-auto flex w-full max-w-7xl flex-col items-start justify-between gap-10 border-t border-white/10 pt-12 md:flex-row md:items-center">
        <div>
          <div className="font-mono text-sm tracking-[0.28em] text-white/90 uppercase">Descent</div>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/50">
            A scroll-driven dive built with GSAP ScrollTrigger, Lenis, and Geist.
          </p>
        </div>
        <button
          onClick={scrollToTop}
          className="group inline-flex cursor-pointer items-center gap-3 rounded-full bg-white px-6 py-3 text-sm font-medium text-[#04111d] transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.98]"
        >
          Return to the surface
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/10 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:-translate-y-0.5">
            &#8593;
          </span>
        </button>
      </div>
    </footer>
  )
}
