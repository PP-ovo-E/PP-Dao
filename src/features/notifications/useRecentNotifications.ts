import { useCallback, useEffect, useMemo, useState } from "react";
import { readRecentNotifications, type ToastNotification } from "./api";

const POLL_MS = 5000;
const DISMISSED_KEY = "pp-dao-dismissed-notifications";

function readDismissed(): number[] {
  try {
    const raw = window.localStorage.getItem(DISMISSED_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((value) => typeof value === "number") : [];
  } catch {
    return [];
  }
}

function writeDismissed(ids: number[]) {
  try {
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(ids.slice(-300)));
  } catch {
    // Dismissals are best-effort.
  }
}

/** Recent Windows toast notifications, minus the ones the user cleared. */
export function useRecentNotifications(enabled: boolean) {
  const [items, setItems] = useState<ToastNotification[]>([]);
  const [dismissed, setDismissed] = useState<number[]>(readDismissed);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let cancelled = false;

    const load = async () => {
      try {
        const next = await readRecentNotifications(20);
        if (!cancelled) {
          setItems(next);
        }
      } catch (error) {
        console.error("Failed to read notifications", error);
      }
    };

    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [enabled]);

  const dismiss = useCallback((id: number) => {
    setDismissed((current) => {
      if (current.includes(id)) {
        return current;
      }
      const next = [...current, id];
      writeDismissed(next);
      return next;
    });
  }, []);

  const clearAll = useCallback(() => {
    setDismissed((current) => {
      const additions = items.map((item) => item.id).filter((id) => !current.includes(id));
      if (additions.length === 0) {
        return current;
      }
      const next = [...current, ...additions];
      writeDismissed(next);
      return next;
    });
  }, [items]);

  const visible = useMemo(
    () => items.filter((item) => !dismissed.includes(item.id)),
    [items, dismissed],
  );

  return { items: visible, dismiss, clearAll };
}
