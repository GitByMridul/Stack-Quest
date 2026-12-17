import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CODEX } from '../content/islands';

/** Every Codex page in one place. Pages are reachable by #id from encounter feedback. */
@Component({
  selector: 'sq-library',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>The Library</h1>
    <p class="lede">Every Codex scroll you have unlocked, with links to the official docs.</p>
    <nav class="toc" aria-label="Codex pages">
      @for (c of codex; track c.id) { <a [href]="'library#' + c.id">{{ c.title }}</a> }
    </nav>
    @for (c of codex; track c.id) {
      <article class="panel codex" [id]="c.id">
        <h2>{{ c.title }}</h2>
        @for (p of c.body.split('\\n\\n'); track $index) { <p>{{ p }}</p> }
        @if (c.code) { <pre><code>{{ c.code }}</code></pre> }
        <p class="src"><a [href]="c.source" target="_blank" rel="noopener">Official docs ↗</a></p>
      </article>
    }
  `,
})
export class LibraryPage {
  readonly codex = CODEX;
}
