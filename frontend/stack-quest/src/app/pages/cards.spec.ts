import { describe, expect, it } from 'vitest';
import { ITEMS } from '../content/islands';
import { buildDeck } from './cards';

describe('buildDeck', () => {
  it('puts due cards first, then the weakest, and leaves forge puzzles out', () => {
    const due = [ITEMS[5]];
    const strong = new Set(ITEMS.slice(0, 20).map((i) => i.id));
    const deck = buildDeck(due, ITEMS, (id) => (strong.has(id) ? 0.9 : 0.1), 6);
    expect(deck[0].id).toBe(ITEMS[5].id);
    expect(deck.length).toBeLessThanOrEqual(6);
    expect(deck.every((i) => i.type !== 'forge')).toBe(true);
    expect(deck.slice(1).every((i) => !strong.has(i.id))).toBe(true);
  });
});
