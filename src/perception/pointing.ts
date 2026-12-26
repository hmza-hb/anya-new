import type { PointingHand } from './types';

export type Landmark = { x: number; y: number };

function dist(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function extended(wrist: Landmark, mcp: Landmark, pip: Landmark, tip: Landmark): boolean {
  return dist(tip, wrist) > dist(pip, wrist) * 1.12 && dist(tip, mcp) > dist(pip, mcp) * 1.1;
}

/**
 * Detects an extended index finger ("pointing at Anya") or a raised open palm
 * from 21 MediaPipe hand landmarks. Coordinates are normalized [0, 1].
 * `mirrorX` flips x for a selfie camera so gaze matches the viewer's screen.
 */
export function pointingHandFromLandmarks(
  landmarks: readonly Landmark[],
  mirrorX = true,
): PointingHand | null {
  if (landmarks.length < 21) return null;
  const wrist = landmarks[0];
  const thumbMcp = landmarks[2];
  const indexMcp = landmarks[5];
  const indexPip = landmarks[6];
  const indexTip = landmarks[8];
  const middleMcp = landmarks[9];
  const middlePip = landmarks[10];
  const middleTip = landmarks[12];
  const ringMcp = landmarks[13];
  const ringPip = landmarks[14];
  const ringTip = landmarks[16];
  const pinkyMcp = landmarks[17];
  const pinkyPip = landmarks[18];
  const pinkyTip = landmarks[20];
  if (
    !wrist || !thumbMcp || !indexMcp || !indexPip || !indexTip ||
    !middleMcp || !middlePip || !middleTip ||
    !ringMcp || !ringPip || !ringTip ||
    !pinkyMcp || !pinkyPip || !pinkyTip
  ) {
    return null;
  }

  const indexOut = extended(wrist, indexMcp, indexPip, indexTip);
  const middleOut = extended(wrist, middleMcp, middlePip, middleTip);
  const ringOut = extended(wrist, ringMcp, ringPip, ringTip);
  const pinkyOut = extended(wrist, pinkyMcp, pinkyPip, pinkyTip);

  const flip = mirrorX ? -1 : 1;
  const mirror = (x: number) => (mirrorX ? 1 - x : x);

  if (indexOut && !middleOut && !ringOut && !pinkyOut) {
    const dx = (indexTip.x - indexMcp.x) * flip;
    const dy = indexTip.y - indexMcp.y;
    const len = Math.hypot(dx, dy) || 1;
    return {
      x: mirror(indexTip.x),
      y: indexTip.y,
      dirX: dx / len,
      dirY: dy / len,
      confidence: 1,
    };
  }

  if (indexOut && middleOut && ringOut && pinkyOut) {
    const x = (wrist.x + indexMcp.x + middleMcp.x + ringMcp.x + pinkyMcp.x) / 5;
    const y = (wrist.y + indexMcp.y + middleMcp.y + ringMcp.y + pinkyMcp.y) / 5;
    return { x: mirror(x), y, dirX: 0, dirY: 0, confidence: 0.85 };
  }

  return null;
}
