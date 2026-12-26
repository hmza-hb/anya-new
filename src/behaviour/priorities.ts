export const PRIORITY = {
  sleep: 5,
  idle: 10,
  scheduled: 20,
  react: 30,
  anticipation: 35,
  performance: 40,
  conversation: 60,
  song: 70,
  manual: 80,
  estop: 100,
} as const;

export type PriorityName = keyof typeof PRIORITY;

type Claim = {
  owner: string;
  priority: number;
};

export class ResourceArbiter {
  private audio: Claim | null = null;
  private motion: Claim | null = null;
  private locked = false;

  acquire(
    kind: 'audio' | 'motion',
    owner: string,
    priority: number,
  ): { ok: true; displaced?: string } | { ok: false; reason: 'locked' | 'busy' } {
    if (this.locked && owner !== 'estop') return { ok: false, reason: 'locked' };
    const current = kind === 'audio' ? this.audio : this.motion;
    if (current && current.owner !== owner && current.priority > priority) {
      return { ok: false, reason: 'busy' };
    }
    const displaced = current && current.owner !== owner ? current.owner : undefined;
    const next = { owner, priority };
    if (kind === 'audio') this.audio = next;
    else this.motion = next;
    return displaced ? { ok: true, displaced } : { ok: true };
  }

  release(kind: 'audio' | 'motion', owner: string): void {
    const current = kind === 'audio' ? this.audio : this.motion;
    if (current?.owner !== owner) return;
    if (kind === 'audio') this.audio = null;
    else this.motion = null;
  }

  holder(kind: 'audio' | 'motion'): string | null {
    return (kind === 'audio' ? this.audio : this.motion)?.owner ?? null;
  }

  lockout(): void {
    this.audio = { owner: 'estop', priority: PRIORITY.estop };
    this.motion = { owner: 'estop', priority: PRIORITY.estop };
    this.locked = true;
  }

  unlock(): void {
    this.locked = false;
    if (this.audio?.owner === 'estop') this.audio = null;
    if (this.motion?.owner === 'estop') this.motion = null;
  }

  get isLocked(): boolean {
    return this.locked;
  }
}
