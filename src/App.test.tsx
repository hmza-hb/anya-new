import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('renders only Anya face SVG without chat or decorative UI', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('role="img"');
    expect(html).toContain('eye-left-open');
    expect(html).toContain('eye-right-open');
    expect(html).not.toContain('<button');
    expect(html).not.toContain('<input');
    expect(html).not.toContain('<p>');
    expect(html).not.toContain('<p ');
    expect(html).not.toContain('<span');
  });
});
