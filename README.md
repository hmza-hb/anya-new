# Project Anya

Anya is the face and control platform for a physical companion robot. It runs as a landscape, fullscreen PWA on an Android phone mounted inside the robot. The display is intentionally only Anya's animated face — no chat bubbles, status panels, or icons.

## Stack

React 19, TypeScript (strict), Vite, Tailwind CSS 4, Framer Motion, PWA (`vite-plugin-pwa`), Web Audio API, WebRTC (OpenAI Realtime), WebSocket (ESP32), on-device camera vision (MediaPipe Tasks Vision / WebAssembly), Supabase (Postgres, Auth, Storage, Realtime).

## Quick start

```bash
npm install
cp .env.example .env.local
npm run dev
```

The app boots offline with local behaviour, SVG eyes, on-device camera perception, and procedural audio fallbacks. Environment variables are optional until you connect Supabase, ESP32, or OpenAI voice. Camera models live in `public/models/` and are cached by the service worker after first use; frames are processed locally and never leave the device.

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

## Configuration

See `.env.example` for every variable.

- **Supabase:** set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (must be an anon JWT, never a `service_role` key). Apply `supabase/schema.sql` in the Supabase SQL editor. Enable anonymous sign-ins in Auth and set `VITE_SUPABASE_ANON_SIGN_IN=true` if you want a fresh device to create its own robot row automatically. Otherwise provision `public.robots` first and set `VITE_ROBOT_ID`. Storage uses the private `anya-media` bucket created by the schema.
- **Voice:** OpenAI Realtime runs over WebRTC using a short-lived ephemeral client secret (`ek_...`). Set `VITE_OPENAI_EPHEMERAL_TOKEN_URL` to your own backend endpoint that returns `{ "value": "ek_..." }` or `{ "client_secret": { "value": "ek_..." } }`. For local prototyping only you may put a short-lived secret in `VITE_OPENAI_EPHEMERAL_KEY`; permanent `sk-` keys are rejected by `src/config/env.ts` and `src/voice/ephemeral.ts`.
- **ESP32:** set `VITE_ESP32_WS_URL` (e.g. `ws://192.168.1.50:81`). See `src/robot/protocol.ts` for the JSON frame format.

All runtime configuration is validated in `src/config/env.ts`. Missing services degrade gracefully: no Supabase means local defaults, no ESP32 means face and audio still work, no voice endpoint means touch interaction and autonomous behaviour continue.

## Emotion, animation, and sound library

Expressions are data-driven in `src/face/library/registry.ts` (`EMOTION_LIBRARY`), with pose defaults in `src/face/expressions.ts`, geometry in `src/face/geometry.ts`, and keyframe sampling in `src/face/useEmotionAnimation.ts`. Each emotion declares a mouth style, local sound IDs, and an optional looping keyframe animation (`closedArc`, `smileLift`, `sparkle`, `mouthOpen`, `cheekBoost`), so new emotions such as sad, crying, excited, laughing, dancing/singing, and idle can be added without changing the renderer.

`happy` is the first animated emotion: closed inverted-U arcs (thicker through the middle, tapered rounded ends, upturned outer lash ticks) open into wide dome eyes with a flat/smiling lower edge, a thick arched upper lash, oversized circular catchlights, and a 4-point star sparkle, paired with an open happy mouth and reactive blush. Transitions respect natural blinking, gaze, and `prefers-reduced-motion`.

## Audio assets

Add your own licensed files under `public/media/` as listed in `ASSETS.md`. Missing files fall back to short Web Audio tones for cute sounds, greetings, laughter, and effects. No copyrighted media is included. User-provided files can also be served from Supabase Storage via entries in `music_library` / `sound_library`.

## Synchronized song dance

Place licensed MP3 files in `public/songs/`:

| File | Song title |
| --- | --- |
| `try-again.mpeg` | Try Everything |
| `bumblebee.mpeg` | Bumblebee |
| `anya-waku.mpeg` | Anya Waku |

A long press (0.8s) opens the only popup in the app — a plain list of these three song names. Selecting one plays that file from start to finish through a dedicated `Web Audio` `AudioBufferSourceNode` (`src/dance/SongPlayer.ts`), preloaded on startup so playback begins on the click gesture with no network or decode delay and never stops mid-song. Behaviour audio is ducked while the song plays, and estop / manual control interrupt it.

`src/dance/` is an additive, song-only system that leaves the regular face (`src/face/`) and its emotion animations untouched:

- `songs/tryEverything.ts`, `songs/bumblebee.ts`, and `songs/anyaWaku.ts` hold dedicated section-by-section choreography and lyric/action cues for each song; `songs/*Onsets.ts` hold vocal/rhythmic onsets detected from the actual audio files. `choreography.ts` picks the motion vocabulary per song style: 154 BPM hovering bops, wing wiggles, and darting tilts for "Bumblebee"; 120 BPM sparkling bounces, dreamy mid-song sway, and an explosive final chorus for "Anya Waku".
- `choreography.ts` evaluates a smooth `DanceFrame` rAF-by-rAF: eyes opening from closed to wide, gaze and lyric-following mouth, rhythmic five-"Oh" bops on real vocal beats, expressive squints/closed-eye enjoyment, alternating tilts, wiggles, and the finishing upward lift. All head curves ease in and out with zero slope at their endpoints.
- `danceGeometry.ts`, `DanceEye.tsx`, and `DanceFace.tsx` mirror the existing SVG eye geometry and proportions in a separate renderer shown only while a song is active.
- `SongDirector.ts` publishes frames and streams smooth-acceleration neck commands (validated against the same physical limits) and handles estop/manual override. "Bumblebee" and "Anya Waku" use the same onset-driven reactive system.

## Installing on Android

Anya is an installable PWA: `vite-plugin-pwa` generates `manifest.webmanifest` (fullscreen, landscape, 192/512 px icons including a maskable icon) and a Workbox service worker that precaches the app and local media. `src/main.tsx` registers the service worker with `registerSW({ immediate: true })`.

Serve it over HTTPS (or `localhost` during development), then in Chrome on Android open the browser menu and choose **Install app** / **Add to Home screen**. Because the UI is face-only, there is no in-app install button — installation is triggered from the browser menu. Once installed it opens fullscreen in landscape, and cached assets keep the face and local audio working offline.

## Interaction

The face is the entire touch surface:

| Gesture | Action |
| --- | --- |
| Tap | Look at the touch point, react, first-tap greeting |
| Double tap | Toggle voice conversation (OpenAI Realtime WebRTC) |
| Press and hold (0.8s) | Open the song picker (listed above) |
| Swipe | Look toward the swipe direction |

Keyboard accessibility: `Space`/`Enter` tap, `V` voice, `M` manual control, `D` dance, arrow keys look, `Escape` emergency stop (clears on a short tap); hardware estop is also honored over the ESP32 link.

Fullscreen, landscape orientation lock, and screen wake lock are requested on first interaction where supported.

## Camera perception and anticipation

`src/perception/VisionTracker.ts` runs a hidden selfie camera through MediaPipe Face Detector and Hand Landmarker in WebAssembly at ~18 fps. No video is rendered or uploaded; if camera permission is denied or the device has no camera, everything else continues normally.

- **Eye tracking:** an extended index finger (or raised open palm) steers Anya's eyeballs toward the fingertip and the direction it points; otherwise her eyes follow the closest face. `src/perception/pointing.ts` extracts pointing gestures from hand landmarks, and `src/perception/geometry.ts` maps image coordinates to gaze.
- **Anticipation:** when someone appears or approaches (growing face box or falling ESP32 distance), `src/perception/anticipation.ts` locks the eyes onto them first and only starts turning the head after `headDelayMs` (320 ms), with smooth ease-in/ease-out head motion and a brief hold before recentering if detection drops. The approaching person wakes Anya and makes her look curious. Idle gaze wandering is suspended while she is tracking someone.
- **Hardware sensors:** an ESP32 with a ToF/ultrasonic or external vision sensor can send `{"type":"proximity","distanceCm":...}` or `{"type":"sighting","x":...,"y":...,"distanceCm":...}` (see `src/robot/protocol.ts`). Both feed the same anticipation controller.
- **Priorities:** anticipation motion uses `PRIORITY.anticipation` (35), below conversation, songs, manual control, and estop, so those always win.

## Modes and behaviour

`character` is the default mode. `conversation` starts when voice is live; `performance` starts during a dance routine. `src/behaviour/BehaviourEngine.ts` drives idle blinking, gaze, expressions, cute sounds, attention-seeking, sleep windows, scheduled activities, and autonomous dances. `ResourceArbiter` prevents overlapping audio or motion owners; manual control and emergency stop always take priority.

AI tool calls are parsed by `src/actions/parseTool.ts`, validated by `src/actions/validate.ts`, and admitted by the behaviour engine. Physical commands (`neck`, `drive`, `estop`) are validated again against hard limits before reaching `Esp32Client`. AI responses and robot commands are never mixed on the wire.

## Persistence

`supabase/schema.sql` defines `robots`, `personality_settings`, `behaviour_configs`, `memory_records`, `conversation_history`, `scheduled_activities`, `music_library`, `sound_library`, `user_preferences`, and `robot_activity_logs` with indexes, `updated_at` triggers, Row Level Security policies, and Storage policies. `src/supabase/store.ts` caches state locally, queues writes while offline, flushes on reconnect, and uses Supabase Realtime only for config/personality/schedule sync.

## Architecture

```
src/
  app/        composition root, gestures, fullscreen/wake lock
  actions/    action types, validation, physical limits, tool parsing
  dance/      song registry, onset-driven choreography, preloaded song player, separate dance SVG
  behaviour/  state engine, priorities/arbitration, dance routines, config
  config/     environment parsing and key safety
  domain/     shared expressions, activities, gaze types
  face/       reusable SVG eye geometry, expressions, emotion/animation/sound library, motion hook
  media/      asset registry, Web Audio player, procedural fallbacks
  perception/ hidden camera vision, pointing detection, eyes-first anticipation
  robot/      ESP32 WebSocket client and protocol frames
  supabase/   typed client, local cache, store, RLS schema (../supabase/schema.sql)
  voice/      WebRTC Realtime client, VAD, tools, prompt, ephemeral tokens
```
