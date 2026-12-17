import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SaveState, mergeStates, reviveCard } from '../srs/merge';
import { ProgressStore } from '../srs/progress.store';
import { BossGrade } from '../engine/run';

export interface LeaderRow { name: string; bestScore: number; bosses: number }

/**
 * Guest mode keeps everything in IndexedDB. After login, progress is pulled, merged
 * (newest review per card wins) and pushed, so two browsers converge on the same state.
 */
@Injectable({ providedIn: 'root' })
export class Sync {
  private readonly http = inject(HttpClient);
  private readonly store = inject(ProgressStore);
  readonly email = signal<string | null>(localStorage.getItem('sq-email'));
  readonly status = signal('');
  private token = localStorage.getItem('sq-token');

  private get headers() {
    return new HttpHeaders(this.token ? { Authorization: `Bearer ${this.token}` } : {});
  }

  async register(email: string, password: string) {
    await firstValueFrom(this.http.post('/api/register', { email, password }));
    await this.login(email, password);
  }

  async login(email: string, password: string) {
    const r = await firstValueFrom(this.http.post<{ accessToken: string }>('/api/login', { email, password }));
    this.token = r.accessToken;
    localStorage.setItem('sq-token', r.accessToken);
    localStorage.setItem('sq-email', email);
    this.email.set(email);
    await this.pull();
  }

  logout() {
    this.token = null;
    localStorage.removeItem('sq-token');
    localStorage.removeItem('sq-email');
    this.email.set(null);
  }

  /** Download, merge with local, upload the merged result. */
  async pull() {
    if (!this.token) return;
    try {
      const remote = await firstValueFrom(this.http.get<SaveState | null>('/api/progress', { headers: this.headers }));
      const merged = remote
        ? mergeStates(this.store.state(), { ...remote, cards: Object.fromEntries(Object.entries(remote.cards).map(([k, c]) => [k, reviveCard(c)])) })
        : this.store.state();
      this.store.replace(merged);
      await this.push();
    } catch (e) {
      this.fail(e);
    }
  }

  async push() {
    if (!this.token) return;
    try {
      await firstValueFrom(this.http.put('/api/progress', this.store.state(), { headers: this.headers }));
      this.status.set(`Synced ${new Date().toLocaleTimeString()}`);
    } catch (e) {
      this.fail(e);
    }
  }

  async postBoss(island: string, grade: BossGrade, score: number, seconds: number) {
    if (!this.token) return;
    try {
      await firstValueFrom(this.http.post('/api/boss/results', { island, grade, score, seconds }, { headers: this.headers }));
    } catch (e) {
      this.fail(e);
    }
  }

  leaderboard() {
    return firstValueFrom(this.http.get<LeaderRow[]>('/api/leaderboard'));
  }

  private fail(e: unknown) {
    // shortcut: no refresh-token flow; an expired token (1h) just logs out and the local save keeps working
    if (e instanceof HttpErrorResponse && e.status === 401) this.logout();
    this.status.set(e instanceof HttpErrorResponse && e.status === 0 ? 'Offline: progress is saved locally.' : 'Sync failed; progress is saved locally.');
  }
}
