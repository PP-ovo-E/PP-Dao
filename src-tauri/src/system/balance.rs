//! Platform balance lookup for the overview card.

use serde::Serialize;
use std::time::Duration;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Balance {
    pub(super) amount: f64,
    pub(super) currency: String,
    pub(super) raw: String,
}

const REQUEST_TIMEOUT: Duration = Duration::from_secs(12);
const USER_AGENT: &str = "PP-Dao/1.0 (Windows; balance)";

/// Queries a JSON balance endpoint. `json_path` is a dotted path such as
/// `balance_infos.0.total_balance` or `data.balance`.
#[tauri::command]
pub async fn query_balance(
    endpoint: String,
    api_key: String,
    json_path: String,
    divisor: f64,
) -> Result<Balance, String> {
    let endpoint = endpoint.trim().to_string();
    if endpoint.is_empty() {
        return Err("请先填写额度查询地址".to_string());
    }
    if !(endpoint.starts_with("https://") || endpoint.starts_with("http://")) {
        return Err("地址需要以 https:// 或 http:// 开头".to_string());
    }

    let client = reqwest::Client::builder()
        .timeout(REQUEST_TIMEOUT)
        .user_agent(USER_AGENT)
        .build()
        .map_err(|error| format!("无法创建请求客户端：{error}"))?;

    let mut request = client.get(&endpoint);
    let key = api_key.trim();
    if !key.is_empty() {
        request = request.bearer_auth(key);
    }

    let response = request
        .send()
        .await
        .map_err(|error| format!("请求失败：{error}"))?;

    let status = response.status();
    let body = response
        .text()
        .await
        .map_err(|error| format!("读取响应失败：{error}"))?;

    if !status.is_success() {
        let snippet: String = body.chars().take(160).collect();
        return Err(format!("HTTP {status}：{snippet}"));
    }

    let value: serde_json::Value =
        serde_json::from_str(&body).map_err(|error| format!("返回内容不是合法 JSON：{error}"))?;

    let path = if json_path.trim().is_empty() {
        "balance"
    } else {
        json_path.trim()
    };

    let node = lookup_path(&value, path)
        .ok_or_else(|| format!("JSON 里找不到字段 {path}，请检查路径"))?;

    let raw_value = match node {
        serde_json::Value::Number(number) => number.as_f64(),
        serde_json::Value::String(text) => text.trim().replace(',', "").parse::<f64>().ok(),
        _ => None,
    }
    .ok_or_else(|| format!("字段 {path} 不是数字：{node}"))?;

    let scale = if divisor.is_finite() && divisor > 0.0 {
        divisor
    } else {
        1.0
    };

    let currency = find_currency(&value, path).unwrap_or_default();

    Ok(Balance {
        amount: raw_value / scale,
        currency,
        raw: body.chars().take(600).collect(),
    })
}

fn find_currency(root: &serde_json::Value, path: &str) -> Option<String> {
    let mut parts: Vec<&str> = path.split('.').collect();
    while !parts.is_empty() {
        parts.pop();
        let mut candidate = parts.join(".");
        candidate.push_str(".currency");
        if let Some(node) = lookup_path(root, &candidate) {
            if let Some(text) = node.as_str() {
                return Some(text.to_string());
            }
        }
    }
    root.get("currency").and_then(|value| value.as_str()).map(str::to_string)
}

/// Walks `a.b.0.c` through objects and arrays.
pub(super) fn lookup_path<'a>(root: &'a serde_json::Value, path: &str) -> Option<&'a serde_json::Value> {
    let mut current = root;
    for segment in path.trim().trim_matches('.').split('.') {
        if segment.is_empty() {
            continue;
        }
        current = match current {
            serde_json::Value::Object(map) => map.get(segment)?,
            serde_json::Value::Array(items) => items.get(segment.parse::<usize>().ok()?)?,
            _ => return None,
        };
    }
    Some(current)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn walks_objects_and_arrays() {
        let value = json!({
            "data": { "balance": 12.5, "items": [{"total": "1,234.50"}] },
            "balance_infos": [{ "currency": "CNY", "total_balance": "38.42" }]
        });
        assert_eq!(lookup_path(&value, "data.balance"), Some(&json!(12.5)));
        assert_eq!(lookup_path(&value, "data.items.0.total"), Some(&json!("1,234.50")));
        assert_eq!(lookup_path(&value, "balance_infos.0.currency"), Some(&json!("CNY")));
        assert_eq!(lookup_path(&value, "data.missing"), None);
        assert_eq!(lookup_path(&value, "data.items.9.total"), None);
    }

    #[test]
    fn finds_currency_next_to_the_value() {
        let value = json!({ "balance_infos": [{ "currency": "USD", "total_balance": 5 }] });
        assert_eq!(find_currency(&value, "balance_infos.0.total_balance"), Some("USD".to_string()));
        assert_eq!(find_currency(&value, "balance_infos.0"), None);
    }

    #[test]
    fn accepts_numeric_strings_with_separators() {
        let value = json!({ "credit": "1,234.50" });
        let node = lookup_path(&value, "credit").unwrap();
        let parsed = node.as_str().unwrap().trim().replace(',', "").parse::<f64>().unwrap();
        assert!((parsed - 1234.5).abs() < f64::EPSILON);
    }
}
