import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { State } from 'ts-fsrs';
import { ITEMS } from '../content/islands';
import { Run } from '../engine/run';
import { emptyState, mergeStates } from './merge';
import { ProgressStore } from './progress.store';

describe('ProgressStore (FSRS)', () => {
  const store = () => TestBed.inject(ProgressStore);

  it('wrong answers come back sooner than right ones', () => {
    const s = store();
    const now = new Date('2026-01-01T10:00:00');
    s.review('cg-001', 1, now); // Again
    s.review('cg-006', 3, now); // Good
    expect(s.card('cg-001')!.due.getTime()).toBeLessThan(s.card('cg-006')!.due.getTime());
    const in20min = new Date(now.getTime() + 20 * 60_000);
    expect(s.due(in20min).map((i) => i.id)).toContain('cg-001');
  });

  it('readiness is driven by retrievability + boss grade, never XP', async () => {
    const s = store();
    expect(s.readiness('component-grove')).toBe(0);
    await s.finishRun([], 99_999, {});
    expect(s.readiness('component-grove')).toBe(0);
    const run = new Run(ITEMS.filter((i) => i.island === 'component-grove'), 'level');
    for (let i = 0; i < run.queue().length; i++) { run.submit({ quality: 'critical', matched: [], missing: [], feedback: [] }); run.next(); }
    await s.finishRun(run.results(), run.xp(), { boss: { island: 'component-grove', grade: 'A' } });
    expect(s.readiness('component-grove')).toBeGreaterThan(80);
    expect(s.isUnlocked('signal-spire')).toBe(true);
    expect(s.weakSpots().length).toBe(10);
  });

  it('daily review raises streak and mana once per day', async () => {
    const s = store();
    await s.finishRun([], 0, { daily: true });
    await s.finishRun([], 0, { daily: true });
    expect(s.profile().streak).toBe(1);
    expect(s.profile().mana).toBe(5);
  });
});

describe('mergeStates', () => {
  it('keeps the newest card review, the best boss grade and all cleared levels', () => {
    const a = emptyState(), b = emptyState();
    const old = { due: new Date(1), stability: 1, difficulty: 5, elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps: 1, lapses: 0, state: State.Review, last_review: new Date(1000) };
    a.cards['x'] = old;
    b.cards['x'] = { ...old, reps: 2, last_review: new Date(2000) };
    a.profile.bossGrades = { g: 'B' }; b.profile.bossGrades = { g: 'S' };
    a.profile.cleared = ['g:1']; b.profile.cleared = ['g:2'];
    const m = mergeStates(a, b);
    expect(m.cards['x'].reps).toBe(2);
    expect(m.profile.bossGrades['g']).toBe('S');
    expect(m.profile.cleared.sort()).toEqual(['g:1', 'g:2']);
  });
});
