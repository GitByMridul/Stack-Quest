import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Daisy, the owl archivist who guides the story. The content is the line spoken. */
@Component({
  selector: 'sq-mentor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mentor">
      <svg class="owl" viewBox="0 0 64 64" aria-hidden="true">
        <ellipse cx="32" cy="38" rx="22" ry="22" fill="#8b6fd8" />
        <path d="M12 20 L20 30 L14 32 Z M52 20 L44 30 L50 32 Z" fill="#6a4fc0" />
        <ellipse cx="32" cy="44" rx="13" ry="12" fill="#e9defc" />
        <circle cx="23" cy="32" r="8" fill="#fff" /><circle cx="41" cy="32" r="8" fill="#fff" />
        <circle class="pupil" cx="23" cy="33" r="4" fill="#221c4a" /><circle class="pupil" cx="41" cy="33" r="4" fill="#221c4a" />
        <path d="M29 38 L35 38 L32 43 Z" fill="#f0b72f" />
        <path d="M20 16 Q32 6 44 16 L40 20 Q32 14 24 20 Z" fill="#f0b72f" />
      </svg>
      <p class="bubble"><strong>Daisy</strong><span><ng-content /></span></p>
    </div>
  `,
})
export class Mentor {}
