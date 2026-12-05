import { BatteryLow } from "lucide-react";
import type { MediaState } from "../../features/media/api";
import { CollapsedMessageContent } from "../../features/messages/CollapsedMessageContent";
import { MessageSourceIcon } from "../../features/messages/MessageSourceIcon";
// After CollapsedMessageContent, matching the original stylesheet order.
import { MusicWaveButton } from "../../features/media/MusicWaveButton";
import { messagePreviewText, type MessagePreview, type MessageSource } from "../../features/messages/messagePreview";
import type { QQMailController } from "../../features/messages/qq-mail/QQMail";
import type { QQNotificationsController } from "../../features/messages/qq-notifications/QQNotifications";
import type { WeChatRemindersController } from "../../features/messages/wechat/WeChatReminders";
import { useTranslation } from "../../i18n";
import type { IslandPage } from "./types";
import { useWindowDragGesture } from "./useWindowDragGesture";
import "./IslandCollapsedBar.css";

type IslandCollapsedBarProps = {
  qqMail: QQMailController;
  qqNotifications: QQNotificationsController;
  wechatReminders: WeChatRemindersController;
  preview: MessagePreview | null;
  page: IslandPage;
  isExpanded: boolean;
  isTucked: boolean;
  showTitle: boolean;
  showCollapsedText: boolean;
  collapsedLabel: string;
  collapsedTaskTitle: string | null;
  collapsedTodoCount: number | null;
  collapsedLyric: string;
  batteryWarning: { name: string; battery: number } | null;
  attentionPending: boolean;
  toastBanner: string | null;
  mediaState: MediaState;
  onOpenPage: (page: IslandPage) => void;
  onOpenMessages: (source: MessageSource) => void;
  onWindowDragStart: () => void;
  onTuck: () => void;
};

/** The collapsed island: agent pulse, todo or message summary, mail badge, music button and tuck handle. */
export function IslandCollapsedBar({
  qqMail,
  qqNotifications,
  wechatReminders,
  preview,
  page,
  isExpanded,
  isTucked,
  showTitle,
  showCollapsedText,
  collapsedLabel,
  collapsedTaskTitle,
  collapsedTodoCount,
  collapsedLyric,
  batteryWarning,
  attentionPending,
  toastBanner,
  mediaState,
  onOpenPage,
  onOpenMessages,
  onWindowDragStart,
  onTuck,
}: IslandCollapsedBarProps) {
  const t = useTranslation();
  const { didDragRef, prepareWindowDrag, handleWindowDragMove, cancelWindowDrag } =
    useWindowDragGesture(isTucked, onWindowDragStart);
  const isMusicPlaying = mediaState.playbackStatus === "playing";

  return (
    <div
      className="island__collapsed"
      aria-hidden={isExpanded}
      inert={isExpanded}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onOpenPage(page);
        }
      }}
    >
      <button
        className="island__open-button"
        type="button"
        aria-label={preview ? t.messages.openPreview(messagePreviewText(preview, t.messages), t.messages.sourceLabels[preview.source]) : t.messages.expand(collapsedLabel)}
        aria-expanded={preview ? undefined : isExpanded}
        aria-controls={preview ? undefined : "island-panel"}
        onPointerDown={prepareWindowDrag}
        onPointerMove={handleWindowDragMove}
        onPointerUp={cancelWindowDrag}
        onPointerCancel={cancelWindowDrag}
        onClick={(event) => {
          if (event.detail === 0 || !didDragRef.current) {
            if (preview) {
              if (preview.source === "qqMail" && qqMail.preview) {
                onOpenMessages("qqMail");
                void qqMail.readMail(qqMail.preview);
                return;
              }
              const open = preview.source === "qq" ? qqNotifications.openQQ : wechatReminders.openWeChat;
              void open().then((opened) => {
                if (opened === false) onOpenMessages(preview.source);
              });
            } else {
              onOpenPage(page);
            }
          }
        }}
      >

        <CollapsedMessageContent preview={preview} enabled={!isExpanded && !isTucked}>
          {showCollapsedText && showTitle && (
            <span className="island__brand">PP-Dao</span>
          )}
          {showCollapsedText && collapsedLyric && !toastBanner && (
            <span className="island__lyric" key={collapsedLyric}>
              {collapsedLyric}
            </span>
          )}
          {showCollapsedText && !collapsedLyric && collapsedTaskTitle && (
            <span className="island__active-task" key={collapsedTaskTitle}>
              {showTitle ? "· " : ""}
              {collapsedTaskTitle}
            </span>
          )}
          {showCollapsedText && !collapsedLyric && !collapsedTaskTitle && collapsedTodoCount !== null && collapsedTodoCount > 0 && (
            <span className="island__todo-count">
              {showTitle ? "· " : ""}
              {t.island.pendingTodos(collapsedTodoCount)}
            </span>
          )}
        </CollapsedMessageContent>
      </button>
      {qqMail.preview !== null && (
        <button className="island-message-button island-message-button--compact qq-mail-badge" type="button" aria-label={t.messages.newMailLabel} title={t.messages.openNewMail} onClick={() => onOpenMessages("qqMail")}>
          <MessageSourceIcon source="qqMail" size={16} />
          <span className="island-message-button__dot" aria-hidden="true" />
        </button>
      )}
      {batteryWarning && (
        <button
          className="island__battery-warning"
          type="button"
          title={`${batteryWarning.name} ${batteryWarning.battery}%`}
          aria-label={`${batteryWarning.name} ${batteryWarning.battery}%`}
          onClick={() => onOpenPage("home")}
        >
          <BatteryLow size={13} strokeWidth={2.2} aria-hidden="true" />
          <span>{batteryWarning.battery}%</span>
        </button>
      )}
      {toastBanner && (
        <span className={`island__toast-banner${attentionPending ? " island__toast-banner--attention" : ""}`}>
          <span className="island__message-light" aria-hidden="true" />
          {toastBanner}
        </span>
      )}
      <MusicWaveButton
        isAvailable={mediaState.available || mediaState.audioActive}
        isPlaying={isMusicPlaying}
        audioPeak={mediaState.audioPeak}
        label={t.island.openMusic}
        onClick={() => onOpenPage("music")}
      />
      <button
        className="island__quiet-button"
        type="button"
        title={t.island.collapse}
        aria-label={t.island.collapseIsland}
        onClick={(event) => {
          event.stopPropagation();
          onTuck();
        }}
      />
    </div>
  );
}
