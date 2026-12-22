import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AnyaFace } from './AnyaFace';
import { Eye } from './Eye';
import { shapeFor } from './expressions';

function happyShape(closedArc: number, sparkle = 1) {
  return { ...shapeFor('happy', 'left'), closedArc, sparkle, smileLift: 1 };
}

describe('happy eye rendering', () => {
  it('renders closed happy arcs with rounded caps, a thicker middle, and two outer lash ticks', () => {
    const html = renderToStaticMarkup(
      <Eye side="left" shape={happyShape(1, 0.35)} gaze={{ x: 0, y: 0 }} />,
    );
    expect(html).toContain('eye-left-open');
    expect(html).toContain('stroke-linecap="round"');
    expect(html).toContain('stroke-width="11"');
    expect(html).toContain('stroke-width="16"');
    expect(html.match(/stroke-width="5\.5"/g)).toHaveLength(2);
    expect(html).toContain('<g opacity="0"');
    expect(html).toContain('<g opacity="1"');
  });

  it('renders open happy dome eyes with oversized circular catchlights and a sharp 4-point star', () => {
    const html = renderToStaticMarkup(
      <Eye side="right" shape={happyShape(0, 1)} gaze={{ x: 0, y: 0 }} />,
    );
    expect(html).toContain('<g opacity="1">');
    expect(html).toContain('rx="36"');
    expect(html).toContain('ry="35"');
    expect(html.match(/Q [\d.-]+ [\d.-]+ [\d.-]+ [\d.-]+/g)?.length).toBeGreaterThan(0);
    const widths = [...html.matchAll(/stroke-width="([\d.]+)"/g)].map((match) => Number(match[1]));
    expect(Math.max(...widths)).toBeGreaterThanOrEqual(13);
  });

  it('renders the open happy mouth and reactive blush on the face SVG', () => {
    const html = renderToStaticMarkup(
      <AnyaFace expression="happy" gaze={{ x: 0, y: 0 }} speaking={false} estop={false} activity="idle" />,
    );
    expect(html).toContain('role="img"');
    expect(html).toContain('eye-left-open');
    expect(html).toContain('eye-right-open');
    expect(html).toContain('M 478 416 Q 500 424 522 416');
    expect(html).toContain('#ff9eb2');
    expect(html).not.toContain('<button');
  });
});
