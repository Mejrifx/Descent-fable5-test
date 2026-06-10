import type Lenis from 'lenis'

let instance: Lenis | null = null

export function setLenis(lenis: Lenis | null) {
  instance = lenis
}

export function scrollToTop() {
  if (instance) {
    instance.scrollTo(0, { duration: 2.4 })
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}
