import { describe, expect, it } from 'vitest';
import { PRIORITY, ResourceArbiter } from './priorities';

describe('ResourceArbiter', () => {
  it('prevents lower-priority claims from displacing higher ones', () => {
    const arbiter = new ResourceArbiter();
    expect(arbiter.acquire('audio', 'performance', PRIORITY.performance)).toEqual({ ok: true });
    expect(arbiter.acquire('audio', 'behaviour', PRIORITY.idle)).toEqual({ ok: false, reason: 'busy' });
    expect(arbiter.holder('audio')).toBe('performance');
  });

  it('displaces lower-priority owners on higher-priority claims', () => {
    const arbiter = new ResourceArbiter();
    arbiter.acquire('audio', 'behaviour', PRIORITY.idle);
    expect(arbiter.acquire('audio', 'conversation', PRIORITY.conversation)).toEqual({
      ok: true,
      displaced: 'behaviour',
    });
    expect(arbiter.holder('audio')).toBe('conversation');
  });

  it('locks out everything except estop and unlocks cleanly', () => {
    const arbiter = new ResourceArbiter();
    arbiter.lockout();
    expect(arbiter.acquire('motion', 'manual', PRIORITY.manual)).toEqual({ ok: false, reason: 'locked' });
    expect(arbiter.acquire('motion', 'estop', PRIORITY.estop).ok).toBe(true);
    expect(arbiter.isLocked).toBe(true);
    arbiter.unlock();
    expect(arbiter.isLocked).toBe(false);
    expect(arbiter.holder('motion')).toBeNull();
  });
});
