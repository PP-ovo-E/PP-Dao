import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MediaState } from "./api";

/**
 * Playback position for the progress bar and the lyrics clock.
 *
 * Some players (NetEase Cloud Music among them) expose the SMTC session but
 * report a zero timeline, so the system position never advances. In that case
 * we keep our own clock: it starts when a track begins, pauses with playback and
 * resets on track change. When the player does report a timeline we prefer it.
 */
export function usePlaybackClock(mediaState: MediaState, fallbackDurationMs = 0) {
  const key = `${mediaState.title ?? ""}|${mediaState.artist ?? ""}|${mediaState.album ?? ""}`;
  const isPlaying = mediaState.playbackStatus === "playing";
  const hasTimeline = mediaState.durationMs > 0;
  const clock = useRef({ key, baseMs: 0, atMs: Date.now(), playing: isPlaying });
  const lastReported = useRef<{ key: string; position: number }>({ key, position: -1 });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const now = Date.now();
    if (clock.current.key !== key) {
      // Media polls lag a little, so a fresh track is already a moment in.
      clock.current = { key, baseMs: 0, atMs: now, playing: isPlaying };
      lastReported.current = { key, position: -1 };
      return;
    }
    if (hasTimeline) {
      // Re-anchor only when the player reports a new position; otherwise keep
      // extrapolating so a frozen timeline cannot stall the lyrics.
      if (
        lastReported.current.key !== key ||
        lastReported.current.position !== mediaState.positionMs
      ) {
        lastReported.current = { key, position: mediaState.positionMs };
        clock.current = {
          key,
          baseMs: mediaState.positionMs,
          atMs: now,
          playing: isPlaying,
        };
      }
      return;
    }
    if (clock.current.playing !== isPlaying) {
      const elapsed = clock.current.playing
        ? Math.max(0, clock.current.baseMs + (now - clock.current.atMs))
        : clock.current.baseMs;
      clock.current = { key, baseMs: elapsed, atMs: now, playing: isPlaying };
    }
  }, [key, isPlaying, hasTimeline, mediaState.positionMs, mediaState.updatedAt]);

  useEffect(() => {
    if (!isPlaying) {
      return;
    }
    const timer = window.setInterval(() => setTick((value) => value + 1), 80);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const positionMs = useMemo(() => {
    const now = Date.now();
    if (hasTimeline) {
      const base = Math.max(0, mediaState.positionMs);
      return isPlaying ? base + Math.max(0, now - mediaState.updatedAt) : base;
    }
    const current = clock.current;
    return current.playing
      ? Math.max(0, current.baseMs + (now - current.atMs))
      : current.baseMs;
    // `tick` drives the re-computation while the local clock is running.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasTimeline, isPlaying, mediaState.positionMs, mediaState.updatedAt, tick]);

  const durationMs = hasTimeline ? mediaState.durationMs : fallbackDurationMs;
  const clamped = durationMs > 0 ? Math.min(positionMs, durationMs) : positionMs;

  /** Jumps the local clock, used right after a seek. */
  const resetTo = useCallback(
    (targetMs: number) => {
      clock.current = {
        key: clock.current.key,
        baseMs: Math.max(0, Math.round(targetMs)),
        atMs: Date.now(),
        playing: isPlaying,
      };
      setTick((value) => value + 1);
    },
    [isPlaying],
  );

  return { positionMs: clamped, durationMs, estimated: !hasTimeline, resetTo };
}
