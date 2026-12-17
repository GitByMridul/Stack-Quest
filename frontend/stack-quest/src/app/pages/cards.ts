import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ISLANDS, itemsFor } from '../content/islands';
import { Item, answerOf } from '../content/model';
import { Rating } from '../engine/grade';
import { shuffle } from '../engine/run';
import { ProgressStore } from '../srs/progress.store';

const RATINGS: { r: Rating; label: string; key: string }[] = [
  { r: 1, label: 'Again', key: '1' }, { r: 2, label: 'Hard', key: '2' }, { r: 3, label: 'Good', key: '3' }, { r: 4, label: 'Easy', key: '4' },
];
export const DECK_SIZE = 10;

/** Due cards first, then the weakest (lowest retrievability, new = 0) from the pool. Forge puzzles need an editor, so they stay out. */
export function buildDeck(due: Item[], pool: Item[], retrievability: (id: string) => number, size = DECK_SIZE): Item[] {
  const dueIds = new Set(due.map((i) => i.id));
  const rest = shuffle(pool.filter((i) => !dueIds.has(i.id))).sort((a, b) => retrievability(a.id) - retrievability(b.id));
  return [...due, ...rest].filter((i) => i.type !== 'forge').slice(0, size);
}

/** Quick-fire flash cards: think of the answer, flip, rate yourself. Every rating feeds FSRS like an encounter does. */
@Component({
  selector: 'sq-cards',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'key($event)' },
  template: `
    <div class="cards-head">
      <h1>Flash Cards</h1>
      <p class="lede">Say the answer in your head, flip, then be honest. Cards you miss come back in minutes; easy ones in days.</p>
    </div>
    @if (card(); as c) {
      <ol class="pips" aria-label="Deck progress">
        @for (it of deck(); track it.id; let i = $index) { <li class="pip" [class]="'pip pip-' + pipState(i)"></li> }
      </ol>
      <button class="flash type-{{ c.type }}" [class.flipped]="flipped()" (click)="flip()" [attr.aria-label]="flipped() ? 'Answer shown' : 'Flip card'">
        <span class="face front">
          <span class="eyebrow">{{ c.tags.join(' · ') }}</span>
          <strong class="q">{{ c.prompt }}</strong>
          @if (c.type === 'bug') { <pre>{{ c.code }}</pre> }
          <span class="tap">Tap or press Space to flip</span>
        </span>
        <span class="face back">
          <span class="eyebrow">Answer</span>
          @if (answer()) { <pre class="ans">{{ answer() }}</pre> }
          <span class="why">{{ c.explanation }}</span>
        </span>
      </button>
      @if (flipped()) {
        <div class="rate-row" role="group" aria-label="How well did you know it?">
          @for (x of RATINGS; track x.r) {
            <button class="btn rate-{{ x.r }}" (click)="rate(x.r)"><kbd>{{ x.key }}</kbd> {{ x.label }}</button>
          }
        </div>
        <p class="src small"><a [href]="c.source" target="_blank" rel="noopener">Official docs ↗</a></p>
      } @else {
        <div class="rate-row"><button class="btn primary" (click)="flip()">Show answer</button></div>
      }
    } @else {
      <section class="panel results" aria-live="polite">
        @if (!deck().length) {
          <h2>No cards yet</h2><p>Unlock an island first, then come back.</p>
        } @else {
          <h2>Deck done!</h2>
          <dl class="stats-grid">
            @for (x of RATINGS; track x.r) { <div><dt>{{ x.label }}</dt><dd class="rate-{{ x.r }}-text">{{ count(x.r) }}</dd></div> }
          </dl>
          @if (count(1)) { <p class="note">{{ count(1) }} card(s) rated Again are scheduled again in a few minutes.</p> }
        }
        <div class="actions">
          <button class="btn primary" (click)="newDeck()">Another deck</button>
          <a class="btn ghost" routerLink="/mastery">Mastery map</a>
        </div>
      </section>
    }
  `,
})
export class CardsPage {
  private readonly store = inject(ProgressStore);
  protected readonly RATINGS = RATINGS;
  readonly deck = signal<Item[]>([]);
  readonly index = signal(0);
  readonly flipped = signal(false);
  readonly ratings = signal<Rating[]>([]);
  readonly card = computed(() => this.deck()[this.index()]);
  readonly answer = computed(() => { const c = this.card(); return c ? answerOf(c) : ''; });

  constructor() { this.newDeck(); }

  newDeck() {
    const pool = ISLANDS.filter((i) => this.store.isUnlocked(i.id)).flatMap((i) => itemsFor(i.id));
    this.deck.set(buildDeck(this.store.due(), pool, (id) => this.store.retrievability(id)));
    this.index.set(0);
    this.ratings.set([]);
    this.flipped.set(false);
  }

  flip() { if (this.card()) this.flipped.set(true); }

  rate(r: Rating) {
    const c = this.card();
    if (!c || !this.flipped()) return;
    void this.store.rateCard(c.id, r);
    this.ratings.update((x) => [...x, r]);
    this.flipped.set(false);
    this.index.update((i) => i + 1);
  }

  key(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if ((e.key === ' ' || e.key === 'Enter') && !this.flipped()) { e.preventDefault(); this.flip(); }
    else if ('1234'.includes(e.key) && e.key.length === 1) this.rate(Number(e.key) as Rating);
  }

  pipState(i: number) {
    const r = this.ratings()[i];
    return r === undefined ? (i === this.index() ? 'now' : 'todo') : r === 1 ? 'miss' : r === 4 ? 'critical' : 'hit';
  }
  count(r: Rating) { return this.ratings().filter((x) => x === r).length; }
}
