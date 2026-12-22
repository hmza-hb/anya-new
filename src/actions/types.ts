import type { Expression, Gaze } from '../domain/types';

export type ActionSource =
  | 'ai'
  | 'behaviour'
  | 'manual'
  | 'scheduled'
  | 'conversation'
  | 'estop';

export type Action =
  | { type: 'expression'; expression: Expression }
  | { type: 'look'; gaze: Gaze }
  | { type: 'neck'; yaw: number; pitch: number; ms?: number }
  | { type: 'move'; linear: number; angular: number; ms?: number }
  | { type: 'sound'; id: string }
  | { type: 'music'; id: string }
  | { type: 'dance'; id: string }
  | { type: 'remember'; content: string }
  | { type: 'stop' }
  | { type: 'estop' }
  | { type: 'manual'; enabled: boolean };

export type PhysicalCommand =
  | { type: 'neck'; yaw: number; pitch: number; ms: number }
  | { type: 'drive'; linear: number; angular: number; ms: number }
  | { type: 'estop' };

export type Validated =
  | { ok: true; action: Action; physical?: PhysicalCommand }
  | { ok: false; reason: string };
