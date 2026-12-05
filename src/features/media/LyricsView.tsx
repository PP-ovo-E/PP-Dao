import { useEffect, useRef, useState } from "react";
import { CornerDownRight } from "lucide-react";
import { useTranslation } from "../../i18n";
import type { LyricsSnapshot } from "./useLyrics";
import "./LyricsView.css";

/** Scrolling lyric list: the active line is highlighted and kept centred. */
export function LyricsView({
  snapshot,
  onSearch,
}: {
  snapshot: LyricsSnapshot;
  onSearch: (query: string) => Promise<boolean>;
}) {
  const t = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const programmaticScroll = useRef(false);
  const programmaticTimer = useRef(0);
  const [following, setFollowing] = useState(true);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const { status, lyrics, activeIndex } = snapshot;

  // A new track starts following again.
  useEffect(() => {
    setFollowing(true);
  }, [lyrics.lines]);

  // Keep the active line centred while following.
  useEffect(() => {
    if (!following || activeIndex < 0) {
      return;
    }
    const container = containerRef.current;
    const line = lineRefs.current[activeIndex];
    if (!container || !line) {
      return;
    }

    const target = line.offsetTop - container.clientHeight / 2 + line.clientHeight / 2;
    programmaticScroll.current = true;
    window.clearTimeout(programmaticTimer.current);
    programmaticTimer.current = window.setTimeout(() => {
      programmaticScroll.current = false;
    }, 420);
    container.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
  }, [activeIndex, following, lyrics.lines]);

  useEffect(() => () => window.clearTimeout(programmaticTimer.current), []);

  const searchForm = (
    <form
      className="lyrics-search"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!query.trim() || searching) {
          return;
        }
        setSearching(true);
        await onSearch(query);
        setSearching(false);
      }}
    >
      <input
        className="lyrics-search__input"
        value={query}
        placeholder={t.music.searchLyrics}
        onChange={(event) => setQuery(event.target.value)}
      />
      <button className="lyrics-search__button" type="submit" disabled={searching}>
        {searching ? "…" : t.music.search}
      </button>
    </form>
  );

  if (status === "loading") {
    return (
      <div className="lyrics-panel lyrics-panel--hint">
        <span>{t.music.lyricsLoading}</span>
      </div>
    );
  }

  if (status === "unavailable") {
    return (
      <div className="lyrics-panel lyrics-panel--hint">
        <span>{t.music.lyricsUnavailable}</span>
        {searchForm}
      </div>
    );
  }

  if (status !== "ready" || lyrics.lines.length === 0) {
    return (
      <div className="lyrics-panel lyrics-panel--hint">
        <span>{t.music.noLyrics}</span>
        {searchForm}
      </div>
    );
  }

  if (!lyrics.synced) {
    return (
      <div className="lyrics-panel lyrics-panel--plain" aria-label={t.music.lyrics}>
        {lyrics.lines.map((line, index) => (
          <p className="lyrics-panel__line" key={`${index}-${line.text}`}>
            {line.text}
          </p>
        ))}
      </div>
    );
  }

  const pauseFollowing = () => setFollowing(false);

  return (
    <div className="lyrics-panel lyrics-panel--synced">
      <div
        className="lyrics-scroll"
        aria-label={t.music.lyrics}
        ref={containerRef}
        onWheel={pauseFollowing}
        onTouchMove={pauseFollowing}
        onScroll={() => {
          if (!programmaticScroll.current) {
            pauseFollowing();
          }
        }}
      >
        {lyrics.lines.map((line, index) => (
          <p
            className={[
              "lyrics-panel__line",
              index === Math.max(activeIndex, 0) ? "lyrics-panel__line--active" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            key={`${line.timeMs}-${index}`}
            ref={(element) => {
              lineRefs.current[index] = element;
            }}
          >
            {line.text}
          </p>
        ))}
      </div>

      {!following && (
        <button
          className="lyrics-panel__resume"
          type="button"
          onClick={() => setFollowing(true)}
        >
          <CornerDownRight size={11} strokeWidth={2.4} aria-hidden="true" />
          {t.music.lyricsFollow}
        </button>
      )}
    </div>
  );
}
