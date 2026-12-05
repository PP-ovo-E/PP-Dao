//! Reads API credentials that the local Codex / Claude CLIs already stored, so
//! the quota card can be filled without hunting for keys.

use serde::Serialize;
use std::{fs, path::PathBuf};

use super::windows_home_dir;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CliCredential {
    pub(super) provider: String,
    pub(super) key: String,
    pub(super) source: String,
}

#[tauri::command]
pub fn read_cli_credentials() -> Result<Vec<CliCredential>, String> {
    let home = windows_home_dir()?;
    let mut found = Vec::new();

    if let Some(credential) = read_codex(&home) {
        found.push(credential);
    }
    if let Some(credential) = read_claude(&home) {
        found.push(credential);
    }

    Ok(found)
}

fn read_codex(home: &PathBuf) -> Option<CliCredential> {
    let path = home.join(".codex").join("auth.json");
    let text = fs::read_to_string(&path).ok()?;
    let value: serde_json::Value = serde_json::from_str(&text).ok()?;

    let key = value
        .get("OPENAI_API_KEY")
        .and_then(|item| item.as_str())
        .filter(|item| !item.trim().is_empty())
        .or_else(|| {
            value
                .get("tokens")
                .and_then(|tokens| tokens.get("access_token"))
                .and_then(|item| item.as_str())
        })?
        .trim()
        .to_string();

    Some(CliCredential {
        provider: "Codex".to_string(),
        key,
        source: path.display().to_string(),
    })
}

fn read_claude(home: &PathBuf) -> Option<CliCredential> {
    let candidates = [
        home.join(".claude").join(".credentials.json"),
        home.join(".claude.json"),
    ];

    for path in candidates {
        let Ok(text) = fs::read_to_string(&path) else {
            continue;
        };
        let Ok(value) = serde_json::from_str::<serde_json::Value>(&text) else {
            continue;
        };
        let key = value
            .get("claudeAiOauth")
            .and_then(|oauth| oauth.get("accessToken"))
            .and_then(|item| item.as_str())
            .or_else(|| {
                value
                    .get("oauthAccount")
                    .and_then(|account| account.get("accessToken"))
                    .and_then(|item| item.as_str())
            })
            .map(str::trim)
            .filter(|item| !item.is_empty());

        if let Some(key) = key {
            return Some(CliCredential {
                provider: "Claude".to_string(),
                key: key.to_string(),
                source: path.display().to_string(),
            });
        }
    }

    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn missing_files_are_not_an_error() {
        let home = std::env::temp_dir().join("pp-dao-credential-probe-empty");
        assert!(read_codex(&home).is_none());
        assert!(read_claude(&home).is_none());
    }
}
