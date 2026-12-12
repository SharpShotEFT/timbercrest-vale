import { describe, expect, it } from 'vitest';
import { SAVE_KEY, clearSave, deserialize, loadGame, memoryStorage, saveGame, serialize } from '../src/logic/save';
import { newGame } from '../src/logic/state';
import { emptyFarm, tillTile } from '../src/logic/farming';
import { defaultCosmetics } from '../src/logic/data';

function decoratedSave() {
  const farmTiles = emptyFarm();
  farmTiles[0] = { state: 'planted', crop: 'turnip', growth: 2, watered: true };
  farmTiles[1] = tillTile(farmTiles[1]!)!;
  const cosmetics = defaultCosmetics();
  cosmetics.unlocked = [...cosmetics.unlocked, 'hat_straw'];
  cosmetics.equipped = { ...cosmetics.equipped, hat: 'hat_straw' };
  return newGame({
    day: 4,
    timeOfDay: 500,
    gold: 123,
    stamina: 64.5,
    inventory: { wood: 7, turnipSeed: 2, berry: 1 },
    tools: { axe: 'iron', pickaxe: 'copper', wateringCan: 'crystal' },
    backpackLevel: 2,
    bootsLevel: 1,
    farmTiles,
    buildings: [{ id: 'b1', type: 'fence', x: 1, y: 2, rotation: 1 }],
    cottageTier: 3,
    cosmetics,
    soundEnabled: true,
    player: { x: 3, z: -4, yaw: 1.5 },
  });
}

describe('round trip', () => {
  it('writes and reads the whole state back unchanged', () => {
    const state = decoratedSave();
    const storage = memoryStorage();
    saveGame(state, storage);
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
    expect(loadGame(storage)).toEqual(state);
  });

  it('serializes the version for future migrations', () => {
    expect(JSON.parse(serialize(newGame())).version).toBe(1);
  });

  it('clears a save', () => {
    const storage = memoryStorage();
    saveGame(newGame(), storage);
    clearSave(storage);
    expect(storage.getItem(SAVE_KEY)).toBeNull();
    expect(loadGame(storage)).toEqual(newGame());
  });
});

describe('corrupt and outdated saves', () => {
  it('falls back to a new game for broken JSON', () => {
    expect(deserialize('{not json')).toEqual(newGame());
  });

  it('falls back for non-object JSON', () => {
    expect(deserialize('42')).toEqual(newGame());
    expect(deserialize('null')).toEqual(newGame());
    expect(deserialize('[]')).toEqual(newGame());
  });

  it('falls back for an old or missing version', () => {
    const old = { ...JSON.parse(serialize(newGame())), version: 0 };
    expect(deserialize(JSON.stringify(old))).toEqual(newGame());
    expect(deserialize(JSON.stringify({ gold: 12 }))).toEqual(newGame());
  });

  it('falls back when the farm grid is the wrong size', () => {
    const broken = { ...JSON.parse(serialize(newGame())), farmTiles: [] };
    expect(deserialize(JSON.stringify(broken))).toEqual(newGame());
  });

  it('falls back when a building type is unknown', () => {
    const broken = { ...JSON.parse(serialize(newGame())), buildings: [{ id: 'x', type: 'castle', x: 0, y: 0, rotation: 0 }] };
    expect(deserialize(JSON.stringify(broken))).toEqual(newGame());
  });
});

describe('validation', () => {
  it('drops unknown items and bad counts', () => {
    const raw = { ...JSON.parse(serialize(newGame())), inventory: { wood: 3, mystery: 4, stone: -2, fiber: 1.9 } };
    const state = deserialize(JSON.stringify(raw));
    expect(state.inventory).toEqual({ wood: 3, fiber: 1 });
  });

  it('clamps out-of-range values', () => {
    const raw = { ...JSON.parse(serialize(newGame())), gold: -5, cottageTier: 9, day: 0, backpackLevel: 99, timeOfDay: 9999 };
    const state = deserialize(JSON.stringify(raw));
    expect(state.gold).toBe(0);
    expect(state.cottageTier).toBe(3);
    expect(state.day).toBe(1);
    expect(state.backpackLevel).toBe(3);
    expect(state.timeOfDay).toBe(24 * 60 - 1);
  });

  it('never keeps a locked cosmetic equipped', () => {
    const cosmetics = { ...defaultCosmetics(), equipped: { hat: 'hat_wizard', outfit: 'outfit_adventurer', back: 'back_none' } };
    const raw = { ...JSON.parse(serialize(newGame())), cosmetics };
    const state = deserialize(JSON.stringify(raw));
    expect(state.cosmetics.equipped.hat).toBe('hat_none');
  });

  it('defaults missing optional fields instead of failing', () => {
    const minimal = { version: 1, farmTiles: emptyFarm(), buildings: [] };
    const state = deserialize(JSON.stringify(minimal));
    expect(state.gold).toBe(newGame().gold);
    expect(state.tools).toEqual({ axe: 'wood', pickaxe: 'wood', wateringCan: 'wood' });
    expect(state.soundEnabled).toBe(false);
  });

  it('keeps a valid sound preference', () => {
    expect(deserialize(JSON.stringify({ ...JSON.parse(serialize(newGame())), soundEnabled: true })).soundEnabled).toBe(true);
  });
});
