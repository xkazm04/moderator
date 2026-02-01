# Phase 6: Audio Output - Research

**Researched:** 2026-02-01
**Domain:** Text-to-Speech streaming, browser audio playback, ElevenLabs API
**Confidence:** HIGH

## Summary

This phase adds ElevenLabs text-to-speech to the moderator, converting moderator responses to streaming audio played in the browser. The existing SSE infrastructure provides text events that can trigger audio generation in parallel.

ElevenLabs offers purpose-built low-latency models (Flash v2.5 at ~75ms inference, Turbo v2.5 at ~300ms) that meet the <500ms latency requirement. The streaming HTTP endpoint returns audio chunks progressively, enabling playback to begin before generation completes. Browser playback uses the Web Audio API with AudioWorklet for low-latency PCM streaming or the simpler HTML5 Audio element with blob URLs for MP3 chunks.

**Primary recommendation:** Use `eleven_flash_v2_5` model with PCM output format, stream via server-side ElevenLabs SDK, and play in browser using Web Audio API with a ring buffer AudioWorklet for seamless chunk playback.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| elevenlabs | latest | Official Node.js SDK for ElevenLabs TTS | Official SDK with streaming support, TypeScript types |
| Web Audio API | Browser native | Low-latency audio playback | Native browser API, no dependencies |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| N/A (AudioWorklet) | Browser native | PCM chunk processing | When using PCM format for lowest latency |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Web Audio API | HTML5 Audio element | Simpler but higher latency, no seamless chunk playback |
| PCM format | MP3 format | MP3 is simpler (no sample rate handling) but higher latency |
| Flash v2.5 | Turbo v2.5 | Turbo has better voice quality but 3-4x latency (~300ms vs ~75ms) |

**Installation:**
```bash
npm install elevenlabs
```

## Architecture Patterns

### Recommended Project Structure
```
src/
├── lib/
│   └── audio/
│       ├── elevenlabs.ts        # ElevenLabs client wrapper
│       └── types.ts             # Audio-related types
├── hooks/
│   └── useAudioPlayer.ts        # Browser audio playback hook
├── components/
│   └── audio/
│       └── AudioPlayer.tsx      # Audio player component (if needed)
├── app/
│   └── api/
│       └── audio/
│           └── stream/
│               └── route.ts     # TTS streaming endpoint
└── public/
    └── audio-worklet.js         # AudioWorklet processor (if using PCM)
```

### Pattern 1: Server-Side TTS Streaming

**What:** API route receives text, calls ElevenLabs streaming API, pipes audio chunks to client.
**When to use:** Always - keeps API key server-side, enables caching, provides single point of control.

```typescript
// src/app/api/audio/stream/route.ts
import { ElevenLabsClient } from "elevenlabs";

const elevenlabs = new ElevenLabsClient({
  apiKey: process.env.ELEVENLABS_API_KEY,
});

export async function POST(request: Request) {
  const { text, voiceId } = await request.json();

  const audioStream = await elevenlabs.textToSpeech.stream(voiceId, {
    text,
    modelId: "eleven_flash_v2_5",
    outputFormat: "mp3_44100_64", // or "pcm_24000" for lowest latency
  });

  return new Response(audioStream as ReadableStream, {
    headers: {
      "Content-Type": "audio/mpeg", // or "audio/pcm" for PCM
      "Transfer-Encoding": "chunked",
    },
  });
}
```

### Pattern 2: Client-Side Chunked Audio Playback (MP3)

**What:** Accumulate streamed MP3 chunks into blob, play via Audio element.
**When to use:** Simpler implementation, acceptable latency (~200-400ms to first audio).

```typescript
// src/hooks/useAudioPlayer.ts
export function useAudioPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const playAudio = useCallback(async (text: string) => {
    const response = await fetch("/api/audio/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voiceId: "YOUR_VOICE_ID" }),
    });

    if (!response.body) return;

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
    }

    const blob = new Blob(chunks, { type: "audio/mpeg" });
    const url = URL.createObjectURL(blob);

    if (audioRef.current) {
      audioRef.current.src = url;
      await audioRef.current.play();
    }
  }, []);

  return { playAudio, audioRef };
}
```

### Pattern 3: Low-Latency PCM Playback with Web Audio API

**What:** Stream PCM directly to AudioWorklet for immediate playback.
**When to use:** Lowest latency required (<200ms to first audio).

```typescript
// src/hooks/useAudioPlayer.ts - PCM variant
export function useAudioPlayer() {
  const audioContextRef = useRef<AudioContext | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);

  const initAudio = useCallback(async () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext({ sampleRate: 24000 });
      await audioContextRef.current.audioWorklet.addModule("/audio-worklet.js");
      workletNodeRef.current = new AudioWorkletNode(
        audioContextRef.current,
        "pcm-player"
      );
      workletNodeRef.current.connect(audioContextRef.current.destination);
    }
  }, []);

  const playAudio = useCallback(async (text: string) => {
    await initAudio();

    const response = await fetch("/api/audio/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voiceId: "YOUR_VOICE_ID" }),
    });

    if (!response.body) return;

    const reader = response.body.getReader();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      // Convert Int16 PCM to Float32 for Web Audio API
      const float32 = pcmToFloat32(value);
      workletNodeRef.current?.port.postMessage({ audioData: float32 });
    }
  }, [initAudio]);

  return { playAudio };
}

function pcmToFloat32(pcmData: Uint8Array): Float32Array {
  const int16 = new Int16Array(pcmData.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768; // Normalize to [-1, 1]
  }
  return float32;
}
```

```javascript
// public/audio-worklet.js
class PCMPlayerProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = [];
    this.port.onmessage = (e) => {
      if (e.data.audioData) {
        this.buffer.push(...e.data.audioData);
      }
    };
  }

  process(inputs, outputs) {
    const output = outputs[0][0];
    for (let i = 0; i < output.length; i++) {
      output[i] = this.buffer.length > 0 ? this.buffer.shift() : 0;
    }
    return true;
  }
}

registerProcessor("pcm-player", PCMPlayerProcessor);
```

### Pattern 4: Integration with Existing SSE Stream

**What:** Trigger audio generation when moderator text event arrives.
**When to use:** To add audio to existing moderator messages without restructuring.

```typescript
// In useSSE.ts or new hook
// When moderator event received:
if (parsed.type === "moderator" && parsed.content) {
  // Existing message handling...

  // Trigger audio playback in parallel
  playAudio(parsed.content);
}
```

### Anti-Patterns to Avoid
- **Waiting for full text before TTS:** Stream text to TTS as it arrives for lowest latency
- **Using decodeAudioData() for streaming:** It requires complete file, doesn't work with chunks
- **Blocking UI during audio fetch:** Use async/background playback
- **Hardcoding voice IDs:** Make configurable via env vars
- **Not handling AudioContext resume:** Browsers require user gesture before audio playback

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| TTS API integration | Custom fetch wrapper | `elevenlabs` npm package | Handles auth, retries, streaming, TypeScript types |
| Audio chunk buffering | Manual array management | Ring buffer pattern | Handles network jitter, prevents gaps |
| PCM sample conversion | Byte manipulation | Standard conversion function | Easy to get endianness wrong |
| Cross-browser audio init | Feature detection | AudioContext with resume() | Safari/Chrome differences handled |

**Key insight:** The ElevenLabs SDK abstracts away API complexity. Browser audio is trickier - AudioContext requires user gesture to start, and PCM chunk playback needs careful buffer management to avoid clicks/pops.

## Common Pitfalls

### Pitfall 1: AudioContext Blocked by Browser
**What goes wrong:** Audio doesn't play, `AudioContext.state` is "suspended"
**Why it happens:** Browsers require user gesture (click/tap) before allowing audio playback
**How to avoid:** Initialize AudioContext in response to user interaction, call `audioContext.resume()` after user gesture
**Warning signs:** Silence on first play, works on subsequent plays

### Pitfall 2: Audio Gaps in PCM Streaming
**What goes wrong:** Clicks, pops, or silence gaps between audio chunks
**Why it happens:** Network latency causes buffer underrun; chunks arrive too slowly
**How to avoid:** Use ring buffer with sufficient capacity (200-500ms), pre-buffer before starting playback
**Warning signs:** Audio quality degrades on slow networks

### Pitfall 3: Sample Rate Mismatch
**What goes wrong:** Audio plays too fast/slow, sounds chipmunk-like or slowed down
**Why it happens:** PCM sample rate from ElevenLabs doesn't match AudioContext sample rate
**How to avoid:** Match `outputFormat` sample rate to AudioContext (e.g., `pcm_24000` with `new AudioContext({ sampleRate: 24000 })`)
**Warning signs:** Pitch is wrong, audio duration is wrong

### Pitfall 4: API Key Exposure
**What goes wrong:** ElevenLabs API key visible in browser network tab
**Why it happens:** Calling ElevenLabs directly from client
**How to avoid:** Always proxy through server-side API route
**Warning signs:** API key in client bundle, CORS errors if calling ElevenLabs directly

### Pitfall 5: Memory Leak from Audio URLs
**What goes wrong:** Browser memory grows unbounded over time
**Why it happens:** Blob URLs created with `URL.createObjectURL()` not revoked
**How to avoid:** Call `URL.revokeObjectURL(url)` after audio finishes playing
**Warning signs:** Memory usage grows with each audio playback

### Pitfall 6: Race Condition with Multiple Audio Requests
**What goes wrong:** Audio from different messages overlaps or plays out of order
**Why it happens:** Async audio generation completes in different order than requested
**How to avoid:** Queue audio playback, cancel previous audio when new message arrives, or let them overlap intentionally
**Warning signs:** Voices talking over each other, confusion about which message is playing

## Code Examples

Verified patterns from official sources:

### ElevenLabs Client Initialization
```typescript
// Source: ElevenLabs npm documentation
import { ElevenLabsClient } from "elevenlabs";

const elevenlabs = new ElevenLabsClient({
  apiKey: process.env.ELEVENLABS_API_KEY, // Required
});
```

### Streaming TTS Request
```typescript
// Source: ElevenLabs streaming documentation
const audioStream = await elevenlabs.textToSpeech.stream("VOICE_ID", {
  text: "Hello, this is the moderator speaking.",
  modelId: "eleven_flash_v2_5",
  outputFormat: "mp3_44100_64", // or "pcm_24000"
  voiceSettings: {
    stability: 0.5,
    similarityBoost: 0.75,
  },
});

// audioStream is ReadableStream<Uint8Array>
```

### AudioContext Initialization with User Gesture
```typescript
// Source: MDN Web Audio API documentation
let audioContext: AudioContext | null = null;

async function initAudioContext() {
  if (!audioContext) {
    audioContext = new AudioContext();
  }

  if (audioContext.state === "suspended") {
    await audioContext.resume();
  }

  return audioContext;
}

// Call from click handler
button.addEventListener("click", async () => {
  await initAudioContext();
  // Now audio can play
});
```

### AudioWorklet Module Loading
```typescript
// Source: MDN AudioWorklet documentation
const audioContext = new AudioContext();
await audioContext.audioWorklet.addModule("/audio-worklet.js");
const workletNode = new AudioWorkletNode(audioContext, "processor-name");
workletNode.connect(audioContext.destination);
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `optimize_streaming_latency` param | Flash v2.5 model | 2024 | Parameter deprecated, use model selection instead |
| Custom API wrappers | Official `elevenlabs` SDK | 2024 | Full TypeScript support, automatic retries |
| ScriptProcessorNode | AudioWorklet | 2020+ | Better performance, off-main-thread processing |
| Single TTS endpoint | Global API (`api-global-preview.elevenlabs.io`) | 2025 | Geographic routing for lower latency |

**Deprecated/outdated:**
- `optimize_streaming_latency` parameter: Deprecated, use Flash models instead
- ScriptProcessorNode: Deprecated in favor of AudioWorklet

## ElevenLabs Models Comparison

| Model | Model ID | Latency | Quality | Use Case |
|-------|----------|---------|---------|----------|
| Flash v2.5 | `eleven_flash_v2_5` | ~75ms | Good | **Recommended for <500ms target** |
| Turbo v2.5 | `eleven_turbo_v2_5` | ~300ms | Better | When quality > speed |
| Multilingual v2 | `eleven_multilingual_v2` | ~500ms+ | Best | Non-real-time, highest fidelity |

**Recommendation:** Use `eleven_flash_v2_5` for this phase. The ~75ms inference time plus network overhead should stay well under 500ms target.

## Output Format Options

| Format | Sample Rate | Use Case | Notes |
|--------|-------------|----------|-------|
| `mp3_44100_64` | 44.1kHz | Simplest integration | Standard MP3, wider compatibility |
| `mp3_44100_128` | 44.1kHz | Better quality | Higher bitrate |
| `pcm_24000` | 24kHz | Lowest latency | Requires Web Audio API processing |
| `pcm_44100` | 44.1kHz | Low latency, CD quality | Pro tier required |

**Recommendation:** Start with `mp3_44100_64` for simpler integration. Move to `pcm_24000` if latency needs further optimization.

## Integration with Existing Architecture

The current codebase has:
- SSE streaming infrastructure (`src/app/api/stream/route.ts`)
- Moderator messages streamed via SSE events (type: "moderator")
- `useSSE` hook that handles moderator events
- `ModeratorPanel` component that displays messages

**Integration approach:**
1. Create new `/api/audio/stream` route for TTS
2. Create `useAudioPlayer` hook for browser playback
3. Modify `useSSE` to trigger audio playback when moderator events arrive
4. Ensure AudioContext is initialized on user interaction (session start)

## Open Questions

Things that couldn't be fully resolved:

1. **Voice ID Selection**
   - What we know: ElevenLabs has default voices and custom voices
   - What's unclear: Which voice best fits "AI moderator" persona
   - Recommendation: Start with a default professional voice, make configurable

2. **Audio Queue vs. Interrupt**
   - What we know: Multiple moderator messages can arrive in sequence
   - What's unclear: Should new audio interrupt previous or queue?
   - Recommendation: Implement queue, add interrupt option if needed

3. **Subscription Tier**
   - What we know: PCM 44.1kHz requires Pro tier, some features are Enterprise-only
   - What's unclear: What tier the project will use
   - Recommendation: Design for Starter/Creator tier (MP3, PCM up to 24kHz)

## Sources

### Primary (HIGH confidence)
- [ElevenLabs Streaming API Documentation](https://elevenlabs.io/docs/api-reference/text-to-speech/stream) - API specification
- [ElevenLabs Latency Optimization](https://elevenlabs.io/docs/developers/best-practices/latency-optimization) - Best practices
- [ElevenLabs Models Documentation](https://elevenlabs.io/docs/overview/models) - Flash v2.5, Turbo v2.5 specs
- [MDN Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) - Browser audio playback
- [MDN AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Using_AudioWorklet) - Custom audio processing

### Secondary (MEDIUM confidence)
- [ElevenLabs GitHub SDK](https://github.com/elevenlabs/elevenlabs-js) - Official Node.js SDK
- [MDN Media Source Extensions](https://developer.mozilla.org/en-US/docs/Web/API/Media_Source_Extensions_API) - Alternative streaming approach
- [ElevenLabs Blog - Flash Models](https://elevenlabs.io/blog/meet-flash) - Model announcement

### Tertiary (LOW confidence)
- [fetch-stream-audio GitHub](https://github.com/AnthumChris/fetch-stream-audio) - Community streaming examples
- [elevenlabs-nextjs-stream-example](https://github.com/jtmuller5/elevenlabs-nextjs-stream-example) - Community Next.js integration

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Official SDK and native browser APIs, well documented
- Architecture: HIGH - Common patterns verified across multiple sources
- Pitfalls: HIGH - Well-documented browser audio issues, ElevenLabs gotchas

**Research date:** 2026-02-01
**Valid until:** 2026-03-01 (30 days - stable domain, Flash v2.5 is current)
