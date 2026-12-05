//! Watch taskbar "needs attention" flashes for a user-configured list of apps.

use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    sync::{Mutex, OnceLock},
    thread,
    time::Duration,
};
use tauri::{AppHandle, Emitter};
use windows::{
    core::{w, BOOL},
    Win32::{
        Foundation::{HINSTANCE, HWND, LPARAM, LRESULT, WPARAM},
        System::LibraryLoader::GetModuleHandleW,
        UI::WindowsAndMessaging::{
            BringWindowToTop, CreateWindowExW, DefWindowProcW, DispatchMessageW, GetForegroundWindow,
            GetWindowTextW, IsIconic, PeekMessageW, RegisterClassW, RegisterShellHookWindow,
            RegisterWindowMessageW, SetForegroundWindow, ShowWindow, TranslateMessage, UnregisterClassW,
            HSHELL_REDRAW, MSG, PM_REMOVE, SW_RESTORE, WNDCLASSW, WS_EX_NOACTIVATE,
            WS_EX_TOOLWINDOW, WS_POPUP,
        },
    },
};

const HSHELL_FLASH: u32 = HSHELL_REDRAW | 0x8000;

use crate::win32::process;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AttentionSource {
    pub(super) id: String,
    pub(super) label: String,
    /// Executable file name, e.g. `Telegram.exe`.
    pub(super) executable: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AttentionItem {
    pub(super) id: String,
    pub(super) label: String,
    pub(super) pending: bool,
    pub(super) title: Option<String>,
    pub(super) last_at: Option<u64>,
}

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AttentionSnapshot {
    pub(super) revision: u64,
    pub(super) items: Vec<AttentionItem>,
}

static SOURCES: OnceLock<Mutex<Vec<AttentionSource>>> = OnceLock::new();
static STATE: OnceLock<Mutex<HashMap<String, AttentionItem>>> = OnceLock::new();
static APP: OnceLock<AppHandle> = OnceLock::new();
static REVISION: OnceLock<Mutex<u64>> = OnceLock::new();

fn source_list() -> &'static Mutex<Vec<AttentionSource>> {
    SOURCES.get_or_init(|| Mutex::new(Vec::new()))
}

fn state() -> &'static Mutex<HashMap<String, AttentionItem>> {
    STATE.get_or_init(|| Mutex::new(HashMap::new()))
}

fn revision() -> &'static Mutex<u64> {
    REVISION.get_or_init(|| Mutex::new(0))
}

fn now_millis() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|value| value.as_millis() as u64)
        .unwrap_or_default()
}

fn snapshot() -> AttentionSnapshot {
    let items = state().lock().map(|guard| guard.clone()).unwrap_or_default();
    let revision = revision().lock().map(|guard| *guard).unwrap_or_default();
    AttentionSnapshot {
        revision,
        items: source_list()
            .lock()
            .map(|guard| {
                guard
                    .iter()
                    .map(|source| {
                        items.get(&source.id).cloned().unwrap_or(AttentionItem {
                            id: source.id.clone(),
                            label: source.label.clone(),
                            pending: false,
                            title: None,
                            last_at: None,
                        })
                    })
                    .collect()
            })
            .unwrap_or_default(),
    }
}

fn emit_snapshot() {
    if let Some(app) = APP.get() {
        let _ = app.emit("attention-changed", snapshot());
    }
}

fn mark_pending(window: HWND) {
    unsafe {
        let Ok(path) = process::image_path(process::window_process_id(window))
            .ok_or(())
            .map_err(|_| ())
        else {
            return;
        };
        let file = std::path::Path::new(&path)
            .file_name()
            .map(|name| name.to_string_lossy().to_lowercase())
            .unwrap_or_default();
        let title = window_title(window);

        let Some(source) = source_list()
            .lock()
            .ok()
            .and_then(|guard| {
                guard
                    .iter()
                    .find(|source| source.executable.to_lowercase() == file)
                    .cloned()
            })
        else {
            return;
        };

        if let Ok(mut guard) = state().lock() {
            guard.insert(
                source.id.clone(),
                AttentionItem {
                    id: source.id.clone(),
                    label: source.label.clone(),
                    pending: true,
                    title,
                    last_at: Some(now_millis()),
                },
            );
        }
        if let Ok(mut guard) = revision().lock() {
            *guard += 1;
        }
        emit_snapshot();
    }
}

unsafe fn window_title(window: HWND) -> Option<String> {
    let mut buffer = [0u16; 512];
    let length = GetWindowTextW(window, &mut buffer);
    if length <= 0 {
        return None;
    }
    Some(String::from_utf16_lossy(&buffer[..length as usize]))
}

unsafe extern "system" fn window_proc(
    window: HWND,
    message: u32,
    kind: WPARAM,
    target: LPARAM,
) -> LRESULT {
    static MESSAGE: OnceLock<u32> = OnceLock::new();
    let shell_message = *MESSAGE.get_or_init(|| RegisterWindowMessageW(w!("SHELLHOOK")));
    if message == shell_message && kind.0 == HSHELL_FLASH as usize {
        let flashed = HWND(target.0 as *mut _);
        if flashed != GetForegroundWindow() {
            mark_pending(flashed);
        }
    }
    DefWindowProcW(window, message, kind, target)
}

fn spawn_listener() {
    thread::spawn(|| unsafe {
        let Ok(instance) = GetModuleHandleW(None) else {
            return;
        };
        let instance = HINSTANCE(instance.0);
        let class = WNDCLASSW {
            hInstance: instance,
            lpszClassName: w!("PPDaoAttentionSource"),
            lpfnWndProc: Some(window_proc),
            ..Default::default()
        };
        if RegisterClassW(&class) == 0 {
            return;
        }
        let Ok(window) = CreateWindowExW(
            WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
            class.lpszClassName,
            w!(""),
            WS_POPUP,
            0,
            0,
            0,
            0,
            None,
            None,
            Some(instance),
            None,
        ) else {
            let _ = UnregisterClassW(class.lpszClassName, Some(instance));
            return;
        };
        if RegisterShellHookWindow(window).ok().is_err() {
            return;
        }

        let mut message = MSG::default();
        loop {
            while PeekMessageW(&mut message, None, 0, 0, PM_REMOVE).as_bool() {
                let _ = TranslateMessage(&message);
                DispatchMessageW(&message);
            }
            thread::sleep(Duration::from_millis(40));
        }
    });
}

pub(crate) fn init(app: AppHandle) {
    let _ = APP.set(app);
    spawn_listener();
}

#[tauri::command]
pub fn get_attention_state() -> AttentionSnapshot {
    snapshot()
}

#[tauri::command]
pub fn set_attention_sources(sources: Vec<AttentionSource>) -> AttentionSnapshot {
    if let Ok(mut guard) = source_list().lock() {
        *guard = sources;
    }
    if let Ok(mut guard) = state().lock() {
        guard.clear();
    }
    if let Ok(mut guard) = revision().lock() {
        *guard += 1;
    }
    snapshot()
}

#[tauri::command]
pub fn clear_attention_source(id: String) -> AttentionSnapshot {
    if let Ok(mut guard) = state().lock() {
        if let Some(item) = guard.get_mut(&id) {
            item.pending = false;
        }
    }
    if let Ok(mut guard) = revision().lock() {
        *guard += 1;
    }
    snapshot()
}

/// Brings the app window forward and clears its pending light.
#[tauri::command]
pub fn activate_attention_source(id: String) -> Result<AttentionSnapshot, String> {
    let executable = source_list()
        .lock()
        .ok()
        .and_then(|guard| {
            guard
                .iter()
                .find(|source| source.id == id)
                .map(|source| source.executable.clone())
        })
        .ok_or_else(|| "Unknown attention source".to_string())?;

    unsafe {
        let window = find_window(&executable);
        if let Some(window) = window {
            if IsIconic(window).as_bool() {
                let _ = ShowWindow(window, SW_RESTORE);
            }
            let _ = SetForegroundWindow(window);
            let _ = BringWindowToTop(window);
        }
    }

    Ok(clear_attention_source(id))
}

unsafe fn find_window(executable: &str) -> Option<HWND> {
    use windows::Win32::UI::WindowsAndMessaging::{EnumWindows, IsWindowVisible};

    struct Search<'a> {
        executable: &'a str,
        found: Option<HWND>,
    }

    unsafe extern "system" fn callback(window: HWND, lparam: LPARAM) -> BOOL {
        let search = &mut *(lparam.0 as *mut Search);
        if !IsWindowVisible(window).as_bool() {
            return BOOL(1);
        }
        if let Some(path) = process::image_path(process::window_process_id(window)) {
            let file = std::path::Path::new(&path)
                .file_name()
                .map(|name| name.to_string_lossy().to_lowercase())
                .unwrap_or_default();
            if file == search.executable.to_lowercase() {
                search.found = Some(window);
                return BOOL(0);
            }
        }
        BOOL(1)
    }

    let mut search = Search {
        executable,
        found: None,
    };
    let _ = EnumWindows(Some(callback), LPARAM(&mut search as *mut _ as isize));
    search.found
}
