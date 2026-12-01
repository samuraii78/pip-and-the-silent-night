import { describe, it, expect } from 'vitest';
import { RunState } from '../src/game/state';
import {
  CATALOG, STORES, BONUS_ROUNDS, buy, slotStatus, payBonus, bonusAlreadyPaid, unlockedRounds,
  currentGadget, cycleGadget, ownedGadgets
} from '../src/game/catalog';

const slotOf = (lv: string, tool: string) => STORES[lv].slots.findIndex(s => s.tool === tool);

describe('catalogue', () => {
  it('has the 13 tools with the board prices', () => {
    expect(Object.keys(CATALOG)).toHaveLength(13);
    const prices = Object.fromEntries(Object.values(CATALOG).map(t => [t.id, t.price]));
    expect(prices).toEqual({ hammer: 0, torch: 0, boots: 0, swatter: 40, goggles: 60, heart: 30, grapple: 80, globe: 25, wrench: 70, shield: 35, sled: 60, pass: 70, bomb: 50 });
    expect(Object.values(CATALOG).filter(t => t.consumable).map(t => t.id).sort()).toEqual(['bomb', 'globe', 'shield']);
  });

  it('stocks five slots per store in board order', () => {
    expect(STORES['1'].slots.map(s => s.tool)).toEqual(['swatter', 'goggles', 'heart', 'grapple', 'globe']);
    expect(STORES['2'].slots.map(s => s.tool)).toEqual(['wrench', 'shield', 'heart', 'sled', 'globe']);
    expect(STORES['3'].slots.map(s => s.tool)).toEqual(['pass', 'bomb', 'globe', 'shield', 'goggles']);
  });

  it('a clean level plus a bonus round buys about two tools, never three big ones', () => {
    for (const lv of ['1', '2', '3']) {
      const prices = STORES[lv].slots.map(s => CATALOG[s.tool].price).sort((a, b) => a - b);
      const budget = 110 + 50;
      expect(prices[0] + prices[1]).toBeLessThanOrEqual(budget);
      expect(prices[2] + prices[3] + prices[4]).toBeGreaterThan(budget);
    }
  });
});

describe('buying', () => {
  it('deducts dust and grants a tool, then sells out', () => {
    const s = new RunState();
    s.dust = 100;
    const i = slotOf('1', 'swatter');
    expect(buy(s, '1', i)).toBe('available');
    expect(s.dust).toBe(60);
    expect(s.has('swatter')).toBe(true);
    expect(slotStatus(s, '1', i)).toBe('soldOut');
    expect(buy(s, '1', i)).toBe('soldOut');
    expect(s.dust).toBe(60);
  });

  it('refuses when short of dust without charging', () => {
    const s = new RunState();
    s.dust = 79;
    expect(buy(s, '1', slotOf('1', 'grapple'))).toBe('poor');
    expect(s.dust).toBe(79);
    expect(s.has('grapple')).toBe(false);
  });

  it('a tool bought in level 1 is sold out in the level 3 restock', () => {
    const s = new RunState();
    s.dust = 200;
    buy(s, '1', slotOf('1', 'goggles'));
    expect(slotStatus(s, '3', slotOf('3', 'goggles'))).toBe('soldOut');
  });

  it('Gingerbread Heart: +1 max heart per store slot, restock in level 2', () => {
    const s = new RunState();
    s.dust = 100;
    expect(buy(s, '1', slotOf('1', 'heart'))).toBe('available');
    expect(s.maxHearts).toBe(4);
    expect(s.hearts).toBe(4);
    expect(buy(s, '1', slotOf('1', 'heart'))).toBe('soldOut');
    expect(buy(s, '2', slotOf('2', 'heart'))).toBe('available');
    expect(s.maxHearts).toBe(5);
    expect(s.dust).toBe(40);
  });

  it('consumables stack up to their cap', () => {
    const s = new RunState();
    s.dust = 1000;
    const sh = slotOf('2', 'shield');
    for (let k = 0; k < 3; k++) expect(buy(s, '2', sh)).toBe('available');
    expect(s.consumables.shield).toBe(3);
    expect(buy(s, '2', sh)).toBe('full');
    expect(s.dust).toBe(1000 - 3 * 35);
    s.consumables.shield = 2;
    expect(buy(s, '3', slotOf('3', 'shield'))).toBe('available');
    expect(s.consumables.shield).toBe(3);

    const b = slotOf('3', 'bomb');
    expect(buy(s, '3', b)).toBe('available');
    expect(s.consumables.bomb).toBe(3);
    expect(buy(s, '3', b)).toBe('available');
    expect(s.consumables.bomb).toBe(6);
    expect(buy(s, '3', b)).toBe('full');
    s.consumables.bomb = 5;
    buy(s, '3', b);
    expect(s.consumables.bomb).toBe(6);
  });
});

describe('gadget selection', () => {
  it('auto-selects the first gadget bought and cycles through usable ones', () => {
    const s = new RunState();
    expect(currentGadget(s)).toBeNull();
    s.dust = 1000;
    buy(s, '1', slotOf('1', 'globe'));
    expect(currentGadget(s)).toBe('globe');
    buy(s, '1', slotOf('1', 'grapple'));
    buy(s, '3', slotOf('3', 'bomb'));
    expect(ownedGadgets(s)).toEqual(['globe', 'bomb', 'grapple']);
    expect(cycleGadget(s)).toBe('bomb');
    expect(cycleGadget(s)).toBe('grapple');
    expect(cycleGadget(s)).toBe('globe');
    s.consumables.globe = 0;
    expect(currentGadget(s)).toBe('bomb');
  });
});

describe('bonus rounds', () => {
  it('challenge i unlocks round i', () => {
    const s = new RunState();
    s.challenges['1'] = [true, false, true, false, true];
    expect(unlockedRounds(s, '1')).toEqual([0, 2, 4]);
    expect(unlockedRounds(s, '2')).toEqual([]);
  });

  it('pays dust capped at the round maximum, once per level and round', () => {
    const s = new RunState();
    expect(BONUS_ROUNDS.map(b => b.maxDust)).toEqual([60, 50, 50, 60, 40]);
    expect(payBonus(s, '1', 0, 75)).toBe(60);
    expect(s.dust).toBe(60);
    expect(bonusAlreadyPaid(s, '1', 0)).toBe(true);
    expect(payBonus(s, '1', 0, 40)).toBe(0);
    expect(s.dust).toBe(60);
    expect(payBonus(s, '2', 0, 12)).toBe(12);
    expect(payBonus(s, '1', 4, 33)).toBe(33);
    expect(s.dust).toBe(105);
  });

  it('a new run starts with nothing paid', () => {
    const a = new RunState();
    payBonus(a, '1', 1, 20);
    const b = new RunState();
    expect(bonusAlreadyPaid(b, '1', 1)).toBe(false);
  });
});

describe('bonus round simulations', () => {
  it('every round runs to its time limit in every level without input', async () => {
    const { ROUND_CLASSES } = await import('../src/game/bonus/rounds');
    const { PALETTES } = await import('../src/game/bonus/common');
    for (const lv of ['1', '2', '3']) {
      ROUND_CLASSES.forEach((Cls, i) => {
        const g = new Cls(lv, PALETTES[lv]);
        let n = 0;
        while (!g.done && n < 10000) { g.update(); n++; }
        expect(g.done).toBe(true);
        expect(n).toBe(BONUS_ROUNDS[i].seconds * 60);
        expect(g.dust).toBeGreaterThanOrEqual(0);
      });
    }
  });
});
