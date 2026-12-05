import { useCallback, useEffect, useRef, useState } from "react";
import { listBluetoothBatteries, type DeviceBattery } from "./api";

const POLL_MS = 30_000;

export function useDevices() {
  const [devices, setDevices] = useState<DeviceBattery[]>([]);
  const [status, setStatus] = useState<"idle" | "ready" | "error">("idle");
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) {
      return;
    }
    inFlight.current = true;
    try {
      const list = await listBluetoothBatteries();
      setDevices(list);
      setStatus("ready");
    } catch (error) {
      console.error("Failed to read Bluetooth batteries", error);
      setStatus("error");
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  return { devices, status, refresh };
}
