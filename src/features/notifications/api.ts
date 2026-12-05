import { invoke } from "@tauri-apps/api/core";

export type ToastNotification = {
  id: number;
  app: string;
  appId: string;
  title: string;
  body: string;
  receivedAt: number;
};

export function readRecentNotifications(limit = 12) {
  return invoke<ToastNotification[]>("read_recent_notifications", { limit });
}
