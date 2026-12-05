import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQQNotifications } from "../../features/messages/qq-notifications/QQNotifications";
import { useWeChatReminders } from "../../features/messages/wechat/WeChatReminders";
import { useQQMail } from "../../features/messages/qq-mail/QQMail";
import { MessagesPanel, type MessageView } from "../../features/messages/Messages";
import type { MessageSource } from "../../features/messages/messagePreview";
import { useIdleTuck } from "./useIslandAutomation";
import { useTranslation } from "../../i18n";
import { TodoNotebook } from "../../features/todos/TodoNotebook";
import { openSettingsWindow } from "../settings/api";
import { toggleTranslationWindow } from "../translation/api";
import { getAgentStatusLabel, getAgentVisualState } from "../../features/agent-status/status";
import { useAgentStatus } from "../../features/agent-status/useAgentStatus";
import { useIslandSettings } from "../../features/appearance/useIslandSettings";
import { ClipboardHistoryPanel } from "../../features/clipboard/ClipboardHistoryPanel";
import { useClipboardHistory } from "../../features/clipboard/useClipboardHistory";
import { MusicPlayerPanel } from "../../features/media/MusicPlayerPanel";
// Imported after the page panels so its CSS keeps its place in the cascade.
import { IslandShell } from "./IslandShell";
import { useMediaState } from "../../features/media/useMediaState";
import { useLyrics } from "../../features/media/useLyrics";
import { HomePanel } from "./HomePanel";
import { useFocusTimer } from "../../features/focus/useFocusTimer";
import { useQuota } from "../../features/quota/useQuota";
import { useDevices } from "../../features/devices/useDevices";
import { useAttention } from "../../features/attention/useAttention";
import { useRecentNotifications } from "../../features/notifications/useRecentNotifications";
import { SystemHud } from "../../features/hud/SystemHud";
import { useSystemHud } from "../../features/hud/useSystemHud";
import { TranslatePage } from "../../features/translate/TranslatePage";
import { useTodos } from "../../features/todos/useTodos";
import { useIslandWindow } from "./useIslandWindow";
import { getExpandedIslandHeight } from "./expandedHeight";
import { getIslandStageStyle } from "./stageStyle";
import { useCollapsedTodo } from "./useCollapsedTodo";
import { useIslandKeyboard } from "./useIslandKeyboard";
import { useIslandNavigation } from "./useIslandNavigation";
// Must stay the last import: IslandApp.css overrides the feature styles above.
import "./IslandApp.css";
// Notch theme sits on top of everything above.
import "../../styles/notch.css";
import "../../styles/notch-extra.css";

export function IslandApp() {
  const t = useTranslation();
  const {
    mode,
    isTucked,
    page,
    setPage,
    collapseIsland,
    tuckIsland,
    revealIsland,
    openIslandPage,
    toggleClipboardHistory,
  } = useIslandNavigation();
  const qqNotifications = useQQNotifications(mode === "collapsed" && !isTucked);
  const wechatReminders = useWeChatReminders(mode === "collapsed" && !isTucked);
  const qqMail = useQQMail(mode === "collapsed" && !isTucked);
  const [messageSource, setMessageSource] = useState<MessageView>("qq");
  const {
    mediaState,
    isMediaTrackChanging,
    mediaCommandError,
    musicSourcePriority,
    runMediaCommand,
    playbackPositionMs,
    seek,
    reorderMusicSource,
    removeMusicSource,
  } = useMediaState();
  const lyrics = useLyrics(mediaState, playbackPositionMs);
  const focus = useFocusTimer();
  const quota = useQuota();
  const devices = useDevices();
  const attention = useAttention();
  const toasts = useRecentNotifications(true);
  const hud = useSystemHud();
  const [toastBanner, setToastBanner] = useState<string | null>(null);
  const seenToastIds = useRef<number[]>([]);

  useEffect(() => {
    const newest = toasts.items[0];
    if (!newest || seenToastIds.current.includes(newest.id)) {
      return;
    }
    seenToastIds.current = [...seenToastIds.current.slice(-30), newest.id];
    setToastBanner(`${newest.app} · ${newest.title}`);
    const timer = window.setTimeout(() => setToastBanner(null), 2000);
    return () => window.clearTimeout(timer);
  }, [toasts.items]);


  const batteryWarning = devices.devices.reduce<{ name: string; battery: number } | null>(
    (lowest, device) =>
      device.battery === null
        ? lowest
        : !lowest || device.battery < lowest.battery
          ? { name: device.name, battery: device.battery }
          : lowest,
    null,
  );
  const lowBattery = batteryWarning && batteryWarning.battery <= 20 ? batteryWarning : null;
  const [musicSettingsOpen, setMusicSettingsOpen] = useState(false);
  const agentStatus = useAgentStatus();
  const [settings, setSettings] = useIslandSettings();

  const openSavePathSettings = useCallback(() => {
    openSettingsWindow("savePath");
  }, []);

  const { todos, activeTodoId, todoPageMode, notebookProps } = useTodos({
    carryOverIncompleteTodos: settings.carryOverIncompleteTodos,
    onStartTodo: collapseIsland,
    onMissingSaveDirectory: openSavePathSettings,
  });

  const { collapsedTaskTitle, collapsedTodoCount, collapsedIslandWidth } =
    useCollapsedTodo(
      todos,
      activeTodoId,
      settings,
      mode !== "collapsed" || isTucked || !settings.showCollapsedText ||
        Boolean(qqNotifications.preview || wechatReminders.previewReceivedAt !== null || qqMail.preview),
    );
  const expandedIslandHeight = getExpandedIslandHeight({
    page,
    todoPageMode,
    todos,
    musicSettingsOpen,
    hasMediaCommandError: Boolean(mediaCommandError),
    messageSource,
    isReadingMail: Boolean(qqMail.selectedMail),
  });
  const stageStyle = useMemo(
    () => getIslandStageStyle(settings, mode, collapsedIslandWidth, expandedIslandHeight),
    [collapsedIslandWidth, expandedIslandHeight, mode, settings],
  );

  useIdleTuck(settings.autoTuck, settings.autoTuckSeconds, isTucked, `${mode}:${page}`, tuckIsland);

  const closeMailReader = qqMail.closeReader;
  const openMessages = useCallback((source: MessageSource) => {
    closeMailReader();
    setMessageSource(source);
    openIslandPage("qq");
  }, [closeMailReader, openIslandPage]);

  const {
    clipboardHistory,
    copyClipboardHistoryItem,
    toggleClipboardHistoryFavorite,
    updateClipboardHistoryItemNote,
    deleteClipboardHistoryItem,
    clearClipboardHistoryItems,
  } = useClipboardHistory(toggleClipboardHistory);

  useEffect(() => {
    if (page !== "music") {
      setMusicSettingsOpen(false);
    }
  }, [page]);

  const {
    isPositionDetached,
    nativeGlassState,
    minimizeIsland,
    startIslandDrag,
    resetIslandPosition,
  } = useIslandWindow({
    mode,
    isTucked,
    settings,
    setSettings,
    expandedIslandHeight,
    collapsedIslandWidth,
    onCollapse: collapseIsland,
  });

  useIslandKeyboard(
    clipboardHistory.settings.shortcutEnabled,
    clipboardHistory.settings.shortcut,
    toggleClipboardHistory,
    collapseIsland,
  );

  const agentVisualState = useMemo(
    () => getAgentVisualState(agentStatus),
    [agentStatus],
  );
  const agentStatusLabel = useMemo(
    () => getAgentStatusLabel(agentStatus, t),
    [agentStatus, t],
  );

  const openTranslator = useCallback(() => {
    void toggleTranslationWindow().catch((error) => {
      console.error("Failed to open translation", error);
    });
  }, []);

  return (
    <main className={`stage stage--font-${settings.fontFamily}`} style={stageStyle}>
      <IslandShell
        qqMail={qqMail}
        qqNotifications={qqNotifications}
        wechatReminders={wechatReminders}
        onOpenMessages={openMessages}
        mode={mode}
        page={page}
        appearanceMode={settings.appearanceMode}
        nativeGlassState={nativeGlassState}
        isTucked={isTucked}
        isDetached={isPositionDetached || settings.marginY > 0}
        showTitle={settings.showTitle}
        showCollapsedText={settings.showCollapsedText}
        collapsedTaskTitle={collapsedTaskTitle}
        collapsedTodoCount={collapsedTodoCount}
        mediaState={mediaState}
        lyrics={lyrics}
        batteryWarning={lowBattery}
        attentionPending={attention.pendingCount > 0}
        toastBanner={toastBanner}
        agentVisualState={agentVisualState}
        agentStatusLabel={agentStatusLabel}
        onOpenPage={openIslandPage}
        onWindowDragStart={startIslandDrag}
        onCollapse={collapseIsland}
        onResetPosition={resetIslandPosition}
        onMinimize={minimizeIsland}
        onOpenTranslator={openTranslator}
        onOpenSettings={openSettingsWindow}
        onTuck={tuckIsland}
        onReveal={revealIsland}
        onPageChange={setPage}
      >
        {page === "home" && (
          <HomePanel
            mediaState={mediaState}
            lyrics={lyrics}
            focus={focus}
            quota={quota}
            devices={devices}
            todos={todos}
            onPlayPause={() => void runMediaCommand("media_play_pause")}
            onNext={() => void runMediaCommand("media_next")}
            onPrevious={() => void runMediaCommand("media_previous")}
            hud={hud}
            onOpenPage={openIslandPage}
          />
        )}
        {page === "translate" && (
          <TranslatePage onOpenSettings={openSettingsWindow} />
        )}
        {page === "qq" && (
          <div className="message-panel">
            <MessagesPanel qqMail={qqMail} qqNotifications={qqNotifications} wechatReminders={wechatReminders} attention={attention} source={messageSource} onSourceChange={openMessages} />
          </div>
        )}
        {page === "music" && (
          <MusicPlayerPanel
            mediaState={mediaState}
            lyrics={lyrics}
            playbackPositionMs={playbackPositionMs}
            onSeek={seek}
            isTrackChanging={isMediaTrackChanging}
            commandError={mediaCommandError}
            sourcePriority={musicSourcePriority}
            settingsOpen={musicSettingsOpen}
            onToggleSettings={() => setMusicSettingsOpen((open) => !open)}
            onPlayPause={() => void runMediaCommand("media_play_pause")}
            onNext={() => void runMediaCommand("media_next")}
            onPrevious={() => void runMediaCommand("media_previous")}
            onReorderSource={reorderMusicSource}
            onRemoveSource={removeMusicSource}
          />
        )}
        {page === "clipboard" && (
          <ClipboardHistoryPanel
            snapshot={clipboardHistory}
            onCopyItem={copyClipboardHistoryItem}
            onToggleFavorite={(id) => void toggleClipboardHistoryFavorite(id)}
            onUpdateNote={updateClipboardHistoryItemNote}
            onDeleteItem={(id) => void deleteClipboardHistoryItem(id)}
            onClear={() => void clearClipboardHistoryItems()}
          />
        )}
        {page === "todo" && (
          <TodoNotebook
            {...notebookProps}
            enableTodoReorder={settings.enableTodoReorder}
          />
        )}
      </IslandShell>
      <SystemHud flash={hud.flash} />
    </main>
  );
}
