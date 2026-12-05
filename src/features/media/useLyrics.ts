import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getLyrics, type Lyrics, type MediaState } from "./api";
import {
  EMPTY_LYRICS,
  cacheLyrics,
  findActiveLineIndex,
  getCachedLyrics,
  getPinnedLyrics,
  lyricsCacheKey,
  pinLyrics,
} from "./lyrics";

export type LyricsStatus = "idle" | "loading" | "ready" | "empty" | "unavailable";

export type LyricsSnapshot = {
  status: LyricsStatus;
  lyrics: Lyrics;
  activeIndex: number;
  activeText: string;
  positionMs: number;
  hasTrack: boolean;
  searchLyrics: (query: string) => Promise<boolean>;
};


/** Lyric lines for the current track plus the line that the playback clock is on. */
export function useLyrics(mediaState: MediaState, positionMs: number): LyricsSnapshot {
  const { title, artist, durationMs } = mediaState;
  const trackKey = lyricsCacheKey(title, artist, durationMs);
  const [status, setStatus] = useState<LyricsStatus>("idle");
  const [lyrics, setLyrics] = useState<Lyrics>(EMPTY_LYRICS);
  const requestRef = useRef(0);

  useEffect(() => {
    if (!trackKey || !title) {
      requestRef.current += 1;
      setLyrics(EMPTY_LYRICS);
      setStatus("idle");
      return;
    }

    const pinned = getPinnedLyrics(trackKey);
    if (pinned) {
      setLyrics(pinned);
      setStatus("ready");
      return;
    }

    const cached = getCachedLyrics(trackKey);
    if (cached) {
      setLyrics(cached);
      setStatus(cached.lines.length > 0 ? "ready" : "empty");
      return;
    }

    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLyrics(EMPTY_LYRICS);
    setStatus("loading");

    getLyrics(title, artist, durationMs)
      .then((next) => {
        if (requestRef.current !== requestId) {
          return;
        }
        cacheLyrics(trackKey, next);
        setLyrics(next);
        setStatus(next.lines.length > 0 ? "ready" : "empty");
      })
      .catch((error) => {
        if (requestRef.current !== requestId) {
          return;
        }
        console.error("Failed to load lyrics", error);
        setStatus("unavailable");
      });
  }, [artist, durationMs, title, trackKey]);


  const searchLyrics = useCallback(
    async (query: string) => {
      const trimmed = query.trim();
      if (!trimmed || !trackKey) return false;
      setStatus("loading");
      try {
        const next = await getLyrics(trimmed, null, 0);
        if (next.lines.length === 0) {
          setStatus("empty");
          return false;
        }
        cacheLyrics(trackKey, next);
        pinLyrics(trackKey, next);
        setLyrics(next);
        setStatus("ready");
        return true;
      } catch (error) {
        console.error("Failed to search lyrics", error);
        setStatus("unavailable");
        return false;
      }
    },
    [trackKey],
  );

  const activeIndex = useMemo(
    () => (lyrics.synced ? findActiveLineIndex(lyrics.lines, positionMs) : -1),
    [lyrics, positionMs],
  );

  return {
    status,
    lyrics,
    activeIndex,
    activeText: activeIndex >= 0 ? lyrics.lines[activeIndex].text : "",
    positionMs,
    hasTrack: Boolean(title),
    searchLyrics,
  };
}
