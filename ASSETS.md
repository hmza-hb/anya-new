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
