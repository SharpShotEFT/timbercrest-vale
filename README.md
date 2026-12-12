# Timbercrest Vale

A cozy third-person 3D low-poly game for the browser: gather in the forest and the quarry, farm the homestead, build up your cottage and shop in the market village. Everything - the island, the characters, the clothing, the tools and every sound - is generated in code with TypeScript, Vite and three.js. No 3D model, texture, font, image or audio file is downloaded.

## The island

Loads straight into the playable valley (roughly 120 x 120 world units) with no title screen. Four connected zones, all visible from the spawn:

- **Riverbank Homestead** (south-west) - your clearing with a 6x6 farm plot, a 10x8 building grid, the shipping bin, the campfire and the upgradeable cottage.
- **Whispering Forest** (north-west) - pine, birch and ancient oak groves, berry bushes and mushrooms.
- **Copper & Crystal Quarry** (north-east) - three terraced shelves of stone, copper, iron and glowing crystal; deeper ores need better pickaxes.
- **Cobblestone Market Square** (south-east) - the fountain, clock tower, and the stalls of Bram the toolsmith and Lina the tailor.

A river runs north to south through the middle, crossed by three footbridges. The day cycles from morning through a golden hour into night, with drifting clouds, swaying trees, pollen by day and fireflies at dusk.

## Controls

| Action | Keyboard / mouse |
| --- | --- |
| Move | `WASD` or arrow keys (camera relative) |
| Sprint | `Shift` |
| Orbit camera | drag with the mouse |
| Zoom | mouse wheel |
| Use equipped item | `Space`, `F` or left-click |
| Interact / talk / harvest / rest | `E` |
| Switch hotbar slot | `1`-`6` or click a slot |
| Cycle seeds or food | press the seed or food slot again |
| Build mode | `B` (homestead only) |
| Rotate a building | `R` in build mode |
| Inventory | `I` |
| Map | `M` |
| Close a panel | `Esc` |

On touch devices a joystick, a sprint toggle and Use / E / B / M buttons appear.

## What you can do

- **Gather.** Swing the axe at trees for wood and hardwood; swing the pickaxe at boulders for stone, copper, iron and crystal. Nodes wobble or spark, drop their loot, and regrow after a while. A tool below the node's tier shows "Needs Iron Pickaxe" and a dull clink.
- **Farm.** Till with the hoe, plant any of six seed crops, water with the can (its radius grows with the tier), and watch watered crops advance one stage per day: sprout, leafy, ripe. Harvest to eat or sell.
- **Keep your energy.** Chopping, mining, tilling, watering and planting spend stamina. Eat berries, mushrooms, crops or trail snacks, or rest at the campfire or cottage to refill fully and push every crop one growth cycle.
- **Build.** In build mode at the homestead, place fences, lantern posts, raised garden beds, storage crates, a windmill and a crafting bench, or upgrade the cottage through Campfire Tent, Timber Cabin and Stone-and-Timber Manor.
- **Shop.** Bram sells seeds and upgrades the axe, pickaxe, watering can, backpack and sprint boots through wood, copper, iron and crystal, with before/after stat bars. Lina sells hats, outfits, back accessories and hair/skin/outfit colors, with a live rotating 3D try-on.
- **Keep it.** The full pack, farm, buildings, cottage tier, tool tiers, cosmetics and gold autosave to local storage every few seconds, after key actions, and when the page closes.

## Sound

All audio is synthesized with the Web Audio API: wood chops, pickaxe clinks, coin chimes, water splashes, a river hush and birdsong. It starts muted; the speaker button (or a saved preference) toggles it. The audio context is created on the first click or key press, as browsers require.

## Commands

```bash
npm install
npm run dev          # Vite dev server
npm run typecheck    # tsc --noEmit (strict)
npm test             # vitest run
npm run build        # typecheck + production build into dist/
npm run preview      # serve the built dist/
npm run screenshots  # headless capture of the ?shot= views into screenshots/
```

`vite.config.ts` uses `base: './'`, so `dist/` works standalone from any path or sub-path.

## Screenshots

Five rendered views are committed in `screenshots/`: the opening homestead sightline, the farm with crops and built structures, gathering at the quarry, Bram's equipment shop and Lina's boutique with the live avatar preview. Regenerate them with `npm run build && npm run screenshots`; the runner serves `dist/`, drives headless Chromium with software WebGL, and refuses a blank or near-uniform image or any console error.

## Layout

- `src/logic/` - pure, DOM-free and three-free rules: data, gathering, farming, building, shop, cosmetics, stamina, state and save/load.
- `src/world/` - the three.js island, zones and props, chibi player, camera, input, collision, effects, day cycle, debug hook and `?shot=` staging.
- `src/ui/` - the HUD, hotbar, prompt pill, toasts, inventory/map drawer, build palette, both shop modals, the live avatar preview, the shipping panel, the touch overlay and `styles.css`.
- `src/audio/` - the procedural Web Audio engine.
- `src/main.ts` - boots straight into the world.
- `tests/` - vitest suites for the pure logic and pure helpers.
- `scripts/` - the screenshot runner.

## Debug hook

`window.__tv` exposes `state`, `ready`, `zone`, `player`, `teleport(x, z, yaw?)`, `step(seconds)`, `getPrompt()`, `setScene(name)`, `openShop('bram' | 'lina')`, `closeAll()` and `advanceDays(n)`.

Opening the game with `?shot=<homestead|farm|gather|bram|lina>` stages a deterministic scene (fixed time, pre-built farm, upgraded cottage, open shop modal, and so on) and never writes to local storage. That is what the screenshot runner captures.

See `PROJECT_NOTES.md` for the logic API map and code conventions.
