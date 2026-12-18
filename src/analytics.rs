use axum::http::HeaderMap;
use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{MySqlPool, Row};
use std::net::SocketAddr;
use tracing::warn;

use crate::db::ensure_initialized;
use crate::state::AppState;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VisitRecord {
    pub id: i64,
    pub path: String,
    pub ip_address: String,
    pub country: String,
    pub city: String,
    pub referrer: String,
    pub user_agent: String,
    pub browser: String,
    pub os: String,
    pub device_type: String,
    pub is_bot: bool,
    pub visited_at: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyStat {
    pub date: String,
    pub views: i64,
    pub unique_visitors: i64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CountStat {
    pub label: String,
    pub count: i64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsSummary {
    pub total_views: i64,
    pub unique_visitors: i64,
    pub today_views: i64,
    pub bot_views: i64,
    pub top_country: String,
    pub top_city: String,
    pub daily: Vec<DailyStat>,
    pub top_countries: Vec<CountStat>,
    pub top_cities: Vec<CountStat>,
    pub top_referrers: Vec<CountStat>,
    pub top_browsers: Vec<CountStat>,
    pub top_devices: Vec<CountStat>,
    pub recent_visitors: Vec<VisitRecord>,
}

fn fnv1a_hex(input: &str) -> String {
    let mut hash: u64 = 0xcbf29ce484222325;
    for byte in input.as_bytes() {
        hash ^= *byte as u64;
        hash = hash.wrapping_mul(0x100000001b3);
    }
    format!("{hash:016x}")
}

fn header_str<'a>(headers: &'a HeaderMap, name: &str) -> Option<&'a str> {
    headers
        .get(name)
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty())
}

pub fn extract_client_ip(headers: &HeaderMap, peer: SocketAddr) -> String {
    if let Some(ip) = header_str(headers, "cf-connecting-ip") {
        return ip.chars().take(64).collect();
    }
    if let Some(ip) = header_str(headers, "true-client-ip") {
        return ip.chars().take(64).collect();
    }
    if let Some(ip) = header_str(headers, "x-real-ip") {
        return ip.chars().take(64).collect();
    }
    if let Some(xff) = header_str(headers, "x-forwarded-for") {
        if let Some(first) = xff.split(',').map(str::trim).find(|s| !s.is_empty()) {
            return first.chars().take(64).collect();
        }
    }
    peer.ip().to_string()
}

pub fn extract_country(headers: &HeaderMap) -> String {
    match header_str(headers, "cf-ipcountry") {
        Some(c) if !c.eq_ignore_ascii_case("xx") && !c.eq_ignore_ascii_case("t1") => {
            c.to_uppercase().chars().take(16).collect()
        }
        _ => "Unknown".to_string(),
    }
}

pub fn extract_city(headers: &HeaderMap) -> String {
    let raw = header_str(headers, "cf-ipcity")
        .or_else(|| header_str(headers, "cf-region"))
        .unwrap_or("");
    if raw.is_empty() {
        return "Unknown".to_string();
    }
    raw.replace("%20", " ").trim().chars().take(120).collect()
}

pub fn extract_referrer(headers: &HeaderMap, site_url: &str) -> String {
    let Some(raw) = header_str(headers, "referer") else {
        return "Direct".to_string();
    };
    let site_host = site_url
        .trim_start_matches("https://")
        .trim_start_matches("http://")
        .split('/')
        .next()
        .unwrap_or("")
        .to_lowercase();

    let after_scheme = raw
        .split_once("://")
        .map(|(_, rest)| rest)
        .unwrap_or(raw);
    let host = after_scheme
        .split('/')
        .next()
        .unwrap_or("")
        .split(':')
        .next()
        .unwrap_or("")
        .to_lowercase();

    if host.is_empty() || host == "localhost" || host == "127.0.0.1" || (!site_host.is_empty() && host == site_host) {
        return "Direct".to_string();
    }

    raw.chars().take(500).collect()
}

struct ParsedUa {
    browser: String,
    os: String,
    device_type: String,
    is_bot: bool,
}

fn parse_user_agent(ua: &str) -> ParsedUa {
    let lower = ua.to_lowercase();

    let bot_markers = [
        "bot",
        "crawler",
        "spider",
        "slurp",
        "lighthouse",
        "pagespeed",
        "headlesschrome",
        "gptbot",
        "claudebot",
        "bytespider",
        "facebookexternalhit",
        "whatsapp",
        "telegrambot",
        "discordbot",
        "curl/",
        "wget/",
        "python-requests",
        "go-http-client",
        "axios/",
        "uptime",
    ];
    let is_bot = ua.trim().is_empty() || bot_markers.iter().any(|m| lower.contains(m));

    let browser = if is_bot {
        if lower.contains("googlebot") {
            "Googlebot"
        } else if lower.contains("lighthouse") || lower.contains("pagespeed") {
            "Lighthouse"
        } else if lower.contains("gptbot") {
            "GPTBot"
        } else if lower.contains("claudebot") {
            "ClaudeBot"
        } else if lower.contains("bingbot") {
            "Bingbot"
        } else if lower.contains("curl") {
            "curl"
        } else {
            "Bot"
        }
    } else if lower.contains("edg/") || lower.contains("edga/") || lower.contains("edgios/") {
        "Edge"
    } else if lower.contains("opr/") || lower.contains("opera") {
        "Opera"
    } else if lower.contains("samsungbrowser") {
        "Samsung Internet"
    } else if lower.contains("firefox/") || lower.contains("fxios/") {
        "Firefox"
    } else if lower.contains("chrome/") || lower.contains("crios/") {
        "Chrome"
    } else if lower.contains("safari/") {
        "Safari"
    } else {
        "Other"
    };

    let os = if lower.contains("windows") {
        "Windows"
    } else if lower.contains("android") {
        "Android"
    } else if lower.contains("iphone") || lower.contains("ipad") || lower.contains("ipod") {
        "iOS"
    } else if lower.contains("mac os x") || lower.contains("macintosh") {
        "macOS"
    } else if lower.contains("cros") {
        "ChromeOS"
    } else if lower.contains("linux") {
        "Linux"
    } else if is_bot {
        "Bot"
    } else {
        "Other"
    };

    let device_type = if is_bot {
        "Bot"
    } else if lower.contains("ipad") || lower.contains("tablet") {
        "Tablet"
    } else if lower.contains("mobile") || lower.contains("iphone") || lower.contains("ipod") || lower.contains("android") {
        "Mobile"
    } else {
        "Desktop"
    };

    ParsedUa {
        browser: browser.to_string(),
        os: os.to_string(),
        device_type: device_type.to_string(),
        is_bot,
    }
}

/// Spawn a non-blocking background task to record a page visit without delaying the HTTP response.
pub fn spawn_record_visit(state: &AppState, path: &str, headers: &HeaderMap, peer: SocketAddr) {
    if state.pool.is_none() {
        return;
    }

    let ip = extract_client_ip(headers, peer);
    let country = extract_country(headers);
    let city = extract_city(headers);
    let referrer = extract_referrer(headers, &state.config.site_url);
    let ua_raw = header_str(headers, "user-agent").unwrap_or("").to_string();
    let parsed = parse_user_agent(&ua_raw);
    let day_str = Utc::now().format("%Y-%m-%d").to_string();
    let visitor_hash = fnv1a_hex(&format!("{day_str}|{ip}|{ua_raw}"));
    let path_owned = path.chars().take(255).collect::<String>();
    let ua_trimmed = ua_raw.chars().take(500).collect::<String>();
    let state_clone = state.clone();

    tokio::spawn(async move {
        let Ok(pool) = ensure_initialized(&state_clone).await else {
            return;
        };

        if let Err(err) = sqlx::query(
            r#"
            INSERT INTO page_visits (
                path, ip_address, country, city, referrer, user_agent,
                browser, os, device_type, is_bot, visitor_hash
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            "#,
        )
        .bind(path_owned)
        .bind(ip)
        .bind(country)
        .bind(city)
        .bind(referrer)
        .bind(ua_trimmed)
        .bind(parsed.browser)
        .bind(parsed.os)
        .bind(parsed.device_type)
        .bind(if parsed.is_bot { 1i8 } else { 0i8 })
        .bind(visitor_hash)
        .execute(pool)
        .await
        {
            warn!("Failed to record visit analytics: {}", err);
        }
    });
}

fn range_condition(range: &str) -> &'static str {
    match range {
        "today" => "created_at >= CURDATE()",
        "7d" => "created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)",
        "30d" => "created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)",
        _ => "1=1",
    }
}

async fn query_top_counts(pool: &MySqlPool, col: &str, where_sql: &str, limit: i32) -> Result<Vec<CountStat>, String> {
    let sql = format!(
        "SELECT {col} AS label, COUNT(*) AS cnt FROM page_visits WHERE {where_sql} GROUP BY {col} ORDER BY cnt DESC LIMIT {limit}"
    );
    let rows = sqlx::query(&sql)
        .fetch_all(pool)
        .await
        .map_err(|e| e.to_string())?;

    Ok(rows
        .into_iter()
        .map(|r| CountStat {
            label: r
                .try_get::<Option<String>, _>("label")
                .ok()
                .flatten()
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| "Unknown".to_string()),
            count: r.try_get::<i64, _>("cnt").unwrap_or(0),
        })
        .collect())
}

pub async fn get_analytics_summary(
    state: &AppState,
    range: &str,
    include_bots: bool,
) -> Result<AnalyticsSummary, String> {
    if state.pool.is_none() {
        return Ok(AnalyticsSummary {
            total_views: 0,
            unique_visitors: 0,
            today_views: 0,
            bot_views: 0,
            top_country: "-".into(),
            top_city: "-".into(),
            daily: vec![],
            top_countries: vec![],
            top_cities: vec![],
            top_referrers: vec![],
            top_browsers: vec![],
            top_devices: vec![],
            recent_visitors: vec![],
        });
    }

    let pool = ensure_initialized(state).await?;
    let range_sql = range_condition(range);
    let bot_filter = if include_bots { "1=1" } else { "is_bot = 0" };
    let where_sql = format!("{range_sql} AND {bot_filter}");

    let totals_sql = format!(
        "SELECT COUNT(*) AS total_views, COUNT(DISTINCT visitor_hash) AS unique_visitors FROM page_visits WHERE {where_sql}"
    );
    let totals_row = sqlx::query(&totals_sql)
        .fetch_one(pool)
        .await
        .map_err(|e| e.to_string())?;
    let total_views: i64 = totals_row.try_get("total_views").unwrap_or(0);
    let unique_visitors: i64 = totals_row.try_get("unique_visitors").unwrap_or(0);

    let today_sql = format!(
        "SELECT COUNT(*) FROM page_visits WHERE created_at >= CURDATE() AND {bot_filter}"
    );
    let today_views: i64 = sqlx::query_scalar(&today_sql)
        .fetch_one(pool)
        .await
        .unwrap_or(0);

    let bot_sql = format!("SELECT COUNT(*) FROM page_visits WHERE {range_sql} AND is_bot = 1");
    let bot_views: i64 = sqlx::query_scalar(&bot_sql)
        .fetch_one(pool)
        .await
        .unwrap_or(0);

    let daily_sql = format!(
        "SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS dt, COUNT(*) AS views, COUNT(DISTINCT visitor_hash) AS uniq FROM page_visits WHERE {where_sql} GROUP BY dt ORDER BY dt ASC LIMIT 31"
    );
    let daily_rows = sqlx::query(&daily_sql)
        .fetch_all(pool)
        .await
        .map_err(|e| e.to_string())?;
    let daily = daily_rows
        .into_iter()
        .map(|r| DailyStat {
            date: r.try_get::<Option<String>, _>("dt").ok().flatten().unwrap_or_default(),
            views: r.try_get("views").unwrap_or(0),
            unique_visitors: r.try_get("uniq").unwrap_or(0),
        })
        .collect();

    let top_countries = query_top_counts(pool, "country", &where_sql, 8).await?;
    let top_country = top_countries
        .first()
        .map(|c| c.label.clone())
        .unwrap_or_else(|| "-".to_string());
    let top_cities = query_top_counts(pool, "city", &where_sql, 8).await?;
    let top_city = top_cities
        .iter()
        .find(|c| c.label != "Unknown")
        .or_else(|| top_cities.first())
        .map(|c| c.label.clone())
        .unwrap_or_else(|| "-".to_string());
    let top_referrers = query_top_counts(pool, "referrer", &where_sql, 8).await?;
    let top_browsers = query_top_counts(pool, "browser", &where_sql, 8).await?;
    let top_devices = query_top_counts(pool, "device_type", &where_sql, 6).await?;

    let recent_sql = format!(
        r#"
        SELECT id, path, ip_address, country, city, referrer, user_agent, browser, os, device_type, is_bot,
               COALESCE(CAST(UNIX_TIMESTAMP(created_at) AS SIGNED), 0) AS ts
        FROM page_visits
        WHERE {where_sql}
        ORDER BY id DESC
        LIMIT 100
        "#
    );
    let recent_rows = sqlx::query(&recent_sql)
        .fetch_all(pool)
        .await
        .map_err(|e| e.to_string())?;

    let recent_visitors = recent_rows
        .into_iter()
        .map(|r| {
            let ts: i64 = r.try_get("ts").unwrap_or(0);
            let visited_at = DateTime::<Utc>::from_timestamp(ts, 0)
                .map(|dt| dt.to_rfc3339())
                .unwrap_or_default();
            let is_bot_val: i8 = r.try_get("is_bot").unwrap_or(0);
            let city_val = r
                .try_get::<Option<String>, _>("city")
                .ok()
                .flatten()
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| "Unknown".to_string());
            VisitRecord {
                id: r.try_get("id").unwrap_or(0),
                path: r.try_get("path").unwrap_or_default(),
                ip_address: r.try_get("ip_address").unwrap_or_default(),
                country: r.try_get("country").unwrap_or_default(),
                city: city_val,
                referrer: r.try_get("referrer").unwrap_or_default(),
                user_agent: r.try_get("user_agent").unwrap_or_default(),
                browser: r.try_get("browser").unwrap_or_default(),
                os: r.try_get("os").unwrap_or_default(),
                device_type: r.try_get("device_type").unwrap_or_default(),
                is_bot: is_bot_val != 0,
                visited_at,
            }
        })
        .collect();

    Ok(AnalyticsSummary {
        total_views,
        unique_visitors,
        today_views,
        bot_views,
        top_country,
        top_city,
        daily,
        top_countries,
        top_cities,
        top_referrers,
        top_browsers,
        top_devices,
        recent_visitors,
    })
}

pub async fn clear_analytics(state: &AppState) -> Result<(), String> {
    let pool = ensure_initialized(state).await?;
    sqlx::query("TRUNCATE TABLE page_visits")
        .execute(pool)
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}

