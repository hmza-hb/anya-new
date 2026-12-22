import { describe, expect, it } from 'vitest';
import { EXPRESSIONS } from '../../domain/types';
import { getAsset } from '../../media/registry';
import { EMOTION_LIBRARY, getEmotion, soundForEmotion } from './registry';
import { sampleEmotion } from '../useEmotionAnimation';

describe('emotion library', () => {
  it('defines every expression with valid local sound assets', () => {
    for (const expression of EXPRESSIONS) {
      const emotion = getEmotion(expression);
      expect(emotion.id).toBe(expression);
      expect(EMOTION_LIBRARY[expression]).toBe(emotion);
      for (const sound of emotion.sounds) {
        expect(getAsset(sound), `unknown sound ${sound}`).toBeDefined();
      }
      expect(getAsset(soundForEmotion(expression, () => 0) ?? '')).toBeDefined();
    }
  });

  it('gives happy an open happy mouth and a closed-to-open animated loop', () => {
    const happy = getEmotion('happy');
    expect(happy.mouth).toBe('open-happy');
    expect(happy.sounds).toContain('laughter.giggle');
    const animation = happy.animation;
    expect(animation).toBeDefined();
    if (!animation) return;
    expect(animation.keyframes.some((frame) => frame.closedArc === 1)).toBe(true);
    expect(animation.keyframes.some((frame) => frame.closedArc === 0)).toBe(true);
    const first = animation.keyframes[0];
    const last = animation.keyframes[animation.keyframes.length - 1];
    expect(last?.closedArc).toBe(first?.closedArc);
    expect(last?.atMs).toBe(animation.loopMs);
  });

  it('samples happy closed arcs, open dome sparkles, and smooth transitions', () => {
    const closed = sampleEmotion('happy', 0);
    expect(closed.closedArc).toBe(1);
    expect(closed.mouthOpen).toBeGreaterThan(0.7);
    expect(closed.smileLift).toBeGreaterThan(0.8);

    const opening = sampleEmotion('happy', 750);
    expect(opening.closedArc).toBeGreaterThan(0);
    expect(opening.closedArc).toBeLessThan(1);

    const open = sampleEmotion('happy', 1200);
    expect(open.closedArc).toBe(0);
    expect(open.sparkle).toBe(1);
    expect(open.smileLift).toBe(1);
    expect(open.mouthOpen).toBe(1);
    expect(open.cheekBoost).toBe(1);

    expect(sampleEmotion('happy', 3400)).toEqual(closed);
    expect(sampleEmotion('happy', -100)).toEqual(sampleEmotion('happy', 3300));
  });

  it('holds a steady open happy pose for reduced motion', () => {
    const reduced = sampleEmotion('happy', 1200, true);
    expect(reduced.closedArc).toBe(0);
    expect(reduced.mouthOpen).toBeGreaterThan(0.5);
    expect(reduced.sparkle).toBeGreaterThan(0.5);
    expect(sampleEmotion('happy', 2600, true)).toEqual(reduced);
    expect(sampleEmotion('neutral', 1200)).toEqual({
      closedArc: 0,
      smileLift: 0,
      sparkle: 0,
      mouthOpen: 0,
      cheekBoost: 0,
    });
  });
});
