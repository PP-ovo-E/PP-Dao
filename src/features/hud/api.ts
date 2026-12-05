import { invoke } from "@tauri-apps/api/core";

export type SystemHud = {
  volume: number;
  muted: boolean;
  brightness: number | null;
};

export function readSystemHud() {
  return invoke<SystemHud>("read_system_hud");
}

export function setSystemVolume(percent: number) {
  return invoke<void>("set_system_volume", { percent });
}
