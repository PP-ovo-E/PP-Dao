import { useCallback, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "pp-dao-focus";
const DEFAULT_MINUTES = 25;

type Persisted = {
  endsAt: number | null;
  remainingMs: number;
  totalMs: number;
  sessions: number;
  day: string;
};

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

function load(): Persisted {
  const fallback: Persisted = {
    endsAt: null,
    remainingMs: DEFAULT_MINUTES * 60_000,
    totalMs: DEFAULT_MINUTES * 60_000,
    sessions: 0,
    day: todayKey(),
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<Persisted>;
    const merged = { ...fallback, ...parsed };
    if (merged.day !== todayKey()) {
      return { ...merged, sessions: 0, day: todayKey() };
    }
    return merged;
  } catch {
    return fallback;
  }
}

export function useFocusTimer() {
  const [state, setState] = useState<Persisted>(load);
  const [now, setNow] = useState(() => Date.now());

  const running = state.endsAt !== null;
  const remainingMs = running ? Math.max(0, state.endsAt! - now) : state.remainingMs;

  useEffect(() => {
    if (!running) {
      return;
    }
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (!running) {
      return;
    }
    if (remainingMs > 0) {
      return;
    }
    setState((current) => ({
      ...current,
      endsAt: null,
      remainingMs: current.totalMs,
      sessions: current.sessions + 1,
    }));
  }, [remainingMs, running]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Persisting is best-effort.
    }
  }, [state]);

  const start = useCallback(() => {
    setState((current) => ({
      ...current,
      endsAt: Date.now() + (current.remainingMs > 0 ? current.remainingMs : current.totalMs),
      day: todayKey(),
    }));
  }, []);

  const pause = useCallback(() => {
    setState((current) => {
      if (current.endsAt === null) {
        return current;
      }
      return {
        ...current,
        remainingMs: Math.max(0, current.endsAt - Date.now()),
        endsAt: null,
      };
    });
  }, []);

  const reset = useCallback(() => {
    setState((current) => ({ ...current, endsAt: null, remainingMs: current.totalMs }));
  }, []);

  /** Changes the session length; the running timer keeps its remaining time. */
  const setDuration = useCallback((minutes: number) => {
    const safeMinutes = Math.min(180, Math.max(1, Math.round(minutes)));
    const totalMs = safeMinutes * 60_000;
    setState((current) => ({
      ...current,
      totalMs,
      remainingMs:
        current.endsAt === null
          ? totalMs
          : Math.min(totalMs, Math.max(0, current.endsAt - Date.now())),
    }));
  }, []);

  const minutes = Math.floor(remainingMs / 60_000);
  const seconds = Math.floor((remainingMs % 60_000) / 1000);
  const progress = state.totalMs > 0 ? 1 - remainingMs / state.totalMs : 0;

  const label = useMemo(
    () => `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`,
    [minutes, seconds],
  );

  return {
    running,
    label,
    minutes,
    seconds,
    progress,
    sessions: state.sessions,
    durationMinutes: Math.round(state.totalMs / 60_000),
    start,
    pause,
    reset,
    setDuration,
  };
}
