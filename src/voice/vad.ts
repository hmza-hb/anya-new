export class VoiceActivity {
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private data: Uint8Array<ArrayBuffer> | null = null;
  private speaking = false;
  private quietSince = 0;
  private loudSince = 0;

  attach(stream: MediaStream, context: AudioContext): void {
    this.detach();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    this.source = source;
    this.analyser = analyser;
    this.data = new Uint8Array(new ArrayBuffer(analyser.fftSize));
  }

  read(now: number): 'start' | 'end' | null {
    if (!this.analyser || !this.data) return null;
    this.analyser.getByteTimeDomainData(this.data);
    let sum = 0;
    for (const value of this.data) {
      const centered = (value - 128) / 128;
      sum += centered * centered;
    }
    const rms = Math.sqrt(sum / this.data.length);
    if (rms > 0.05) {
      this.quietSince = 0;
      if (!this.speaking) {
        if (this.loudSince === 0) this.loudSince = now;
        if (now - this.loudSince > 90) {
          this.speaking = true;
          return 'start';
        }
      }
      return null;
    }
    this.loudSince = 0;
    if (!this.speaking) return null;
    if (this.quietSince === 0) this.quietSince = now;
    if (now - this.quietSince > 480) {
      this.speaking = false;
      this.quietSince = 0;
      return 'end';
    }
    return null;
  }

  detach(): void {
    this.source?.disconnect();
    this.analyser?.disconnect();
    this.source = null;
    this.analyser = null;
    this.data = null;
    this.speaking = false;
  }
}
