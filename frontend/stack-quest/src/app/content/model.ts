/** Content model: one question ("creature") in the bank. See GAME_PLAN.md section 4. */
export type ItemType = 'recall' | 'mcq' | 'bug' | 'forge' | 'order' | 'explain';

export interface ForgeCheck {
  /** JS RegExp source, tested against the player's code (flags: 'm'). */
  pattern: string;
  /** true = code must match; false = code must NOT match. */
  mustMatch: boolean;
  message: string;
}

export interface Item {
  id: string;
  island: string;
  level: number; // 1-5; boss draws from all levels
  type: ItemType;
  difficulty: number; // 1-5
  tags: string[];
  prompt: string;
  /** recall / mcq / explain: keywords matched fuzzily against free text. Each entry may use "a|b" for synonyms. */
  accept?: string[];
  /** explain: how many accept keywords are needed to pass (default: 60% of them). */
  minKeywords?: number;
  /** mcq: options + index of the right one. */
  options?: string[];
  answer?: number;
  /** order: steps in the CORRECT order (the game shuffles them). */
  steps?: string[];
  /** bug / forge: code shown to the player. */
  code?: string;
  /** bug: 1-based line number that holds the bug. */
  bugLine?: number;
  /** forge: pattern checks on the edited code. */
  checks?: ForgeCheck[];
  explanation: string;
  followUps?: string[];
  codex: string; // codex page id
  source: string; // official docs URL
}

export interface CodexPage {
  id: string;
  title: string;
  /** Plain paragraphs separated by blank lines. */
  body: string;
  code?: string;
  source: string;
}

export interface Island {
  id: string;
  num: number;
  name: string;
  theme: string;
  topics: string;
  /** primary + accent colour for the 3D scene */
  color: number;
  accent: number;
  /** island ids whose boss must be at B or better to unlock this one */
  requires: string[];
  levels: { n: number; name: string; kind: 'normal' | 'forge' | 'rift' }[];
  /** Daisy's story beat when you arrive on the island. */
  story: string;
}

const TYPES: ItemType[] = ['recall', 'mcq', 'bug', 'forge', 'order', 'explain'];

/** Runtime validation (trust boundary: content JSON). Returns a list of problems; empty = valid. */
export function validateItem(it: Item): string[] {
  const e: string[] = [];
  const need = (cond: unknown, msg: string) => { if (!cond) e.push(`${it.id ?? '?'}: ${msg}`); };
  need(it.id && it.island && it.prompt && it.explanation && it.codex, 'missing id/island/prompt/explanation/codex');
  need(TYPES.includes(it.type), `bad type ${it.type}`);
  need(it.level >= 1 && it.level <= 5, 'level must be 1-5');
  need(it.difficulty >= 1 && it.difficulty <= 5, 'difficulty must be 1-5');
  need(/^https:\/\/(angular\.dev|learn\.microsoft\.com|rxjs\.dev|www\.typescriptlang\.org|developer\.mozilla\.org)\//.test(it.source ?? ''), 'source must be an official docs URL');
  if (it.type === 'recall' || it.type === 'explain') need(it.accept?.length, 'needs accept keywords');
  if (it.type === 'mcq') need(it.options && it.answer !== undefined && it.answer >= 0 && it.answer < it.options.length && it.accept?.length, 'needs options, valid answer and accept');
  if (it.type === 'order') need((it.steps?.length ?? 0) >= 3, 'needs 3+ steps');
  if (it.type === 'bug') need(it.code && it.bugLine && it.bugLine <= it.code.split('\n').length, 'needs code and a valid bugLine');
  if (it.type === 'forge') {
    need(it.code && it.checks?.length, 'needs code and checks');
    for (const c of it.checks ?? []) {
      try { new RegExp(c.pattern, 'm'); } catch { e.push(`${it.id}: bad regex ${c.pattern}`); }
    }
  }
  return e;
}

/** The correct answer as plain text (empty for forge, whose answer is the passing code). */
export function answerOf(it: Item): string {
  switch (it.type) {
    case 'mcq': return it.options![it.answer!];
    case 'bug': return `Line ${it.bugLine}: ${it.code!.split('\n')[it.bugLine! - 1].trim()}`;
    case 'order': return it.steps!.map((s, i) => `${i + 1}. ${s}`).join('\n');
    case 'forge': return '';
    default: return (it.accept ?? []).map((k) => k.split('|')[0]).join(' · ');
  }
}
