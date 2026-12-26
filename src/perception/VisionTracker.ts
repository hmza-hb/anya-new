import type { FaceDetector, HandLandmarker } from '@mediapipe/tasks-vision';
import { pointingHandFromLandmarks } from './pointing';
import type { PerceptionObservation, PersonBox, PointingHand } from './types';

export type VisionStatus = 'off' | 'starting' | 'active' | 'denied' | 'unavailable';

const WASM_ROOT = '/models/wasm';
const FACE_MODEL = '/models/face_detector.tflite';
const HAND_MODEL = '/models/hand_landmarker.task';
const FRAME_INTERVAL_MS = 55;

/**
 * On-device camera perception. Frames are processed locally in WebAssembly and
 * never leave the browser; the <video> element is hidden so the UI stays face-only.
 */
export class VisionTracker {
  private video: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private faceDetector: FaceDetector | null = null;
  private handLandmarker: HandLandmarker | null = null;
  private raf = 0;
  private lastFrameAt = 0;
  private running = false;
  private status: VisionStatus = 'off';

  constructor(
    private readonly onObservation: (observation: PerceptionObservation) => void,
    private readonly onStatus?: (status: VisionStatus) => void,
    private readonly mirrorX = true,
  ) {}

  get currentStatus(): VisionStatus {
    return this.status;
  }

  async start(): Promise<boolean> {
    if (this.running || this.status === 'starting') return this.running;
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof document === 'undefined'
    ) {
      this.setStatus('unavailable');
      return false;
    }
    this.setStatus('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 20, max: 30 },
        },
        audio: false,
      });
      this.stream = stream;
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.autoplay = true;
      video.setAttribute('aria-hidden', 'true');
      video.style.display = 'none';
      video.srcObject = stream;
      document.body.appendChild(video);
      this.video = video;
      await video.play();

      const { FilesetResolver, FaceDetector, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(WASM_ROOT);
      try {
        this.faceDetector = await FaceDetector.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          minDetectionConfidence: 0.5,
        });
      } catch {
        this.faceDetector = await FaceDetector.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'CPU' },
          runningMode: 'VIDEO',
          minDetectionConfidence: 0.5,
        });
      }
      try {
        this.handLandmarker = await HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: HAND_MODEL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      } catch {
        this.handLandmarker = await HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: HAND_MODEL, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      }

      this.running = true;
      this.setStatus('active');
      this.loop(performance.now());
      return true;
    } catch (error) {
      const name = error instanceof Error ? error.name : '';
      this.stop();
      this.setStatus(name === 'NotAllowedError' || name === 'PermissionDeniedError' ? 'denied' : 'unavailable');
      return false;
    }
  }

  stop(): void {
    this.running = false;
    if (this.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.faceDetector?.close();
    this.faceDetector = null;
    this.handLandmarker?.close();
    this.handLandmarker = null;
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.stream = null;
    if (this.video) {
      this.video.srcObject = null;
      this.video.remove();
      this.video = null;
    }
    if (this.status !== 'off') this.setStatus('off');
  }

  private setStatus(status: VisionStatus): void {
    this.status = status;
    this.onStatus?.(status);
  }

  private loop = (now: number): void => {
    if (!this.running || !this.video) return;
    const video = this.video;
    if (
      now - this.lastFrameAt >= FRAME_INTERVAL_MS &&
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      video.videoHeight > 0
    ) {
      this.lastFrameAt = now;
      try {
        const person = this.readPerson(video, now);
        const hand = this.readHand(video, now);
        this.onObservation({ atMs: now, person, hand, distanceCm: null });
      } catch {
        // Drop a bad frame rather than stopping the tracking loop.
      }
    }
    if (typeof requestAnimationFrame === 'function') {
      this.raf = requestAnimationFrame(this.loop);
    }
  };

  private readPerson(video: HTMLVideoElement, now: number): PersonBox | null {
    const result = this.faceDetector?.detectForVideo(video, now);
    let best: PersonBox | null = null;
    for (const detection of result?.detections ?? []) {
      const box = detection.boundingBox;
      if (!box || box.width <= 0 || box.height <= 0) continue;
      const confidence = detection.categories[0]?.score ?? 0;
      if (best && confidence <= best.confidence) continue;
      const cx = (box.originX + box.width / 2) / video.videoWidth;
      const cy = (box.originY + box.height / 2) / video.videoHeight;
      best = {
        x: this.mirrorX ? 1 - cx : cx,
        y: cy,
        width: box.width / video.videoWidth,
        height: box.height / video.videoHeight,
        confidence,
      };
    }
    return best;
  }

  private readHand(video: HTMLVideoElement, now: number): PointingHand | null {
    const result = this.handLandmarker?.detectForVideo(video, now);
    for (const landmarks of result?.landmarks ?? []) {
      const hand = pointingHandFromLandmarks(landmarks, this.mirrorX);
      if (hand) return hand;
    }
    return null;
  }
}
