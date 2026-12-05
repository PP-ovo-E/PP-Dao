//! Small Windows quick actions surfaced on the overview page.

use std::{os::windows::process::CommandExt, process::Command};

use super::CREATE_NO_WINDOW;

/// Opens the Windows snipping overlay so the result lands in the clipboard.
#[tauri::command]
pub fn open_screenshot_tool() -> Result<(), String> {
    Command::new("cmd")
        .creation_flags(CREATE_NO_WINDOW)
        .args(["/c", "start", "", "ms-screenclip:"])
        .spawn()
        .map(|_| ())
        .map_err(|error| format!("Failed to launch the snipping tool: {error}"))
}
