import { Injectable, effect, signal } from '@angular/core';

const read = (k: string, d: boolean) => { const v = localStorage.getItem(k); return v === null ? d : v === '1'; };

/** Player settings, persisted in localStorage. */
@Injectable({ providedIn: 'root' })
export class Settings {
  /** false = "2D mode": same encounters, no WebGL (low-end devices, screen readers). */
  readonly mode3d = signal(read('sq-3d', true) && !!window.WebGLRenderingContext);
  readonly reducedMotion = signal(read('sq-rm', matchMedia('(prefers-reduced-motion: reduce)').matches));

  constructor() {
    effect(() => localStorage.setItem('sq-3d', this.mode3d() ? '1' : '0'));
    effect(() => localStorage.setItem('sq-rm', this.reducedMotion() ? '1' : '0'));
  }
}
