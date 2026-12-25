import { validateAction, validatePhysicalCommand } from '../actions/validate';
import { parseToolCall } from '../actions/parseTool';
import { ResourceArbiter } from '../behaviour/priorities';
import { BehaviourEngine, type FaceState } from '../behaviour/BehaviourEngine';
import { SongDirector } from '../dance/SongDirector';
import { SongPlayer } from '../dance/SongPlayer';
import { songSummaries } from '../dance/songs/registry';
import type { DanceFrame, SongSummary } from '../dance/types';
import { env as defaultEnv, type AnyaEnv } from '../config/env';
import type { Gaze } from '../domain/types';
import { AudioPlayer } from '../media/AudioPlayer';
import { Esp32Client, type RobotLink } from '../robot/Esp32Client';
import { createSupabase } from '../supabase/client';
import { AnyaStore, type PersistedState } from '../supabase/store';
import { RealtimeClient, type VoiceEvent, type VoiceStatus } from '../voice/RealtimeClient';
import { instructionsFor } from '../voice/personality';

export type AnyaRuntime = {
  start: () => void;
  stop: () => void;
  face: FaceState;
  onFace: (listener: (face: FaceState) => void) => () => void;
  onLink: (listener: (link: RobotLink) => void) => () => void;
  onVoice: (listener: (voice: VoiceStatus) => void) => () => void;
  press: (kind: 'down' | 'up', gaze: Gaze, durationMs?: number) => void;
  look: (gaze: Gaze) => void;
  toggleConversation: () => Promise<void>;
  toggleManual: () => void;
  requestDance: (id?: string) => void;
  songs: readonly SongSummary[];
  unlockAudio: () => void;
  onSong: (listener: (frame: DanceFrame | null) => void) => () => void;
  startSong: (id: string) => boolean;
  stopSong: () => void;
  flush: () => Promise<void>;
};

function sessionId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `anya-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createRuntime(config: AnyaEnv = defaultEnv): AnyaRuntime {
  const arbiter = new ResourceArbiter();
  const audio = new AudioPlayer();
  const esp32 = new Esp32Client(config.esp32Url);
  const supabase = createSupabase(config);
  const store = new AnyaStore(supabase, config);
  const conversationId = sessionId();

  audio.setRemoteFetcher(store.mediaFetcher());

  const sendPhysical = (command: Parameters<typeof validatePhysicalCommand>[0]) => {
    const safe = validatePhysicalCommand(command);
    if (safe) esp32.send(safe);
  };

  const faceListeners = new Set<(face: FaceState) => void>();
  const linkListeners = new Set<(link: RobotLink) => void>();
  const voiceListeners = new Set<(voice: VoiceStatus) => void>();
  const songListeners = new Set<(frame: DanceFrame | null) => void>();
  const songPlayer = new SongPlayer();
  const songDirector = new SongDirector({
    player: songPlayer,
    arbiter,
    audio,
    sendPhysical,
    onFrame: (frame) => {
      for (const listener of songListeners) listener(frame);
    },
  });

  let face: FaceState = {
    expression: 'neutral',
    gaze: { x: 0, y: 0 },
    speaking: false,
    estop: false,
    mode: 'character',
    activity: 'idle',
  };
  let voiceStatus: VoiceStatus = 'unconfigured';
  let unsubscribeSync: (() => void) | null = null;
  let unsubscribeLink: (() => void) | null = null;
  let unsubscribeMessages: (() => void) | null = null;
  let started = false;

  const engine = new BehaviourEngine({
    arbiter,
    audio,
    sendPhysical,
    onFace: (next) => {
      face = next;
      if (next.estop || next.activity === 'manual') songDirector.stop();
      for (const listener of faceListeners) listener(next);
    },
    onRemember: (content) => {
      store.remember(content);
    },
  });

  const instructions = () =>
    instructionsFor(store.readCache().personality, store.readCache().memories);

  const voice = new RealtimeClient(config, instructions, (event) => {
    handleVoiceEvent(event);
  });

  const handleVoiceEvent = (event: VoiceEvent): void => {
    if (event.type === 'status') {
      voiceStatus = event.status;
      for (const listener of voiceListeners) listener(event.status);
      if (event.status === 'error' || event.status === 'idle' || event.status === 'unconfigured') {
        engine.setVoice('off');
      }
      store.logActivity('voice_status', 'voice', { status: event.status, detail: event.detail });
      return;
    }
    if (event.type === 'phase') {
      engine.setVoice(event.phase);
      return;
    }
    if (event.type === 'local_speech') {
      if (face.activity === 'listening') {
        engine.admit({
          type: 'look',
          gaze: event.active ? { x: 0, y: -0.04 } : { x: 0, y: 0 },
        });
      }
      return;
    }
    if (event.type === 'transcript') {
      store.appendConversation(conversationId, event.role, event.text);
      return;
    }
    const action = parseToolCall(event.name, event.arguments);
    if (!action) {
      voice.reply(event.callId, { ok: false, reason: 'unknown_tool' });
      return;
    }
    const checked = validateAction(action);
    if (!checked.ok) {
      voice.reply(event.callId, checked);
      return;
    }
    const result = engine.admit(checked.action);
    store.logActivity('tool', 'ai', { name: event.name, ok: result.ok, reason: 'reason' in result ? result.reason : undefined });
    voice.reply(event.callId, result);
  };

  const applyState = (state: PersistedState): void => {
    audio.setRemoteCatalog(state.remoteMedia);
    engine.configure({ ...state.behaviour, schedule: state.schedule });
    if (state.preferences) audio.duck(state.preferences.master_volume);
  };

  const onOnline = () => {
    void store.flush();
  };

  return {
    get face() {
      return face;
    },
    onFace(listener) {
      faceListeners.add(listener);
      listener(face);
      return () => faceListeners.delete(listener);
    },
    onLink(listener) {
      linkListeners.add(listener);
      listener(esp32.link);
      return () => linkListeners.delete(listener);
    },
    onVoice(listener) {
      voiceListeners.add(listener);
      listener(voiceStatus);
      return () => voiceListeners.delete(listener);
    },
    start() {
      if (started) return;
      started = true;
      esp32.start();
      engine.start();
      songDirector.preload();
      unsubscribeLink = esp32.onStatus((status) => {
        for (const listener of linkListeners) listener(status);
      });
      unsubscribeMessages = esp32.onMessage((message) => {
        if (message.type === 'estop') {
          songDirector.stop();
          engine.estop();
        }
        else if (message.type === 'clear_estop') engine.clearEstop();
        else if (message.type === 'manual') engine.setManual(message.enabled);
        else if (message.type === 'touch') {
          engine.pointer('down', { x: 0, y: 0 }, 0);
          engine.pointer('up', { x: 0, y: 0 }, 120);
        }
      });
      window.addEventListener('online', onOnline);
      applyState(store.readCache());
      void store.load().then((state) => {
        applyState(state);
        unsubscribeSync?.();
        unsubscribeSync = store.subscribe(store.robotId, applyState);
      });
    },
    stop() {
      if (!started) return;
      started = false;
      engine.stop();
      songDirector.dispose();
      voice.close();
      esp32.stop();
      audio.dispose();
      unsubscribeLink?.();
      unsubscribeMessages?.();
      unsubscribeSync?.();
      unsubscribeLink = null;
      unsubscribeMessages = null;
      unsubscribeSync = null;
      window.removeEventListener('online', onOnline);
    },
    press(kind, gaze, durationMs = 0) {
      void audio.unlock();
      songDirector.unlock();
      engine.pointer(kind, gaze, durationMs);
      if (face.estop) songDirector.stop();
    },
    look(gaze) {
      void audio.unlock();
      engine.admit({ type: 'look', gaze });
    },
    async toggleConversation() {
      void audio.unlock();
      if (face.estop) return;
      if (voiceStatus === 'live' || voiceStatus === 'connecting') {
        voice.close();
        engine.setVoice('off');
        return;
      }
      await voice.connect();
    },
    toggleManual() {
      engine.setManual(face.activity !== 'manual');
    },
    requestDance(id) {
      if (face.estop || face.activity === 'manual') return;
      engine.requestDance(id ?? 'soft-sway', false);
    },
    songs: songSummaries(),
    unlockAudio() {
      void audio.unlock();
      songDirector.unlock();
    },
    onSong(listener) {
      songListeners.add(listener);
      return () => songListeners.delete(listener);
    },
    startSong(id) {
      if (face.estop) return false;
      return songDirector.start(id);
    },
    stopSong() {
      songDirector.stop();
    },
    flush() {
      return store.flush();
    },
  };
}
