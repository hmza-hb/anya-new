import { isExpression } from '../domain/types';
import { clamp } from '../lib/clamp';
import { getAsset } from '../media/registry';
import { getRoutine } from '../behaviour/routines';
import type { Action, PhysicalCommand, Validated } from './types';

export const LIMITS = {
  neckYaw: 75,
  neckPitchDown: -35,
  neckPitchUp: 40,
  linear: 0.35,
  angular: 1,
  minMs: 120,
  maxNeckMs: 3000,
  maxDriveMs: 1600,
} as const;

function finite(value: number): boolean {
  return Number.isFinite(value);
}

function duration(value: number | undefined, max: number, fallback: number): number | null {
  const ms = value ?? fallback;
  if (!finite(ms) || ms < LIMITS.minMs || ms > max) return null;
  return ms;
}

export function validateAction(action: Action): Validated {
  switch (action.type) {
    case 'expression':
      return isExpression(action.expression)
        ? { ok: true, action }
        : { ok: false, reason: 'unknown_expression' };
    case 'look': {
      if (!finite(action.gaze.x) || !finite(action.gaze.y)) {
        return { ok: false, reason: 'invalid_gaze' };
      }
      if (Math.abs(action.gaze.x) > 1 || Math.abs(action.gaze.y) > 1) {
        return { ok: false, reason: 'gaze_out_of_range' };
      }
      return { ok: true, action };
    }
    case 'neck': {
      if (!finite(action.yaw) || !finite(action.pitch)) {
        return { ok: false, reason: 'invalid_neck' };
      }
      if (Math.abs(action.yaw) > LIMITS.neckYaw) return { ok: false, reason: 'neck_yaw_out_of_range' };
      if (action.pitch < LIMITS.neckPitchDown || action.pitch > LIMITS.neckPitchUp) {
        return { ok: false, reason: 'neck_pitch_out_of_range' };
      }
      const ms = duration(action.ms, LIMITS.maxNeckMs, 480);
      if (ms === null) return { ok: false, reason: 'neck_duration_out_of_range' };
      const physical: PhysicalCommand = {
        type: 'neck',
        yaw: clamp(action.yaw, -LIMITS.neckYaw, LIMITS.neckYaw),
        pitch: clamp(action.pitch, LIMITS.neckPitchDown, LIMITS.neckPitchUp),
        ms,
      };
      return { ok: true, action: { ...action, ms }, physical };
    }
    case 'move': {
      if (!finite(action.linear) || !finite(action.angular)) {
        return { ok: false, reason: 'invalid_move' };
      }
      if (Math.abs(action.linear) > LIMITS.linear) return { ok: false, reason: 'linear_out_of_range' };
      if (Math.abs(action.angular) > LIMITS.angular) {
        return { ok: false, reason: 'angular_out_of_range' };
      }
      const ms = duration(action.ms, LIMITS.maxDriveMs, 350);
      if (ms === null) return { ok: false, reason: 'move_duration_out_of_range' };
      const physical: PhysicalCommand = {
        type: 'drive',
        linear: action.linear,
        angular: action.angular,
        ms,
      };
      return { ok: true, action: { ...action, ms }, physical };
    }
    case 'sound':
    case 'music': {
      const asset = getAsset(action.id);
      if (!asset) return { ok: false, reason: 'unknown_asset' };
      if (action.type === 'music' && asset.category !== 'music' && asset.category !== 'dance') {
        return { ok: false, reason: 'not_music' };
      }
      return { ok: true, action };
    }
    case 'dance':
      return getRoutine(action.id) ? { ok: true, action } : { ok: false, reason: 'unknown_dance' };
    case 'remember': {
      const content = action.content.trim();
      if (!content || content.length > 280) return { ok: false, reason: 'invalid_memory' };
      return { ok: true, action: { type: 'remember', content } };
    }
    case 'stop':
    case 'estop':
      return { ok: true, action };
    case 'manual':
      return typeof action.enabled === 'boolean'
        ? { ok: true, action }
        : { ok: false, reason: 'invalid_manual' };
    default:
      return { ok: false, reason: 'unknown_action' };
  }
}

export function validatePhysicalCommand(command: PhysicalCommand): PhysicalCommand | null {
  if (command.type === 'estop') return command;
  if (!finite(command.ms)) return null;
  if (command.type === 'neck') {
    if (!finite(command.yaw) || !finite(command.pitch)) return null;
    if (Math.abs(command.yaw) > LIMITS.neckYaw) return null;
    if (command.pitch < LIMITS.neckPitchDown || command.pitch > LIMITS.neckPitchUp) return null;
    if (command.ms < LIMITS.minMs || command.ms > LIMITS.maxNeckMs) return null;
    return {
      type: 'neck',
      yaw: command.yaw,
      pitch: command.pitch,
      ms: command.ms,
    };
  }
  if (!finite(command.linear) || !finite(command.angular)) return null;
  if (Math.abs(command.linear) > LIMITS.linear || Math.abs(command.angular) > LIMITS.angular) {
    return null;
  }
  if (command.ms < LIMITS.minMs || command.ms > LIMITS.maxDriveMs) return null;
  return { type: 'drive', linear: command.linear, angular: command.angular, ms: command.ms };
}

export function isPhysical(action: Action): boolean {
  return action.type === 'neck' || action.type === 'move' || action.type === 'estop';
}
