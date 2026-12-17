import { describe, expect, it } from 'vitest';
import { itemById } from '../content/islands';
import { gradeBug, gradeForge, gradeKeywords, gradeMcq, gradeOrder, keywordHit, suggestRating } from './grade';

describe('keywordHit (fuzzy recall)', () => {
  it('matches exact, case-insensitive and synonyms', () => {
    expect(keywordHit('It is UNKNOWN', 'unknown')).toBe(true);
    expect(keywordHit('a tagged union', 'discriminated union|tagged union')).toBe(true);
  });
  it('tolerates small typos in long words', () => {
    expect(keywordHit('bootstrapAplication', 'bootstrapApplication')).toBe(true);
    expect(keywordHit('lazly', 'lazily')).toBe(true);
  });
  it('matches stems and multi-word phrases in any order', () => {
    expect(keywordHit('when any dependency changes', 'dependencies change')).toBe(true);
    expect(keywordHit('the signal is read only', 'read-only')).toBe(true);
  });
  it('rejects unrelated words', () => {
    expect(keywordHit('any', 'unknown')).toBe(false);
    expect(keywordHit('component', 'compile')).toBe(false);
  });
});

describe('graders', () => {
  const computedQ = itemById('ss-002')!;
  it('recall: critical without hint, hit with hint, miss when too few keywords', () => {
    const good = 'returns a read only signal, lazily recomputed when dependencies change';
    expect(gradeKeywords(computedQ, good, false).quality).toBe('critical');
    expect(gradeKeywords(computedQ, good, true).quality).toBe('hit');
    expect(gradeKeywords(computedQ, 'a number', false).quality).toBe('miss');
    expect(gradeKeywords(computedQ, '', false).quality).toBe('miss');
  });
  it('mcq: recall text first, then options', () => {
    const q = itemById('cg-012')!;
    expect(gradeMcq(q, 'you need track', null, false).quality).toBe('critical');
    expect(gradeMcq(q, '', 1, true).quality).toBe('hit');
    expect(gradeMcq(q, '', 0, true).quality).toBe('miss');
  });
  it('bug, order, forge', () => {
    expect(gradeBug(itemById('cg-015')!, 3, false).quality).toBe('critical');
    expect(gradeBug(itemById('cg-015')!, 1, false).quality).toBe('miss');
    const order = itemById('cg-025')!;
    expect(gradeOrder(order, order.steps!).quality).toBe('critical');
    expect(gradeOrder(order, [...order.steps!].reverse()).quality).toBe('miss');
    const forge = itemById('cg-f03')!;
    expect(gradeForge(forge, forge.code!, 1, false).quality).toBe('miss');
    expect(gradeForge(forge, '@for (item of items; track item.id) {}', 1, false).quality).toBe('critical');
    expect(gradeForge(forge, '@for (item of items; track item.id) {}', 3, false).quality).toBe('hit');
  });
  it('every forge puzzle starts failing (otherwise it is free XP)', () => {
    for (const id of ['cg-f01', 'cg-f02', 'cg-f03', 'cg-f04', 'cg-f05', 'ss-f01', 'ss-f02', 'ss-f03', 'ss-f04']) {
      const it = itemById(id)!;
      expect(gradeForge(it, it.code!, 1, false).quality, id).toBe('miss');
    }
  });
  it('suggests FSRS ratings from correctness and speed', () => {
    expect(suggestRating('miss', 1000, 1)).toBe(1);
    expect(suggestRating('hit', 1000, 1)).toBe(2);
    expect(suggestRating('critical', 2000, 1)).toBe(4);
    expect(suggestRating('critical', 60000, 1)).toBe(3);
  });
});
