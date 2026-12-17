import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { CdkDrag, CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CODEX, ISLANDS, ITEMS, codexById, islandById, itemsFor } from '../content/islands';
import { CodexPage, Item, answerOf } from '../content/model';
import { Grade, Quality, Rating, gradeBug, gradeForge, gradeKeywords, gradeMcq, gradeOrder, runForgeChecks } from '../engine/grade';
import { Run, RunKind, bossGrade, interleave, shuffle } from '../engine/run';
import { Settings } from '../core/settings';
import { Sync } from '../core/sync';
import { ProgressStore } from '../srs/progress.store';
import { CreatureState, CreatureView } from '../three/creature-view';
import { Lesson } from './lesson';

const CREATURE: Record<Item['type'], string> = { recall: 'Recall Wisp', mcq: 'Choice Golem', bug: 'Bug Beetle', forge: 'Forge Construct', order: 'Order Serpent', explain: 'Echo Spirit' };
const RATINGS: { r: Rating; label: string }[] = [{ r: 1, label: 'Again' }, { r: 2, label: 'Hard' }, { r: 3, label: 'Good' }, { r: 4, label: 'Easy' }];

interface SpeechRec { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; start(): void; stop(): void }

/** Builds the item list for a run. Pure function of the bank + progress, so it is easy to reason about. */
export function buildRun(island: string, level: string, unlocked: (id: string) => boolean): { items: Item[]; kind: RunKind; seconds: number } {
  if (island === 'final-panel') {
    const per = ISLANDS.filter((i) => i.id !== 'final-panel').map((i) => shuffle(itemsFor(i.id).filter((x) => x.type !== 'forge')).slice(0, 6));
    const items = interleave(per).slice(0, 30);
    return { items, kind: 'boss', seconds: Math.round((45 * 60) / Math.max(1, items.length)) };
  }
  if (level === 'boss') {
    const all = shuffle(itemsFor(island));
    const forge = all.filter((i) => i.type === 'forge').slice(0, 1);
    const byLevel = [1, 2, 3].map((l) => all.filter((i) => i.level === l && i.type !== 'forge'));
    return { items: [...interleave(byLevel).slice(0, 11 - forge.length), ...forge], kind: 'boss', seconds: 60 };
  }
  const n = Number(level);
  const isl = islandById(island)!;
  if (isl.levels.find((l) => l.n === n)?.kind === 'rift') {
    // Rift: interleave this island with every earlier unlocked island that has content
    const others = ISLANDS.filter((i) => i.num < isl.num && unlocked(i.id) && itemsFor(i.id).length);
    const lists = [isl, ...others].map((i) => shuffle(itemsFor(i.id).filter((x) => x.type !== 'forge' && x.level <= 3)).slice(0, 4));
    return { items: interleave(lists).slice(0, 8), kind: 'rift', seconds: 0 };
  }
  return { items: shuffle(itemsFor(island, n)), kind: 'level', seconds: 0 };
}

@Component({
  selector: 'sq-play',
  imports: [RouterLink, CreatureView, CdkDropList, CdkDrag, Lesson],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './play.html',
})
export class PlayPage {
  readonly island = input<string>('');
  readonly level = input<string>('');
  readonly store = inject(ProgressStore);
  readonly settings = inject(Settings);
  private readonly sync = inject(Sync);
  private readonly review = !!inject(ActivatedRoute).snapshot.data['review'];
  protected readonly CREATURE = CREATURE;
  protected readonly RATINGS = RATINGS;
  protected readonly codexById = codexById;

  readonly run = signal<Run | null>(null);
  readonly codex = signal<CodexPage[]>([]);
  readonly codexIndex = signal(0);
  readonly showCodex = computed(() => this.codex().length > 0 && this.codexIndex() < this.codex().length);
  readonly now = signal(Date.now());

  // per-encounter UI state
  readonly text = signal('');
  readonly optionsShown = signal(false);
  readonly recallTried = signal(false);
  readonly order = signal<string[]>([]);
  readonly code = signal('');
  readonly forgeAttempts = signal(0);
  readonly forgeFailures = signal<string[]>([]);
  readonly hintText = signal('');
  readonly bugCandidates = signal<number[] | null>(null);
  readonly creature = signal<CreatureState>('idle');
  readonly listening = signal(false);
  private finished = false;
  private startedAt = Date.now();
  private rec?: SpeechRec;
  readonly speech = typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window);

  readonly item = computed(() => this.run()?.current());
  readonly timeLeft = computed(() => { this.now(); return this.run()?.timeLeft() ?? Infinity; });
  readonly title = computed(() => {
    if (this.review) return 'Daily Review Gate';
    const isl = islandById(this.island());
    if (!isl) return '';
    if (isl.id === 'final-panel') return 'The Final Panel';
    if (this.level() === 'boss') return `${isl.name} · Boss Interview`;
    const l = isl.levels.find((x) => String(x.n) === this.level());
    return `${isl.name} · L${l?.n} ${l?.name}`;
  });
  readonly grade = computed(() => (this.run()?.kind === 'boss' ? bossGrade(this.run()!.accuracy()) : null));
  readonly codeLines = computed(() => (this.item()?.code ?? '').split('\n'));
  /** One pip per queue slot (results[i] answers queue[i]): its outcome, the current one, or still ahead. */
  readonly pips = computed(() => {
    const r = this.run();
    if (!r) return [];
    const res = r.results();
    return r.queue().map((it, i) => ({ state: res[i]?.grade.quality ?? (i === r.index() ? 'now' : 'todo'), retry: i >= 1 && r.queue().slice(0, i).some((x) => x.id === it.id) }));
  });
  /** On a miss, show the answer outright: worked examples teach more than a bare "wrong". */
  readonly answer = computed(() => { const it = this.item(); return it ? answerOf(it) : ''; });
  readonly xpGain = signal(0);

  constructor() {
    // (re)start whenever the route changes
    effect(() => {
      const island = this.island(), level = this.level();
      untracked(() => this.start(island, level));
    });
    // finish once: FSRS reviews + XP + clear/boss grade, then sync
    effect(() => {
      const r = this.run();
      if (r?.phase() === 'results' && !this.finished && r.results().length) untracked(() => void this.finish(r));
    });
    const timer = setInterval(() => {
      const r = this.run();
      if (r?.deadline && r.phase() !== 'results') {
        this.now.set(Date.now());
        if (r.timeLeft() === 0) r.timeout();
      }
    }, 1000);
    inject(DestroyRef).onDestroy(() => { clearInterval(timer); this.rec?.stop(); });
  }

  start(island = this.island(), level = this.level()) {
    this.finished = false;
    this.startedAt = Date.now();
    if (this.review) {
      this.codex.set([]);
      this.run.set(new Run(this.store.due(), 'review', ITEMS));
      this.resetUi();
      return;
    }
    if (!islandById(island) || !this.store.isUnlocked(island)) { this.run.set(new Run([], 'level')); return; }
    const { items, kind, seconds } = buildRun(island, level, (id) => this.store.isUnlocked(id));
    // Learn before you fight: normal/forge levels open with their Codex pages.
    const pages = kind === 'level' ? [...new Set(items.map((i) => i.codex))].map((id) => CODEX.find((c) => c.id === id)!).filter(Boolean) : [];
    this.codex.set(pages);
    this.codexIndex.set(0);
    this.run.set(new Run(items, kind, ITEMS, Date.now, seconds || 60));
    this.resetUi();
  }

  // ---------- hints (cost 1 mana) ----------
  hint() {
    const it = this.item()!, run = this.run()!;
    if (!run.hintUsed() && !this.store.spendMana()) { this.hintText.set('No mana left. Finish a Daily Review to regenerate it.'); return; }
    run.hintUsed.set(true);
    switch (it.type) {
      case 'mcq': this.optionsShown.set(true); break;
      case 'recall':
      case 'explain': {
        const k = (it.accept ?? [])[0]?.split('|')[0] ?? '';
        this.hintText.set(`Starts with: ${k.replace(/(\w)(\w+)/g, (_, a: string, b: string) => a + '·'.repeat(b.length))}${it.type === 'explain' ? ` (${it.accept!.length} key ideas)` : ''}`);
        break;
      }
      case 'bug': {
        const wrong = shuffle(this.codeLines().map((_, i) => i + 1).filter((n) => n !== it.bugLine))[0];
        this.bugCandidates.set([it.bugLine!, wrong].sort((a, b) => a - b));
        break;
      }
      case 'order': this.hintText.set(`First step: ${it.steps![0]}`); break;
      case 'forge': this.hintText.set((it.checks ?? []).map((c) => c.message).join(' · ')); break;
    }
  }

  // ---------- answers ----------
  submitText() {
    const it = this.item()!;
    if (it.type === 'mcq') {
      const g = gradeMcq(it, this.text(), null, this.run()!.hintUsed());
      if (g.quality === 'miss') { this.recallTried.set(true); this.optionsShown.set(true); return; } // options appear only after a recall attempt
      this.resolve(g);
      return;
    }
    this.resolve(gradeKeywords(it, this.text(), this.run()!.hintUsed()));
  }

  pick(i: number) {
    this.resolve(gradeMcq(this.item()!, '', i, this.run()!.hintUsed()));
  }

  pickLine(n: number) {
    this.resolve(gradeBug(this.item()!, n, this.run()!.hintUsed()));
  }

  drop(e: CdkDragDrop<string[]>) {
    this.order.update((o) => { const c = [...o]; moveItemInArray(c, e.previousIndex, e.currentIndex); return c; });
  }

  move(i: number, d: -1 | 1) {
    this.order.update((o) => { const c = [...o]; if (c[i + d] !== undefined) [c[i], c[i + d]] = [c[i + d], c[i]]; return c; });
  }

  submitOrder() {
    this.resolve(gradeOrder(this.item()!, this.order()));
  }

  runChecks() {
    const it = this.item()!;
    this.forgeAttempts.update((n) => n + 1);
    const failing = runForgeChecks(it, this.code());
    this.forgeFailures.set(failing);
    if (!failing.length) this.resolve(gradeForge(it, this.code(), this.forgeAttempts(), this.run()!.hintUsed()));
  }

  giveUp() {
    this.resolve({ quality: 'miss', matched: [], missing: [], feedback: runForgeChecks(this.item()!, this.code()) });
  }

  /** Tab inserts spaces in the forge editor instead of leaving the field (Esc then Tab still leaves). */
  editorKey(e: KeyboardEvent) {
    if (e.key !== 'Tab' || e.shiftKey) return;
    e.preventDefault();
    const ta = e.target as HTMLTextAreaElement;
    const { selectionStart: s, selectionEnd: end } = ta;
    ta.setRangeText('  ', s, end, 'end');
    this.code.set(ta.value);
  }

  private resolve(g: Grade) {
    const run = this.run()!;
    if (run.hintUsed() && g.quality === 'critical') g = { ...g, quality: 'hit' };
    const before = run.xp();
    run.submit(g);
    this.xpGain.set(run.xp() - before);
    this.creature.set(({ critical: 'crit', hit: 'hit', miss: 'shield' } as Record<Quality, CreatureState>)[g.quality]);
    this.rec?.stop();
  }

  rate(r: Rating) { this.run()!.rate(r); }
  next() { this.run()!.next(); this.resetUi(); }

  /** Fresh UI for the creature now on screen. Synchronous on purpose: typing right after "Next" must not be wiped. */
  private resetUi() {
    const it = this.item();
    this.text.set('');
    this.optionsShown.set(false);
    this.recallTried.set(false);
    this.order.set(it?.steps ? shuffle(it.steps) : []);
    this.code.set(it?.code ?? '');
    this.forgeAttempts.set(0);
    this.forgeFailures.set([]);
    this.hintText.set('');
    this.bugCandidates.set(null);
    this.creature.set('idle');
  }

  // ---------- voice (Echo Spirit) ----------
  toggleVoice() {
    if (this.listening()) { this.rec?.stop(); return; }
    const w = window as unknown as Record<string, new () => SpeechRec>;
    const rec = (this.rec = new (w['SpeechRecognition'] ?? w['webkitSpeechRecognition'])());
    rec.lang = 'en-US';
    rec.interimResults = false;
    const base = this.text();
    rec.onresult = (e) => this.text.set(`${base} ${Array.from(e.results).map((r) => r[0].transcript).join(' ')}`.trim());
    rec.onend = () => this.listening.set(false);
    this.listening.set(true);
    rec.start();
  }

  private async finish(r: Run) {
    this.finished = true;
    const island = this.island();
    const boss = r.kind === 'boss' ? { island, grade: bossGrade(r.accuracy()) } : undefined;
    await this.store.finishRun(r.results(), r.xp(), {
      clearKey: r.kind === 'level' || r.kind === 'rift' ? `${island}:${this.level()}` : undefined,
      boss,
      daily: r.kind === 'review',
    });
    await this.sync.pull(); // merge with other devices, then upload
    if (boss) await this.sync.postBoss(island, boss.grade, Math.round(r.accuracy() * 100), Math.round((Date.now() - this.startedAt) / 1000));
  }

  fmt(ms: number) {
    const s = Math.ceil(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  pct(x: number) { return Math.round(x * 100); }
}
