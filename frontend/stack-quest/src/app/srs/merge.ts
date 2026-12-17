import type { Card } from 'ts-fsrs';
import type { BossGrade } from '../engine/run';

export interface Profile {
  xp: number;
  mana: number;
  streak: number;
  /** yyyy-mm-dd of the last completed Daily Review Gate */
  lastReviewDay: string | null;
  bossGrades: Record<string, BossGrade>;
  /** "island:level" keys */
  cleared: string[];
}

export interface SaveState {
  cards: Record<string, Card>;
  profile: Profile;
  updatedAt: number;
}

export const emptyState = (): SaveState => ({
  cards: {},
  profile: { xp: 0, mana: 3, streak: 0, lastReviewDay: null, bossGrades: {}, cleared: [] },
  updatedAt: 0,
});

/** JSON turns Dates into strings; turn them back so date maths works. */
export function reviveCard(c: Card): Card {
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined };
}

const rank: Record<BossGrade, number> = { S: 4, A: 3, B: 2, C: 1 };
const lastReview = (c?: Card) => (c?.last_review ? new Date(c.last_review).getTime() : 0);

/** Merge two devices' saves: newest review wins per card, best boss grade wins, cleared levels are unioned. */
export function mergeStates(a: SaveState, b: SaveState): SaveState {
  const cards: Record<string, Card> = { ...a.cards };
  for (const [id, card] of Object.entries(b.cards)) {
    if (lastReview(card) > lastReview(cards[id])) cards[id] = card;
  }
  const bossGrades = { ...a.profile.bossGrades };
  for (const [island, g] of Object.entries(b.profile.bossGrades)) {
    if (!bossGrades[island] || rank[g] > rank[bossGrades[island]]) bossGrades[island] = g;
  }
  const newer = a.updatedAt >= b.updatedAt ? a.profile : b.profile;
  return {
    cards: Object.fromEntries(Object.entries(cards).map(([k, c]) => [k, reviveCard(c)])),
    profile: {
      ...newer,
      xp: Math.max(a.profile.xp, b.profile.xp),
      streak: Math.max(a.profile.streak, b.profile.streak),
      bossGrades,
      cleared: [...new Set([...a.profile.cleared, ...b.profile.cleared])],
    },
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
  };
}
