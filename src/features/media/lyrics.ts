import type { LyricLine, Lyrics } from "./api";

export const EMPTY_LYRICS: Lyrics = { source: "none", synced: false, lines: [] };

/** Cached per track so switching pages or reopening the island never refetches. */
const lyricsCache = new Map<string, Lyrics>();

export function lyricsCacheKey(
  title: string | null,
  artist: string | null,
  durationMs: number,
) {
  if (!title) {
    return "";
  }
  return `${title}\u001f${artist ?? ""}\u001f${Math.round(durationMs / 1000)}`;
}

export function getCachedLyrics(key: string) {
  return key ? lyricsCache.get(key) : undefined;
}

export function cacheLyrics(key: string, lyrics: Lyrics) {
  if (!key) {
    return;
  }
  lyricsCache.set(key, lyrics);
  if (lyricsCache.size > 64) {
    const oldest = lyricsCache.keys().next();
    if (!oldest.done) {
      lyricsCache.delete(oldest.value);
    }
  }
}

/** Index of the line playing at `positionMs`, or -1 before the first timestamp. */
export function findActiveLineIndex(lines: LyricLine[], positionMs: number) {
  if (lines.length === 0) {
    return -1;
  }

  let low = 0;
  let high = lines.length - 1;
  let found = -1;

  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle].timeMs <= positionMs) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  return found;
}

/** Text of the line playing at `positionMs`; empty between the intro and first line. */
export function lyricsTextAt(lines: LyricLine[], positionMs: number) {
  const index = findActiveLineIndex(lines, positionMs);
  return index >= 0 ? lines[index].text : "";
}

const PINNED_KEY = "pp-dao-pinned-lyrics";

type PinnedStore = Record<string, unknown>;

function readPinned(): PinnedStore {
  try {
    const raw = window.localStorage.getItem(PINNED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as PinnedStore;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/** Lyrics the user picked manually for a track, so odd players still show lyrics. */
export function getPinnedLyrics(trackKey: string): Lyrics | null {
  const entry = readPinned()[trackKey];
  if (!entry || typeof entry !== "object") return null;
  const candidate = entry as Lyrics;
  return Array.isArray(candidate.lines) && candidate.lines.length > 0 ? candidate : null;
}

export function pinLyrics(trackKey: string, lyrics: Lyrics) {
  try {
    const store = readPinned();
    store[trackKey] = lyrics;
    window.localStorage.setItem(PINNED_KEY, JSON.stringify(store));
  } catch {
    // Pinning is best-effort.
  }
}
