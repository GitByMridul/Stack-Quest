import { describe, expect, it } from 'vitest';
import { ITEMS, itemsFor } from '../content/islands';
import { Grade } from './grade';
import { Run, bossGrade, interleave } from './run';

const g = (quality: Grade['quality']): Grade => ({ quality, matched: [], missing: [], feedback: [] });

describe('Run', () => {
  it('walks encounter -> feedback -> next -> results and tracks combo/xp', () => {
    const run = new Run(itemsFor('component-grove', 1).slice(0, 3), 'level');
    run.submit(g('critical'));
    expect(run.phase()).toBe('feedback');
    run.next();
    run.submit(g('critical'));
    expect(run.combo()).toBe(2);
    run.next();
    run.submit(g('miss'));
    expect(run.combo()).toBe(0);
    expect(run.maxCombo()).toBe(2);
    run.next();
    expect(run.current().id).toBe(run.queue()[2].id); // the missed creature returns for a second chance
    run.submit(g('hit'));
    expect(run.results()[3].retry).toBe(true);
    expect(run.recovered()).toBe(1);
    run.next();
    expect(run.phase()).toBe('results');
    expect(run.results().length).toBe(4);
    expect(run.accuracy()).toBeCloseTo(2 / 3); // first attempts only
    expect(run.xp()).toBeGreaterThan(30);
    expect(run.results()[2].rating).toBe(1);
  });

  it('gives a missed creature only one second chance', () => {
    const run = new Run(itemsFor('component-grove', 1).slice(0, 1), 'level');
    run.submit(g('miss')); run.next();
    run.submit(g('miss')); run.next();
    expect(run.phase()).toBe('results');
    expect(run.recovered()).toBe(0);
  });

  it('lets the player override the suggested rating', () => {
    const run = new Run(itemsFor('component-grove', 1).slice(0, 1), 'level');
    run.submit(g('critical'));
    run.rate(2);
    expect(run.results()[0].rating).toBe(2);
  });

  it('boss: a miss inserts up to 2 drill-down follow-ups right after, which do not count toward the grade', () => {
    const items = [ITEMS.find((i) => i.id === 'cg-003')!, ITEMS.find((i) => i.id === 'cg-010')!];
    const run = new Run(items, 'boss', ITEMS);
    run.submit(g('miss'));
    expect(run.queue().length).toBe(4);
    expect(run.queue()[1].id).toBe('cg-004'); // explicit followUp first
    run.next();
    run.submit(g('miss')); // follow-up miss does not add more
    expect(run.queue().length).toBe(4);
    run.next(); run.submit(g('critical'));
    run.next(); run.submit(g('critical'));
    run.next();
    expect(run.phase()).toBe('results');
    expect(run.accuracy()).toBe(0.5); // 1 of 2 real questions
  });

  it('boss timer: unanswered questions count as misses', () => {
    let t = 0;
    const run = new Run(itemsFor('component-grove', 1).slice(0, 4), 'boss', ITEMS, () => t, 10);
    run.submit(g('critical'));
    t = 41_000;
    expect(run.timeLeft()).toBe(0);
    run.next();
    expect(run.phase()).toBe('results');
    expect(run.accuracy()).toBe(0.25);
  });

  it('grades and interleaves', () => {
    expect([0.95, 0.8, 0.6, 0.2].map(bossGrade)).toEqual(['S', 'A', 'B', 'C']);
    expect(interleave<number | string>([[1, 2, 3], ['a']])).toEqual([1, 'a', 2, 3]);
  });
});
