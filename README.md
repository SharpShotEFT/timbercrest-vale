# Timbercrest Vale

A cozy third-person 3D low-poly open-world gathering, farming, building and town-shop game for the browser.

Built with TypeScript, Vite and three.js; all 3D geometry and sound are procedural, with no external models, textures, fonts or CDN assets.

## Commands

```bash
npm install
npm run dev        # Vite dev server
npm run typecheck  # tsc --noEmit
npm test           # vitest run
npm run build      # typecheck + production build into dist/
npm run preview    # serve the built dist/
npm run screenshots
```

`vite.config.ts` uses `base: './'`, so `dist/` works standalone from any path or sub-path.

## Layout

- `src/logic/` - pure, DOM-free and three-free game logic (data, gathering, farming, building, shop, cosmetics, stamina, state, save).
- `src/main.ts` - boots straight into the playable world (a placeholder three.js scene until the world part).
- `tests/` - vitest suites for the pure logic.
- `scripts/screenshots.mjs` - headless screenshot capture for the `?shot=` views.

Later parts add `src/world/` (scene, terrain, zones, props, player, camera, input, collision, effects, day cycle), `src/ui/` (DOM HUD, hotbar, drawers, shop modals, touch controls, styles) and `src/audio/` (procedural Web Audio).

See `PROJECT_NOTES.md` for the logic API map and conventions.
