# DESCENT

A scroll-driven dive from the ocean surface to the floor of the Challenger Deep, 10,935 metres down.

Scrolling is the dive: the entire scene (water color, sunlight, marine snow, creatures, the trench floor) is rendered live on a canvas as a continuous function of scroll position. Scroll forward to descend, scroll back to rise. A fixed depth gauge tracks your position through the real ocean zones.

## Tech

- React + TypeScript + Vite
- Tailwind CSS v4
- GSAP ScrollTrigger (scroll mapping) + Lenis (smooth scrolling)
- Canvas 2D real-time compositor (`src/components/DiveScene.tsx`)
- Scene photography generated with AI, composited with feather masks and blend modes

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

Outputs a static site to `dist/`. Deployed on Netlify via `netlify.toml`.
