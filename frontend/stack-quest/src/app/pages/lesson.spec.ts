import { describe, expect, it } from 'vitest';
import { highlight } from './lesson';

describe('highlight', () => {
  it('marks code-like tokens and lesson keywords, keeps all text', () => {
    const text = 'Use @Component with inject() and toSignal; narrowing helps, plain words do not.';
    const segs = highlight(text, new Set(['narrowing']));
    expect(segs.map((s) => s.text).join('')).toBe(text);
    expect(segs.filter((s) => s.key).map((s) => s.text)).toEqual(['@Component', 'inject()', 'toSignal', 'narrowing']);
  });
});
