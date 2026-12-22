import { isExpression } from '../domain/types';
import type { Action } from './types';

function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

export function parseToolCall(name: string, rawArguments: string): Action | null {
  let parsed: unknown;
  try {
    parsed = rawArguments.trim() ? JSON.parse(rawArguments) : {};
  } catch {
    return null;
  }
  const args = record(parsed) ?? {};
  switch (name) {
    case 'set_expression': {
      const expression = args.expression;
      return isExpression(expression) ? { type: 'expression', expression } : null;
    }
    case 'look': {
      const x = num(args.x);
      const y = num(args.y);
      if (x === null || y === null) return null;
      return { type: 'look', gaze: { x, y } };
    }
    case 'move_neck': {
      const yaw = num(args.yaw);
      const pitch = num(args.pitch);
      if (yaw === null || pitch === null) return null;
      const ms = num(args.ms);
      return ms === null ? { type: 'neck', yaw, pitch } : { type: 'neck', yaw, pitch, ms };
    }
    case 'move_robot': {
      const linear = num(args.linear);
      const angular = num(args.angular);
      if (linear === null || angular === null) return null;
      const ms = num(args.ms);
      return ms === null
        ? { type: 'move', linear, angular }
        : { type: 'move', linear, angular, ms };
    }
    case 'play_sound': {
      const id = text(args.id);
      return id ? { type: 'sound', id } : null;
    }
    case 'play_music': {
      const id = text(args.id);
      return id ? { type: 'music', id } : null;
    }
    case 'dance': {
      const id = text(args.id);
      return id ? { type: 'dance', id } : null;
    }
    case 'remember': {
      const content = text(args.content);
      return content ? { type: 'remember', content } : null;
    }
    case 'stop':
      return { type: 'stop' };
    case 'emergency_stop':
      return { type: 'estop' };
    case 'set_manual':
      return typeof args.enabled === 'boolean' ? { type: 'manual', enabled: args.enabled } : null;
    default:
      return null;
  }
}
