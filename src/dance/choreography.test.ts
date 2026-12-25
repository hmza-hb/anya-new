import { describe, expect, it } from 'vitest';
import { bounceCurve, buildBeatActions, evaluateDance, sectionAt, smoothstep } from './choreography';
import { getSong, songSummaries } from './songs/registry';

const song = getSong('try-again')!;

describe('dance song registry', () => {
  it('lists the three songs in public/songs', () => {
    expect(songSummaries().map((entry) => entry.title)).toEqual([
      'Try Everything',
      'Bumblebee',
      'Anya Waku',
    ]);
  });

  it('anchors every beat action to a real onset from the audio', () => {
    const actions = buildBeatActions(song);
    expect(actions.length).toBe(song.onsets.length);
    expect(actions.map((action) => action.atMs)).toEqual(song.onsets.map(([t]) => t * 1000));
  });
});

describe('smooth motion curves', () => {
  it('starts and ends with zero slope', () => {
    expect(smoothstep(0)).toBe(0);
    expect(smoothstep(1)).toBe(1);
    expect(bounceCurve(0)).toBe(0);
    expect(bounceCurve(1)).toBeCloseTo(0, 6);
    expect((bounceCurve(0.001) - bounceCurve(0)) / 0.001).toBeLessThan(0.1);
    expect((bounceCurve(1) - bounceCurve(0.999)) / 0.001).toBeLessThan(0.1);
  });
});

describe('Try Everything choreography', () => {
  it('opens from closed eyes into a wide happy expression', () => {
    const start = evaluateDance(song, 0);
    expect(start.eyes.closedArc).toBeGreaterThan(0.8);
    expect(start.eyes.openness).toBeLessThan(0.2);

    const awake = evaluateDance(song, 1150);
    expect(awake.eyes.closedArc).toBeLessThan(0.2);
    expect(awake.eyes.openness).toBeGreaterThan(0.9);
    expect(awake.mouth.smile).toBeGreaterThan(0.4);
  });

  it('bops on the five detected Oh vocals between 7s and 15s', () => {
    const ohOnsets = song.onsets
      .map(([t]) => t * 1000)
      .filter((t) => t >= 7000 && t < 15000);
    expect(ohOnsets.length).toBeGreaterThanOrEqual(5);
    for (const atMs of ohOnsets) {
      const frame = evaluateDance(song, atMs + 120);
      expect(frame.head.translateY).toBeGreaterThan(0);
      expect(frame.head.pitch).toBeLessThan(0);
    }
  });

  it('moves smoothly between consecutive frames without mechanical snaps', () => {
    let previous = evaluateDance(song, 0);
    for (let t = 10; t <= song.durationMs; t += 10) {
      const next = evaluateDance(song, t);
      expect(Math.abs(next.head.translateY - previous.head.translateY)).toBeLessThan(6);
      expect(Math.abs(next.head.rotate - previous.head.rotate)).toBeLessThan(4);
      expect(Math.abs(next.eyes.closedArc - previous.eyes.closedArc)).toBeLessThan(0.5);
      previous = next;
    }
  });

  it('keeps every head parameter inside validated physical limits', () => {
    for (let t = 0; t <= song.durationMs; t += 250) {
      const { head } = evaluateDance(song, t, 1);
      expect(Math.abs(head.yaw)).toBeLessThanOrEqual(18);
      expect(head.pitch).toBeGreaterThanOrEqual(-18);
      expect(head.pitch).toBeLessThanOrEqual(20);
      expect(Math.abs(head.translateY)).toBeLessThanOrEqual(28);
    }
  });

  it('varies expression and head motion across sections', () => {
    expect(sectionAt(song, 1000).mood).toBe('intro');
    expect(sectionAt(song, 20_000).mood).toBe('verse');
    expect(sectionAt(song, 40_000).mood).toBe('prechorus');
    expect(sectionAt(song, 60_000).mood).toBe('chorus');
    expect(sectionAt(song, 88_000).mood).toBe('break');

    const frames = [4_860, 16_640, 37_420, 54_640, 83_080, 96_400].map((t) => evaluateDance(song, t));
    const signatures = new Set(
      frames.map((f) =>
        [
          f.head.translateY.toFixed(1),
          f.head.rotate.toFixed(1),
          f.eyes.openness.toFixed(2),
          f.mouth.open.toFixed(2),
        ].join(':'),
      ),
    );
    expect(signatures.size).toBe(frames.length);
  });

  it('finishes with an upward lift and wide excited eyes', () => {
    const finish = evaluateDance(song, song.durationMs - 100);
    expect(finish.head.translateY).toBeLessThan(-5);
    expect(finish.eyes.openness).toBeGreaterThan(0.95);
    expect(finish.eyes.closedArc).toBe(0);
    expect(finish.mouth.open).toBeGreaterThan(0.8);
  });
});
