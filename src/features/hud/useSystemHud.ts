import { useCallback, useEffect, useRef, useState } from "react";
import { readSystemHud, setSystemVolume, type SystemHud } from "./api";

export type HudFlash = {
  kind: "volume" | "brightness";
  value: number;
  muted: boolean;
};

const POLL_MS = 400;
const VISIBLE_MS = 1600;
const SEND_MS = 70;

/** Tracks system volume/brightness, flashes a HUD on change, and allows dragging. */
export function useSystemHud() {
  const [flash, setFlash] = useState<HudFlash | null>(null);
  const [volume, setVolume] = useState(0);
  const [muted, setMuted] = useState(false);
  const previous = useRef<SystemHud | null>(null);
  const timer = useRef(0);
  const sendTimer = useRef(0);
  const pendingVolume = useRef<number | null>(null);
  const lastAudible = useRef(50);

  const showFlash = useCallback((next: HudFlash) => {
    setFlash(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFlash(null), VISIBLE_MS);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const poll = async () => {
      try {
        const next = await readSystemHud();
        if (cancelled) {
          return;
        }
        const before = previous.current;
        previous.current = next;
        // While dragging, local state wins to avoid fighting the pointer.
        if (pendingVolume.current === null) {
          setVolume(next.volume);
          setMuted(next.muted);
          if (next.volume > 0) {
            lastAudible.current = next.volume;
          }
        }
        if (!before) {
          return;
        }
        if (next.volume !== before.volume || next.muted !== before.muted) {
          showFlash({ kind: "volume", value: next.volume, muted: next.muted });
          return;
        }
        if (
          next.brightness !== null &&
          before.brightness !== null &&
          next.brightness !== before.brightness
        ) {
          showFlash({ kind: "brightness", value: next.brightness, muted: false });
        }
      } catch (error) {
        console.error("Failed to read the system HUD", error);
      }
    };

    void poll();
    const interval = window.setInterval(() => void poll(), POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.clearTimeout(timer.current);
    };
  }, [showFlash]);

  /** Optimistically moves the volume and throttles the native write. */
  const dragVolume = useCallback(
    (percent: number) => {
      const value = Math.max(0, Math.min(100, Math.round(percent)));
      setVolume(value);
      setMuted(value === 0);
      if (value > 0) {
        lastAudible.current = value;
      }
      pendingVolume.current = value;
      showFlash({ kind: "volume", value, muted: value === 0 });
      if (sendTimer.current !== 0) {
        return;
      }
      sendTimer.current = window.setTimeout(() => {
        sendTimer.current = 0;
        const target = pendingVolume.current;
        if (target === null) {
          return;
        }
        pendingVolume.current = null;
        void setSystemVolume(target).catch((error) =>
          console.error("Failed to set the volume", error),
        );
      }, SEND_MS);
    },
    [showFlash],
  );

  const toggleMute = useCallback(() => {
    const target = volume === 0 ? Math.max(10, lastAudible.current) : 0;
    dragVolume(target);
  }, [dragVolume, volume]);

  return { flash, volume, muted, dragVolume, toggleMute };
}
