import { getAsset, isMusicCategory } from './registry';
import { playProcedural } from './procedural';
import type { MediaAsset, RemoteMedia } from './types';

export type PlayRequest = {
  assetId: string;
  owner: string;
  loop?: boolean;
};

type SlotName = 'music' | 'sfx';

type Slot = {
  owner: string;
  assetId: string;
  gain: GainNode;
  source: AudioBufferSourceNode | null;
  usingProcedural: boolean;
};

export class AudioPlayer {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private slots: Partial<Record<SlotName, Slot>> = {};
  private generation: Record<SlotName, number> = { music: 0, sfx: 0 };
  private cache = new Map<string, AudioBuffer>();
  private remotes = new Map<string, RemoteMedia>();
  private ended = new Map<string, () => void>();
  private fetchRemote?: (path: string) => Promise<ArrayBuffer | null>;

  setRemoteCatalog(entries: readonly RemoteMedia[]): void {
    this.remotes.clear();
    for (const entry of entries) this.remotes.set(entry.assetId, entry);
  }

  setRemoteFetcher(fetcher: (path: string) => Promise<ArrayBuffer | null>): void {
    this.fetchRemote = fetcher;
  }

  async unlock(): Promise<void> {
    const context = this.ensureContext();
    if (context.state === 'suspended') await context.resume();
  }

  duck(level: number): void {
    if (!this.master || !this.context) return;
    const value = Math.min(1, Math.max(0, level));
    this.master.gain.cancelScheduledValues(this.context.currentTime);
    this.master.gain.linearRampToValueAtTime(value, this.context.currentTime + 0.08);
  }

  onEnded(owner: string, callback: () => void): void {
    this.ended.set(owner, callback);
  }

  async play(request: PlayRequest): Promise<{ ok: true } | { ok: false; reason: string }> {
    const asset = getAsset(request.assetId);
    if (!asset) return { ok: false, reason: 'unknown_asset' };
    const context = this.ensureContext();
    if (context.state === 'suspended') {
      try {
        await context.resume();
      } catch {
        return { ok: false, reason: 'audio_locked' };
      }
    }
    const slotName: SlotName = isMusicCategory(asset.category) ? 'music' : 'sfx';
    this.stopSlot(slotName);
    const generation = this.generation[slotName];
    const gain = context.createGain();
    gain.gain.value = asset.volume;
    gain.connect(this.master ?? context.destination);
    const slot: Slot = {
      owner: request.owner,
      assetId: asset.id,
      gain,
      source: null,
      usingProcedural: false,
    };
    this.slots[slotName] = slot;

    const buffer = await this.loadBuffer(asset);
    if (!this.slots[slotName] || this.slots[slotName]?.owner !== request.owner) {
      return { ok: false, reason: 'interrupted' };
    }
    if (buffer) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = request.loop ?? asset.loop;
      source.connect(gain);
      source.onended = () => {
        if (this.slots[slotName]?.source === source) this.finish(slotName);
      };
      source.start();
      slot.source = source;
      return { ok: true };
    }
    if (asset.fallback) {
      slot.usingProcedural = true;
      playProcedural(context, gain, asset.fallback);
      window.setTimeout(() => {
        if (
          this.generation[slotName] === generation &&
          this.slots[slotName]?.owner === request.owner &&
          slot.usingProcedural
        ) {
          this.finish(slotName);
        }
      }, asset.durationHintMs);
      return { ok: true };
    }
    this.stopSlot(slotName);
    return { ok: false, reason: 'missing_file' };
  }

  stopOwner(owner: string): void {
    for (const name of ['music', 'sfx'] as const) {
      if (this.slots[name]?.owner === owner) this.stopSlot(name);
    }
  }

  stopAll(): void {
    this.stopSlot('music');
    this.stopSlot('sfx');
  }

  dispose(): void {
    this.stopAll();
    void this.context?.close();
    this.context = null;
    this.master = null;
  }

  private finish(name: SlotName): void {
    const slot = this.slots[name];
    if (!slot) return;
    delete this.slots[name];
    const callback = this.ended.get(slot.owner);
    callback?.();
  }

  private stopSlot(name: SlotName): void {
    const slot = this.slots[name];
    if (!slot) return;
    this.generation[name] += 1;
    delete this.slots[name];
    try {
      slot.source?.stop();
    } catch {
      // already stopped
    }
    slot.gain.disconnect();
  }

  private ensureContext(): AudioContext {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 1;
      this.master.connect(this.context.destination);
    }
    return this.context;
  }

  private async loadBuffer(asset: MediaAsset): Promise<AudioBuffer | null> {
    const context = this.ensureContext();
    const cached = this.cache.get(asset.src);
    if (cached) return cached;
    const local = await this.decode(context, asset.src);
    if (local) {
      this.cache.set(asset.src, local);
      return local;
    }
    const remote = this.remotes.get(asset.id);
    if (!remote || !this.fetchRemote) return null;
    try {
      const bytes = await this.fetchRemote(remote.storagePath);
      if (!bytes) return null;
      const buffer = await context.decodeAudioData(bytes.slice(0));
      this.cache.set(asset.src, buffer);
      return buffer;
    } catch {
      return null;
    }
  }

  private async decode(context: AudioContext, src: string): Promise<AudioBuffer | null> {
    try {
      const response = await fetch(src);
      if (!response.ok) return null;
      const bytes = await response.arrayBuffer();
      return await context.decodeAudioData(bytes);
    } catch {
      return null;
    }
  }
}
