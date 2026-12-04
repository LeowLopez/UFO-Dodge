# UFO Dodge

A retro arcade game: steer your ship through a sky full of UFOs, grab spikes to hunt them, hold a bomb for emergencies and chase your best score.

It runs entirely in the browser (no backend, no account, no tracking, no third-party requests), installs on a phone as a PWA and plays offline.

> Leia em português: [resumo no final](#resumo-em-português).

## How to play

| Action | Touch | Keyboard |
| --- | --- | --- |
| Short step | Tap the left or right half | `←` `→` or `A` `D` |
| Keep moving | Hold a side | Hold the key |
| Fine control | Drag anywhere: the ship follows your finger | — |
| Bomb | 💣 button (drag it wherever your thumb likes) | `Space` or `B` |
| Pause | ⏸ button; automatic when you leave the app | `P` or `Esc` |

Spikes destroy UFOs on tip contact (+100 to +500), the shield absorbs one hit and the bomb clears the screen. Speed increases every 500 points.

## Quick start

There is no build step. Serve the folder over HTTP (service workers and ES modules do not run from `file://`):

```bash
python3 -m http.server 8080
```

Then open <http://localhost:8080>.

## Project layout

```
index.html               the game
plane_editor.html        ship editor
plane-config.js          the default ship
css/                     game styles, editor styles, self-hosted fonts
js/
  app.js                 wires everything to the page
  core/                  simulation, fixed-step loop, tuning (no DOM)
  render/                canvas renderer and pre-rendered sprites
  ui/                    touch and keyboard input, HUD, bomb button, menu
  platform/              audio, storage, wake lock, fullscreen, PWA
  editor/                ship editor
sw.js, manifest.webmanifest
assets/                  app icons and fonts (SIL OFL)
tests/                   unit (node:test) and end-to-end (Playwright) tests
docs/                    architecture and performance notes
_headers                 security headers for Netlify / Cloudflare Pages
```

## Customising the ship

Players open **Customize ship** in the game menu. Every change is applied and saved at once in their own browser; there is nothing to download. **Restore original ship** brings back the default.

Only looks can be changed. The collision area is always the one in `plane-config.js`, so every ship plays the same, even if its drawing is wider or narrower than that area.

To change the default ship, edit `plane-config.js`. Players who never customised theirs get the new one; saved ships are kept.

## Tests

```bash
npm test            # unit tests, Node 20+ only, no dependencies
npm run test:e2e    # Playwright: phone, landscape, desktop, offline and editor
```

The end-to-end suite needs `npm install && npx playwright install chromium`. Set `CHROME_PATH` to use an installed Chrome instead.

## Deployment

Any static HTTPS host works (GitHub Pages, Netlify, Cloudflare Pages). Installing and offline play require HTTPS.

- Bump `VERSION` in `sw.js` on every release so installed copies pick up the new files.
- New files must be added to the `SHELL` list in `sw.js`, or they will not work offline until visited.
- Serve `sw.js` with `Cache-Control: no-cache` (`_headers` does this where supported).

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): modules, loop, input and offline behaviour
- [docs/PERFORMANCE.md](docs/PERFORMANCE.md): why it stuttered and what was measured
- [CHANGELOG.md](CHANGELOG.md): release notes

## License

No license file has been chosen yet. Until one is added, all rights are reserved by the author. The fonts in `assets/fonts` are distributed under the SIL Open Font License.

---

## Resumo em português

**UFO Dodge** é um jogo arcade retrô que roda direto no navegador, instala no celular como aplicativo (PWA) e funciona sem internet.

- **Toque** à esquerda ou à direita para um passo curto, **segure** para continuar andando ou **arraste** o dedo para a nave acompanhar.
- O botão 💣 usa a bomba e pode ser arrastado para onde for mais confortável.
- Em **Customize ship**, cada pessoa muda o visual da própria nave: o ajuste é aplicado e salvo no navegador dela, sem nada para baixar. A área de colisão é igual para todos.
- O jogo pausa sozinho ao sair do app e mantém a tela acesa durante a partida (onde o navegador permitir).
- Para rodar localmente: `python3 -m http.server 8080` e abra `http://localhost:8080`.
