# Project notes

Timbercrest Vale is a cozy third-person 3D low-poly browser game about gathering, farming, building and shopping in a small island valley. It is written in TypeScript with Vite and three.js, and every model, texture and sound is generated procedurally in code.

The repository was built in five parts: pure game logic and tests, the 3D world and player, farming and building, the UI and audio, and finally the headless screenshot runner. All five are in place. The contracts below are the finished project's architecture.

## Layout

```
index.html            #app canvas host
src/main.ts           boots straight into the world (no title screen)
src/logic/            pure, DOM-free and three-free game logic
src/world/            three.js scene, terrain, zones, props, player, camera, input, collision, effects, day cycle
src/ui/               DOM overlays: HUD, hotbar, drawers, shop modals, touch controls and styles
src/audio/            procedural Web Audio sfx, river hush and birdsong
tests/                vitest suites for src/logic and the pure world helpers
scripts/screenshots.mjs  headless capture of the ?shot= views into screenshots/
```

`src/logic` never imports from `src/world`, `src/ui`, `src/audio` or three.js, and never touches the DOM. World and UI code read from it and mirror its results into meshes and panels; all rules live here.

## Commands

```bash
npm install
npm run dev          # Vite dev server
npm run typecheck    # tsc --noEmit (strict)
npm test             # vitest run
npm run build        # tsc --noEmit && vite build -> dist/
npm run preview      # serve dist/
npm run screenshots  # node scripts/screenshots.mjs
```

`vite.config.ts` sets `base: './'`, so `dist/` works standalone and under any sub-path.

## Conventions

- **Strict TypeScript**, including `noUncheckedIndexedAccess`; imports of types use `import type`.
- **Sparse inventories**: `Inventory` is a partial record of item id to count; a missing key means zero. Use `countItem`, `addItems` and `removeItems` instead of indexing directly.
- **Prices** are `Cost = { gold, items }`; `canAfford` checks and `payCost` deducts, returning a new `Wallet` (never mutating the old one).
- **Results are plain objects**, usually `{ ok: true, ... } | { ok: false, message }`, so UI code can show the message in a toast.
- **No hidden randomness**: gathering accepts an injectable `rng()`; tests pass a deterministic sequence.
- **Time** is epoch milliseconds where a timer is needed (`regrowAt`) and "day ticks" for farming.
- **Persistence** is versioned (`SAVE_VERSION`); corrupt, foreign or old saves fall back to `newGame()` instead of throwing.
- All player-facing strings are sentence case, with no exclamation points or emoji.

## Logic API map

### `data.ts`
Static data and helpers: `ToolTier`, `TOOL_TIERS`, `TIER_ORDER`, `tierAtLeast`, `nextTier`, `ToolId`, `TOOL_POWER`, `RESOURCE_IDS`, `CROP_IDS`, `CROPS`, `seedId`, `cropFromSeed`, `Inventory` helpers (`countItem`, `addItems`, `removeItems`, `inventoryEntries`), `Cost`, `Wallet`, `canAfford`, `payCost`, `BUILDINGS`, `BUILDABLE_IDS`, `COTTAGE_UPGRADE_COSTS`, `COSMETICS`, `COLOR_PALETTES`, `CosmeticState`, `defaultCosmetics`, `STARTING_GOLD`.

### `gathering.ts`
`GATHER_NODES` (hp, required tier, regrow time, drop table per node kind), `spawnNode`, `isNodeReady`, `regrowNode`, `hitNode({ node, tool, toolTier, yieldBonus?, rng?, now? })` returning `{ blocked, wrongTool, damage, remainingHp, depleted, drops, node }`, and `rollDrops`.

### `farming.ts`
`FARM_COLS`, `FARM_ROWS`, `FarmTile`, `emptyTile`, `emptyFarm`, `tillTile`, `plantSeed`, `waterTile`, `wateringRadiusFor`, `waterArea`, `stageOf` (`sprout | leafy | ripe`), `isRipe`, `dayTick`, `harvest`, `restGrowthTick`.

### `building.ts`
`HOMESTEAD_GRID`, `PlacedBuilding`, `Rotation`, `footprintOf`, `cellsOf`, `canPlace`, `placeBuilding`, `refundFor`, `removeBuilding`, `cottageUpgradeCost`, `upgradeCottage`, `describeCost`.

### `shop.ts`
`SELL_PRICES`, `sellPrice`, `sellItem`, `seedCost`, `buySeed`, `ToolStats`, `statsFor(tool, tier, gear?)`, `STAT_LABELS`, `compareStats(before, after)`, `formatStat`, `TOOL_UPGRADE_COSTS`, `toolUpgradeCost`, `buyToolUpgrade`, `buyBackpack`, `buyBoots`, `maxStaminaFor`, `moveSpeedFor`, and the balance model `estimateGoldPerMinute` / `minutesToFirstCopperUpgrade`.

### `cosmetics.ts`
`catalogByCategory`, `isUnlocked`, `equippedIn`, `isEquipped`, `buyCosmetic`, `equipCosmetic`, `swatchFor`, `buyColor`, `setColor`.

### `stamina.ts`
`STAMINA_COSTS`, `staminaCost`, `spendStamina`, `FOOD_STAMINA`, `foodStamina`, `eat`, `rest`.

### `state.ts`
`GameState`, `PlayerPose`, `newGame(overrides?)`, `SAVE_VERSION`, `SPAWN_POINT`.

### `save.ts`
`SAVE_KEY`, `StorageAdapter`, `memoryStorage`, `serialize`, `deserialize`, `saveGame`, `loadGame`, `clearSave`.

## World layer (part 2)

`src/world` builds the playable valley and reads every rule from `src/logic`; it never re-implements one.

```
game.ts            boots renderer, scene, modules, player and the clamped-dt loop
constants.ts       world size, four zones, bridges, farm/build grid origins, quarry, palette
terrain.ts         island ground, beach, paths, windmill hill, quarry terraces, heightAt
collision.ts       circle/AABB collision and island bounds (pure, unit tested)
river.ts           water ribbon, banks, sparkles, footbridges
materials.ts       cached flat-shaded materials and seeded random
sky.ts             day cycle, sun, hemisphere light, fog, drifting clouds
trees.ts           pine/birch/ancient oak models, instanced swaying groves, harvestable trunks
rocks.ts           stone/copper/iron/crystal boulders on the quarry terraces
forage.ts          berry bushes and mushrooms with regrow
market.ts          plaza, fountain, bunting, both stalls, signs, shopkeepers, clock tower
homestead.ts       farm plot mirror, build grid, shipping bin, campfire, cottage tiers
buildings.ts       the seven placeable structures and their collider mirror
buildMode.ts       grid ghost, rotation, placement, cottage upgrade
farmMath.ts        pure farm-tile and build-cell targeting math
landmarks.ts       the windmill on its hill
player.ts          chibi avatar rig, cosmetics attach points, tool socket, walk/swing animation
cosmeticsMeshes.ts hats, outfits and back accessories from primitives
toolMeshes.ts      axe/pickaxe/watering can models coloured by tier
camera.ts          smoothed third-person orbit camera
input.ts           keyboard, pointer drag, wheel and queued actions
playerController.ts camera-relative movement, sprint, collision sliding, ground height
gatherNodes.ts     live node state, wobble, regrow animation, nearest-node query
actions.ts         tool swings, stamina, drops, forage, shop and rest interactions
particles.ts       pooled wood chips, sparks, pollen and fireflies
feedback.ts        floating world-space text
events.ts          typed world-to-UI event bus
hotbar.ts          the six-slot hotbar model (pure, unit tested)
debug.ts           the window.__tv shape
```

Controls: WASD/arrows move (camera relative), Shift sprints, drag orbits the camera, the wheel zooms, Space/F/left-click use the hotbar item, E interacts, 1-6 switch slots. Touch devices get a joystick and Use/E/B/M buttons. `window.__tv` exposes `state`, `teleport(x, z, yaw?)`, `step(seconds)`, `zone`, `player` and `ready` for smoke tests and screenshots.

## Homestead systems (part 3)

Part 3 turns the homestead into a working farm and building site. The hotbar now has six slots - Axe, Pickaxe, Hoe, Watering Can, Seeds and Food. Pressing the seed or food slot again cycles through the seeds or edible items in the pack.

- **Farming**: the Hoe tills the tile you face, the seed slot plants the selected seed on tilled soil, and the Watering Can waters a square whose radius comes from the can tier (`wateringRadiusFor`). Watered soil darkens. Each of the six crops has its own sprout, leafy and ripe 3D model, and ripe crops glow. E harvests a ripe crop into the pack.
- **Tool speed**: the equipped tool's `swingSpeed` (from its tier) speeds up the swing animation and shortens the cooldown between uses, so a better tool feels faster.
- **Day ticks**: when the clock passes midnight, `dayTick` grows watered crops by one and dries the soil. Resting at the campfire or cottage restores stamina, advances every planted crop one cycle and plays a short fade.
- **Shipping bin**: E opens a quick-sell panel that lists every sellable stack with its price and sells a whole stack (or everything) through `sellItem`.
- **Build mode**: B toggles it inside the homestead only - the homestead zone circle plus the build grid, so the grid's southern rows stay buildable. The grid lights up, a green or red ghost follows the pointer, R rotates, number keys pick from `BUILD_PALETTE`, and a click places through `placeBuilding` (costs deducted, collider added). The Cottage entry upgrades the cottage in place with a transformation puff.
- **Prompts**: `game.getPrompt()` (also `window.__tv.getPrompt()`) returns the current pill text (`E Harvest Turnip`, `E Sell Goods`, `E Rest`, `E Talk to Bram`, `E Talk to Lina`, build hints), which the UI part renders.

New files: `src/world/buildings.ts`, `src/world/buildMode.ts`, `src/world/farmMath.ts`, `src/ui/quickSell.ts`, `src/ui/fade.ts` and `tests/systems.test.ts`.

## UI, audio and persistence (part 4)

Part 4 gives the valley its interface and sound. The UI reads the world through
the `GameEvents` bus and the shared `GameState`; it never re-implements a rule.

```
src/ui/styles.css      design tokens (:root) and every panel style
src/ui/ui.ts           mounts the HUD, drawer, palette and shops, wires the event bus
src/ui/hud.ts          coins, stamina, day/time, zone pill, sound/map/bag buttons, hotbar, prompt pill
src/ui/drawer.ts       right slide-in Inventory | Map panel (2D canvas map with player arrow)
src/ui/buildPalette.ts build-mode cards replacing the hotbar, including the cottage transformation
src/ui/shopBram.ts     Sell | Seeds | Equipment with before/after stat bars
src/ui/shopLina.ts     Hats | Outfits | Back | Colors with the live 3D preview
src/ui/avatarPreview.ts a second small WebGL renderer showing the real avatar rig, turning
src/ui/modal.ts        shared shop modal shell and tab row
src/ui/toasts.ts       top-centre feedback stack
src/ui/icons.ts        inline SVG icons for items, tools, buildings and HUD buttons
src/ui/format.ts       pure display helpers (prompt split, clock, stat bars), unit tested
src/ui/touchControls.ts mobile joystick and action buttons (styled by styles.css)
src/ui/quickSell.ts     shipping-bin panel
src/audio/audio.ts     procedural Web Audio sfx, river hush and birdsong
```

- **HUD polling.** `GameUI.poll()` runs every 140 ms and patches text and bar widths only when a value changed; the event bus handles prompts, toasts, zone changes, builds, shop openings and sfx.
- **Shops freeze the player.** While a shop modal is open, `game.update` drains queued input and skips movement and world actions; `Esc` closes the topmost panel.
- **Hand-held tool updates.** After Bram upgrades a tool, `WorldActions.refreshTool()` rebuilds the mesh in the player's hand at the new tier.
- **Live cosmetics.** Lina's buy/equip calls `PlayerAvatar.setLook`, which rebuilds the hat, back and outfit meshes on both the preview avatar and the world avatar.
- **Audio.** Muted by default (`state.soundEnabled`), unlocked on the first gesture, and persisted like any other setting. Shops emit the `coin` chime on a sale or purchase and the `upgrade` fanfare on an equipment upgrade.
- **Persistence.** The existing versioned `save.ts` round trip is unchanged; autosave now runs every 10 in-game seconds of real time as well as after key actions and on `beforeunload`.

### Debug hook and `?shot=`

`window.__tv` now also exposes `setScene(name)`, `openShop('bram' | 'lina')`, `closeAll()` and `advanceDays(n)`. Opening `?shot=<homestead|farm|gather|bram|lina>` swaps in an in-memory storage adapter (so nothing is persisted), stages a deterministic scene - fixed clock, staged pack, crops at all stages, cottage tiers, placed lanterns and fences, an iron pickaxe swing at a crystal, or an open shop modal - and points the camera along the player's heading. `scripts/screenshots.mjs` captures these five views.

New tests: `tests/ui-format.test.ts` covers the pure prompt, clock and stat-bar helpers.

## Screenshots (part 5)

`npm run screenshots` runs `scripts/screenshots.mjs`. It starts `vite preview` on the built `dist/` at `127.0.0.1:4179`, launches headless Chromium (the cached Playwright build, `/usr/bin/google-chrome` as fallback, or `PLAYWRIGHT_CHROMIUM_PATH`) with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`, and opens each `?shot=` scene at 1280x720.

For every scene it waits for `window.__tv.ready`, checks the subject is really on screen (the Homestead zone pill, planted crops at several stages plus placed buildings, the quarry with the iron pickaxe, Bram's stat bars, Lina's preview canvas and cosmetic tiles), then captures the PNG. The PNG is decoded in the script and rejected when pixel variance or the colour count says it is blank or near-uniform. Any console error or page error fails the run. Output is committed in `screenshots/`:

```
01-homestead.png    opening homestead sightline
02-farm-build.png   crops, cottage, lanterns and fences
03-gathering.png    iron pickaxe swing at the quarry crystals
04-bram-shop.png    Bram's equipment tab with stat comparison bars
05-lina-boutique.png Lina's shop with the live avatar preview
```

## Known issues

- The production bundle is one 730 kB chunk (about 190 kB gzipped) and Vite warns about the 500 kB limit. The game loads it in one go, so there is no functional problem, but code splitting would trim the first load.
- Screenshots need a Chromium binary. The script looks in the Playwright cache, then the system Chrome paths; elsewhere set `PLAYWRIGHT_CHROMIUM_PATH`.
- The audio context starts on the first click or key press, as browser autoplay rules require, so the first sound may follow a short silence.

## Balance model

A new player starts with 10 gold. The modeled starter loop (one pine per 55 seconds including travel) earns about 4.6 gold per minute, so the cheapest copper upgrade (55 gold) lands at roughly ten minutes of play, and the copper axe (60 gold) just after. Tests in `tests/shop.test.ts` guard that window so later changes can retune node values without losing it.
