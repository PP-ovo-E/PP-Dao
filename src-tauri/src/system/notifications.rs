//! Reads recent Windows toast notifications from the local notification database.
//!
//! The database is locked by the notification service, so we copy it first and
//! query the copy. Only text content is read; nothing is modified or uploaded.

use rusqlite::{params, Connection, OpenFlags};
use serde::Serialize;
use std::io::{Read, Write};

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToastNotification {
    id: i64,
    app: String,
    app_id: String,
    title: String,
    body: String,
    received_at: i64,
}

fn database_path() -> Result<std::path::PathBuf, String> {
    let base = std::env::var("LOCALAPPDATA").map_err(|_| "LOCALAPPDATA is missing".to_string())?;
    Ok(std::path::Path::new(&base)
        .join("Microsoft")
        .join("Windows")
        .join("Notifications")
        .join("wpndatabase.db"))
}

fn copy_database() -> Result<std::path::PathBuf, String> {
    let source = database_path()?;
    let mut file = std::fs::File::open(&source).map_err(|error| format!("open db: {error}"))?;
    let mut buffer = Vec::new();
    file.read_to_end(&mut buffer)
        .map_err(|error| format!("read db: {error}"))?;
    let target = std::env::temp_dir().join("pp-dao-wpndatabase.db");
    std::fs::File::create(&target)
        .and_then(|mut handle| handle.write_all(&buffer))
        .map_err(|error| format!("write db copy: {error}"))?;
    Ok(target)
}

fn decode_entities(value: &str) -> String {
    value
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
        .replace("&amp;", "&")
}

/// Extracts the `<text>` values of a toast payload in document order.
fn payload_texts(payload: &str) -> Vec<String> {
    let mut texts = Vec::new();
    let mut rest = payload;
    while let Some(start) = rest.find("<text") {
        let after = &rest[start..];
        let Some(open_end) = after.find('>') else {
            break;
        };
        let content = &after[open_end + 1..];
        let Some(close) = content.find("</text>") else {
            break;
        };
        let value = decode_entities(content[..close].trim());
        if !value.is_empty() {
            texts.push(value.replace("\r\n", "\n"));
        }
        rest = &content[close + 7..];
    }
    texts
}

fn friendly_app(app_id: &str) -> String {
    let lower = app_id.to_lowercase();
    let known = [
        ("douyin", "抖音"),
        ("bilibili", "Bilibili"),
        ("weixin", "微信"),
        ("wechat", "微信"),
        ("wework", "企业微信"),
        ("dingtalk", "钉钉"),
        ("feishu", "飞书"),
        ("telegram", "Telegram"),
        ("discord", "Discord"),
        ("qq", "QQ"),
        ("mail", "邮件"),
    ];
    for (needle, label) in known {
        if lower.contains(needle) {
            return label.to_string();
        }
    }
    let trimmed = app_id
        .rsplit('!')
        .next()
        .unwrap_or(app_id)
        .trim_end_matches(".exe");
    trimmed.to_string()
}

#[tauri::command]
pub fn read_recent_notifications(limit: Option<u32>) -> Result<Vec<ToastNotification>, String> {
    let limit = limit.unwrap_or(12).clamp(1, 50);
    let path = copy_database()?;
    let connection = Connection::open_with_flags(&path, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|error| format!("open copy: {error}"))?;

    let mut statement = connection
        .prepare(
            "SELECT n.Id, n.Payload, n.ArrivalTime, h.PrimaryId
             FROM Notification n
             LEFT JOIN NotificationHandler h ON h.RecordId = n.HandlerId
             ORDER BY n.ArrivalTime DESC
             LIMIT ?1",
        )
        .map_err(|error| format!("prepare: {error}"))?;

    let rows = statement
        .query_map(params![limit], |row| {
            let id: i64 = row.get(0)?;
            let payload: Vec<u8> = row.get::<_, Option<Vec<u8>>>(1)?.unwrap_or_default();
            let received_at: i64 = row.get(2).unwrap_or_default();
            let app_id: String = row.get::<_, Option<String>>(3)?.unwrap_or_default();
            Ok((id, payload, received_at, app_id))
        })
        .map_err(|error| format!("query: {error}"))?;

    let mut items = Vec::new();
    for row in rows.flatten() {
        let (id, payload, received_at, app_id) = row;
        let payload = String::from_utf8_lossy(&payload).into_owned();
        let texts = payload_texts(&payload);
        if texts.is_empty() {
            continue;
        }
        let title = texts.first().cloned().unwrap_or_default();
        let body = texts[1..].join(" · ");
        items.push(ToastNotification {
            id,
            app: friendly_app(&app_id),
            app_id,
            title,
            body,
            // Windows FILETIME (100 ns ticks since 1601) to Unix milliseconds.
            received_at: received_at / 10_000 - 11_644_473_600_000,
        });
    }
    Ok(items)
}
