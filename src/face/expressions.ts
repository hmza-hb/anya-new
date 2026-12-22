import type { Expression } from '../domain/types';

export type EyeShape = {
  openness: number;
  outerLift: number;
  upperDroop: number;
  lowerRaise: number;
  innerDrop: number;
  pupil: number;
};

export type ExpressionPose = EyeShape & {
  asymmetry: { left: number; right: number };
};

export const EXPRESSION_POSES: Record<Expression, ExpressionPose> = {
  neutral: {
    openness: 0.96,
    outerLift: 0.18,
    upperDroop: 0.02,
    lowerRaise: 0.08,
    innerDrop: 0.06,
    pupil: 1,
    asymmetry: { left: 0, right: 0 },
  },
  happy: {
    openness: 0.78,
    outerLift: 0.64,
    upperDroop: 0.1,
    lowerRaise: 0.54,
    innerDrop: -0.02,
    pupil: 0.95,
    asymmetry: { left: 0, right: 0 },
  },
  sad: {
    openness: 0.76,
    outerLift: -0.86,
    upperDroop: 0.4,
    lowerRaise: 0.02,
    innerDrop: 0.34,
    pupil: 1.1,
    asymmetry: { left: 0, right: 0 },
  },
  surprised: {
    openness: 1,
    outerLift: 0.05,
    upperDroop: 0,
    lowerRaise: 0,
    innerDrop: 0,
    pupil: 0.72,
    asymmetry: { left: 0, right: 0 },
  },
  sleepy: {
    openness: 0.38,
    outerLift: -0.16,
    upperDroop: 0.56,
    lowerRaise: 0.4,
    innerDrop: 0.12,
    pupil: 1.05,
    asymmetry: { left: 0, right: 0 },
  },
  curious: {
    openness: 1,
    outerLift: 0.42,
    upperDroop: 0,
    lowerRaise: 0.06,
    innerDrop: -0.06,
    pupil: 1.14,
    asymmetry: { left: 0.05, right: -0.02 },
  },
};

export function shapeFor(expression: Expression, eye: 'left' | 'right'): EyeShape {
  const pose = EXPRESSION_POSES[expression];
  const delta = pose.asymmetry[eye];
  return {
    openness: pose.openness + delta,
    outerLift: pose.outerLift,
    upperDroop: pose.upperDroop,
    lowerRaise: pose.lowerRaise,
    innerDrop: pose.innerDrop,
    pupil: pose.pupil,
  };
}

export function cloneShape(shape: EyeShape): EyeShape {
  return { ...shape };
}
