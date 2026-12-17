import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Settings } from './core/settings';
import { ProgressStore } from './srs/progress.store';
import { Sync } from './core/sync';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip" href="#main">Skip to content</a>
    <header class="bar">
      <a routerLink="/" class="brand">Stack<span>Quest</span></a>
      <nav aria-label="Main">
        <a routerLink="/" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }">Citadel</a>
        <a routerLink="/review" routerLinkActive="on">Daily Review @if (dueCount()) {<b class="pill">{{ dueCount() }}</b>}</a>
        <a routerLink="/cards" routerLinkActive="on">Flash Cards</a>
        <a routerLink="/mastery" routerLinkActive="on">Mastery</a>
        <a routerLink="/library" routerLinkActive="on">Library</a>
        <a routerLink="/account" routerLinkActive="on">{{ sync.email() ?? 'Account' }}</a>
      </nav>
      <div class="stats" aria-label="Player stats">
        <span title="Mana: spend on hints. Regenerates with daily review streaks.">◆ {{ store.profile().mana }}</span>
        <span title="Daily review streak">🔥 {{ store.profile().streak }}</span>
        <span title="XP is for fun; mastery is measured by recall only">{{ store.profile().xp }} XP</span>
        <label><input type="checkbox" [checked]="settings.mode3d()" (change)="settings.mode3d.set(!settings.mode3d())"> 3D</label>
        <label><input type="checkbox" [checked]="settings.reducedMotion()" (change)="settings.reducedMotion.set(!settings.reducedMotion())"> Reduce motion</label>
      </div>
    </header>
    <main id="main">
      @if (store.loaded()) { <router-outlet /> } @else { <p class="loading">Loading your memory cards…</p> }
    </main>
  `,
})
export class App {
  readonly store = inject(ProgressStore);
  readonly settings = inject(Settings);
  readonly sync = inject(Sync);
  dueCount() { return this.store.due().length; }

  constructor() {
    void this.store.load().then(() => this.sync.pull());
  }
}
