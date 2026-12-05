import type { AttentionSource } from "./api";

export const ATTENTION_STORAGE_KEY = "pp-dao-attention-sources";

/** Apps that are watched for taskbar "needs attention" flashes by default. */
export const DEFAULT_SOURCES: AttentionSource[] = [
  { id: "wechat", label: "微信", executable: "Weixin.exe" },
  { id: "qq", label: "QQ", executable: "QQ.exe" },
  { id: "douyin", label: "抖音", executable: "Douyin.exe" },
];

/** Built-in apps that are no longer offered unless the user adds one back. */
const RETIRED_IDS = new Set(["wecom", "dingtalk", "feishu", "telegram", "discord", "whatsapp"]);

export function loadSources(): AttentionSource[] {
  try {
    const raw = window.localStorage.getItem(ATTENTION_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_SOURCES;
    }
    const parsed = JSON.parse(raw) as AttentionSource[];
    if (!Array.isArray(parsed)) {
      return DEFAULT_SOURCES;
    }
    const stored = parsed
      .filter(
        (item) =>
          typeof item?.id === "string" &&
          typeof item?.label === "string" &&
          typeof item?.executable === "string",
      )
      // Drop built-ins that were removed from the defaults; custom apps stay.
      .filter((item) => !RETIRED_IDS.has(item.id));
    const missing = DEFAULT_SOURCES.filter(
      (source) => !stored.some((item) => item.id === source.id),
    );
    return [...stored, ...missing];
  } catch {
    return DEFAULT_SOURCES;
  }
}

export function saveSources(sources: AttentionSource[]) {
  try {
    window.localStorage.setItem(ATTENTION_STORAGE_KEY, JSON.stringify(sources));
  } catch {
    // Storage is best-effort.
  }
}
