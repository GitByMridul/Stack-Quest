import { computed, signal } from '@angular/core';
import { Item } from '../content/model';
import { Grade, Quality, Rating, suggestRating } from './grade';

export type RunKind = 'level' | 'boss' | 'review' | 'rift';
export type Phase = 'encounter' | 'feedback' | 'results';

export interface Result {
  item: Item;
  grade: Grade;
  rating: Rating;
  ms: number;
  followUp: boolean;
  /** second attempt at an item missed earlier in this run (not counted in accuracy) */
  retry: boolean;
}

export const XP: Record<Quality, number> = { critical: 15, hit: 10, miss: 2 };
export const MAX_FOLLOWUPS = 2;

/**
 * Encounter state machine, pure TS + signals (no DOM, no WebGL) so it is unit-testable.
 * encounter -> (submit) feedback -> (next) encounter ... -> results
 */
export class Run {
  readonly queue = signal<Item[]>([]);
  readonly index = signal(0);
  readonly phase = signal<Phase>('encounter');
  readonly combo = signal(0);
  readonly maxCombo = signal(0);
  readonly xp = signal(0);
  readonly results = signal<Result[]>([]);
  readonly hintUsed = signal(false);
  readonly current = computed(() => this.queue()[this.index()]);
  readonly last = computed(() => this.results().at(-1));
  /** boss only: epoch ms when time runs out */
  readonly deadline: number | null;
  private startedAt: number;
  private readonly firstPassLength: number;
  /** how many second-chance attempts were won */
  readonly recovered = computed(() => this.results().filter((r) => r.retry && r.grade.quality !== 'miss').length);

  constructor(
    items: Item[],
    readonly kind: RunKind,
    /** every item in the bank, used to find boss follow-ups */
    private readonly pool: Item[] = items,
    private readonly now: () => number = Date.now,
    secondsPerItem = 60,
  ) {
    this.queue.set(items);
    this.firstPassLength = kind === 'boss' ? Infinity : items.length;
    this.startedAt = now();
    this.deadline = kind === 'boss' ? now() + items.length * secondsPerItem * 1000 : null;
    if (!items.length) this.phase.set('results');
  }

  timeLeft(): number {
    return this.deadline === null ? Infinity : Math.max(0, this.deadline - this.now());
  }

  submit(grade: Grade): Result {
    const item = this.current();
    const ms = this.now() - this.startedAt;
    const followUp = this.isFollowUp(item);
    const retry = this.index() >= this.firstPassLength;
    const result: Result = { item, grade, rating: suggestRating(grade.quality, ms, item.difficulty), ms, followUp, retry };
    this.results.update((r) => [...r, result]);
    if (grade.quality === 'miss') {
      this.combo.set(0);
      if (this.kind === 'boss') this.addFollowUps(item);
      // Relearning: outside bosses a missed creature returns once at the end of the run, after its explanation sank in.
      else if (!retry) this.queue.update((q) => [...q, item]);
    } else {
      this.combo.update((c) => c + 1);
      this.maxCombo.update((m) => Math.max(m, this.combo()));
    }
    this.xp.update((x) => x + XP[grade.quality] + Math.min(this.combo(), 5) * 2);
    this.phase.set('feedback');
    return result;
  }

  /** Player overrides the suggested rating for the last answer. */
  rate(r: Rating) {
    this.results.update((rs) => rs.map((x, i) => (i === rs.length - 1 ? { ...x, rating: r } : x)));
  }

  next() {
    if (this.index() + 1 >= this.queue().length || this.timeLeft() === 0) {
      this.phase.set('results');
      return;
    }
    this.index.update((i) => i + 1);
    this.hintUsed.set(false);
    this.startedAt = this.now();
    this.phase.set('encounter');
  }

  /** Boss timer ran out: remaining items count as misses. */
  timeout() {
    this.phase.set('results');
  }

  accuracy(): number {
    const answered = this.results().filter((r) => !r.followUp && !r.retry);
    const total = this.kind === 'boss' ? this.queue().filter((i) => !this.followUpIds.has(i.id)).length : answered.length;
    if (!total) return 0;
    const score = answered.reduce((s, r) => s + (r.grade.quality === 'critical' ? 1 : r.grade.quality === 'hit' ? 0.75 : 0), 0);
    return score / total;
  }

  private followUpIds = new Set<string>();
  private isFollowUp(item: Item) {
    return this.followUpIds.has(item.id);
  }

  /** Drill-down: up to 2 follow-ups (explicit followUps first, then same-tag items) right after the missed one. */
  private addFollowUps(missed: Item) {
    if (this.followUpIds.has(missed.id)) return; // no follow-ups of follow-ups
    const inQueue = new Set(this.queue().map((i) => i.id));
    const explicit = (missed.followUps ?? []).map((id) => this.pool.find((p) => p.id === id)).filter((x): x is Item => !!x);
    const sameTag = this.pool.filter((p) => p.island === missed.island && p.type !== 'forge' && p.tags.some((t) => missed.tags.includes(t)));
    const picks = [...explicit, ...sameTag].filter((p, i, a) => !inQueue.has(p.id) && a.findIndex((x) => x.id === p.id) === i).slice(0, MAX_FOLLOWUPS);
    picks.forEach((p) => this.followUpIds.add(p.id));
    this.queue.update((q) => [...q.slice(0, this.index() + 1), ...picks, ...q.slice(this.index() + 1)]);
  }
}

export type BossGrade = 'S' | 'A' | 'B' | 'C';
export function bossGrade(accuracy: number): BossGrade {
  return accuracy >= 0.9 ? 'S' : accuracy >= 0.75 ? 'A' : accuracy >= 0.6 ? 'B' : 'C';
}
export const passes = (g: BossGrade | undefined) => g === 'S' || g === 'A' || g === 'B';

/** Fisher-Yates with an injectable RNG for tests. */
export function shuffle<T>(arr: T[], rnd: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Interleave lists round-robin so topics alternate (Rift levels, bosses). */
export function interleave<T>(lists: T[][]): T[] {
  const out: T[] = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) lists.forEach((l) => i < l.length && out.push(l[i]));
  return out;
}
