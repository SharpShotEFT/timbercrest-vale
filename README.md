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
- `src/main.ts` - boots straight into the playable world, with no title screen.
- `src/world/` - the island, zones and props, the chibi player, camera, input, collision, gathering and the day cycle.
- `src/ui/` - DOM overlays; currently the mobile touch joystick.
- `tests/` - vitest suites for the pure logic and the pure world helpers.
- `scripts/screenshots.mjs` - headless screenshot capture for the `?shot=` views.

Later parts add the full HUD and shop modals in `src/ui/`, procedural audio in `src/audio/`, and the committed screenshots.

See `PROJECT_NOTES.md` for the logic API map and conventions.
