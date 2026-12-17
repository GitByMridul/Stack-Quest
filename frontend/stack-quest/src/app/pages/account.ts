import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { LeaderRow, Sync } from '../core/sync';

@Component({
  selector: 'sq-account',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Account & sync</h1>
    @if (sync.email(); as e) {
      <section class="panel">
        <p>Signed in as <strong>{{ e }}</strong>. Progress syncs after every run.</p>
        <div class="actions">
          <button class="btn primary" (click)="sync.pull()">Sync now</button>
          <button class="btn ghost" (click)="sync.logout()">Sign out</button>
        </div>
        <p class="muted">{{ sync.status() }}</p>
      </section>
    } @else {
      <section class="panel">
        <p>You are playing as a <strong>guest</strong>: progress lives in this browser (IndexedDB). Sign in to sync it across devices.</p>
        <form class="auth" (submit)="$event.preventDefault(); submit()">
          <label>Email <input type="email" autocomplete="email" required [value]="email()" (input)="email.set($any($event.target).value)"></label>
          <label>Password <input type="password" autocomplete="current-password" required [value]="password()" (input)="password.set($any($event.target).value)"></label>
          <p class="muted small">At least 6 characters with a digit, lower- and upper-case letter and a symbol.</p>
          <div class="actions">
            <button class="btn primary" type="submit" (click)="mode = 'login'">Sign in</button>
            <button class="btn ghost" type="submit" (click)="mode = 'register'">Create account</button>
          </div>
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        </form>
      </section>
    }
    <section class="panel">
      <h2>Leaderboard</h2>
      <p class="muted small">Ranked by the sum of best boss scores. Bragging rights only: mastery is measured by recall.</p>
      @if (board(); as rows) {
        <ol class="board">@for (r of rows; track r.name) { <li><span>{{ r.name }}</span><span>{{ r.bestScore }} pts · {{ r.bosses }} bosses</span></li> } @empty { <li>No boss results yet.</li> }</ol>
      } @else { <p class="muted">{{ boardError() || 'Loading…' }}</p> }
    </section>
  `,
})
export class AccountPage {
  readonly sync = inject(Sync);
  readonly email = signal('');
  readonly password = signal('');
  readonly error = signal('');
  readonly board = signal<LeaderRow[] | null>(null);
  readonly boardError = signal('');
  mode: 'login' | 'register' = 'login';

  constructor() {
    this.sync.leaderboard().then((r) => this.board.set(r), () => this.boardError.set('API offline: start the .NET backend to see the leaderboard.'));
  }

  async submit() {
    this.error.set('');
    try {
      if (this.mode === 'register') await this.sync.register(this.email(), this.password());
      else await this.sync.login(this.email(), this.password());
    } catch (e) {
      const errs = e instanceof HttpErrorResponse ? (e.error?.errors as Record<string, string[]> | undefined) : undefined;
      this.error.set(errs ? Object.values(errs).flat().join(' ') : e instanceof HttpErrorResponse && e.status === 401 ? 'Wrong email or password.' : 'Could not reach the server.');
    }
  }
}
