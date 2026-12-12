import { describe, expect, it } from 'vitest';
import { eat, foodStamina, rest, spendStamina, staminaCost } from '../src/logic/stamina';
import { CROPS } from '../src/logic/data';

describe('stamina costs', () => {
  it('charges more for mining than chopping', () => {
    expect(staminaCost('mine')).toBeGreaterThan(staminaCost('chop'));
    expect(staminaCost('till')).toBe(5);
  });

  it('spends stamina for an action', () => {
    const result = spendStamina(50, 'chop');
    expect(result.ok).toBe(true);
    expect(result.stamina).toBe(50 - staminaCost('chop'));
  });

  it('blocks at zero stamina and when the cost is too high', () => {
    const empty = spendStamina(0, 'chop');
    expect(empty.ok).toBe(false);
    expect(empty.stamina).toBe(0);
    expect(empty.message).toContain('out of stamina');

    const low = spendStamina(3, 'mine');
    expect(low.ok).toBe(false);
    expect(low.stamina).toBe(3);
  });
});

describe('eating', () => {
  it('knows food values for forage and crops', () => {
    expect(foodStamina('berry')).toBe(6);
    expect(foodStamina('mushroom')).toBe(8);
    expect(foodStamina('trailSnack')).toBe(20);
    expect(foodStamina('pumpkin')).toBe(CROPS.pumpkin.stamina);
    expect(foodStamina('wood')).toBe(0);
  });

  it('restores stamina and consumes one item', () => {
    const result = eat({ stamina: 10, maxStamina: 100, inventory: { berry: 2 } }, 'berry');
    expect(result.ok).toBe(true);
    expect(result.stamina).toBe(16);
    expect(result.inventory).toEqual({ berry: 1 });
  });

  it('never exceeds the maximum', () => {
    const result = eat({ stamina: 95, maxStamina: 100, inventory: { trailSnack: 1 } }, 'trailSnack');
    expect(result.stamina).toBe(100);
  });

  it('rejects missing or inedible items', () => {
    expect(eat({ stamina: 10, maxStamina: 100, inventory: {} }, 'berry').ok).toBe(false);
    expect(eat({ stamina: 10, maxStamina: 100, inventory: { wood: 1 } }, 'wood').ok).toBe(false);
  });
});

describe('resting', () => {
  it('refills stamina and advances crops one cycle', () => {
    const tiles = [
      { state: 'planted' as const, crop: 'turnip' as const, growth: 0, watered: false },
      { state: 'tilled' as const, crop: null, growth: 0, watered: false },
    ];
    const result = rest({ stamina: 5, maxStamina: 125, farmTiles: tiles });
    expect(result.stamina).toBe(125);
    expect(result.farmTiles[0]!.growth).toBe(1);
    expect(result.farmTiles[1]!.growth).toBe(0);
  });
});
