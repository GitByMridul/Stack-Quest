import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ISLANDS } from '../content/islands';
import { Settings } from '../core/settings';
import { ProgressStore } from '../srs/progress.store';
import { WorldMap } from '../three/world-map';
import { Mentor } from './mentor';

const PROLOGUE = [
  { title: 'The Citadel is fading', text: 'Every island of the Full-Stack Citadel guards a piece of knowledge, from TypeScript in the Grove to system design in the Tower. A Bug Swarm has scrambled them all. You are the Dev-Mage who restores them, one remembered answer at a time.' },
  { title: 'How a level works', text: "Each level opens with a short lesson. Then the creatures come. Answer from memory first: choices only appear after you try. Miss one, and I show you the answer and a refresher, and that creature returns at the end for a second chance." },
  { title: 'Why it sticks', text: 'Every answer schedules a review. Creatures come back just before you would forget them. That is spaced repetition, and it is how interview knowledge lasts. Use Daily Review and Flash Cards to keep the islands glowing.' },
];

@Component({
  selector: 'sq-world',
  imports: [WorldMap, RouterLink, Mentor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (intro() < PROLOGUE.length) {
      @let s = PROLOGUE[intro()];
      <section class="panel prologue" aria-labelledby="prologue-title">
        <p class="eyebrow">Prologue {{ intro() + 1 }} / {{ PROLOGUE.length }}</p>
        <h2 id="prologue-title">{{ s.title }}</h2>
        <sq-mentor>{{ s.text }}</sq-mentor>
        <div class="actions">
          <button class="btn primary" (click)="nextIntro()">{{ intro() + 1 < PROLOGUE.length ? 'Next' : 'Begin the quest' }}</button>
          <button class="btn ghost" (click)="closeIntro()">Skip</button>
        </div>
      </section>
    }
    <section class="hero">
      <div>
        <h1>The Full-Stack Citadel</h1>
        <p class="lede">Restore each island by recalling, fixing and explaining. Creatures you beat come back when your memory of them starts to fade.</p>
        @if (due() > 0) {
          <a class="btn primary" routerLink="/review">Daily Review Gate · {{ due() }} due</a>
        } @else {
          <a class="btn primary" [routerLink]="['/island', next().id]">Continue: {{ next().name }}</a>
        }
        @if (intro() >= PROLOGUE.length) { <button class="btn ghost" (click)="intro.set(0)">📜 Story so far</button> }
      </div>
    </section>
    <div class="world-layout">
      @if (settings.mode3d()) {
        <sq-world-map class="stage" [islands]="views()" (select)="open($event)" />
      }
      <ol class="island-list" aria-label="Islands">
        @for (v of views(); track v.island.id) {
          <li [class.locked]="!v.unlocked">
            @if (v.unlocked) {
              <a [routerLink]="['/island', v.island.id]">
                <span class="num">{{ v.island.num === 10 ? '★' : v.island.num }}</span>
                <span class="name">{{ v.island.name }}</span>
                <span class="meter" [style.--r]="v.readiness / 100" [attr.aria-label]="'Readiness ' + v.readiness"><i></i></span>
                <span class="score">{{ v.readiness }}</span>
              </a>
            } @else {
              <span class="row">
                <span class="num">{{ v.island.num === 10 ? '★' : v.island.num }}</span>
                <span class="name">{{ v.island.name }}</span>
                <span class="hint">🔒 beat the previous boss at B+</span>
              </span>
            }
          </li>
        }
      </ol>
    </div>
  `,
})
export class WorldPage {
  readonly store = inject(ProgressStore);
  readonly settings = inject(Settings);
  private readonly router = inject(Router);
  readonly due = computed(() => this.store.due().length);
  protected readonly PROLOGUE = PROLOGUE;
  /** Prologue slide index; past the end = hidden. Shown once per browser. */
  readonly intro = signal(localStorage.getItem('sq-intro') ? PROLOGUE.length : 0);
  nextIntro() { if (this.intro() + 1 < PROLOGUE.length) this.intro.update((i) => i + 1); else this.closeIntro(); }
  closeIntro() { localStorage.setItem('sq-intro', '1'); this.intro.set(PROLOGUE.length); }
  readonly views = computed(() => {
    this.store.state();
    return ISLANDS.map((island) => ({ island, unlocked: this.store.isUnlocked(island.id), readiness: this.store.readiness(island.id) }));
  });
  readonly next = computed(() => [...this.views()].reverse().find((v) => v.unlocked)!.island);

  open(id: string) {
    if (this.store.isUnlocked(id)) void this.router.navigate(['/island', id]);
  }
}
