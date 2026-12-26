import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { evaluateDance } from './choreography';
import { DanceFace } from './DanceFace';
import { TRY_EVERYTHING } from './songs/tryEverything';

describe('DanceFace', () => {
  it('renders clean SVG geometry across the whole song', () => {
    for (let t = 0; t <= TRY_EVERYTHING.durationMs; t += 1000) {
      const html = renderToStaticMarkup(<DanceFace frame={evaluateDance(TRY_EVERYTHING, t)} />);
      expect(html).toContain('role="img"');
      expect(html).not.toContain('NaN');
      expect(html).not.toContain('undefined');
      expect(html).toContain('dance-eye-left-open');
      expect(html).toContain('dance-eye-right-open');
    }
  });

  it('shows the closed happy arcs at the opening and the enlarged singing mouth', () => {
    const html = renderToStaticMarkup(<DanceFace frame={evaluateDance(TRY_EVERYTHING, 0)} />);
    expect(html).toContain('stroke-width="16"');
    expect(html).toContain('M 473 414 Q 500 424 527 414');
  });
});
