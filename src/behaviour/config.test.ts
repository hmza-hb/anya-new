import { describe, expect, it } from 'vitest';
import { inSleepWindow, minutesOf } from './config';

describe('behaviour schedule helpers', () => {
  it('parses clock strings', () => {
    expect(minutesOf('07:30')).toBe(450);
    expect(minutesOf('23:59')).toBe(1439);
    expect(minutesOf('24:00')).toBeNull();
    expect(minutesOf('bad')).toBeNull();
  });

  it('handles same-day and overnight sleep windows', () => {
    const morning = new Date(2026, 0, 1, 9, 0);
    const night = new Date(2026, 0, 1, 23, 30);
    expect(inSleepWindow(morning, '22:00', '07:00')).toBe(false);
    expect(inSleepWindow(night, '22:00', '07:00')).toBe(true);
    expect(inSleepWindow(morning, '08:00', '20:00')).toBe(true);
    expect(inSleepWindow(morning, null, null)).toBe(false);
  });
});
