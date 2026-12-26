import { describe, expect, it } from 'vitest';
import { frameCommand, parseInbound } from './protocol';

describe('ESP32 protocol', () => {
  it('frames neck, drive, and estop commands', () => {
    expect(frameCommand({ type: 'neck', yaw: 12, pitch: -4, ms: 500 }, 1)).toEqual({
      v: 1,
      id: 1,
      type: 'neck',
      yaw: 12,
      pitch: -4,
      ms: 500,
    });
    expect(frameCommand({ type: 'drive', linear: 0.2, angular: -0.3, ms: 300 }, 2).type).toBe('drive');
    expect(frameCommand({ type: 'estop' }, 3)).toEqual({ v: 1, id: 3, type: 'estop' });
  });

  it('parses valid inbound messages and ignores invalid ones', () => {
    expect(parseInbound('{"type":"touch"}')).toEqual({ type: 'touch' });
    expect(parseInbound('{"type":"manual","enabled":true}')).toEqual({ type: 'manual', enabled: true });
    expect(parseInbound('{"type":"pong"}')).toEqual({ type: 'pong' });
    expect(parseInbound('{"type":"manual"}')).toBeNull();
    expect(parseInbound('not json')).toBeNull();
    expect(parseInbound('x'.repeat(5000))).toBeNull();
  });

  it('validates optional proximity and sighting sensor messages', () => {
    expect(parseInbound('{"type":"proximity","distanceCm":65}')).toEqual({
      type: 'proximity',
      distanceCm: 65,
    });
    expect(parseInbound('{"type":"sighting","x":-0.4,"y":0.2,"distanceCm":90}')).toEqual({
      type: 'sighting',
      x: -0.4,
      y: 0.2,
      distanceCm: 90,
    });
    expect(parseInbound('{"type":"proximity","distanceCm":-5}')).toBeNull();
    expect(parseInbound('{"type":"sighting","x":2,"y":0}')).toBeNull();
    expect(parseInbound('{"type":"sighting","x":"0.2","y":0}')).toBeNull();
  });
});
