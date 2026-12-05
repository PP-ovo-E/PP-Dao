import { useRef, useState } from "react";
import { Volume1, Volume2, VolumeX } from "lucide-react";
import type { useSystemHud } from "./useSystemHud";
import "./VolumeCard.css";

type HUD = ReturnType<typeof useSystemHud>;

/** Home workspace volume control: drag the bar or click the icon to mute. */
export function VolumeCard({ hud }: { hud: HUD }) {
  const track = useRef<HTMLSpanElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const moved = useRef(false);

  const percentAt = (clientX: number) => {
    const rect = track.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) {
      return hud.volume;
    }
    return ((clientX - rect.left) / rect.width) * 100;
  };

  const Icon = hud.muted || hud.volume === 0 ? VolumeX : hud.volume < 50 ? Volume1 : Volume2;

  return (
    <section className="home-card home-card--volume">
      <header className="home-card__head">
        <span className="home-card__title">音量</span>
        <span className="volume-card__value">{hud.muted ? "静音" : `${hud.volume}%`}</span>
      </header>
      <div
        className={`volume-card__row${dragging ? " volume-card__row--dragging" : ""}`}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          moved.current = false;
          setDragging(true);
          hud.dragVolume(percentAt(event.clientX));
        }}
        onPointerMove={(event) => {
          if (!dragging) {
            return;
          }
          moved.current = true;
          hud.dragVolume(percentAt(event.clientX));
        }}
        onPointerUp={() => {
          setDragging(false);
          if (!moved.current) {
            hud.toggleMute();
          }
        }}
        onPointerCancel={() => setDragging(false)}
      >
        <Icon size={14} strokeWidth={2.2} />
        <span className="volume-card__track" ref={track}>
          <span className="volume-card__fill" style={{ width: `${hud.volume}%` }} />
        </span>
      </div>
    </section>
  );
}
