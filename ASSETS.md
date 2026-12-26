# Audio assets

Place your own licensed audio files under `public/media/` using the paths below. No audio files are bundled. When a file is missing, Anya plays a short procedural Web Audio fallback where one is defined.

| Asset ID | Category | Path | Loop |
| --- | --- | --- | --- |
| `cute.chime` | cute | `public/media/cute/chime.webm` | no |
| `cute.hum` | cute | `public/media/cute/hum.webm` | no |
| `greeting.hello` | greeting | `public/media/greetings/hello.webm` | no |
| `laughter.giggle` | laughter | `public/media/laughter/giggle.webm` | no |
| `effect.pop` | effect | `public/media/effects/pop.webm` | no |
| `effect.notice` | effect | `public/media/effects/notice.webm` | no |
| `voice.acknowledge` | voice | `public/media/voice/acknowledge.webm` | no |
| `music.soft` | music | `public/media/music/soft.webm` | yes |
| `dance.soft` | dance | `public/media/dance/soft.webm` | yes |

Supported formats: `.webm`, `.mp3`, `.wav`, `.ogg`, `.m4a`. If you use a different extension, update `src` in `src/media/registry.ts` accordingly.

To override an asset with an uploaded file from Supabase Storage, insert a row into `music_library` or `sound_library` with the matching `asset_id` and `storage_path`. Preferred upload path: `<your-auth-user-id>/<asset-id>.webm` in the private `anya-media` bucket.

Dance routines in `src/behaviour/routines.ts` reference `dance.soft` and the routine IDs `soft-sway` and `little-bounce`.

## Song dance files

Long-press the face to open the song picker. It reads the three files in `public/songs/` (registered in `src/dance/songs/registry.ts`):

| Song | Path | Duration |
| --- | --- | --- |
| Try Everything | `public/songs/try-again.mpeg` | 1:37.9 |
| Bumblebee | `public/songs/bumblebee.mpeg` | 0:51.0 |
| Anya Waku | `public/songs/anya-waku.mpeg` | 1:06.6 |

These are separate from `public/media/` and are preloaded into `AudioBuffer`s at startup for zero-latency, uninterrupted playback. Each song has its own detected vocal/beat onsets in `src/dance/songs/*Onsets.ts` and full section-by-section choreography in `src/dance/songs/tryEverything.ts`, `bumblebee.ts`, and `anyaWaku.ts`. If you replace a file, regenerate its onsets and update the matching cue timings.

## Vision models

On-device eye tracking and anticipation use local MediaPipe models bundled under `public/models/` (no API keys, no cloud calls):

| File | Purpose |
| --- | --- |
| `public/models/face_detector.tflite` | BlazeFace short-range face detection (person tracking, approach) |
| `public/models/hand_landmarker.task` | Hand landmarks for pointing finger / open palm detection |
| `public/models/wasm/vision_wasm_internal.js`, `vision_wasm_internal.wasm` | MediaPipe Tasks Vision WebAssembly runtime |

The service worker caches these on first use under the `anya-models` cache so perception keeps working offline after the first load.
