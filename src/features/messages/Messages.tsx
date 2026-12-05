import { Trash2 } from "lucide-react";
import { useTranslation } from "../../i18n";
import type { QQMailController } from "./qq-mail/QQMail";
import type { QQNotificationsController } from "./qq-notifications/QQNotifications";
import type { WeChatRemindersController } from "./wechat/WeChatReminders";
import type { MessageSource } from "./messagePreview";
import { AttentionStrip } from "../attention/AttentionStrip";
import type { useAttention } from "../attention/useAttention";
import { NotificationsList } from "../notifications/NotificationsList";
import { useRecentNotifications } from "../notifications/useRecentNotifications";
import "./Messages.css";

export type MessageView = MessageSource;

type MessagesProps = {
  qqMail: QQMailController;
  qqNotifications: QQNotificationsController;
  wechatReminders: WeChatRemindersController;
  source: MessageView;
  attention: ReturnType<typeof useAttention>;
  onSourceChange: (source: MessageView) => void;
};

export function messagePanelHeight(_source: MessageView, _readingMail = false) {
  return 560;
}

export function MessagesPanel({ attention }: MessagesProps) {
  const t = useTranslation();
  const notifications = useRecentNotifications(true);

  return (
    <section className="messages-page">
      <header className="messages-page__head">
        <h2>{t.messages.title}</h2>
        <button
          className="messages-page__clear"
          type="button"
          disabled={notifications.items.length === 0}
          onClick={notifications.clearAll}
        >
          <Trash2 size={11} strokeWidth={2.2} aria-hidden="true" />
          {t.messages.clearAll}
        </button>
      </header>
      <AttentionStrip attention={attention} />
      <NotificationsList items={notifications.items} onDismiss={notifications.dismiss} />
    </section>
  );
}
