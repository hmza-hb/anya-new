import type { AnyaEnv } from '../config/env';
import { fetchEphemeralKey } from './ephemeral';
import { ANYA_TOOLS } from './tools';
import { VoiceActivity } from './vad';

export type VoiceStatus = 'unconfigured' | 'idle' | 'connecting' | 'live' | 'error';

export type VoiceEvent =
  | { type: 'status'; status: VoiceStatus; detail?: string }
  | { type: 'phase'; phase: 'listening' | 'thinking' | 'speaking' }
  | { type: 'tool'; name: string; arguments: string; callId: string }
  | { type: 'transcript'; role: 'user' | 'assistant'; text: string }
  | { type: 'local_speech'; active: boolean };

type ServerEvent = {
  type?: string;
  name?: string;
  arguments?: string;
  call_id?: string;
  transcript?: string;
  item?: { type?: string; call_id?: string; name?: string };
  error?: { message?: string };
  delta?: string;
};

const SPEAKING_EVENTS = new Set([
  'response.output_audio.delta',
  'response.audio.delta',
  'response.output_audio_transcript.delta',
  'response.audio_transcript.delta',
]);

export class RealtimeClient {
  private peer: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private microphone: MediaStream | null = null;
  private speaker: HTMLAudioElement | null = null;
  private status: VoiceStatus = 'idle';
  private responseActive = false;
  private pendingTools = 0;
  private toolsThisTurn = 0;
  private needsContinuation = false;
  private seenCalls = new Set<string>();
  private connectPromise: Promise<void> | null = null;
  private vad = new VoiceActivity();
  private vadContext: AudioContext | null = null;
  private vadTimer: ReturnType<typeof setInterval> | null = null;
  private localSpeech = false;

  constructor(
    private readonly env: AnyaEnv,
    private readonly instructions: () => string,
    private readonly onEvent: (event: VoiceEvent) => void,
  ) {}

  get current(): VoiceStatus {
    return this.status;
  }

  async connect(): Promise<void> {
    if (this.peer || this.connectPromise) return this.connectPromise ?? Promise.resolve();
    if (!this.env.openaiEphemeralKey && !this.env.openaiTokenUrl) {
      this.setStatus('unconfigured');
      return;
    }
    this.connectPromise = this.open();
    try {
      await this.connectPromise;
    } finally {
      this.connectPromise = null;
    }
  }

  close(): void {
    this.channel?.close();
    this.peer?.close();
    this.microphone?.getTracks().forEach((track) => track.stop());
    if (this.speaker) {
      this.speaker.srcObject = null;
      this.speaker.remove();
    }
    this.stopVad();
    this.channel = null;
    this.peer = null;
    this.microphone = null;
    this.speaker = null;
    this.responseActive = false;
    this.pendingTools = 0;
    this.needsContinuation = false;
    if (this.status !== 'unconfigured') this.setStatus('idle');
  }

  cancelResponse(): void {
    if (!this.responseActive) return;
    this.send({ type: 'response.cancel' });
    this.send({ type: 'output_audio_buffer.clear' });
    this.responseActive = false;
    this.needsContinuation = false;
    this.pendingTools = 0;
  }

  reply(callId: string, payload: unknown): void {
    this.send({
      type: 'conversation.item.create',
      item: {
        type: 'function_call_output',
        call_id: callId,
        output: JSON.stringify(payload),
      },
    });
    this.pendingTools = Math.max(0, this.pendingTools - 1);
    if (this.pendingTools === 0 && !this.responseActive && this.needsContinuation) {
      this.continueAfterTools();
    }
  }

  get microphoneStream(): MediaStream | null {
    return this.microphone;
  }

  private async open(): Promise<void> {
    this.setStatus('connecting');
    try {
      const secret = await fetchEphemeralKey(this.env);
      const peer = new RTCPeerConnection();
      this.peer = peer;
      const speaker = document.createElement('audio');
      speaker.autoplay = true;
      speaker.setAttribute('playsinline', 'true');
      this.speaker = speaker;
      peer.addEventListener('track', (event) => {
        const stream = event.streams[0] ?? new MediaStream([event.track]);
        speaker.srcObject = stream;
        void speaker.play().catch(() => undefined);
      });
      this.microphone = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
        video: false,
      });
      const track = this.microphone.getAudioTracks()[0];
      if (!track) throw new Error('Microphone track missing.');
      peer.addTrack(track, this.microphone);
      this.startVad(this.microphone);
      const channel = peer.createDataChannel('oai-events');
      this.channel = channel;
      channel.addEventListener('open', () => {
        this.send(this.sessionUpdate());
        this.setStatus('live');
        this.onEvent({ type: 'phase', phase: 'listening' });
      });
      channel.addEventListener('message', (event) => {
        if (typeof event.data === 'string') this.onServerEvent(event.data);
      });
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      const endpoint = `https://api.openai.com/v1/realtime/calls?model=${encodeURIComponent(this.env.openaiModel)}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${secret}`,
          'Content-Type': 'application/sdp',
        },
      });
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 180);
        throw new Error(detail || `Realtime call failed (${response.status}).`);
      }
      const answer = await response.text();
      await peer.setRemoteDescription({ type: 'answer', sdp: answer });
      peer.addEventListener('connectionstatechange', () => {
        if (peer.connectionState === 'failed') {
          this.fail('WebRTC connection failed.');
        }
      });
    } catch (error) {
      this.fail(error instanceof Error ? error.message : 'Voice connection failed.');
    }
  }

  private sessionUpdate(): unknown {
    return {
      type: 'session.update',
      session: {
        type: 'realtime',
        instructions: this.instructions(),
        tools: ANYA_TOOLS,
        tool_choice: 'auto',
        audio: {
          input: {
            turn_detection: {
              type: 'server_vad',
              threshold: 0.5,
              prefix_padding_ms: 300,
              silence_duration_ms: 650,
              create_response: true,
              interrupt_response: true,
            },
          },
          output: { voice: this.env.voice },
        },
      },
    };
  }

  private onServerEvent(raw: string): void {
    let event: ServerEvent;
    try {
      event = JSON.parse(raw) as ServerEvent;
    } catch {
      return;
    }
    const type = event.type ?? '';
    if (type === 'error') {
      this.onEvent({ type: 'status', status: 'error', detail: event.error?.message ?? 'Realtime error' });
      return;
    }
    if (type === 'input_audio_buffer.speech_started') {
      this.toolsThisTurn = 0;
      this.cancelResponse();
      this.onEvent({ type: 'phase', phase: 'listening' });
      return;
    }
    if (type === 'input_audio_buffer.speech_stopped') {
      this.onEvent({ type: 'phase', phase: 'thinking' });
      return;
    }
    if (type === 'response.created') {
      this.responseActive = true;
      this.onEvent({ type: 'phase', phase: 'thinking' });
    }
    if (SPEAKING_EVENTS.has(type)) {
      this.onEvent({ type: 'phase', phase: 'speaking' });
    }
    if (type === 'conversation.item.input_audio_transcription.completed' && event.transcript) {
      this.onEvent({ type: 'transcript', role: 'user', text: event.transcript });
    }
    if (
      (type === 'response.output_audio_transcript.done' || type === 'response.audio_transcript.done') &&
      event.transcript
    ) {
      this.onEvent({ type: 'transcript', role: 'assistant', text: event.transcript });
    }
    if (type === 'response.output_item.added' && event.item?.type === 'function_call' && event.item.call_id) {
      this.trackCall(event.item.call_id);
    }
    if (type === 'response.function_call_arguments.done' && event.call_id && event.name) {
      this.trackCall(event.call_id);
      this.toolsThisTurn += 1;
      this.needsContinuation = true;
      this.onEvent({
        type: 'tool',
        name: event.name,
        arguments: event.arguments ?? '{}',
        callId: event.call_id,
      });
    }
    if (type === 'response.done') {
      this.responseActive = false;
      if (this.pendingTools === 0 && this.needsContinuation) this.continueAfterTools();
      else if (this.pendingTools === 0) this.onEvent({ type: 'phase', phase: 'listening' });
    }
  }

  private trackCall(callId: string): void {
    if (this.seenCalls.has(callId)) return;
    this.seenCalls.add(callId);
    this.pendingTools += 1;
  }

  private continueAfterTools(): void {
    this.needsContinuation = false;
    this.send({
      type: 'response.create',
      response: this.toolsThisTurn >= 4 ? { tool_choice: 'none' } : {},
    });
  }

  private send(event: unknown): void {
    if (this.channel?.readyState !== 'open') return;
    this.channel.send(JSON.stringify(event));
  }

  private startVad(stream: MediaStream): void {
    try {
      const context = new AudioContext();
      this.vadContext = context;
      void context.resume().catch(() => undefined);
      this.vad.attach(stream, context);
      this.vadTimer = setInterval(() => {
        if (!this.vadContext || this.vadContext.state !== 'running') return;
        const event = this.vad.read(performance.now());
        if (event === 'start') this.setLocalSpeech(true);
        if (event === 'end') this.setLocalSpeech(false);
      }, 60);
    } catch {
      this.stopVad();
    }
  }

  private setLocalSpeech(active: boolean): void {
    if (this.localSpeech === active) return;
    this.localSpeech = active;
    this.onEvent({ type: 'local_speech', active });
  }

  private stopVad(): void {
    if (this.vadTimer) clearInterval(this.vadTimer);
    this.vadTimer = null;
    this.vad.detach();
    void this.vadContext?.close().catch(() => undefined);
    this.vadContext = null;
    this.setLocalSpeech(false);
  }

  private fail(detail: string): void {
    this.close();
    this.setStatus('error', detail);
  }

  private setStatus(status: VoiceStatus, detail?: string): void {
    this.status = status;
    this.onEvent(detail ? { type: 'status', status, detail } : { type: 'status', status });
  }
}
