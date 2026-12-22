import { animate } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { Expression, Gaze } from '../domain/types';
import { cloneShape, shapeFor, type EyeShape } from './expressions';
import type { EmotionFrame } from './library/types';
import { sampleEmotion } from './useEmotionAnimation';

export type FaceMotionInput = {
  expression: Expression;
  gaze: Gaze;
  speaking: boolean;
  estop: boolean;
};

export type EyePose = {
  shape: EyeShape;
  gaze: Gaze;
};

export type FacePose = {
  left: EyePose;
  right: EyePose;
  emotion: EmotionFrame;
};

type Blink = {
  start: number;
  closeMs: number;
  holdMs: number;
  openMs: number;
  eye: 'both' | 'left' | 'right';
  chain: boolean;
};

const REST_GAZE: Gaze = { x: 0, y: 0 };

function smooth(value: number): number {
  return value * value * (3 - 2 * value);
}

function withFrame(shape: EyeShape, frame: EmotionFrame): EyeShape {
  return {
    ...shape,
    closedArc: frame.closedArc,
    smileLift: frame.smileLift,
    sparkle: frame.sparkle,
  };
}

function blinkAmount(now: number, blink: Blink | null, eye: 'left' | 'right'): number {
  if (!blink || (blink.eye !== 'both' && blink.eye !== eye)) return 0;
  const elapsed = now - blink.start;
  const { closeMs, holdMs, openMs } = blink;
  let amount = 0;
  if (elapsed < 0) return 0;
  if (elapsed < closeMs) amount = elapsed / closeMs;
  else if (elapsed < closeMs + holdMs) amount = 1;
  else if (elapsed < closeMs + holdMs + openMs) {
    amount = 1 - (elapsed - closeMs - holdMs) / openMs;
  }
  return smooth(Math.min(1, Math.max(0, amount)));
}

function blinkLength(blink: Blink): number {
  return blink.closeMs + blink.holdMs + blink.openMs;
}

export function useFaceMotion(input: FaceMotionInput): FacePose {
  const expression = input.estop ? 'sleepy' : input.expression;
  const targetGaze = input.estop ? { x: 0, y: 0.35 } : input.gaze;
  const reduced = useRef(false);
  const initialFrame = sampleEmotion(expression, 0, false);
  const leftShape = useRef<EyeShape>(withFrame(cloneShape(shapeFor(expression, 'left')), initialFrame));
  const rightShape = useRef<EyeShape>(withFrame(cloneShape(shapeFor(expression, 'right')), initialFrame));
  const gaze = useRef<Gaze>({ ...targetGaze });
  const intro = useRef(0);
  const blink = useRef<Blink | null>(null);
  const nextBlinkAt = useRef(0);
  const expressionSince = useRef(0);
  const [pose, setPose] = useState<FacePose>(() => ({
    left: { shape: leftShape.current, gaze: { ...REST_GAZE } },
    right: { shape: rightShape.current, gaze: { ...REST_GAZE } },
    emotion: initialFrame,
  }));

  useEffect(() => {
    reduced.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    expressionSince.current = performance.now();
    intro.current = 0;
    const introAnim = animate(0, 1, {
      duration: reduced.current ? 0.25 : 0.85,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (value) => {
        intro.current = value;
      },
    });
    return () => introAnim.stop();
  }, []);

  useEffect(() => {
    expressionSince.current = performance.now();
    const duration = reduced.current ? 0.16 : 0.48;
    const leftTarget = shapeFor(expression, 'left');
    const rightTarget = shapeFor(expression, 'right');
    const leftAnim = animate(leftShape.current, leftTarget, {
      duration,
      ease: [0.22, 1, 0.36, 1],
    });
    const rightAnim = animate(rightShape.current, rightTarget, {
      duration,
      ease: [0.22, 1, 0.36, 1],
    });
    return () => {
      leftAnim.stop();
      rightAnim.stop();
    };
  }, [expression]);

  useEffect(() => {
    const gazeAnim = animate(gaze.current, targetGaze, {
      type: 'spring',
      stiffness: reduced.current ? 260 : 90,
      damping: 16,
      mass: 0.7,
    });
    return () => gazeAnim.stop();
  }, [targetGaze.x, targetGaze.y]);

  useEffect(() => {
    let frame = 0;
    const tick = (now: number) => {
      const emotion = sampleEmotion(
        expression,
        now - expressionSince.current,
        reduced.current || input.estop,
      );
      const sleepy = expression === 'sleepy' || input.estop;
      if (!blink.current && emotion.closedArc < 0.75 && now >= nextBlinkAt.current && intro.current > 0.75) {
        const double = !sleepy && Math.random() < 0.14;
        blink.current = {
          start: now,
          closeMs: sleepy ? 160 : 90,
          holdMs: sleepy ? 90 : 36,
          openMs: sleepy ? 220 : 150,
          eye: 'both',
          chain: double,
        };
      }
      if (blink.current && now > blink.current.start + blinkLength(blink.current) + 20) {
        const chain = blink.current.chain;
        blink.current = chain
          ? {
              start: now + 70,
              closeMs: 80,
              holdMs: 24,
              openMs: 130,
              eye: 'both',
              chain: false,
            }
          : null;
        if (!chain) {
          const gap = sleepy ? 4200 + Math.random() * 5000 : 2400 + Math.random() * 3800;
          nextBlinkAt.current = now + gap;
        }
      }

      const leftBlink = blinkAmount(now, blink.current, 'left');
      const rightBlink = blinkAmount(now, blink.current, 'right');
      const speak = input.speaking ? Math.sin(now / 85) * 0.028 : 0;
      const drift = reduced.current ? 0 : 1;
      const time = now / 1000;
      const microX = Math.sin(time * 0.85) * 0.018 * drift;
      const microY = Math.cos(time * 0.63) * 0.014 * drift;

      const project = (shape: EyeShape, amount: number, phase: number): EyePose => {
        const openness = Math.max(
          0.03,
          (shape.openness * intro.current * (1 - amount) - speak) *
            (input.estop ? 0.45 : 1),
        );
        return {
          shape: withFrame(
            {
              ...shape,
              openness,
              upperDroop: shape.upperDroop + Math.max(0, gaze.current.y) * 0.08,
            },
            emotion,
          ),
          gaze: {
            x: gaze.current.x + microX + Math.sin(time * 1.3 + phase) * 0.01 * drift,
            y: gaze.current.y + microY,
          },
        };
      };

      setPose({
        left: project(leftShape.current, leftBlink, 0.4),
        right: project(rightShape.current, rightBlink, 1.7),
        emotion,
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [expression, input.estop, input.speaking]);

  return pose;
}
