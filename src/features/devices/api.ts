import { invoke } from "@tauri-apps/api/core";

export type DeviceBattery = {
  name: string;
  battery: number | null;
};

export function listBluetoothBatteries() {
  return invoke<DeviceBattery[]>("list_bluetooth_batteries");
}
