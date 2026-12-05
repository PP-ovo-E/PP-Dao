import assert from "node:assert/strict";
import test from "node:test";
import {
  EMPTY_LYRICS,
  cacheLyrics,
  findActiveLineIndex,
  getCachedLyrics,
  lyricsCacheKey,
  lyricsTextAt,
} from "../src/features/media/lyrics.ts";

const lines = [
  { timeMs: 1500, text: "第一句" },
  { timeMs: 5000, text: "第二句" },
  { timeMs: 9250, text: "第三句" },
];

test("the active line is the last one whose timestamp has passed", () => {
  assert.equal(findActiveLineIndex(lines, 0), -1);
  assert.equal(findActiveLineIndex(lines, 1499), -1);
  assert.equal(findActiveLineIndex(lines, 1500), 0);
  assert.equal(findActiveLineIndex(lines, 4999), 0);
  assert.equal(findActiveLineIndex(lines, 5000), 1);
  assert.equal(findActiveLineIndex(lines, 60_000), 2);
  assert.equal(findActiveLineIndex([], 1000), -1);
});

test("lyric text stays empty between the intro and the first line", () => {
  assert.equal(lyricsTextAt(lines, 200), "");
  assert.equal(lyricsTextAt(lines, 6000), "第二句");
});

test("a track caches its lyrics by title, artist and duration", () => {
  const key = lyricsCacheKey("晴天", "周杰伦", 269_400);
  assert.equal(key, lyricsCacheKey("晴天", "周杰伦", 269_000));
  assert.notEqual(key, lyricsCacheKey("晴天", "周杰伦", 271_000));

  assert.equal(getCachedLyrics(key), undefined);
  cacheLyrics(key, { source: "lrclib", synced: true, lines });
  assert.deepEqual(getCachedLyrics(key)?.lines, lines);

  assert.equal(lyricsCacheKey(null, null, 0), "");
  cacheLyrics("", EMPTY_LYRICS);
  assert.equal(getCachedLyrics(""), undefined);
});
