import { Item } from '../content/model';

/** critical = exact recall, hit = correct but needed a hint/retry, miss = wrong. */
export type Quality = 'critical' | 'hit' | 'miss';

export interface Grade {
  quality: Quality;
  matched: string[];
  missing: string[];
  feedback: string[];
}

// FSRS ratings: 1 Again, 2 Hard, 3 Good, 4 Easy (same numbers as ts-fsrs Rating).
export type Rating = 1 | 2 | 3 | 4;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9@#$<>.+\s]/g, ' ').replace(/\s+/g, ' ').trim();

function lev(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

const sharedPrefix = (a: string, b: string) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };

/** A word matches a token if equal, within typo distance for longer words, or sharing a 6+ char stem ("dependency" ~ "dependencies"). */
function wordHit(word: string, tokens: string[]): boolean {
  const tol = word.length >= 9 ? 2 : word.length >= 5 ? 1 : 0;
  return tokens.some((t) => t === word || (tol > 0 && lev(t, word) <= tol) || sharedPrefix(t, word) >= 6);
}

/** Does the free-text answer contain this keyword? Keywords may list synonyms as "a|b"; multi-word phrases need all words. */
export function keywordHit(answer: string, keyword: string): boolean {
  const text = norm(answer);
  const tokens = text.split(' ');
  return keyword.split('|').some((alt) => {
    const k = norm(alt);
    if (!k) return false;
    if (text.includes(k)) return true;
    return k.split(' ').every((w) => wordHit(w, tokens));
  });
}

export function gradeKeywords(item: Item, answer: string, usedHint: boolean): Grade {
  const accept = item.accept ?? [];
  const matched = accept.filter((k) => keywordHit(answer, k));
  const missing = accept.filter((k) => !matched.includes(k));
  const share = item.type === 'explain' ? 0.6 : 0.5;
  const need = item.minKeywords ?? Math.max(1, Math.ceil(accept.length * share));
  const pass = answer.trim().length > 0 && matched.length >= need;
  return {
    quality: pass ? (usedHint ? 'hit' : 'critical') : 'miss',
    matched,
    missing,
    feedback: pass ? [] : [`Matched ${matched.length} of the ${need} key ideas needed.`],
  };
}

export function gradeMcq(item: Item, recallText: string, choice: number | null, usedHint: boolean): Grade {
  if (choice === null) {
    const g = gradeKeywords(item, recallText, usedHint);
    return g;
  }
  const ok = choice === item.answer;
  return { quality: ok ? 'hit' : 'miss', matched: [], missing: [], feedback: ok ? [] : [`The answer was: ${item.options![item.answer!]}`] };
}

export function gradeBug(item: Item, line: number, usedHint: boolean): Grade {
  const ok = line === item.bugLine;
  return { quality: ok ? (usedHint ? 'hit' : 'critical') : 'miss', matched: [], missing: [], feedback: ok ? [] : [`The bug is on line ${item.bugLine}.`] };
}

export function gradeOrder(item: Item, order: string[]): Grade {
  const steps = item.steps ?? [];
  const wrongAt = steps.findIndex((s, i) => order[i] !== s);
  return {
    quality: wrongAt === -1 ? 'critical' : 'miss',
    matched: [],
    missing: [],
    feedback: wrongAt === -1 ? [] : [`First wrong step: #${wrongAt + 1}. Correct order: ${steps.join(' → ')}`],
  };
}

/** Forge: every check must hold. Returns the failing check messages. */
export function runForgeChecks(item: Item, code: string): string[] {
  return (item.checks ?? []).filter((c) => new RegExp(c.pattern, 'm').test(code) !== c.mustMatch).map((c) => c.message);
}

export function gradeForge(item: Item, code: string, attempts: number, usedHint: boolean): Grade {
  const failing = runForgeChecks(item, code);
  const ok = failing.length === 0;
  return { quality: ok ? (attempts <= 1 && !usedHint ? 'critical' : 'hit') : 'miss', matched: [], missing: [], feedback: failing };
}

/** Suggested FSRS rating from correctness and speed; the player may override it. */
export function suggestRating(q: Quality, ms: number, difficulty: number): Rating {
  if (q === 'miss') return 1;
  if (q === 'hit') return 2;
  return ms < 8000 + difficulty * 3000 ? 4 : 3;
}
