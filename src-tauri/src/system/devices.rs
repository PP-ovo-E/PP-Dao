//! Bluetooth device list: connected devices plus battery levels when reported.

use serde::Serialize;
use std::thread;
use windows::{
    Devices::{
        Bluetooth::{
            BluetoothConnectionStatus, BluetoothDevice, BluetoothLEDevice,
            GenericAttributeProfile::{
                GattCharacteristicUuids, GattCommunicationStatus, GattServiceUuids,
            },
        },
        Enumeration::DeviceInformation,
    },
    Storage::Streams::DataReader,
    Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_MULTITHREADED},
};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceBattery {
    pub(super) name: String,
    /// `None` when the device is connected but does not expose a battery level.
    pub(super) battery: Option<u8>,
}

/// Connected Bluetooth devices (classic and LE) with battery levels when available.
#[tauri::command]
pub async fn list_bluetooth_batteries() -> Result<Vec<DeviceBattery>, String> {
    tauri::async_runtime::spawn_blocking(read_batteries)
        .await
        .map_err(|error| format!("Failed to join the Bluetooth task: {error}"))?
}

fn read_batteries() -> Result<Vec<DeviceBattery>, String> {
    thread::spawn(|| unsafe {
        CoInitializeEx(None, COINIT_MULTITHREADED)
            .ok()
            .map_err(|error| format!("Failed to initialize WinRT: {error}"))?;
        let result = collect();
        CoUninitialize();
        result
    })
    .join()
    .map_err(|_| "The Bluetooth thread panicked.".to_string())?
}

unsafe fn collect() -> Result<Vec<DeviceBattery>, String> {
    let selectors = [
        BluetoothDevice::GetDeviceSelectorFromConnectionStatus(BluetoothConnectionStatus::Connected)
            .map_err(|error| format!("Failed to build the classic selector: {error}"))?,
        BluetoothLEDevice::GetDeviceSelectorFromConnectionStatus(BluetoothConnectionStatus::Connected)
            .map_err(|error| format!("Failed to build the Bluetooth selector: {error}"))?,
    ];

    let mut found: Vec<DeviceBattery> = Vec::new();

    for selector in selectors {
        let Ok(infos) = DeviceInformation::FindAllAsyncAqsFilter(&selector)
            .and_then(|operation| operation.get())
        else {
            continue;
        };
        for index in 0..infos.Size().unwrap_or(0) {
            let Ok(info) = infos.GetAt(index) else {
                continue;
            };
            let name = info.Name().map(|value| value.to_string()).unwrap_or_default();
            if name.trim().is_empty() || found.iter().any(|entry| entry.name == name) {
                continue;
            }
            let battery = read_battery(&info);
            found.push(DeviceBattery { name, battery });
        }
    }

    found.sort_by(|a, b| a.name.cmp(&b.name));
    Ok(found)
}

/// Reads the GATT battery level; any failure means "connected without battery".
unsafe fn read_battery(info: &DeviceInformation) -> Option<u8> {
    let id = info.Id().ok()?;
    let le_device = BluetoothLEDevice::FromIdAsync(&id)
        .and_then(|operation| operation.get())
        .ok()?;

    let characteristic_uuid = GattCharacteristicUuids::BatteryLevel().ok()?;

    // The GATT database is often empty right after connecting, so retry and
    // bypass the cache instead of failing on the first attempt.
    for attempt in 0..3 {
        if attempt > 0 {
            std::thread::sleep(std::time::Duration::from_millis(250));
        }

        let Ok(services_result) = le_device
            .GetGattServicesAsync()
            .and_then(|operation| operation.get())
        else {
            continue;
        };
        if services_result.Status().ok() != Some(GattCommunicationStatus::Success) {
            continue;
        }
        let Ok(services) = services_result.Services() else {
            continue;
        };

        for service_index in 0..services.Size().unwrap_or(0) {
            let Ok(service) = services.GetAt(service_index) else {
                continue;
            };
            let Ok(characteristics) = service
                .GetCharacteristicsForUuidAsync(characteristic_uuid)
                .and_then(|operation| operation.get())
            else {
                continue;
            };
            if characteristics.Status().ok() != Some(GattCommunicationStatus::Success) {
                continue;
            }
            let Ok(items) = characteristics.Characteristics() else {
                continue;
            };
            for item_index in 0..items.Size().unwrap_or(0) {
                let Ok(characteristic) = items.GetAt(item_index) else {
                    continue;
                };
                let Ok(read) = characteristic
                    .ReadValueAsync()
                    .and_then(|operation| operation.get())
                else {
                    continue;
                };
                if read.Status().ok() != Some(GattCommunicationStatus::Success) {
                    continue;
                }
                let Ok(buffer) = read.Value() else {
                    continue;
                };
                let Ok(reader) = DataReader::FromBuffer(&buffer) else {
                    continue;
                };
                let mut bytes = [0u8; 1];
                if reader.ReadBytes(&mut bytes).is_err() {
                    continue;
                }
                return Some(bytes[0].min(100));
            }
        }
    }

    None
}
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[ignore = "reads real Bluetooth devices"]
    fn lists_connected_device_batteries() {
        let devices = read_batteries().expect("bluetooth read failed");
        println!("devices: {devices:?}");
    }
}
