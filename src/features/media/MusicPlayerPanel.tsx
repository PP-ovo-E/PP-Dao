import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { GripVertical, ListMusic, Music2, Pause, Play, RefreshCcw, Settings, SkipBack, SkipForward, Trash2, X } from "lucide-react";
import { useTranslation } from "../../i18n";
import type { MediaState } from "./api";
import { LyricsView } from "./LyricsView";
import { MediaWaveform } from "./MediaWaveform";
import type { KnownMediaSource } from "./storage";
import type { LyricsSnapshot } from "./useLyrics";
import "./MusicPlayerPanel.css";
import "./MusicPlayerPanel.extra.css";

function formatTime(ms: number) {
  if (!Number.isFinite(ms) || ms <= 0) {
    return "0:00";
  }
  const total = Math.floor(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function MusicPlayerPanel({
  mediaState,
  lyrics,
  playbackPositionMs,
  onSeek,
  isTrackChanging,
  commandError,
  sourcePriority,
  settingsOpen,
  onToggleSettings,
  onPlayPause,
  onNext,
  onPrevious,
  onReorderSource,
  onRemoveSource,
}: {
  mediaState: MediaState;
  lyrics: LyricsSnapshot;
  playbackPositionMs: number;
  onSeek: (positionMs: number) => void;
  isTrackChanging: boolean;
  commandError: string | null;
  sourcePriority: KnownMediaSource[];
  settingsOpen: boolean;
  onToggleSettings: () => void;
  onPlayPause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onReorderSource: (sourceId: string, targetId: string) => void;
  onRemoveSource: (sourceId: string) => void;
}) {
  const t = useTranslation();
  const [draggedSourceId, setDraggedSourceId] = useState<string | null>(null);
  const [dragOverSourceId, setDragOverSourceId] = useState<string | null>(null);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  // Artwork lags the title by a poll or two after a track change; delay it so
  // the previous cover is never shown for the new song.
  const [artSrc, setArtSrc] = useState<string | null>(null);
  useEffect(() => {
    setArtSrc(null);
    const timer = window.setTimeout(() => setArtSrc(mediaState.thumbnail), 400);
    return () => window.clearTimeout(timer);
  }, [mediaState.title, mediaState.thumbnail]);

  const isPlaying = mediaState.playbackStatus === "playing";
  const hasTrack = Boolean(mediaState.title);
  const showLyrics = lyricsOpen && hasTrack && !settingsOpen;
  const fallbackDurationMs =
    lyrics.lyrics.lines.length > 0
      ? lyrics.lyrics.lines[lyrics.lyrics.lines.length - 1].timeMs + 10_000
      : 0;
  const durationMs = mediaState.durationMs > 0 ? mediaState.durationMs : fallbackDurationMs;
  const canSeek = mediaState.canSeek;
  const positionMs = durationMs > 0 ? Math.min(playbackPositionMs, durationMs) : playbackPositionMs;
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const ratioAt = (clientX: number) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };
  const shownRatio = dragRatio ?? (durationMs > 0 ? positionMs / durationMs : 0);

  const getSourceIdAtPoint = useCallback((clientX: number, clientY: number) => {
    const element = document.elementFromPoint(clientX, clientY);
    const sourceElement = element?.closest("[data-source-id]");
    return sourceElement instanceof HTMLElement
      ? sourceElement.dataset.sourceId ?? null
      : null;
  }, []);

  const startSourceDrag = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>, sourceId: string) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      setDraggedSourceId(sourceId);
      setDragOverSourceId(null);
    },
    [],
  );

  const moveSourceDrag = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (!draggedSourceId) {
        return;
      }
      event.preventDefault();
      const targetId = getSourceIdAtPoint(event.clientX, event.clientY);
      setDragOverSourceId(targetId && targetId !== draggedSourceId ? targetId : null);
    },
    [draggedSourceId, getSourceIdAtPoint],
  );

  const finishSourceDrag = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (!draggedSourceId) {
        return;
      }
      event.preventDefault();
      const targetId = dragOverSourceId || getSourceIdAtPoint(event.clientX, event.clientY);
      if (targetId && targetId !== draggedSourceId) {
        onReorderSource(draggedSourceId, targetId);
      }
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      setDraggedSourceId(null);
      setDragOverSourceId(null);
    },
    [dragOverSourceId, draggedSourceId, getSourceIdAtPoint, onReorderSource],
  );

  const cancelSourceDrag = useCallback(() => {
    setDraggedSourceId(null);
    setDragOverSourceId(null);
  }, []);

  const settingsButton = (
    <button
      className={["music-icon-button", settingsOpen ? "music-icon-button--on" : ""].filter(Boolean).join(" ")}
      type="button"
      title={settingsOpen ? t.music.closeSettings : t.music.openSettings}
      aria-label={settingsOpen ? t.music.closeSettings : t.music.openSettings}
      aria-pressed={settingsOpen}
      onClick={onToggleSettings}
    >
      {settingsOpen ? <X size={14} strokeWidth={2.4} /> : <Settings size={14} strokeWidth={2.2} />}
    </button>
  );

  const lyricsButton = hasTrack ? (
    <button
      className={["music-icon-button", showLyrics ? "music-icon-button--on" : ""].filter(Boolean).join(" ")}
      type="button"
      title={showLyrics ? t.music.hideLyrics : t.music.showLyrics}
      aria-label={showLyrics ? t.music.hideLyrics : t.music.showLyrics}
      aria-pressed={showLyrics}
      onClick={() => setLyricsOpen((open) => !open)}
    >
      <ListMusic size={14} strokeWidth={2.2} />
    </button>
  ) : null;

  const controls = (
    <div className="music-player__controls">
      <button
        className="music-control-button"
        type="button"
        title={t.music.previous}
        aria-label={t.music.previousTrack}
        disabled={mediaState.available && !mediaState.canPrevious}
        onClick={onPrevious}
      >
        <SkipBack size={17} strokeWidth={2.4} />
      </button>
      <button
        className="music-control-button music-control-button--primary"
        type="button"
        title={isPlaying ? t.music.pause : t.music.play}
        aria-label={isPlaying ? t.music.pause : t.music.play}
        aria-busy={isTrackChanging}
        onClick={onPlayPause}
      >
        {isTrackChanging ? (
          <RefreshCcw className="music-control-button__track-change" size={18} strokeWidth={2.4} />
        ) : isPlaying ? (
          <Pause size={19} strokeWidth={2.5} />
        ) : (
          <Play size={19} strokeWidth={2.5} />
        )}
      </button>
      <button
        className="music-control-button"
        type="button"
        title={t.music.next}
        aria-label={t.music.nextTrack}
        disabled={mediaState.available && !mediaState.canNext}
        onClick={onNext}
      >
        <SkipForward size={17} strokeWidth={2.4} />
      </button>
    </div>
  );

  return (
    <section
      className={["music-player", !settingsOpen && !mediaState.available ? "music-player--empty" : ""].filter(Boolean).join(" ")}
      aria-label={t.music.playerLabel}
      title={!settingsOpen && commandError ? t.music.controlFailed : undefined}
    >
      <header className="music-page__head">
        <div className="music-page__title">
          <h2>{t.music.pageTitle}</h2>
          <span className="music-page__source">{mediaState.sourceApp ?? t.music.noSource}</span>
        </div>
        <div className="music-page__actions">
          {lyricsButton}
          {settingsButton}
        </div>
      </header>

      {settingsOpen ? (
        <div className="music-player__sources">
          <p className="music-player__settings-hint">{t.music.settingsHint}</p>
          {sourcePriority.length === 0 ? (
            <div className="music-source-empty">{t.music.noSources}</div>
          ) : (
            <div className="music-source-list" role="list">
              {sourcePriority.map((source) => {
                const live = mediaState.sessions.find((session) => session.id === source.id);
                return (
                  <div
                    key={source.id}
                    className={[
                      "music-source-item",
                      draggedSourceId === source.id ? "music-source-item--dragging" : "",
                      dragOverSourceId === source.id ? "music-source-item--drag-over" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    role="listitem"
                    data-source-id={source.id}
                  >
                    <button
                      className="music-source-drag"
                      type="button"
                      title={t.music.reorderSource}
                      aria-label={t.music.reorderSource}
                      onPointerDown={(event) => startSourceDrag(event, source.id)}
                      onPointerMove={moveSourceDrag}
                      onPointerUp={finishSourceDrag}
                      onPointerCancel={cancelSourceDrag}
                    >
                      <GripVertical size={14} strokeWidth={2.4} />
                    </button>
                    <span
                      className={[
                        "music-source-dot",
                        live?.playing ? "music-source-dot--playing" : "",
                        live ? "music-source-dot--live" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      aria-hidden="true"
                    />
                    <span className="music-source-label" title={source.id}>
                      {source.label}
                    </span>
                    {!live && (
                      <button
                        className="music-source-remove"
                        type="button"
                        title={t.music.removeSource}
                        aria-label={t.music.removeSource}
                        onClick={() => onRemoveSource(source.id)}
                      >
                        <Trash2 size={13} strokeWidth={2.2} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : showLyrics ? (
        <div className="music-player__lyrics-body">
          <div className="music-player__lyrics-head">
            <div className="music-player__artwork music-player__artwork--mini" aria-hidden="true">
              {artSrc ? (
                <img key={artSrc} src={artSrc} alt="" draggable={false} />
              ) : (
                <Music2 size={18} strokeWidth={1.7} />
              )}
            </div>
            <div className="music-player__meta music-player__meta--compact">
              <span className="music-player__track">{mediaState.title ?? t.music.noMedia}</span>
              <span className="music-player__artist">{mediaState.artist ?? t.music.unknownArtist}</span>
            </div>
            {controls}
          </div>
          <LyricsView snapshot={lyrics} onSearch={lyrics.searchLyrics} />
        </div>
      ) : (
        <div className="music-player__main">
          <div className="music-player__artwork" aria-hidden="true">
            {artSrc ? (
              <img key={artSrc} src={artSrc} alt="" draggable={false} />
            ) : (
              <Music2 size={34} strokeWidth={1.7} />
            )}
          </div>

          <div className="music-player__side">
            <div className="music-player__meta">
              <span className="music-player__track">{mediaState.title ?? t.music.noMedia}</span>
              {hasTrack && (
                <span className="music-player__artist">
                  {mediaState.artist ?? t.music.unknownArtist}
                </span>
              )}
            </div>

            <div className="music-player__progress">
              <span className="music-player__time">{formatTime(dragRatio !== null && durationMs > 0 ? dragRatio * durationMs : positionMs)}</span>
              <div
                className={`music-player__bar music-player__bar--seek${canSeek ? "" : " music-player__bar--disabled"}`}
                ref={barRef}
                role="slider"
                aria-valuemin={0}
                aria-valuemax={Math.round(durationMs / 1000)}
                aria-valuenow={Math.round((shownRatio * durationMs) / 1000)}
                aria-label={canSeek ? t.music.dragToSeek : t.music.seekUnsupported}
                aria-disabled={!canSeek}
                title={canSeek ? t.music.dragToSeek : t.music.seekUnsupported}
                onPointerDown={(event) => {
                  if (!canSeek) {
                    return;
                  }
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setDragRatio(ratioAt(event.clientX));
                }}
                onPointerMove={(event) => {
                  if (!canSeek || dragRatio === null) {
                    return;
                  }
                  setDragRatio(ratioAt(event.clientX));
                }}
                onPointerUp={(event) => {
                  if (!canSeek || dragRatio === null) {
                    setDragRatio(null);
                    return;
                  }
                  const ratio = ratioAt(event.clientX);
                  setDragRatio(null);
                  if (durationMs > 0) {
                    onSeek(Math.round(ratio * durationMs));
                  }
                }}
                onPointerCancel={() => setDragRatio(null)}
              >
                <span style={{ width: `${shownRatio * 100}%` }} />
              </div>
              <span className="music-player__time">{formatTime(durationMs)}</span>
            </div>

            {controls}

            <MediaWaveform
              playing={isPlaying || mediaState.audioActive}
              audioPeak={mediaState.audioPeak}
            />
          </div>
        </div>
      )}
    </section>
  );
}
