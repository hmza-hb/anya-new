import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { SongPicker } from './SongPicker';
import { songSummaries } from './songs/registry';

describe('SongPicker', () => {
  it('lists the three songs and no other UI while idle', () => {
    const html = renderToStaticMarkup(
      <SongPicker
        songs={songSummaries()}
        activeSongId={null}
        onUnlock={vi.fn()}
        onSelect={vi.fn()}
        onStop={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(html).toContain('Try Everything');
    expect(html).toContain('Bumblebee');
    expect(html).toContain('Anya Waku');
    expect(html).not.toContain('Stop song');
  });

  it('offers a stop control while a song is playing', () => {
    const html = renderToStaticMarkup(
      <SongPicker
        songs={songSummaries()}
        activeSongId="try-again"
        onUnlock={vi.fn()}
        onSelect={vi.fn()}
        onStop={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(html).toContain('Stop song');
  });
});
