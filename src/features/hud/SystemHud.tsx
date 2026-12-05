import { Sun, Volume1, Volume2, VolumeX } from "lucide-react";
import type { HudFlash } from "./useSystemHud";
import "./SystemHud.css";

/** Transient overlay for volume/brightness changes. */
export function SystemHud({ flash }: { flash: HudFlash | null }) {
  if (!flash) {
    return null;
  }

  return (
    <div className={`system-hud system-hud--${flash.kind}`} aria-hidden="true">
      {flash.kind === "brightness" ? (
        <Sun size={13} strokeWidth={2.2} />
      ) : flash.muted || flash.value === 0 ? (
        <VolumeX size={13} strokeWidth={2.2} />
      ) : flash.value < 50 ? (
        <Volume1 size={13} strokeWidth={2.2} />
      ) : (
        <Volume2 size={13} strokeWidth={2.2} />
      )}
      <span className="system-hud__track">
        <span
          className="system-hud__fill"
          style={{ width: `${Math.max(0, Math.min(100, flash.value))}%` }}
        />
      </span>
      <span className="system-hud__value">{Math.round(flash.value)}</span>
    </div>
  );
}