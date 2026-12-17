import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ISLANDS, codexById, itemsFor } from '../content/islands';
import { ProgressStore } from '../srs/progress.store';

/** Mastery Map + Interview Readiness + weak spots. All numbers come from FSRS, none from XP. */
@Component({
  selector: 'sq-mastery',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Mastery Map</h1>
    <p class="lede">Glow = the chance you can recall each topic <em>right now</em> (FSRS retrievability). XP never counts here.</p>
    <div class="mastery-grid">
      @for (d of domains(); track d.island.id) {
        <section class="panel domain">
          <header><h2>{{ d.island.name }}</h2><span class="ring" [style.--r]="d.readiness / 100">{{ d.readiness }}</span></header>
          @if (d.tags.length) {
            <ul class="tags">
              @for (t of d.tags; track t.tag) {
                <li [style.--r]="t.r" [title]="pct(t.r) + '% recall'">{{ t.tag }}</li>
              }
            </ul>
          } @else { <p class="muted">No creatures yet.</p> }
          @if (d.boss) { <p>Boss grade: <strong class="grade">{{ d.boss }}</strong></p> }
        </section>
      }
    </div>
    <h2>Weak-spot report</h2>
    @if (weak().length) {
      <table class="weak">
        <thead><tr><th>Question</th><th>Stability (days)</th><th>Lapses</th><th>Study</th></tr></thead>
        <tbody>
          @for (w of weak(); track w.item.id) {
            <tr>
              <td>{{ w.item.prompt }}</td>
              <td>{{ w.card.stability.toFixed(1) }}</td>
              <td>{{ w.card.lapses }}</td>
              <td><a routerLink="/library" [fragment]="w.item.codex">{{ codexTitle(w.item.codex) }}</a></td>
            </tr>
          }
        </tbody>
      </table>
    } @else { <p class="muted">Answer some creatures first. Your 10 shakiest cards will appear here.</p> }
  `,
})
export class MasteryPage {
  private readonly store = inject(ProgressStore);
  readonly domains = computed(() => {
    this.store.state();
    return ISLANDS.filter((i) => i.id !== 'final-panel').map((island) => ({
      island,
      readiness: this.store.readiness(island.id),
      tags: itemsFor(island.id).length ? this.store.tagMastery(island.id) : [],
      boss: this.store.profile().bossGrades[island.id],
    }));
  });
  readonly weak = computed(() => { this.store.state(); return this.store.weakSpots(); });
  codexTitle = (id: string) => codexById(id)?.title ?? id;
  pct = (x: number) => Math.round(x * 100);
}
