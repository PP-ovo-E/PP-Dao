import { useState } from "react";
import { Bluetooth, Headphones, Keyboard, Mouse, Smartphone } from "lucide-react";
import { useTranslation } from "../../i18n";
import type { useDevices } from "./useDevices";
import "./DeviceCard.css";

type DeviceState = ReturnType<typeof useDevices>;

const MANUAL_KEY = "pp-dao-manual-battery";

function readManual(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(MANUAL_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    return parsed && typeof parsed === "object" ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function writeManual(map: Record<string, number>) {
  try {
    window.localStorage.setItem(MANUAL_KEY, JSON.stringify(map));
  } catch {
    // Best effort.
  }
}

function deviceIcon(name: string) {
  const value = name.toLowerCase();
  if (/(耳机|headset|buds|airpods|ows|earphone)/.test(value)) return Headphones;
  if (/(鼠标|mouse)/.test(value)) return Mouse;
  if (/(键盘|keyboard)/.test(value)) return Keyboard;
  if (/(手机|phone|iphone|android)/.test(value)) return Smartphone;
  return Bluetooth;
}

export function DeviceCard({ devices }: { devices: DeviceState }) {
  const t = useTranslation();
  const [manual, setManual] = useState<Record<string, number>>(readManual);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const commit = (name: string) => {
    const value = Number.parseInt(draft, 10);
    if (Number.isFinite(value)) {
      const next = { ...manual, [name]: Math.max(0, Math.min(100, value)) };
      setManual(next);
      writeManual(next);
    }
    setEditing(null);
    setDraft("");
  };

  return (
    <section className="home-card home-card--devices">
      <header className="home-card__head">
        <span className="home-card__title">
          <Bluetooth size={12} strokeWidth={2} aria-hidden="true" />
          {t.home.devices}
        </span>
        <span className="home-card__meta">
          {devices.devices.length > 0 ? devices.devices.length : ""}
        </span>
      </header>

      {devices.devices.length === 0 ? (
        <p className="device-empty">
          {devices.status === "error" ? t.home.devicesFailed : t.home.noDevices}
        </p>
      ) : (
        <ul className="device-list">
          {devices.devices.map((device) => {
            const value = device.battery ?? manual[device.name] ?? null;
            const Icon = deviceIcon(device.name);
            return (
              <li className="device-row" key={device.name}>
                <span
                  className={`device-ring${value === null ? " device-ring--unknown" : ""}`}
                  aria-hidden="true"
                  style={{
                    background:
                      value === null
                        ? "rgba(255, 255, 255, 0.12)"
                        : `conic-gradient(${value <= 20 ? "#f87171" : "#7fe3ff"} ${value * 3.6}deg, rgba(255, 255, 255, 0.14) 0deg)`,
                  }}
                >
                  <span className="device-ring__inner" />
                  <span className="device-ring__icon">
                    <Icon size={12} strokeWidth={2.2} />
                  </span>
                </span>
                <span className="device-row__name" title={device.name}>
                  {device.name}
                </span>
                {editing === device.name ? (
                  <input
                    className="device-row__input"
                    value={draft}
                    inputMode="numeric"
                    autoFocus
                    aria-label={t.home.connected}
                    onChange={(event) => setDraft(event.target.value.replace(/[^\d]/g, ""))}
                    onBlur={() => commit(device.name)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        commit(device.name);
                      }
                      if (event.key === "Escape") {
                        setEditing(null);
                      }
                    }}
                  />
                ) : (
                  <button
                    className={`device-row__value${value === null ? " device-row__value--manual" : ""}`}
                    type="button"
                    title={value === null ? "点此手动填写电量" : undefined}
                    disabled={value !== null}
                    onClick={() => {
                      if (value === null) {
                        setEditing(device.name);
                        setDraft("");
                      }
                    }}
                  >
                    {value === null ? t.home.connected : `${value}%`}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
