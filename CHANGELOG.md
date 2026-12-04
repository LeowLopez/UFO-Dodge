# Changelog

## 2.1.0

### Changed

- The ship editor is now for players: each change is applied and saved in their browser, and the game flies that ship. Downloading and copying `plane-config.js` were removed.
- The editor changes looks only and its labels were rewritten in plain language. The collision controls and overlay were removed: every ship uses the collision area in `plane-config.js`.
- The service worker now asks the network first for pages, scripts and styles, so new releases show up without mixing old and new code; on a very slow connection it falls back to the saved copy.

### Added

- "Customize ship" button in the game menu, "play" buttons in the editor and a two-tap "restore original ship".

## 2.0.0

### Fixed

- **Stutter:** expiring particles produced a negative radius, which threw inside the frame loop. In those frames the ship was not drawn, collisions were not checked and the score did not advance (93 of 300 frames in a 5 second measurement with no enemies).
- Game speed followed the display refresh rate: twice as fast at 120 Hz, and changing on phones with adaptive refresh.
- Speed-ups were skipped when a spike bonus jumped over a multiple of 500.
- Elite UFOs fired four bullets (two overlapping pairs) instead of the documented two.
- The elite follow-up shot and the restart delay used wall-clock timers that kept running in the background.
- A second finger (for example on the bomb button) was read as the first one.
- New UFOs could reuse the id of a mother ship's minions.
- The plane editor opened with factory values, so downloading from it silently reverted the current ship.

### Changed

- Because no frames are lost any more, score and difficulty now advance at the intended rate, noticeably faster than before.
- Mobile-first layout: full-screen playfield that grows taller on tall phones, no page scroll, safe-area support. The guide moved into a menu (sidebar on wide screens).
- Touch: hold to keep moving and drag to follow, in addition to tap.
- Glows are pre-rendered instead of blurred on every frame; the canvas is sharper on high-density screens.
- Code split into ES modules; strict Content Security Policy; fonts served locally.

### Added

- Installable PWA with offline play and an update notice.
- Pause, automatic pause when leaving the app, screen wake lock, vibration, remembered sound setting.
- Reduced-motion support for the death flash, screen-reader announcements, 44 px touch targets.
- Unit and end-to-end tests.
