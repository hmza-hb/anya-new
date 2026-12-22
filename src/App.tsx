import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { createRuntime } from './app/runtime';
import { acquireScreenWakeLock, enterImmersiveMode } from './app/fullscreen';
import { gazeFromPoint, GestureTracker } from './app/touch';
import type { FaceState } from './behaviour/BehaviourEngine';
import { AnyaFace } from './face/AnyaFace';

const ARIA_LABEL =
  'Anya. Tap to interact, double tap for voice, press and hold to emergency stop. ' +
  'Arrow keys look around, V toggles voice, M toggles manual control, D dances, Escape stops.';

export function App() {
  const runtime = useMemo(() => createRuntime(), []);
  const [face, setFace] = useState<FaceState>(runtime.face);
  const immersive = useRef(false);

  const gestures = useMemo(
    () =>
      new GestureTracker((gesture, gaze, durationMs) => {
        if (gesture === 'double-tap') {
          runtime.press('up', gaze, durationMs);
          void runtime.toggleConversation();
          return;
        }
        runtime.press('up', gaze, durationMs);
      }),
    [runtime],
  );

  useEffect(() => {
    const unsubscribe = runtime.onFace(setFace);
    const wake = acquireScreenWakeLock();
    runtime.start();
    return () => {
      unsubscribe();
      gestures.dispose();
      runtime.stop();
      wake.release();
    };
  }, [runtime, gestures]);

  const sampleAt = (event: PointerEvent<HTMLDivElement>) => ({
    x: event.clientX,
    y: event.clientY,
    t: performance.now(),
  });

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!immersive.current) {
      immersive.current = true;
      void enterImmersiveMode();
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const gaze = gazeFromPoint(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
    event.currentTarget.setPointerCapture(event.pointerId);
    runtime.press('down', gaze);
    gestures.down(sampleAt(event));
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const rect = event.currentTarget.getBoundingClientRect();
    gestures.up(sampleAt(event), rect.width, rect.height);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    switch (event.key) {
      case ' ':
      case 'Enter':
        event.preventDefault();
        runtime.press('down', { x: 0, y: 0 });
        runtime.press('up', { x: 0, y: 0 }, 100);
        return;
      case 'Escape':
        event.preventDefault();
        runtime.press('up', { x: 0, y: 0 }, 900);
        return;
      case 'v':
      case 'V':
        void runtime.toggleConversation();
        return;
      case 'm':
      case 'M':
        runtime.toggleManual();
        return;
      case 'd':
      case 'D':
        runtime.requestDance();
        return;
      case 'ArrowLeft':
        event.preventDefault();
        runtime.look({ x: -0.6, y: 0 });
        return;
      case 'ArrowRight':
        event.preventDefault();
        runtime.look({ x: 0.6, y: 0 });
        return;
      case 'ArrowUp':
        event.preventDefault();
        runtime.look({ x: 0, y: -0.45 });
        return;
      case 'ArrowDown':
        event.preventDefault();
        runtime.look({ x: 0, y: 0.45 });
        return;
      default:
        return;
    }
  };

  return (
    <div
      className="fixed inset-0 flex h-[100dvh] w-[100vw] items-center justify-center overflow-hidden bg-[#fff3f4] focus:outline-none"
      role="application"
      aria-label={ARIA_LABEL}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => gestures.cancel()}
      onKeyDown={onKeyDown}
    >
      <AnyaFace
        expression={face.expression}
        gaze={face.gaze}
        speaking={face.speaking}
        estop={face.estop}
        activity={face.activity}
      />
    </div>
  );
}
