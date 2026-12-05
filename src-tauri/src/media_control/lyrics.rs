//! Rolling lyrics for the music page: LRC lookup from public providers,
//! parsing and a small in-memory cache keyed by track identity.

use serde::Serialize;
use std::{
    collections::VecDeque,
    sync::{Mutex, OnceLock},
    time::Duration,
};

const MAX_CACHE_ENTRIES: usize = 64;
const REQUEST_TIMEOUT: Duration = Duration::from_secs(8);
const USER_AGENT: &str = "fly-island/0.2.20 (Windows; lyrics)";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct LyricLine {
    pub(super) time_ms: i64,
    pub(super) text: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Lyrics {
    pub(super) source: String,
    pub(super) synced: bool,
    pub(super) lines: Vec<LyricLine>,
}

impl Lyrics {
    fn empty() -> Self {
        Self {
            source: "none".to_string(),
            synced: false,
            lines: Vec::new(),
        }
    }

    fn new(source: &str, synced: bool, lines: Vec<LyricLine>) -> Self {
        Self {
            source: source.to_string(),
            synced,
            lines,
        }
    }
}

/// Cache of resolved lyrics; a miss for the same track is not retried until the
/// entry is evicted, which keeps track switches instant and avoids hammering
/// the providers when a song has no lyrics.
static CACHE: OnceLock<Mutex<VecDeque<(String, Lyrics)>>> = OnceLock::new();

fn cache_key(title: &str, artist: Option<&str>, duration_ms: i64) -> String {
    format!(
        "{}\u{1f}{}\u{1f}{}",
        title.trim(),
        artist.unwrap_or_default().trim(),
        (duration_ms / 1000).max(0)
    )
}

fn cache_get(key: &str) -> Option<Lyrics> {
    let cache = CACHE.get_or_init(|| Mutex::new(VecDeque::new()));
    let mut guard = cache.lock().ok()?;
    if let Some(index) = guard.iter().position(|(entry, _)| entry == key) {
        let entry = guard.remove(index)?;
        let lyrics = entry.1.clone();
        guard.push_front(entry);
        return Some(lyrics);
    }
    None
}

fn cache_put(key: String, lyrics: Lyrics) {
    let cache = CACHE.get_or_init(|| Mutex::new(VecDeque::new()));
    let Ok(mut guard) = cache.lock() else {
        return;
    };
    guard.push_front((key, lyrics));
    while guard.len() > MAX_CACHE_ENTRIES {
        guard.pop_back();
    }
}

/// Resolves lyrics for a track. Returns empty lyrics when no provider knows the
/// song, and a readable error only when every provider failed to answer.
pub(crate) async fn lookup(
    title: String,
    artist: Option<String>,
    duration_ms: i64,
) -> Result<Lyrics, String> {
    let title = title.trim().to_string();
    if title.is_empty() {
        return Ok(Lyrics::empty());
    }

    let key = cache_key(&title, artist.as_deref(), duration_ms);
    if let Some(cached) = cache_get(&key) {
        return Ok(cached);
    }

    let client = reqwest::Client::builder()
        .timeout(REQUEST_TIMEOUT)
        .user_agent(USER_AGENT)
        .build()
        .map_err(|error| format!("Failed to create the lyrics client: {error}"))?;

    let mut saw_error = false;

    match fetch_lrclib(&client, &title, artist.as_deref(), duration_ms).await {
        Ok(Some(lyrics)) => {
            cache_put(key, lyrics.clone());
            return Ok(lyrics);
        }
        Ok(None) => {}
        Err(error) => {
            saw_error = true;
            eprintln!("LRCLIB lyrics lookup failed: {error}");
        }
    }

    match fetch_netease(&client, &title, artist.as_deref()).await {
        Ok(Some(lyrics)) => {
            cache_put(key, lyrics.clone());
            return Ok(lyrics);
        }
        Ok(None) => {}
        Err(error) => {
            saw_error = true;
            eprintln!("NetEase lyrics lookup failed: {error}");
        }
    }

    if saw_error {
        return Err("Lyrics are unavailable right now.".to_string());
    }

    let empty = Lyrics::empty();
    cache_put(key, empty.clone());
    Ok(empty)
}

async fn fetch_lrclib(
    client: &reqwest::Client,
    title: &str,
    artist: Option<&str>,
    duration_ms: i64,
) -> Result<Option<Lyrics>, String> {
    let artist = artist.unwrap_or_default().trim();
    let mut url = format!(
        "https://lrclib.net/api/get?track_name={}",
        urlencode(title)
    );
    if !artist.is_empty() {
        url.push_str(&format!("&artist_name={}", urlencode(artist)));
    }
    if duration_ms > 0 {
        url.push_str(&format!("&duration={}", duration_ms / 1000));
    }

    let response = client
        .get(&url)
        .send()
        .await
        .map_err(|error| format!("LRCLIB request failed: {error}"))?;

    if response.status().is_success() {
        let body: serde_json::Value = response
            .json()
            .await
            .map_err(|error| format!("LRCLIB returned invalid JSON: {error}"))?;
        if let Some(lyrics) = lyrics_from_value(&body, "lrclib") {
            return Ok(Some(lyrics));
        }
    }

    // Exact match missed: fall back to the fuzzy search endpoint and pick the
    // candidate with synced lyrics closest to the reported duration.
    let mut search = format!("https://lrclib.net/api/search?track_name={}", urlencode(title));
    if !artist.is_empty() {
        search.push_str(&format!("&artist_name={}", urlencode(artist)));
    }

    let response = client
        .get(&search)
        .send()
        .await
        .map_err(|error| format!("LRCLIB search failed: {error}"))?;

    if !response.status().is_success() {
        return Ok(None);
    }

    let body: serde_json::Value = response
        .json()
        .await
        .map_err(|error| format!("LRCLIB search returned invalid JSON: {error}"))?;

    let Some(candidates) = body.as_array() else {
        return Ok(None);
    };

    let mut best: Option<(i64, Lyrics)> = None;
    for candidate in candidates {
        let Some(lyrics) = lyrics_from_value(candidate, "lrclib") else {
            continue;
        };
        if !lyrics.synced {
            continue;
        }
        let candidate_duration = candidate
            .get("duration")
            .and_then(|value| value.as_f64())
            .map(|value| (value * 1000.0) as i64)
            .unwrap_or(0);
        let delta = if duration_ms > 0 && candidate_duration > 0 {
            (candidate_duration - duration_ms).abs()
        } else {
            0
        };
        if best.as_ref().is_none_or(|(best_delta, _)| delta < *best_delta) {
            best = Some((delta, lyrics));
        }
    }

    Ok(best.map(|(_, lyrics)| lyrics))
}

fn lyrics_from_value(value: &serde_json::Value, source: &str) -> Option<Lyrics> {
    let synced = value
        .get("syncedLyrics")
        .and_then(|value| value.as_str())
        .map(parse_lrc)
        .filter(|lines| !lines.is_empty());

    if let Some(lines) = synced {
        return Some(Lyrics::new(source, true, lines));
    }

    let plain = value
        .get("plainLyrics")
        .and_then(|value| value.as_str())
        .map(plain_lines)
        .filter(|lines| !lines.is_empty())?;

    Some(Lyrics::new(source, false, plain))
}

async fn fetch_netease(
    client: &reqwest::Client,
    title: &str,
    artist: Option<&str>,
) -> Result<Option<Lyrics>, String> {
    let query = match artist.map(str::trim).filter(|value| !value.is_empty()) {
        Some(artist) => format!("{title} {artist}"),
        None => title.to_string(),
    };

    let response = client
        .get(format!(
            "https://music.163.com/api/search/get/web?s={}&type=1&limit=5",
            urlencode(&query)
        ))
        .header("Referer", "https://music.163.com/")
        .send()
        .await
        .map_err(|error| format!("NetEase search failed: {error}"))?;

    if !response.status().is_success() {
        return Ok(None);
    }

    let body: serde_json::Value = response
        .json()
        .await
        .map_err(|error| format!("NetEase search returned invalid JSON: {error}"))?;

    let songs = body
        .get("result")
        .and_then(|result| result.get("songs"))
        .and_then(|songs| songs.as_array());

    let Some(songs) = songs else {
        return Ok(None);
    };

    for song in songs.iter().take(3) {
        let Some(id) = song.get("id").and_then(|value| value.as_i64()) else {
            continue;
        };
        let response = client
            .get(format!(
                "https://music.163.com/api/song/lyric?id={id}&lv=-1&kv=-1&tv=-1"
            ))
            .header("Referer", "https://music.163.com/")
            .send()
            .await
            .map_err(|error| format!("NetEase lyric request failed: {error}"))?;

        if !response.status().is_success() {
            continue;
        }

        let body: serde_json::Value = response
            .json()
            .await
            .map_err(|error| format!("NetEase lyric returned invalid JSON: {error}"))?;

        let text = body
            .get("lrc")
            .and_then(|lrc| lrc.get("lyric"))
            .and_then(|lyric| lyric.as_str())
            .unwrap_or_default();

        let lines = parse_lrc(text);
        if !lines.is_empty() {
            return Ok(Some(Lyrics::new("netease", true, lines)));
        }
    }

    Ok(None)
}

/// Parses an LRC document into sorted, de-duplicated timed lines.
pub(super) fn parse_lrc(text: &str) -> Vec<LyricLine> {
    let mut offset_ms = 0i64;
    let mut lines: Vec<LyricLine> = Vec::new();

    for raw in text.lines() {
        let mut rest = raw.trim();
        if rest.is_empty() {
            continue;
        }

        let mut stamps: Vec<i64> = Vec::new();
        while let Some(inner) = rest.strip_prefix('[') {
            let Some(end) = inner.find(']') else {
                break;
            };
            let tag = &inner[..end];
            match parse_timestamp(tag) {
                Some(time_ms) => stamps.push(time_ms),
                None => {
                    if let Some(value) = tag.strip_prefix("offset:") {
                        offset_ms = value.trim().parse::<i64>().unwrap_or(0);
                    }
                }
            }
            rest = &inner[end + 1..];
        }

        let text = rest.trim();
        if stamps.is_empty() || text.is_empty() {
            continue;
        }

        for stamp in stamps {
            lines.push(LyricLine {
                time_ms: stamp,
                text: text.to_string(),
            });
        }
    }

    if offset_ms != 0 {
        for line in &mut lines {
            line.time_ms = (line.time_ms + offset_ms).max(0);
        }
    }

    lines.sort_by_key(|line| line.time_ms);
    lines.dedup_by(|a, b| a.time_ms == b.time_ms && a.text == b.text);
    lines
}

/// `mm:ss`, `mm:ss.xx`, `mm:ss.xxx` and the `mm:ss:xx` variant.
fn parse_timestamp(tag: &str) -> Option<i64> {
    let (minutes, rest) = tag.split_once(':')?;
    if minutes.is_empty() || !minutes.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let minutes: i64 = minutes.parse().ok()?;

    let (seconds, fraction) = match rest.split_once(['.', ':']) {
        Some((seconds, fraction)) => (seconds, Some(fraction)),
        None => (rest, None),
    };

    if seconds.is_empty() || !seconds.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let seconds: i64 = seconds.parse().ok()?;

    let fraction_ms = match fraction {
        Some(fraction) if !fraction.is_empty() && fraction.chars().all(|c| c.is_ascii_digit()) => {
            match fraction.len() {
                1 => fraction.parse::<i64>().ok()? * 100,
                2 => fraction.parse::<i64>().ok()? * 10,
                _ => fraction[..3].parse::<i64>().ok()?,
            }
        }
        _ => 0,
    };

    Some(minutes * 60_000 + seconds * 1000 + fraction_ms)
}

/// Plain (untimed) lyrics, shown as a static block when no synced version exists.
fn plain_lines(text: &str) -> Vec<LyricLine> {
    text.lines()
        .filter_map(|line| {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                return None;
            }
            Some(LyricLine {
                time_ms: -1,
                text: trimmed.to_string(),
            })
        })
        .collect()
}

fn urlencode(value: &str) -> String {
    let mut encoded = String::with_capacity(value.len() * 3);
    for byte in value.as_bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                encoded.push(*byte as char)
            }
            b' ' => encoded.push_str("%20"),
            _ => encoded.push_str(&format!("%{byte:02X}")),
        }
    }
    encoded
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_synced_lines_and_trims_text() {
        let lines = parse_lrc("[00:01.50]第一句\n[00:05.00][00:09.25]第二句\n");
        assert_eq!(lines.len(), 3);
        assert_eq!(lines[0].time_ms, 1500);
        assert_eq!(lines[0].text, "第一句");
        assert_eq!(lines[1].time_ms, 5000);
        assert_eq!(lines[2].time_ms, 9250);
    }

    #[test]
    fn applies_offset_and_skips_metadata() {
        let lines = parse_lrc("[ar:歌手]\n[offset:+500]\n[00:02.00]词\n");
        assert_eq!(lines.len(), 1);
        assert_eq!(lines[0].time_ms, 2500);
    }

    #[test]
    fn skips_lines_without_timestamps_or_text() {
        let lines = parse_lrc("[00:03.00]\n无时间戳的一行\n[00:04.00]有歌词\n");
        assert_eq!(lines.len(), 1);
        assert_eq!(lines[0].text, "有歌词");
    }

    #[test]
    fn supports_colon_hundredths() {
        let lines = parse_lrc("[01:02:34]老格式\n");
        assert_eq!(lines[0].time_ms, 62_340);
    }

    #[test]
    #[ignore = "hits the public lyric providers"]
    fn looks_up_a_real_track() {
        let lyrics = tauri::async_runtime::block_on(lookup(
            "晴天".to_string(),
            Some("周杰伦".to_string()),
            269_000,
        ))
        .expect("lookup failed");
        println!(
            "source={} synced={} lines={} first={:?}",
            lyrics.source,
            lyrics.synced,
            lyrics.lines.len(),
            lyrics.lines.first().map(|line| (line.time_ms, line.text.as_str()))
        );
        assert!(!lyrics.lines.is_empty());
        assert!(lyrics.synced);
    }
}
