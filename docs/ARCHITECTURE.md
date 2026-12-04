# Architecture

Plain HTML, CSS and ES modules. No framework and no build step.

## Modules

| Module | Responsibility | Touches the DOM |
| --- | --- | --- |
| `js/core/game.js` | Simulation: spawning, movement, collisions, scoring | No |
| `js/core/loop.js` | Fixed 60 Hz timestep with an interpolation factor | No |
| `js/core/ship-config.js` | Adapts a ship configuration for the game | No |
| `js/core/ship-params.js` | Editor controls ⇄ configuration; validates saved ships; keeps the collision area fixed | No |
| `js/render/` | Draws interpolated state; pre-renders glowing bitmaps | Canvas only |
| `js/ui/` | Input, HUD, bomb button, menu | Yes |
| `js/platform/` | Audio, storage, device features, PWA | Browser APIs |
| `js/editor/customize.js` | Ship editor | Yes |
| `js/app.js` | Composition root of the game | Yes |

## Data flow

1. `input.js` turns pointers and keys into game actions (`press`, `hold`, `release`, `dragTo`, `useBomb`).
2. `loop.js` advances the game in constant ticks.
3. The game reports side effects through `onEvent` (sound, announcements, high score, phase and inventory changes).
4. `renderer.js` reads `game.state` and interpolates between the previous and current tick.

## Coordinates

The playfield is always 560 units wide. Its height follows the screen, from 620 (desktop, landscape) to 1140 (tall phones), and the ship rests higher on tall fields to leave room for the thumb. A taller field gives slightly more time to react.

## Storage

`localStorage` only: best score (`ufoDodgeHS`, unchanged from version 1), sound setting, bomb button position and the player's ship (`ufoDodgeShip`).

## The player's ship

`plane-config.js` is the default. Players change looks only: the collision area has no control and is copied from that file, never from storage. The editor saves its control values, versioned, on every change; a ship equal to the default is removed from storage so it keeps following new releases. Anything read back is validated against the editor limits, and unreadable data falls back to the default. The game reads the ship when the page loads and reloads if it changed while the page was in history or in the background (never during a mission).

## Offline

`sw.js` precaches the whole game. Pages, scripts and styles are requested from the network first and revalidated, so an online player gets the published release; the precache answers when the network fails or takes more than 3.5 seconds. Fonts and icons come from the cache. The cache is a snapshot of one release, never patched at run time, and is replaced when `VERSION` changes.

Version 2.0.0 served scripts and styles cache-first. Files whose contents changed in 2.1.0 therefore got new names, so a page loaded while the old worker is still in charge never mixes old and new code.

## Testing hook

On `localhost` or `127.0.0.1`, adding `?debug` exposes `window.ufoDebug`. It is not available on a deployed site.
