# Across the Ice (working title)

An original, painterly journey game about the Latter-day Saint pioneer trail, 1846–47.
Web first (GitHub Pages), then iOS via Capacitor.

## Current milestone: look-and-loop test

A playable prototype of one stretch of trail: the crossing of the frozen Mississippi
from Nauvoo, February 1846. It exists to answer two questions before the vertical slice:

1. **Which core loop feels right?** Loop A (travel by day, choices at night camp) or
   Loop B (hold-to-walk side-scroll, stand still when the ice groans), or a mix.
2. **Can art and music made in code reach the bar?** Every image is painted procedurally
   (`src/paint.ts`, `src/art.ts`) and every sound is synthesized live (`src/audio.ts`).
   The hymn cue is an original tune in 1840s hymn style; real public-domain hymn themes
   come later, transcribed from period scores.

The Pryor family is fictional. The crossing on the ice in late February 1846 is history.

## Run it

```sh
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
```

## Stack

- Phaser 4 + TypeScript + Vite
- All text and controls are HTML over the canvas, so they scale with text size and work with screen readers
- Captions for every sound; respects reduced motion
- Deploys to GitHub Pages from `main` via `.github/workflows/pages.yml`

## Chapter One vertical slice

The game is a playable Chapter One, Nauvoo to Locust Creek, February to April 1846. It takes about 20–30 minutes.

**Scenes**
- **Walking legs:** Parley Street, the ice, the March thaw, and the April rain.
- **Camp nights:** the landing, Sugar Creek, and Richardson's Point.
- **Burial:** a burial scene plays if someone dies.
- **Finale:** the Locust Creek sing-along of "All Is Well."

**Systems**
- **Mud pull:** heave in time with the call to free a stuck wagon.
- **Hold to sing:** the same hold-to-walk input is used for singing.
- **Permanent deaths:** a death happens only after neglect builds up.
- **Autosave:** progress saves to localStorage, and the title screen offers Continue.

**Notes**
- See `docs/history-notes.md` for the history and the liberties taken.
- For testing, `?speed=5` runs the scene clocks faster and exposes `window.__G`.
