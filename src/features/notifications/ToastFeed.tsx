import { BellRing } from "lucide-react";
import { useTranslation } from "../../i18n";
import type { ToastNotification } from "./api";
import "./ToastFeed.css";

function relativeTime(timestamp: number, now: number, t: (minutes: number) => string) {
  const diff = Math.max(0, now - timestamp);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) {
    return "刚刚";
  }
  if (minutes < 60) {
    return t(minutes);
  }
  const hours = Math.floor(minutes / 60);
  return `${hours}h`;
}

export function ToastFeed({ items }: { items: ToastNotification[] }) {
  const t = useTranslation();
  const now = Date.now();

  if (items.length === 0) {
    return null;
  }

  return (
    <section className="toast-feed" aria-label={t.messages.toasts}>
      <header className="toast-feed__head">
        <BellRing size={11} strokeWidth={2} aria-hidden="true" />
        <span>{t.messages.toasts}</span>
      </header>
      <ul className="toast-feed__list">
        {items.slice(0, 4).map((item) => (
          <li key={item.id}>
            <div className="toast-feed__meta">
              <span className="toast-feed__app">{item.app}</span>
              {item.receivedAt > 0 && (
                <span className="toast-feed__time">
                  {relativeTime(item.receivedAt, now, (minutes) => t.messages.minutesAgo(minutes))}
                </span>
              )}
            </div>
            <p className="toast-feed__title">{item.title}</p>
            {item.body && <p className="toast-feed__body">{item.body}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
