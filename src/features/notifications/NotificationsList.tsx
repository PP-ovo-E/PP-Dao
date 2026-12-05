import { useCallback, useRef, useState } from "react";
import { X } from "lucide-react";
import { useTranslation } from "../../i18n";
import type { ToastNotification } from "./api";
import "./NotificationsList.css";

const REVEAL = 56;

function relativeTime(timestamp: number, now: number, minutesAgo: (minutes: number) => string) {
  const minutes = Math.floor(Math.max(0, now - timestamp) / 60000);
  if (minutes < 1) {
    return "刚刚";
  }
  if (minutes < 60) {
    return minutesAgo(minutes);
  }
  return `${Math.floor(minutes / 60)}h`;
}

function Row({
  item,
  onDismiss,
}: {
  item: ToastNotification;
  onDismiss: (id: number) => void;
}) {
  const t = useTranslation();
  const [offset, setOffset] = useState(0);
  const drag = useRef<{ startX: number; base: number; moved: boolean } | null>(null);

  const finish = useCallback(() => {
    const dragged = drag.current;
    drag.current = null;
    if (!dragged) {
      return;
    }
    if (offset < -REVEAL / 2) {
      setOffset(-REVEAL);
    } else if (offset > 8) {
      setOffset(0);
    } else if (dragged.moved) {
      setOffset(0);
    }
  }, [offset]);

  return (
    <li className="notice-row">
      <button
        className="notice-row__delete"
        type="button"
        aria-label={t.messages.dismiss}
        title={t.messages.dismiss}
        onClick={() => onDismiss(item.id)}
      >
        <X size={13} strokeWidth={2.4} />
      </button>
      <div
        className="notice-row__content"
        style={{ transform: `translateX(${offset}px)` }}
        onPointerDown={(event) => {
          drag.current = { startX: event.clientX, base: offset, moved: false };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const state = drag.current;
          if (!state) {
            return;
          }
          const dx = event.clientX - state.startX;
          if (Math.abs(dx) > 3) {
            state.moved = true;
          }
          setOffset(Math.min(0, Math.max(-REVEAL, state.base + dx)));
        }}
        onPointerUp={finish}
        onPointerCancel={() => {
          drag.current = null;
          setOffset(0);
        }}
      >
        <div className="notice-row__meta">
          <span className="notice-row__app">{item.app}</span>
          {item.receivedAt > 0 && (
            <span className="notice-row__time">
              {relativeTime(item.receivedAt, Date.now(), (minutes) => t.messages.minutesAgo(minutes))}
            </span>
          )}
        </div>
        <p className="notice-row__title">{item.title}</p>
        {item.body && <p className="notice-row__body">{item.body}</p>}
      </div>
    </li>
  );
}

export function NotificationsList({
  items,
  onDismiss,
}: {
  items: ToastNotification[];
  onDismiss: (id: number) => void;
}) {
  const t = useTranslation();

  if (items.length === 0) {
    return (
      <div className="notice-empty">
        <span>{t.messages.noNotifications}</span>
      </div>
    );
  }

  return (
    <ul className="notice-list" aria-label={t.messages.toasts}>
      {items.map((item) => (
        <Row key={item.id} item={item} onDismiss={onDismiss} />
      ))}
    </ul>
  );
}
