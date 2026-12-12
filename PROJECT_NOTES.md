# Project notes

Timbercrest Vale is a cozy third-person 3D low-poly browser game about gathering, farming, building and shopping in a small island valley. It is written in TypeScript with Vite and three.js, and every model, texture and sound is generated procedurally in code.

This repository is built in five parts. Part 1 (this state) delivers the scaffold and the complete pure game logic with its unit tests; the world, UI, audio and screenshot parts extend it without rewriting the contracts below.

## Layout

```
index.html            #app canvas host
src/main.ts           boots into the world (placeholder scene in part 1)
src/logic/            pure, DOM-free and three-free game logic
src/world/            three.js scene, terrain, zones, player, camera, input, collision, effects, day cycle (later parts)
src/ui/               DOM HUD, hotbar, drawers, shop modals, touch controls, styles (later parts)
src/audio/            procedural Web Audio (later parts)
tests/                vitest suites for src/logic
scripts/screenshots.mjs  headless capture of the ?shot= views (stub in part 1)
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

## Balance model

A new player starts with 10 gold. The modeled starter loop (one pine per 55 seconds including travel) earns about 4.6 gold per minute, so the cheapest copper upgrade (55 gold) lands at roughly ten minutes of play, and the copper axe (60 gold) just after. Tests in `tests/shop.test.ts` guard that window so later parts can retune node values without losing it.
