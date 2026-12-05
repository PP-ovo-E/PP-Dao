import { Camera, Languages, Music2, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { useTranslation } from "../../i18n";
import { QuotaCard } from "../../features/quota/QuotaCard";
import type { useQuota } from "../../features/quota/useQuota";
import { DeviceCard } from "../../features/devices/DeviceCard";
import type { useDevices } from "../../features/devices/useDevices";
import type { MediaState } from "../../features/media/api";
import type { LyricsSnapshot } from "../../features/media/useLyrics";
import { FocusCard } from "../../features/focus/FocusCard";
import type { useFocusTimer } from "../../features/focus/useFocusTimer";
import { MiniCalendar } from "../../features/calendar/MiniCalendar";
import { openScreenshotTool } from "../../features/system/api";
import { VolumeCard } from "../../features/hud/VolumeCard";
import type { useSystemHud } from "../../features/hud/useSystemHud";
import type { TodoItem } from "../../features/todos/types";
import type { IslandPage } from "./types";
import "./HomePanel.css";

type HomePanelProps = {
  mediaState: MediaState;
  lyrics: LyricsSnapshot;
  focus: ReturnType<typeof useFocusTimer>;
  quota: ReturnType<typeof useQuota>;
  hud: ReturnType<typeof useSystemHud>;
  devices: ReturnType<typeof useDevices>;
  todos: TodoItem[];
  onPlayPause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onOpenPage: (page: IslandPage) => void;
};

export function HomePanel({
  mediaState,
  lyrics,
  focus,
  quota,
  hud,
  devices,
  todos,
  onPlayPause,
  onNext,
  onPrevious,
  onOpenPage,
}: HomePanelProps) {
  const t = useTranslation();
  const isPlaying = mediaState.playbackStatus === "playing";
  const openTodos = todos.filter((todo) => !todo.completed).slice(0, 2);
  const lyric = lyrics.activeText.trim() || (mediaState.title ? `♪ ${mediaState.title}` : "");

  return (
    <div className="home-panel">
      <section className="home-card home-card--music">
        <button
          className="home-music__art"
          type="button"
          aria-label={t.island.music}
          onClick={() => onOpenPage("music")}
        >
          {mediaState.thumbnail ? (
            <img src={mediaState.thumbnail} alt="" draggable={false} />
          ) : (
            <Music2 size={22} strokeWidth={1.7} />
          )}
        </button>

        <div className="home-music__body">
          <span className="home-music__title">{mediaState.title ?? t.music.noMedia}</span>
          <span className="home-music__artist">
            {mediaState.artist ?? (lyric || t.music.unknownArtist)}
          </span>
        </div>

        <div className="home-music__controls">
          <button
            className="home-icon-button"
            type="button"
            aria-label={t.music.previousTrack}
            disabled={mediaState.available && !mediaState.canPrevious}
            onClick={onPrevious}
          >
            <SkipBack size={13} strokeWidth={2.2} />
          </button>
          <button
            className="home-icon-button home-icon-button--primary"
            type="button"
            aria-label={isPlaying ? t.music.pause : t.music.play}
            onClick={onPlayPause}
          >
            {isPlaying ? <Pause size={14} strokeWidth={2.4} /> : <Play size={14} strokeWidth={2.4} />}
          </button>
          <button
            className="home-icon-button"
            type="button"
            aria-label={t.music.nextTrack}
            disabled={mediaState.available && !mediaState.canNext}
            onClick={onNext}
          >
            <SkipForward size={13} strokeWidth={2.2} />
          </button>
        </div>
      </section>


      <div className="home-quick">
        <button
          className="home-quick__button"
          type="button"
          onClick={() => void openScreenshotTool()}
        >
          <Camera size={12} strokeWidth={2} aria-hidden="true" />
          {t.home.screenshot}
        </button>
        <button
          className="home-quick__button"
          type="button"
          onClick={() => onOpenPage("translate")}
        >
          <Languages size={12} strokeWidth={2} aria-hidden="true" />
          {t.home.translateQuick}
        </button>
      </div>
      <DeviceCard devices={devices} />
        <FocusCard focus={focus} />
      <QuotaCard quota={quota} />

      <VolumeCard hud={hud} />
      <MiniCalendar />

      <section className="home-card home-card--todos">
        <header className="home-card__head">
          <span className="home-card__title">{t.island.todoList}</span>
          <button
            className="home-card__link"
            type="button"
            onClick={() => onOpenPage("todo")}
          >
            {t.home.openTodos}
          </button>
        </header>
        {openTodos.length === 0 ? (
          <p className="home-todos__empty">{t.home.noTodos}</p>
        ) : (
          <ul className="home-todos">
            {openTodos.map((todo) => (
              <li key={todo.id}>{todo.title}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
