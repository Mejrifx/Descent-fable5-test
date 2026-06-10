/**
 * Shared depth curve: maps scroll progress through the dive track (0..1) to
 * metres of depth. Piecewise so each chapter of the footage sits in the right
 * ocean zone (the footage paces zones cinematically, not linearly).
 */
const KEYS: Array<[number, number]> = [
  [0, 0],
  [0.2, 200], // end of the sunlight zone
  [0.36, 1000], // end of twilight
  [0.5, 2000], // whale hunting depth
  [0.72, 4000], // end of midnight
  [0.86, 6000], // end of abyssal
  [1, 10935], // Challenger Deep floor
]

export const MAX_DEPTH = 10935

export function depthFor(progress: number): number {
  const p = Math.min(1, Math.max(0, progress))
  for (let i = 0; i < KEYS.length - 1; i++) {
    const [p0, d0] = KEYS[i]
    const [p1, d1] = KEYS[i + 1]
    if (p <= p1) {
      const k = (p - p0) / (p1 - p0)
      return Math.round(d0 + (d1 - d0) * k)
    }
  }
  return MAX_DEPTH
}
