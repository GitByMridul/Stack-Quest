import { Injectable, computed, signal } from '@angular/core';
import { get, set } from 'idb-keyval';
import { Card, State, createEmptyCard, fsrs } from 'ts-fsrs';
import { ISLANDS, ITEMS, itemsFor } from '../content/islands';
import { Item } from '../content/model';
import { Result, BossGrade, passes } from '../engine/run';
import { Rating } from '../engine/grade';
import { Profile, SaveState, emptyState, reviveCard } from './merge';

const KEY = 'stack-quest-save';
export const MAX_MANA = 6;
const GRADE_SCORE: Record<BossGrade, number> = { S: 1, A: 0.85, B: 0.7, C: 0.4 };

export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Single source of learning state: FSRS cards per item + player profile.
 * Mastery is computed ONLY from FSRS retrievability/stability, never from XP (GAME_PLAN section 1).
 */
@Injectable({ providedIn: 'root' })
export class ProgressStore {
  private readonly f = fsrs({ enable_fuzz: true });
  readonly state = signal<SaveState>(emptyState());
  readonly loaded = signal(false);
  readonly profile = computed(() => this.state().profile);

  async load() {
    try {
      const saved = await get<SaveState>(KEY);
      if (saved) this.state.set({ ...emptyState(), ...saved, cards: Object.fromEntries(Object.entries(saved.cards).map(([k, c]) => [k, reviveCard(c)])) });
    } catch {
      // shortcut: no IndexedDB (private mode / tests) -> progress lives in memory only for this tab
    }
    this.loaded.set(true);
  }

  replace(s: SaveState) {
    this.state.set(s);
    void this.persist(false);
  }

  private async persist(touch = true) {
    if (touch) this.state.update((s) => ({ ...s, updatedAt: Date.now() }));
    try { await set(KEY, this.state()); } catch { /* see load() */ }
  }

  private patchProfile(p: Partial<Profile>) {
    this.state.update((s) => ({ ...s, profile: { ...s.profile, ...p } }));
  }

  card(id: string): Card | undefined {
    return this.state().cards[id];
  }

  /** Record one answer in FSRS. Wrong (Again) answers come back within minutes; easy ones in days. */
  review(itemId: string, rating: Rating, now = new Date()) {
    const card = this.card(itemId) ?? createEmptyCard(now);
    const next = this.f.next(card, now, rating as number as Parameters<typeof this.f.next>[2]).card;
    this.state.update((s) => ({ ...s, cards: { ...s.cards, [itemId]: next } }));
  }

  /** One flash-card rating: recorded and saved at once, so quitting mid-deck loses nothing. */
  async rateCard(itemId: string, rating: Rating) {
    this.review(itemId, rating);
    await this.persist();
  }

  /** Apply a finished run: FSRS reviews, XP, cleared level / boss grade. */
  async finishRun(results: Result[], xp: number, opts: { clearKey?: string; boss?: { island: string; grade: BossGrade }; daily?: boolean }) {
    const now = new Date();
    for (const r of results) this.review(r.item.id, r.rating, now);
    const p = this.profile();
    const patch: Partial<Profile> = { xp: p.xp + xp };
    if (opts.clearKey && !p.cleared.includes(opts.clearKey)) patch.cleared = [...p.cleared, opts.clearKey];
    if (opts.boss) {
      const old = p.bossGrades[opts.boss.island];
      if (!old || GRADE_SCORE[opts.boss.grade] > GRADE_SCORE[old]) patch.bossGrades = { ...p.bossGrades, [opts.boss.island]: opts.boss.grade };
    }
    if (opts.daily) {
      const today = localDay(now);
      if (p.lastReviewDay !== today) {
        const yesterday = localDay(new Date(now.getTime() - 86_400_000));
        patch.streak = p.lastReviewDay === yesterday ? p.streak + 1 : 1;
        patch.lastReviewDay = today;
        patch.mana = Math.min(MAX_MANA, p.mana + 2); // mana regenerates through daily review streaks
      }
    }
    this.patchProfile(patch);
    await this.persist();
  }

  spendMana(): boolean {
    if (this.profile().mana <= 0) return false;
    this.patchProfile({ mana: this.profile().mana - 1 });
    void this.persist();
    return true;
  }

  /** 0..1 chance of recalling the item now (0 for never-seen items). */
  retrievability(itemId: string, now = new Date()): number {
    const c = this.card(itemId);
    if (!c || c.state === State.New) return 0;
    return this.f.retrievability(c, now) as unknown as number;
  }

  due(now = new Date(), limit = 15): Item[] {
    return ITEMS.filter((i) => {
      const c = this.card(i.id);
      return c && c.state !== State.New && c.due.getTime() <= now.getTime();
    })
      .sort((a, b) => this.card(a.id)!.due.getTime() - this.card(b.id)!.due.getTime())
      .slice(0, limit);
  }

  isDue(itemId: string, now = new Date()) {
    const c = this.card(itemId);
    return !!c && c.state !== State.New && c.due.getTime() <= now.getTime();
  }

  /** Interview Readiness (0-100) = 80% mean retrievability over the island's items + 20% best boss grade. */
  readiness(islandId: string, now = new Date()): number {
    const items = itemsFor(islandId);
    if (!items.length) return 0;
    const r = items.reduce((s, i) => s + this.retrievability(i.id, now), 0) / items.length;
    const g = this.profile().bossGrades[islandId];
    return Math.round(100 * (0.8 * r + 0.2 * (g ? GRADE_SCORE[g] : 0)));
  }

  tagMastery(islandId: string, now = new Date()): { tag: string; r: number }[] {
    const byTag = new Map<string, number[]>();
    for (const i of itemsFor(islandId)) for (const t of i.tags) byTag.set(t, [...(byTag.get(t) ?? []), this.retrievability(i.id, now)]);
    return [...byTag].map(([tag, rs]) => ({ tag, r: rs.reduce((a, b) => a + b, 0) / rs.length })).sort((a, b) => a.tag.localeCompare(b.tag));
  }

  /** The 10 reviewed cards with the lowest stability. */
  weakSpots(limit = 10): { item: Item; card: Card }[] {
    return ITEMS.map((item) => ({ item, card: this.card(item.id)! }))
      .filter((x) => x.card && x.card.state !== State.New)
      .sort((a, b) => a.card.stability - b.card.stability)
      .slice(0, limit);
  }

  isCleared(island: string, level: number) {
    return this.profile().cleared.includes(`${island}:${level}`);
  }

  isUnlocked(islandId: string): boolean {
    const isl = ISLANDS.find((i) => i.id === islandId);
    return !!isl && isl.requires.every((r) => passes(this.profile().bossGrades[r]));
  }

  bossOpen(islandId: string): boolean {
    return [1, 2, 3].every((l) => this.isCleared(islandId, l));
  }
}
