import type { ProceduralKind } from './types';

function tone(
  context: AudioContext,
  destination: AudioNode,
  when: number,
  frequency: number,
  duration: number,
  type: OscillatorType,
  gainValue: number,
): void {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, when);
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(gainValue, when + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  oscillator.connect(gain);
  gain.connect(destination);
  oscillator.start(when);
  oscillator.stop(when + duration + 0.02);
}

export function playProcedural(
  context: AudioContext,
  destination: AudioNode,
  kind: ProceduralKind,
): void {
  const now = context.currentTime + 0.02;
  if (kind === 'cute') {
    tone(context, destination, now, 880, 0.12, 'sine', 0.08);
    tone(context, destination, now + 0.1, 1174, 0.14, 'sine', 0.07);
    tone(context, destination, now + 0.22, 1568, 0.18, 'triangle', 0.05);
    return;
  }
  if (kind === 'greeting') {
    tone(context, destination, now, 523, 0.16, 'sine', 0.07);
    tone(context, destination, now + 0.14, 659, 0.16, 'sine', 0.07);
    tone(context, destination, now + 0.3, 784, 0.28, 'sine', 0.06);
    return;
  }
  if (kind === 'laugh') {
    for (let index = 0; index < 4; index += 1) {
      tone(context, destination, now + index * 0.12, 620 + index * 40, 0.09, 'triangle', 0.06);
    }
    return;
  }
  tone(context, destination, now, 1320, 0.07, 'sine', 0.05);
  tone(context, destination, now + 0.06, 990, 0.1, 'sine', 0.04);
}
