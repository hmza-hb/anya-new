import type { Expression } from '../domain/types';

export type EyeShape = {
  openness: number;
  outerLift: number;
  upperDroop: number;
  lowerRaise: number;
  innerDrop: number;
  pupil: number;
  smileLift: number;
  sparkle: number;
  closedArc: number;
};

export type ExpressionPose = EyeShape & {
  asymmetry: { left: number; right: number };
};

export const EXPRESSION_POSES: Record<Expression, ExpressionPose> = {
  neutral: {
    openness: 0.98,
    outerLift: 0,
    upperDroop: 0,
    lowerRaise: 0,
    innerDrop: 0,
    pupil: 1,
    smileLift: 0,
    sparkle: 0,
    closedArc: 0,
    asymmetry: { left: 0, right: 0 },
  },
  happy: {
    openness: 0.92,
    outerLift: 0.2,
    upperDroop: 0,
    lowerRaise: 0.52,
    innerDrop: -0.04,
    pupil: 0.96,
    smileLift: 1,
    sparkle: 1,
    closedArc: 0,
    asymmetry: { left: 0, right: 0 },
  },
  sad: {
    openness: 0.78,
    outerLift: -0.45,
    upperDroop: 0.32,
    lowerRaise: 0,
    innerDrop: 0.3,
    pupil: 1.08,
    smileLift: 0,
    sparkle: 0,
    closedArc: 0,
    asymmetry: { left: 0, right: 0 },
  },
  surprised: {
    openness: 1,
    outerLift: 0.12,
    upperDroop: 0,
    lowerRaise: 0,
    innerDrop: 0,
    pupil: 0.72,
    smileLift: 0,
    sparkle: 0,
    closedArc: 0,
    asymmetry: { left: 0, right: 0 },
  },
  sleepy: {
    openness: 0.36,
    outerLift: -0.1,
    upperDroop: 0.5,
    lowerRaise: 0.3,
    innerDrop: 0.1,
    pupil: 1.05,
    smileLift: 0,
    sparkle: 0,
    closedArc: 0,
    asymmetry: { left: 0, right: 0 },
  },
  curious: {
    openness: 1,
    outerLift: 0.08,
    upperDroop: 0,
    lowerRaise: 0.04,
    innerDrop: -0.06,
    pupil: 1.12,
    smileLift: 0,
    sparkle: 0,
    closedArc: 0,
    asymmetry: { left: 0.04, right: -0.02 },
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
    smileLift: pose.smileLift,
    sparkle: pose.sparkle,
    closedArc: pose.closedArc,
  };
}

export function cloneShape(shape: EyeShape): EyeShape {
  return { ...shape };
}
