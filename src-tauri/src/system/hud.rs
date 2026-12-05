//! System HUD values: master output volume and screen brightness.

use serde::Serialize;
use windows::{
    Win32::{
        Foundation::HWND,
        Graphics::Gdi::MonitorFromWindow,
        Media::Audio::{
            eConsole, eRender, Endpoints::IAudioEndpointVolume, IMMDeviceEnumerator, MMDeviceEnumerator,
        },
        System::Com::{
            CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_APARTMENTTHREADED,
        },
        Graphics::Gdi::MONITOR_DEFAULTTONEAREST,
    },
};

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemHud {
    volume: u8,
    muted: bool,
    brightness: Option<u8>,
}

fn with_com<T>(action: impl FnOnce() -> T) -> T {
    let initialized = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED).is_ok() };
    let result = action();
    if initialized {
        unsafe { CoUninitialize() };
    }
    result
}

fn endpoint_volume() -> Result<IAudioEndpointVolume, String> {
    unsafe {
        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|error| format!("enumerator: {error}"))?;
        let device = enumerator
            .GetDefaultAudioEndpoint(eRender, eConsole)
            .map_err(|error| format!("device: {error}"))?;
        device
            .Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None)
            .map_err(|error| format!("activate: {error}"))
    }
}

fn read_volume() -> Result<(u8, bool), String> {
    unsafe {
        let volume = endpoint_volume()?;
        let level = volume
            .GetMasterVolumeLevelScalar()
            .map_err(|error| format!("level: {error}"))?;
        let muted = volume.GetMute().map(|value| value.as_bool()).unwrap_or(false);
        Ok(((level * 100.0).round() as u8, muted))
    }
}

fn write_volume(percent: u8) -> Result<(), String> {
    unsafe {
        let volume = endpoint_volume()?;
        let scalar = (percent.min(100) as f32) / 100.0;
        volume
            .SetMasterVolumeLevelScalar(scalar, std::ptr::null())
            .map_err(|error| format!("set level: {error}"))?;
        if percent > 0 {
            let _ = volume.SetMute(false, std::ptr::null());
        }
        Ok(())
    }
}

/// Brightness of the monitor that hosts the island window (works for external
/// monitors too, because DDC/CI needs the *physical* monitor handle).
fn read_brightness(window: Option<isize>) -> Option<u8> {
    use windows::Win32::Devices::Display::{
        DestroyPhysicalMonitors, GetMonitorBrightness, GetNumberOfPhysicalMonitorsFromHMONITOR,
        GetPhysicalMonitorsFromHMONITOR, PHYSICAL_MONITOR,
    };

    let hwnd = HWND(window.unwrap_or_default() as *mut _);
    unsafe {
        let monitor = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
        let mut count = 0u32;
        if GetNumberOfPhysicalMonitorsFromHMONITOR(monitor, &mut count).is_err() || count == 0 {
            return None;
        }
        let mut monitors = vec![PHYSICAL_MONITOR::default(); count as usize];
        if GetPhysicalMonitorsFromHMONITOR(monitor, &mut monitors).is_err() {
            return None;
        }
        let mut result = None;
        for physical in &monitors {
            let mut min = 0u32;
            let mut current = 0u32;
            let mut max = 0u32;
            if GetMonitorBrightness(physical.hPhysicalMonitor, &mut min, &mut current, &mut max) == 0
                && max > min
            {
                let percent =
                    (current.saturating_sub(min) as f32 / (max - min) as f32 * 100.0).round();
                result = Some(percent.clamp(0.0, 100.0) as u8);
                break;
            }
        }
        let _ = DestroyPhysicalMonitors(&monitors);
        result
    }
}

#[tauri::command]
pub fn read_system_hud(window: tauri::WebviewWindow) -> SystemHud {
    let handle = window.hwnd().ok().map(|value| value.0 as isize);
    let (volume, muted) = with_com(|| read_volume().unwrap_or((0, false)));
    SystemHud {
        volume,
        muted,
        brightness: read_brightness(handle),
    }
}

#[tauri::command]
pub fn set_system_volume(percent: u8) -> Result<(), String> {
    with_com(|| write_volume(percent))
}
