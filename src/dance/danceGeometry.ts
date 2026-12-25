import type { EyeSide } from '../domain/types';
import { clamp } from '../lib/clamp';

export const DANCE_EYE_CENTER = { x: 200, y: 210 };
export const DANCE_IRIS_RADIUS = 134;
export const DANCE_IRIS_VERTICAL_RADIUS = 158;
export const DANCE_PUPIL_RADIUS = 52;

export type DanceEyeGeometry = {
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

export type DanceClosedArc = {
  arc: string;
  thickCenter: string;
  lashTicks: readonly string[];
};

function n(value: number): string {
  return (Math.round(value * 100) / 100).toString();
}

export function buildDanceEye(
  side: EyeSide,
  openness: number,
  smile: number,
  squint: number,
): DanceEyeGeometry {
  const cx = DANCE_EYE_CENTER.x;
  const cy = DANCE_EYE_CENTER.y;
  const happy = clamp(smile, 0, 1);
  const squintAmount = clamp(squint, 0, 1);
  const open = clamp(openness, 0.04, 1.12);
  const rx = 166 + happy * 8;
  const ry = 168 * (0.05 + 0.95 * Math.min(1, open)) + happy * 8 + Math.max(0, open - 1) * 26;
  const outer = side === 'left' ? -1 : 1;

  const outerX = cx + outer * rx;
  const innerX = cx - outer * rx;
  const outerY = cy + 12 - happy * 0.2 * 30 * open - happy * 10 + squintAmount * 6;
  const innerY = cy + 14 + 0.04 * 18 - happy * 6 + squintAmount * 6;
  const top = cy - ry + squintAmount * 54 - happy * 10;
  const defaultBottom = cy + ry * 0.82 - 0.52 * 38 - squintAmount * 34;
  const flatBottom = cy + 8 - happy * 6 - squintAmount * 18;
  const bottom = defaultBottom + (flatBottom - defaultBottom) * happy;
  const lowerControlY = (bottom - 0.125 * (outerY + innerY)) / 0.75;

  const upperC1x = cx + outer * rx * 0.62;
  const upperC1y = top - 6;
  const upperC2x = cx - outer * rx * 0.62;
  const upperC2y = top - 6;
  const lowerC1x = cx - outer * rx * 0.55;
  const lowerC2x = cx + outer * rx * 0.55;

  const upper = `M ${n(outerX)} ${n(outerY)} C ${n(upperC1x)} ${n(upperC1y)}, ${n(upperC2x)} ${n(upperC2y)}, ${n(innerX)} ${n(innerY)}`;
  const lower = `C ${n(lowerC1x)} ${n(lowerControlY)}, ${n(lowerC2x)} ${n(lowerControlY)}, ${n(outerX)} ${n(outerY)}`;

  const thick = 10 + Math.min(1, open) * 11 + happy * 2;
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
  const lowerEdgeY = bottom + (1 - happy) * 10;
  const lowerMidY = bottom + (1 - happy) * 20 - happy * 16;
  const lowerLine = `M ${n(lowerStartX)} ${n(lowerEdgeY)} Q ${n(cx)} ${n(lowerMidY)}, ${n(lowerEndX)} ${n(lowerEdgeY)}`;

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

export function buildDanceClosedArc(side: EyeSide, lift = 1): DanceClosedArc {
  const outer = side === 'left' ? -1 : 1;
  const cx = DANCE_EYE_CENTER.x;
  const arch = clamp(lift, 0.4, 1.2);
  const baseY = 236 - arch * 8;
  const halfWidth = 152;
  const outerX = cx + outer * halfWidth;
  const innerX = cx - outer * halfWidth;
  const rise = 84 * arch;
  const apexY = baseY - rise;
  const controlY = baseY - rise * 2;

  const arc = `M ${n(outerX)} ${n(baseY)} Q ${n(cx)} ${n(controlY)} ${n(innerX)} ${n(baseY)}`;

  const t = 0.24;
  const cStartX = outerX + (innerX - outerX) * t;
  const cEndX = outerX + (innerX - outerX) * (1 - t);
  const cEndY = (1 - t) ** 2 * baseY + 2 * (1 - t) * t * controlY + t ** 2 * baseY;
  const cControlY = 2 * apexY - cEndY;
  const thickCenter = `M ${n(cStartX)} ${n(cEndY)} Q ${n(cx)} ${n(cControlY)} ${n(cEndX)} ${n(cEndY)}`;

  const ox = outerX;
  const oy = baseY - 2;
  const lashTicks = [
    `M ${n(ox - outer * 4)} ${n(oy - 2)} Q ${n(ox + outer * 10)} ${n(oy - 8)} ${n(ox + outer * 18)} ${n(oy - 20)}`,
    `M ${n(ox + outer * 6)} ${n(oy + 2)} Q ${n(ox + outer * 18)} ${n(oy - 2)} ${n(ox + outer * 24)} ${n(oy - 12)}`,
  ];

  return { arc, thickCenter, lashTicks };
}
