import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { ITEMS } from '../content/islands';
import { CodexPage, answerOf } from '../content/model';
import { Settings } from '../core/settings';
import { Mentor } from './mentor';

export interface Seg { text: string; key: boolean }

/** Splits a paragraph so key terms stand out: code-like tokens (@Component, toSignal, inject()) and the lesson's single-word answer keywords. */
export function highlight(text: string, terms: Set<string>): Seg[] {
  return text.split(/(@?\b[\w.]+\b(?:\(\))?)/).filter(Boolean).map((t) => ({
    text: t,
    key: t.startsWith('@') || t.endsWith('()') || /[a-z][A-Z]/.test(t) || terms.has(t.toLowerCase()),
  }));
}

const LINES = ['Here is the core idea.', 'Building on that…', 'One more piece.', 'Last idea, then we see it in code.'];

/** A Codex page played as a short animated lesson: paragraphs one at a time, code typed line by line, then a recall check. */
@Component({
  selector: 'sq-lesson',
  imports: [Mentor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = page();
    <p class="eyebrow">Lesson {{ number() }} / {{ total() }}</p>
    <h2 id="codex-title">{{ p.title }}</h2>
    <ol class="steps" aria-label="Lesson steps">
      @for (s of stepNames(); track $index) { <li [class.on]="$index === step()" [class.done]="$index < step()">{{ s }}</li> }
    </ol>

    <sq-mentor>{{ mentorLine() }}</sq-mentor>

    @if (step() < paras().length) {
      @for (para of paras().slice(0, step() + 1); track $index) {
        <!-- no whitespace between segments, or the text gets stray spaces -->
        <p class="lesson-para" [class.fresh]="$index === step()">@for (seg of para; track $index) {<span [class.key]="seg.key">{{ seg.text }}</span>}</p>
      }
    } @else if (step() === codeStep()) {
      <div class="code-demo">
        <div class="code-bar"><i></i><i></i><i></i><span>example.ts</span>
          <button class="btn ghost small" (click)="playCode()">↻ Replay</button></div>
        <pre><code>@for (l of codeLines().slice(0, shown()); track $index) {<span class="typed">{{ l || ' ' }}
</span>}@if (shown() < codeLines().length) {<span class="caret">▍</span>}</code></pre>
      </div>
    } @else if (check(); as q) {
      <div class="check">
        <p class="eyebrow">Check yourself: answer in your head first</p>
        <p class="q">{{ q.prompt }}</p>
        @if (revealed()) {
          <pre class="ans">{{ answer() }}</pre>
          <p class="muted small">{{ q.explanation }}</p>
        } @else {
          <button class="btn" (click)="revealed.set(true)">Reveal answer</button>
        }
      </div>
    }

    <div class="actions">
      @if (step() > 0) { <button class="btn ghost" (click)="go(-1)">← Back</button> }
      <button class="btn primary" (click)="next()" autofocus>{{ last() ? (number() < total() ? 'Next lesson' : 'Begin the encounters') : 'Next' }}</button>
      <ng-content />
    </div>
    <p class="src"><a [href]="p.source" target="_blank" rel="noopener">Official docs ↗</a></p>
  `,
})
export class Lesson {
  readonly page = input.required<CodexPage>();
  readonly number = input(1);
  readonly total = input(1);
  readonly done = output<void>();
  private readonly settings = inject(Settings);

  readonly step = signal(0);
  readonly shown = signal(0);
  readonly revealed = signal(false);

  private readonly items = computed(() => ITEMS.filter((i) => i.codex === this.page().id));
  private readonly terms = computed(() => new Set(this.items().flatMap((i) => (i.accept ?? []).flatMap((a) => a.split('|'))).filter((t) => !t.includes(' ') && t.length >= 4).map((t) => t.toLowerCase())));
  readonly paras = computed(() => this.page().body.split('\n\n').map((t) => highlight(t, this.terms())));
  readonly codeLines = computed(() => (this.page().code ?? '').split('\n'));
  readonly codeStep = computed(() => (this.page().code ? this.paras().length : -1));
  /** A text question on this page, for a quick retrieval check right after studying. */
  readonly check = computed(() => this.items().find((i) => i.type === 'recall' || i.type === 'mcq') ?? this.items().find((i) => i.type !== 'forge'));
  readonly answer = computed(() => { const c = this.check(); return c ? answerOf(c) : ''; });
  readonly stepNames = computed(() => [...this.paras().map((_, i) => `Idea ${i + 1}`), ...(this.page().code ? ['In code'] : []), ...(this.check() ? ['Check'] : [])]);
  readonly last = computed(() => this.step() >= this.stepNames().length - 1);
  readonly mentorLine = computed(() => {
    const s = this.step();
    if (s < this.paras().length) return LINES[Math.min(s, LINES.length - 1)];
    if (s === this.codeStep()) return 'Watch it come together. Read each line as it appears.';
    return 'Before you fight: try to recall this. Retrieving it now is what makes it stick.';
  });

  private timer?: ReturnType<typeof setInterval>;

  constructor() {
    effect(() => { this.page(); untracked(() => { this.step.set(0); this.revealed.set(false); }); });
    effect(() => { if (this.step() === this.codeStep()) untracked(() => this.playCode()); });
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  playCode() {
    clearInterval(this.timer);
    const n = this.codeLines().length;
    if (this.settings.reducedMotion()) { this.shown.set(n); return; }
    this.shown.set(0);
    this.timer = setInterval(() => { this.shown.update((x) => x + 1); if (this.shown() >= n) clearInterval(this.timer); }, 220);
  }

  go(d: number) { this.step.update((s) => s + d); }
  next() { if (this.last()) this.done.emit(); else this.go(1); }
}
