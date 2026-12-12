import { describe, expect, it } from 'vitest';
import {
  buyColor,
  buyCosmetic,
  catalogByCategory,
  equipCosmetic,
  equippedIn,
  isEquipped,
  isUnlocked,
  setColor,
} from '../src/logic/cosmetics';
import { COSMETICS, defaultCosmetics } from '../src/logic/data';

describe('cosmetic defaults', () => {
  it('starts with the starter items and free colors unlocked', () => {
    const state = defaultCosmetics();
    expect(isUnlocked(state, 'hat_none')).toBe(true);
    expect(isUnlocked(state, 'outfit_adventurer')).toBe(true);
    expect(isUnlocked(state, 'hat_wizard')).toBe(false);
    expect(state.colors.hair).toBe('hair_brown');
    expect(equippedIn(state, 'hat')).toBe('hat_none');
  });

  it('groups the catalog into hats, outfits and back items', () => {
    const catalog = catalogByCategory();
    expect(catalog.hat).toHaveLength(7);
    expect(catalog.outfit).toHaveLength(4);
    expect(catalog.back).toHaveLength(5);
  });
});

describe('buying cosmetics', () => {
  it('unlocks an item and charges its price', () => {
    const result = buyCosmetic(defaultCosmetics(), 'hat_straw', 100);
    expect(result.ok).toBe(true);
    expect(result.gold).toBe(100 - COSMETICS['hat_straw']!.price);
    expect(isUnlocked(result.cosmetics!, 'hat_straw')).toBe(true);
  });

  it('rejects an item you own or cannot afford', () => {
    expect(buyCosmetic(defaultCosmetics(), 'hat_none', 100).ok).toBe(false);
    expect(buyCosmetic(defaultCosmetics(), 'hat_wizard', 0).ok).toBe(false);
    expect(buyCosmetic(defaultCosmetics(), 'nope', 100).ok).toBe(false);
  });
});

describe('equipping', () => {
  it('equips an owned cosmetic', () => {
    const result = equipCosmetic(defaultCosmetics(), 'hat', 'hat_none');
    expect(result.ok).toBe(true);
    expect(equippedIn(result.cosmetics!, 'hat')).toBe('hat_none');
    expect(isEquipped(result.cosmetics!, 'hat_none')).toBe(true);
  });

  it('refuses a locked cosmetic', () => {
    expect(equipCosmetic(defaultCosmetics(), 'hat', 'hat_wizard')).toMatchObject({ ok: false });
  });

  it('refuses an item in the wrong category', () => {
    expect(equipCosmetic(defaultCosmetics(), 'hat', 'outfit_sweater')).toMatchObject({ ok: false });
  });

  it('equips after buying', () => {
    const bought = buyCosmetic(defaultCosmetics(), 'back_fairyWings', 500);
    const equipped = equipCosmetic(bought.cosmetics!, 'back', 'back_fairyWings');
    expect(equipped.ok).toBe(true);
    expect(equipped.cosmetics?.equipped.back).toBe('back_fairyWings');
  });
});

describe('colors', () => {
  it('refuses a locked swatch and allows it after purchase', () => {
    const locked = setColor(defaultCosmetics(), 'hair', 'hair_black');
    expect(locked.ok).toBe(false);

    const bought = buyColor(defaultCosmetics(), 'hair', 'hair_black', 20);
    expect(bought.ok).toBe(true);
    expect(bought.gold).toBe(10);

    const applied = setColor(bought.cosmetics!, 'hair', 'hair_black');
    expect(applied.ok).toBe(true);
    expect(applied.cosmetics?.colors.hair).toBe('hair_black');
  });

  it('rejects unknown colors', () => {
    expect(setColor(defaultCosmetics(), 'skin', 'nope').ok).toBe(false);
    expect(buyColor(defaultCosmetics(), 'skin', 'nope', 10).ok).toBe(false);
  });
});
