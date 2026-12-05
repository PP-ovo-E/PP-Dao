import { invoke } from "@tauri-apps/api/core";

/** Opens the Windows snipping overlay; the capture lands in the clipboard. */
export function openScreenshotTool() {
  return invoke("open_screenshot_tool");
}
