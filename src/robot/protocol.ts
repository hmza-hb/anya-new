import type { PhysicalCommand } from '../actions/types';

export type OutboundMessage =
  | {
      v: 1;
      id: number;
      type: 'neck';
      yaw: number;
      pitch: number;
      ms: number;
    }
  | {
      v: 1;
      id: number;
      type: 'drive';
      linear: number;
      angular: number;
      ms: number;
    }
  | { v: 1; id: number; type: 'estop' }
  | { v: 1; id: number; type: 'ping' };

export type InboundMessage =
  | { type: 'estop' }
  | { type: 'clear_estop' }
  | { type: 'manual'; enabled: boolean }
  | { type: 'touch' }
  | { type: 'pong' }
  | { type: 'proximity'; distanceCm: number }
  | { type: 'sighting'; x: number; y: number; distanceCm?: number };

export function frameCommand(command: PhysicalCommand, id: number): OutboundMessage {
  if (command.type === 'estop') return { v: 1, id, type: 'estop' };
  if (command.type === 'neck') {
    return { v: 1, id, type: 'neck', yaw: command.yaw, pitch: command.pitch, ms: command.ms };
  }
  return {
    v: 1,
    id,
    type: 'drive',
    linear: command.linear,
    angular: command.angular,
    ms: command.ms,
  };
}

export function parseInbound(raw: string): InboundMessage | null {
  if (raw.length > 4096) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object') return null;
  const message = value as {
    type?: unknown;
    enabled?: unknown;
    distanceCm?: unknown;
    x?: unknown;
    y?: unknown;
  };
  if (message.type === 'estop' || message.type === 'clear_estop' || message.type === 'touch' || message.type === 'pong') {
    return { type: message.type };
  }
  if (message.type === 'manual' && typeof message.enabled === 'boolean') {
    return { type: 'manual', enabled: message.enabled };
  }
  const distance =
    typeof message.distanceCm === 'number' &&
    Number.isFinite(message.distanceCm) &&
    message.distanceCm >= 0 &&
    message.distanceCm <= 1000
      ? message.distanceCm
      : null;
  if (message.type === 'proximity' && distance !== null) {
    return { type: 'proximity', distanceCm: distance };
  }
  if (
    message.type === 'sighting' &&
    typeof message.x === 'number' &&
    Number.isFinite(message.x) &&
    message.x >= -1 &&
    message.x <= 1 &&
    typeof message.y === 'number' &&
    Number.isFinite(message.y) &&
    message.y >= -1 &&
    message.y <= 1
  ) {
    return {
      type: 'sighting',
      x: message.x,
      y: message.y,
      ...(distance !== null ? { distanceCm: distance } : {}),
    };
  }
  return null;
}
