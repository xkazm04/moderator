"use client";

import { useState, useCallback, useRef } from "react";

interface UseAudioPlayerReturn {
  /** Initialize audio playback (must be called from user gesture) */
  initAudio: () => void;
  /** Play text as audio via TTS API */
  playAudio: (text: string) => Promise<void>;
  /** Stop current audio and clear queue */
  stopAudio: () => void;
  /** Whether audio is currently playing */
  isPlaying: boolean;
  /** Whether audio has been initialized */
  isInitialized: boolean;
}

/**
 * Hook for browser audio playback with queue management.
 *
 * Uses the /api/audio/stream endpoint to convert text to MP3 audio.
 * Audio is queued and played sequentially to avoid overlapping.
 *
 * Browser policy requires initAudio() to be called from a user gesture
 * (click, tap, etc.) before audio can play.
 *
 * @example
 * ```tsx
 * const { initAudio, playAudio, isPlaying, isInitialized } = useAudioPlayer();
 *
 * // Call on user interaction (e.g., button click)
 * <button onClick={initAudio}>Enable Audio</button>
 *
 * // Play audio when moderator speaks
 * useEffect(() => {
 *   if (moderatorMessage) playAudio(moderatorMessage);
 * }, [moderatorMessage, playAudio]);
 * ```
 */
export function useAudioPlayer(): UseAudioPlayerReturn {
  // Audio element ref for playback
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Queue of pending text to speak
  const queueRef = useRef<string[]>([]);
  // Track initialization state
  const isInitializedRef = useRef(false);
  // Currently playing blob URL (for cleanup)
  const currentBlobUrlRef = useRef<string | null>(null);

  // Reactive state for UI
  const [isPlaying, setIsPlaying] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  /**
   * Clean up blob URL to prevent memory leak
   */
  const cleanupBlobUrl = useCallback(() => {
    if (currentBlobUrlRef.current) {
      URL.revokeObjectURL(currentBlobUrlRef.current);
      currentBlobUrlRef.current = null;
    }
  }, []);

  /**
   * Process next item in queue
   */
  const processQueue = useCallback(async () => {
    if (queueRef.current.length === 0) {
      setIsPlaying(false);
      return;
    }

    const text = queueRef.current.shift()!;
    setIsPlaying(true);

    try {
      // Fetch audio from TTS endpoint
      const response = await fetch("/api/audio/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) {
        // Log but don't throw - allow queue to continue
        const errorData = await response.json().catch(() => ({}));
        console.warn("[Audio] TTS request failed:", response.status, errorData);
        // Process next in queue
        processQueue();
        return;
      }

      if (!response.body) {
        console.warn("[Audio] No response body");
        processQueue();
        return;
      }

      // Accumulate chunks into array
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
      }

      // Create blob from chunks
      const blob = new Blob(chunks, { type: "audio/mpeg" });
      const url = URL.createObjectURL(blob);

      // Clean up previous blob URL
      cleanupBlobUrl();
      currentBlobUrlRef.current = url;

      // Play audio
      if (audioRef.current) {
        audioRef.current.src = url;
        await audioRef.current.play();
      }
    } catch (error) {
      console.error("[Audio] Error playing audio:", error);
      // Continue with queue on error
      processQueue();
    }
  }, [cleanupBlobUrl]);

  /**
   * Handle audio ended event - process next in queue
   */
  const handleAudioEnded = useCallback(() => {
    cleanupBlobUrl();
    processQueue();
  }, [cleanupBlobUrl, processQueue]);

  /**
   * Handle audio error event
   */
  const handleAudioError = useCallback(
    (event: Event) => {
      console.error("[Audio] Playback error:", event);
      cleanupBlobUrl();
      processQueue();
    },
    [cleanupBlobUrl, processQueue]
  );

  /**
   * Initialize audio playback.
   * Must be called from user gesture (click, tap) per browser policy.
   */
  const initAudio = useCallback(() => {
    if (isInitializedRef.current) return;

    // Create audio element if needed
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.addEventListener("ended", handleAudioEnded);
      audioRef.current.addEventListener("error", handleAudioError);
    }

    isInitializedRef.current = true;
    setIsInitialized(true);

    // Process any queued audio
    if (queueRef.current.length > 0 && !isPlaying) {
      processQueue();
    }
  }, [handleAudioEnded, handleAudioError, isPlaying, processQueue]);

  /**
   * Play text as audio.
   * If not initialized or already playing, queues the text.
   */
  const playAudio = useCallback(
    async (text: string): Promise<void> => {
      if (!text.trim()) return;

      // Add to queue
      queueRef.current.push(text);

      // If not initialized, text is queued and will play after init
      if (!isInitializedRef.current) {
        console.log("[Audio] Not initialized, queued:", text.substring(0, 50));
        return;
      }

      // If already playing, text is queued and will play when current finishes
      if (isPlaying) {
        return;
      }

      // Start processing queue
      processQueue();
    },
    [isPlaying, processQueue]
  );

  /**
   * Stop current audio and clear queue.
   */
  const stopAudio = useCallback(() => {
    // Clear queue
    queueRef.current = [];

    // Stop current playback
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    // Clean up
    cleanupBlobUrl();
    setIsPlaying(false);
  }, [cleanupBlobUrl]);

  return {
    initAudio,
    playAudio,
    stopAudio,
    isPlaying,
    isInitialized,
  };
}
