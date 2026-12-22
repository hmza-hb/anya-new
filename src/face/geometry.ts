import { clamp } from '../lib/clamp';
import type { EyeSide } from '../domain/types';
import type { EyeShape } from './expressions';

export const EYE_CENTER = { x: 200, y: 210 };
export const IRIS_RADIUS = 134;
export const IRIS_VERTICAL_RADIUS = 158;
export const PUPIL_RADIUS = 52;

export type EyeGeometry = {
  opening: string;
  lashBand: string;
  upperLine: string;
  lowerLine: string;
  lashFlick: string;
  spikes: readonly string[];
  outer: { x: number; y: number };
  inner: { x: number; y: number };
  top: number;
  bottom: number;
};

function n(value: number): string {
  return (Math.round(value * 100) / 100).toString();
}

export function buildEye(side: EyeSide, shape: EyeShape): EyeGeometry {
  const cx = EYE_CENTER.x;
  const cy = EYE_CENTER.y;
  const rx = 166;
  const open = clamp(shape.openness, 0.035, 1);
  const ry = 168 * (0.05 + 0.95 * open);
  const outer = side === 'left' ? -1 : 1;

  const outerX = cx + outer * rx;
  const innerX = cx - outer * rx;
  const outerY = cy + 12 - shape.outerLift * 30 * open;
  const innerY = cy + 14 + shape.innerDrop * 18;
  const top = cy - ry + shape.upperDroop * 48 * open;
  const bottom = cy + ry * 0.82 - shape.lowerRaise * 38;
  const lowerControlY = (bottom - 0.125 * (outerY + innerY)) / 0.75;

  const upperC1x = cx + outer * rx * 0.62;
  const upperC1y = top - 6;
  const upperC2x = cx - outer * rx * 0.62;
  const upperC2y = top - 6;
  const lowerC1x = cx - outer * rx * 0.55;
  const lowerC2x = cx + outer * rx * 0.55;

  const upper = `M ${n(outerX)} ${n(outerY)} C ${n(upperC1x)} ${n(upperC1y)}, ${n(upperC2x)} ${n(upperC2y)}, ${n(innerX)} ${n(innerY)}`;
  const lower = `C ${n(lowerC1x)} ${n(lowerControlY)}, ${n(lowerC2x)} ${n(lowerControlY)}, ${n(outerX)} ${n(outerY)}`;

  const thick = 10 + open * 11;
  const lashBand = `${upper} C ${n(upperC2x)} ${n(upperC2y - thick)}, ${n(upperC1x)} ${n(upperC1y - thick)}, ${n(outerX)} ${n(outerY - thick * 0.45)} Z`;

  const flickTipX = outerX + outer * (20 + open * 8);
  const flickTipY = outerY - (20 + open * 16);
  const flickBaseX = outerX - outer * 14;
  const flickBaseY = outerY - thick * 0.7;
  const lashFlick = `M ${n(flickBaseX)} ${n(flickBaseY)} Q ${n(outerX + outer * 6)} ${n(outerY - thick * 0.9)}, ${n(flickTipX)} ${n(flickTipY)} Q ${n(outerX + outer * 4)} ${n(outerY + 3)}, ${n(outerX)} ${n(outerY)} Z`;

  const spikes = [
    `M ${n(cx + outer * rx * 0.68)} ${n(top + 8)} Q ${n(cx + outer * rx * 0.88)} ${n(top - 12)}, ${n(cx + outer * rx * 0.94)} ${n(top - 18)} Q ${n(cx + outer * rx * 0.8)} ${n(top + 2)}, ${n(cx + outer * rx * 0.6)} ${n(top + 14)} Z`,
    `M ${n(cx + outer * rx * 0.42)} ${n(top - 3)} Q ${n(cx + outer * rx * 0.56)} ${n(top - 22)}, ${n(cx + outer * rx * 0.6)} ${n(top - 28)} Q ${n(cx + outer * rx * 0.52)} ${n(top - 8)}, ${n(cx + outer * rx * 0.36)} ${n(top + 4)} Z`,
  ];

  const lowerStartX = cx - outer * rx * 0.6;
  const lowerEndX = cx + outer * rx * 0.6;
  const lowerLine = `M ${n(lowerStartX)} ${n(bottom - 10)} Q ${n(cx)} ${n(bottom + 10)}, ${n(lowerEndX)} ${n(bottom - 10)}`;

  return {
    opening: `${upper} ${lower} Z`,
    lashBand,
    upperLine: upper,
    lowerLine,
    lashFlick,
    spikes,
    outer: { x: outerX, y: outerY },
    inner: { x: innerX, y: innerY },
    top,
    bottom,
  };
}
