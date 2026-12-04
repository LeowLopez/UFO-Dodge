# Performance notes

## Why version 1 stuttered

| Cause | Effect | Fix |
| --- | --- | --- |
| Expired particles drawn with a negative radius | `arc()` threw and the rest of the frame was skipped | Expired particles are removed before drawing |
| One simulation step per displayed frame | Speed changed with the refresh rate | Fixed 60 Hz step plus interpolation |
| `shadowBlur`, gradients and colour parsing every frame | Expensive on phone GPUs | Sprites painted once, flat sky |
| Score written to the DOM every frame | Layout work during animation | At most 10 updates per second, only on change |
| Scrollable page and full-screen scanline overlay | Touches moved the page; extra compositing | Fixed viewport; overlay on desktop only |
| New arrays every frame | Garbage-collection pauses | Lists compacted in place |

## Measurements

Taken on a development machine with headless Chrome, **not on a phone**. Treat them as comparisons, not as expected frame times.

- Aborted frames in version 1: 93 of 300 over 5 seconds of play with enemies suppressed.
- Drawing cost with software rasterisation, 390×844 viewport at device scale 3, the same busy scene (10 UFOs, shield, spikes, periodic explosions), median of 5 runs of 200 frames:

| Build | Canvas | ms per frame |
| --- | --- | --- |
| Version 1, with the crash patched out so every frame completes | 560×620 | 2.42 |
| Version 2 | 640×1250 | 1.54 |

Version 2 spends about 36% less time per frame while drawing about 2.3 times as many pixels.

## Rules of thumb for changes

- No `shadowBlur` in the frame loop: add a sprite in `js/render/sprites.js`.
- No per-frame DOM writes.
- Keep time in ticks; do not use `setTimeout` inside the simulation.
