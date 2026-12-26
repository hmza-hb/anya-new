import type { SongDefinition } from './types';

type EndedListener = () => void;

export class SongPlayer {
  private context: AudioContext | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private rawFiles = new Map<string, Promise<ArrayBuffer | null>>();
  private decoding = new Map<string, Promise<AudioBuffer | null>>();
  private source: AudioBufferSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private frequencyData: Uint8Array<ArrayBuffer> | null = null;
  private startedAt = 0;
  private activeId: string | null = null;
  private smoothEnergy = 0;
  private readonly endedListeners = new Set<EndedListener>();

  private ensureContext(): AudioContext | null {
    const scope = typeof window !== 'undefined' ? window : globalThis;
    if (!this.context) {
      const Ctor =
        scope.AudioContext ?? (scope as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.context = new Ctor();
    }
    return this.context;
  }

  onEnded(listener: EndedListener): () => void {
    this.endedListeners.add(listener);
    return () => this.endedListeners.delete(listener);
  }

  async unlock(): Promise<void> {
    const context = this.ensureContext();
    if (context && context.state === 'suspended') {
      try {
        await context.resume();
      } catch {
        // will retry on next gesture
      }
    }
  }

  preload(song: SongDefinition): void {
    const context = this.ensureContext();
    if (!context) return;
    const cached = this.buffers.get(song.id);
    if (cached || this.decoding.has(song.id)) return;
    const task = this.fetchRaw(song.src)
      .then(async (bytes) => {
        if (!bytes) return null;
        return await context.decodeAudioData(bytes.slice(0));
      })
      .then((buffer) => {
        if (buffer) this.buffers.set(song.id, buffer);
        return buffer;
      })
      .catch(() => null)
      .finally(() => {
        this.decoding.delete(song.id);
      });
    this.decoding.set(song.id, task);
  }

  get isReady(): boolean {
    return this.activeId !== null;
  }

  async whenReady(song: SongDefinition): Promise<boolean> {
    if (this.buffers.has(song.id)) return true;
    this.preload(song);
    const decoded = await this.decoding.get(song.id);
    return decoded !== null;
  }

  // Starts synchronously when the file is preloaded: no network fetch, no
  // decode step, and no HTMLAudioElement buffering delay on the first frame.
  play(song: SongDefinition): boolean {
    const context = this.ensureContext();
    if (!context) return false;
    if (context.state === 'suspended') void context.resume();

    const buffer = this.buffers.get(song.id);
    if (!buffer) {
      this.preload(song);
      return false;
    }
    return this.start(context, song.id, buffer);
  }

  private start(context: AudioContext, songId: string, buffer: AudioBuffer): boolean {
    this.stop();
    const source = context.createBufferSource();
    source.buffer = buffer;
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.45;
    const gain = context.createGain();
    gain.gain.value = 0.95;
    source.connect(analyser);
    analyser.connect(gain);
    gain.connect(context.destination);
    source.onended = () => {
      if (this.source !== source) return;
      this.source = null;
      this.activeId = null;
      this.analyser = null;
      this.frequencyData = null;
      for (const listener of this.endedListeners) listener();
    };
    this.source = source;
    this.analyser = analyser;
    this.frequencyData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    this.smoothEnergy = 0;
    this.startedAt = context.currentTime;
    this.activeId = songId;
    source.start(0);
    return true;
  }

  // The decoded AudioBuffer is the source of truth for when playback ends;
  // container metadata can differ by tens of milliseconds from decoded PCM.
  get durationMs(): number {
    const buffer = this.activeId ? this.buffers.get(this.activeId) : undefined;
    return buffer ? buffer.duration * 1000 : 0;
  }

  get timeMs(): number {
    if (!this.context || !this.activeId) return 0;
    const elapsed = Math.max(0, (this.context.currentTime - this.startedAt) * 1000);
    const duration = this.durationMs;
    return duration > 0 ? Math.min(elapsed, duration) : elapsed;
  }

  get energy(): number {
    const analyser = this.analyser;
    const data = this.frequencyData;
    const context = this.context;
    if (!analyser || !data || !context) return 0;
    analyser.getByteFrequencyData(data);
    const binHz = context.sampleRate / analyser.fftSize;
    const low = Math.max(1, Math.floor(250 / binHz));
    const high = Math.min(data.length - 1, Math.ceil(2200 / binHz));
    let sum = 0;
    for (let i = low; i <= high; i += 1) sum += data[i] ?? 0;
    const raw = sum / ((high - low + 1) * 255);
    this.smoothEnergy += (raw - this.smoothEnergy) * 0.25;
    return Math.min(1, Math.max(0, this.smoothEnergy * 1.8));
  }

  stop(): void {
    const source = this.source;
    this.source = null;
    this.activeId = null;
    this.analyser = null;
    this.frequencyData = null;
    if (source) {
      source.onended = null;
      try {
        source.stop();
      } catch {
        // already ended
      }
      source.disconnect();
    }
  }

  dispose(): void {
    this.stop();
    this.rawFiles.clear();
    this.buffers.clear();
    this.decoding.clear();
    void this.context?.close();
    this.context = null;
  }

  private fetchRaw(src: string): Promise<ArrayBuffer | null> {
    const cached = this.rawFiles.get(src);
    if (cached) return cached;
    const task = fetch(src)
      .then((response) => (response.ok ? response.arrayBuffer() : null))
      .catch(() => null);
    this.rawFiles.set(src, task);
    return task;
  }
}
