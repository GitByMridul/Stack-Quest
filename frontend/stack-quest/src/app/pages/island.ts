import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { islandById, itemsFor } from '../content/islands';
import { Settings } from '../core/settings';
import { ProgressStore } from '../srs/progress.store';
import { IslandHub, PortalView } from '../three/island-hub';
import { Mentor } from './mentor';

@Component({
  selector: 'sq-island',
  imports: [IslandHub, RouterLink, Mentor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (island(); as isl) {
      <a routerLink="/" class="back">← Citadel</a>
      <header class="island-head">
        <h1>{{ isl.name }}</h1>
        <p class="lede">{{ isl.topics }}</p>
        <p>Interview readiness <strong>{{ store.readiness(isl.id) }}/100</strong>
          @if (store.profile().bossGrades[isl.id]; as g) { · Boss grade <strong class="grade">{{ g }}</strong> }</p>
      </header>
      <sq-mentor>{{ isl.story }}</sq-mentor>
      @if (!store.isUnlocked(isl.id)) {
        <p class="notice">🔒 Locked. Beat the boss of {{ requires() }} at grade B or better.</p>
      } @else if (!hasContent()) {
        <p class="notice">The creatures of this island are still being written (GAME_PLAN Phase 5). Its portals open when its question bank lands.</p>
      } @else {
        <div class="world-layout">
          @if (settings.mode3d()) {
            <sq-island-hub class="stage" [island]="isl" [portals]="portals()" [readiness]="store.readiness(isl.id)" (enter)="go($event)" />
          }
          <ol class="level-list" aria-label="Levels">
            @for (p of portals(); track p.key) {
              <li>
                <button class="btn" [class.boss]="p.key === 'boss'" [disabled]="p.locked" (click)="go(p.key)">
                  {{ p.label }}
                  @if (p.cleared) { <span class="tag ok">cleared</span> }
                  @if (p.due) { <span class="tag due">{{ p.due }} due</span> }
                  @if (p.locked) { <span class="tag">locked</span> }
                </button>
              </li>
            }
          </ol>
        </div>
      }
    } @else {
      <p>Unknown island. <a routerLink="/">Back to the Citadel</a></p>
    }
  `,
})
export class IslandPage {
  readonly id = input.required<string>();
  readonly store = inject(ProgressStore);
  readonly settings = inject(Settings);
  private readonly router = inject(Router);
  readonly island = computed(() => islandById(this.id()));
  readonly hasContent = computed(() => this.id() === 'final-panel' || itemsFor(this.id()).length > 0);
  readonly requires = computed(() => this.island()!.requires.map((r) => islandById(r)!.name).join(', '));

  readonly portals = computed<PortalView[]>(() => {
    this.store.state();
    const isl = this.island()!;
    if (isl.id === 'final-panel') return [{ key: 'boss', label: '★ The Final Panel · 45-minute mock interview', locked: false, cleared: !!this.store.profile().bossGrades[isl.id], due: 0 }];
    const levels = isl.levels.map((l, i) => ({
      key: String(l.n),
      label: `L${l.n} · ${l.name}`,
      locked: i > 0 && !this.store.isCleared(isl.id, l.n - 1),
      cleared: this.store.isCleared(isl.id, l.n),
      due: itemsFor(isl.id, l.n).filter((it) => this.store.isDue(it.id)).length,
    }));
    return [...levels, { key: 'boss', label: '☠ Boss Interview', locked: !this.store.bossOpen(isl.id), cleared: !!this.store.profile().bossGrades[isl.id], due: 0 }];
  });

  go(key: string) {
    void this.router.navigate(['/play', this.id(), key]);
  }
}
