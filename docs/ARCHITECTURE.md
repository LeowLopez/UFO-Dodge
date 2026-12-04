# Architecture

Plain HTML, CSS and ES modules. No framework and no build step.

## Modules

| Module | Responsibility | Touches the DOM |
| --- | --- | --- |
| `js/core/game.js` | Simulation: spawning, movement, collisions, scoring | No |
| `js/core/loop.js` | Fixed 60 Hz timestep with an interpolation factor | No |
| `js/core/ship-config.js` | Adapts the globals of `plane-config.js` | No |
| `js/render/` | Draws interpolated state; pre-renders glowing bitmaps | Canvas only |
| `js/ui/` | Input, HUD, bomb button, menu | Yes |
| `js/platform/` | Audio, storage, device features, PWA | Browser APIs |
| `js/main.js` | Composition root | Yes |

## Data flow

1. `input.js` turns pointers and keys into game actions (`press`, `hold`, `release`, `dragTo`, `useBomb`).
2. `loop.js` advances the game in constant ticks.
3. The game reports side effects through `onEvent` (sound, announcements, high score, phase and inventory changes).
4. `renderer.js` reads `game.state` and interpolates between the previous and current tick.

## Coordinates

The playfield is always 560 units wide. Its height follows the screen, from 620 (desktop, landscape) to 1140 (tall phones), and the ship rests higher on tall fields to leave room for the thumb. A taller field gives slightly more time to react.

## Storage

`localStorage` only: best score (`ufoDodgeHS`, unchanged from version 1), sound setting and bomb button position.

## Offline

`sw.js` precaches the whole game. Pages and `plane-config.js` are fetched from the network first; other files come from the cache, which is replaced when `VERSION` changes.

## Testing hook

On `localhost` or `127.0.0.1`, adding `?debug` exposes `window.ufoDebug`. It is not available on a deployed site.
