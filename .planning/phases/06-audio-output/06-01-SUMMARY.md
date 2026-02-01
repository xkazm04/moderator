---
phase: 06-audio-output
plan: 01
subsystem: audio
tags: [elevenlabs, tts, streaming, api]

# Dependency graph
requires:
  - phase: 02-supervisor-real-time
    provides: API route patterns with zod validation
provides:
  - ElevenLabs TTS client wrapper with generateSpeechStream
  - POST /api/audio/stream endpoint for text-to-speech
  - Audio types (TTSRequest, TTSConfig, constants)
affects: [06-02, moderator-panel, useSSE]

# Tech tracking
tech-stack:
  added: [elevenlabs SDK]
  patterns: [streaming audio response, singleton client]

key-files:
  created:
    - src/lib/audio/types.ts
    - src/lib/audio/elevenlabs.ts
    - src/app/api/audio/stream/route.ts
  modified: []

key-decisions:
  - "Use Flash v2.5 model for lowest latency (~75ms inference)"
  - "MP3 44.1kHz 64kbps format for simpler browser integration"
  - "Return 503 with helpful message when API key not configured"

patterns-established:
  - "Audio client singleton pattern with lazy initialization"
  - "Streaming audio response with chunked transfer encoding"

# Metrics
duration: 4min
completed: 2026-02-01
---

# Phase 6 Plan 1: ElevenLabs TTS Streaming Summary

**ElevenLabs TTS server endpoint with Flash v2.5 model for low-latency streaming MP3 generation**

## Performance

- **Duration:** 4 min
- **Started:** 2026-02-01T17:48:14Z
- **Completed:** 2026-02-01T17:52:XX
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- Installed ElevenLabs SDK for text-to-speech integration
- Created client wrapper with generateSpeechStream using Flash v2.5 model
- Built POST /api/audio/stream endpoint with zod validation
- Graceful 503 response when API key not configured

## Task Commits

Each task was committed atomically:

1. **Task 1: Install ElevenLabs SDK and create client wrapper** - `fb1c904` (feat)
2. **Task 2: Create TTS streaming API route** - `d569bbe` (feat)

## Files Created/Modified
- `package.json` - Added elevenlabs dependency
- `src/lib/audio/types.ts` - TTSRequest, TTSConfig, and constants for voice/model/format
- `src/lib/audio/elevenlabs.ts` - Client wrapper with generateSpeechStream function
- `src/app/api/audio/stream/route.ts` - POST endpoint for TTS streaming

## Decisions Made
- Used Flash v2.5 model (`eleven_flash_v2_5`) for lowest latency (~75ms inference time)
- Selected MP3 44.1kHz 64kbps format for simpler integration vs PCM (acceptable latency ~200-400ms to first audio)
- Default voice is Rachel (21m00Tcm4TlvDq8ikWAM) configurable via ELEVENLABS_VOICE_ID env var
- Return 503 Service Unavailable with helpful message when ELEVENLABS_API_KEY not set

## Deviations from Plan
None - plan executed exactly as written.

## Issues Encountered
- npm install was silently failing initially due to shell issues; resolved by using full npm.cmd path

## User Setup Required

**External services require manual configuration:**
- ELEVENLABS_API_KEY: Get from ElevenLabs Dashboard -> Profile + API Key -> API Key
- ELEVENLABS_VOICE_ID (optional): From Voices -> Select voice -> Copy Voice ID

## Next Phase Readiness
- TTS endpoint ready for client integration
- Next: Wire audio playback to moderator events in 06-02
- Endpoint will return 503 until user configures API key (expected behavior)

---
*Phase: 06-audio-output*
*Completed: 2026-02-01*
