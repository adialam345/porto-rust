use std::path::Path;

use axum::{
    extract::{FromRequest, Multipart, Query, Request, State},
    http::{header::CONTENT_TYPE, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use base64::Engine;
use serde::Deserialize;
use serde_json::{json, Value};

use crate::db::{
    ensure_initialized, get_portfolio_data, get_server_certificates, get_server_education,
    get_server_profile, get_server_projects,
};
use crate::state::AppState;

fn json_err(status: StatusCode, msg: impl Into<String>) -> Response {
    (status, Json(json!({ "error": msg.into() }))).into_response()
}

#[derive(Deserialize)]
pub struct IdQuery {
    pub id: Option<i32>,
}

// ── Profile ──────────────────────────────────────────────────────────────────

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProfilePayload {
    pub name: Option<String>,
    pub role1: Option<String>,
    pub role2: Option<String>,
    pub role3: Option<String>,
    pub hero_bio: Option<String>,
    pub about_headline1: Option<String>,
    pub about_headline2: Option<String>,
    pub about_bio: Option<String>,
    pub profile_image: Option<String>,
    pub cv_url: Option<String>,
    pub github_url: Option<String>,
    pub linkedin_url: Option<String>,
    pub instagram_url: Option<String>,
    pub whatsapp_url: Option<String>,
    pub email: Option<String>,
    pub seo_title: Option<String>,
    pub seo_description: Option<String>,
    pub seo_keywords: Option<String>,
}

pub async fn get_profile(State(state): State<AppState>) -> Response {
    if state.pool.is_none() {
        let data = get_portfolio_data(&state).await;
        return (StatusCode::OK, Json(data.profile)).into_response();
    }
    match get_server_profile(&state).await {
        Ok(profile) => (StatusCode::OK, Json(profile)).into_response(),
        Err(err) => json_err(StatusCode::INTERNAL_SERVER_ERROR, err),
    }
}

pub async fn update_profile(
    State(state): State<AppState>,
    Json(body): Json<UpdateProfilePayload>,
) -> Response {
    let pool = match ensure_initialized(&state).await {
        Ok(p) => p,
        Err(e) => return json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    };

    let res = sqlx::query(
        r#"
        UPDATE profile SET
            name = ?, role1 = ?, role2 = ?, role3 = ?, hero_bio = ?,
            about_headline1 = ?, about_headline2 = ?, about_bio = ?,
            profile_image = ?, cv_url = ?, github_url = ?, linkedin_url = ?,
            instagram_url = ?, whatsapp_url = ?, email = ?,
            seo_title = ?, seo_description = ?, seo_keywords = ?
        WHERE id = 1
        "#,
    )
    .bind(body.name.unwrap_or_else(|| "Adi Alam Sami Aji".into()))
    .bind(body.role1.unwrap_or_default())
    .bind(body.role2.unwrap_or_default())
    .bind(body.role3.unwrap_or_default())
    .bind(body.hero_bio.unwrap_or_default())
    .bind(body.about_headline1.unwrap_or_default())
    .bind(body.about_headline2.unwrap_or_default())
    .bind(body.about_bio.unwrap_or_default())
    .bind(body.profile_image.unwrap_or_default())
    .bind(body.cv_url.unwrap_or_default())
    .bind(body.github_url.unwrap_or_default())
    .bind(body.linkedin_url.unwrap_or_default())
    .bind(body.instagram_url.unwrap_or_default())
    .bind(
        body.whatsapp_url
            .unwrap_or_else(|| "https://wa.me/6287823872633".into()),
    )
    .bind(body.email.unwrap_or_default())
    .bind(body.seo_title.unwrap_or_default())
    .bind(body.seo_description.unwrap_or_default())
    .bind(body.seo_keywords.unwrap_or_default())
    .execute(pool)
    .await;

    match res {
        Ok(_) => {
            state.invalidate_cache().await;
            (StatusCode::OK, Json(json!({ "success": true }))).into_response()
        }
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

// ── Projects ─────────────────────────────────────────────────────────────────

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateProjectPayload {
    pub title: String,
    pub description: String,
    pub tags: Option<Vec<String>>,
    pub image: Option<String>,
    pub link: Option<String>,
    pub is_featured: Option<bool>,
    pub is_active: Option<bool>,
    pub display_order: Option<i32>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectOrderItem {
    pub id: i32,
    pub display_order: i32,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProjectPayload {
    pub id: Option<i32>,
    pub title: Option<String>,
    pub description: Option<String>,
    pub tags: Option<Vec<String>>,
    pub image: Option<String>,
    pub link: Option<String>,
    pub is_featured: Option<bool>,
    pub is_active: Option<bool>,
    pub toggle_featured_only: Option<bool>,
    pub toggle_active_only: Option<bool>,
    pub reorder: Option<bool>,
    pub orders: Option<Vec<ProjectOrderItem>>,
}

pub async fn get_projects(State(state): State<AppState>) -> Response {
    if state.pool.is_none() {
        let data = get_portfolio_data(&state).await;
        return (StatusCode::OK, Json(data.projects)).into_response();
    }
    match get_server_projects(&state).await {
        Ok(projects) => (StatusCode::OK, Json(projects)).into_response(),
        Err(err) => json_err(StatusCode::INTERNAL_SERVER_ERROR, err),
    }
}

pub async fn create_project(
    State(state): State<AppState>,
    Json(body): Json<CreateProjectPayload>,
) -> Response {
    let pool = match ensure_initialized(&state).await {
        Ok(p) => p,
        Err(e) => return json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    };

    let is_featured = body.is_featured.unwrap_or(false);
    if is_featured {
        let _ = sqlx::query("UPDATE projects SET is_featured = 0")
            .execute(pool)
            .await;
    }

    let tags_json = serde_json::to_string(&body.tags.unwrap_or_default()).unwrap_or_else(|_| "[]".into());
    let is_active_val: i8 = if body.is_active == Some(false) { 0 } else { 1 };
    let is_featured_val: i8 = if is_featured { 1 } else { 0 };

    let res = sqlx::query(
        "INSERT INTO projects (title, description, tags, image, link, is_featured, is_active, display_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(body.title)
    .bind(body.description)
    .bind(tags_json)
    .bind(body.image.unwrap_or_else(|| "/ponpes.webp".into()))
    .bind(body.link.unwrap_or_default())
    .bind(is_featured_val)
    .bind(is_active_val)
    .bind(body.display_order.unwrap_or(0))
    .execute(pool)
    .await;

    match res {
        Ok(done) => {
            state.invalidate_cache().await;
            (
                StatusCode::CREATED,
                Json(json!({ "success": true, "id": done.last_insert_id() })),
            )
                .into_response()
        }
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

pub async fn update_project(
    State(state): State<AppState>,
    Json(body): Json<UpdateProjectPayload>,
) -> Response {
    let pool = match ensure_initialized(&state).await {
        Ok(p) => p,
        Err(e) => return json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    };

    if body.reorder == Some(true) {
        if let Some(orders) = body.orders {
            for item in orders {
                if let Err(e) = sqlx::query("UPDATE projects SET display_order = ? WHERE id = ?")
                    .bind(item.display_order)
                    .bind(item.id)
                    .execute(pool)
                    .await
                {
                    return json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string());
                }
            }
            state.invalidate_cache().await;
            return (StatusCode::OK, Json(json!({ "success": true }))).into_response();
        }
    }

    let Some(id) = body.id else {
        return json_err(StatusCode::BAD_REQUEST, "Missing project id");
    };

    if body.toggle_featured_only == Some(true) {
        if let Err(e) = sqlx::query("UPDATE projects SET is_featured = 0")
            .execute(pool)
            .await
        {
            return json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string());
        }
        if let Err(e) = sqlx::query("UPDATE projects SET is_featured = 1 WHERE id = ?")
            .bind(id)
            .execute(pool)
            .await
        {
            return json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string());
        }
        state.invalidate_cache().await;
        return (StatusCode::OK, Json(json!({ "success": true }))).into_response();
    }

    if body.toggle_active_only == Some(true) {
        let is_active_val: i8 = if body.is_active == Some(false) { 0 } else { 1 };
        if let Err(e) = sqlx::query("UPDATE projects SET is_active = ? WHERE id = ?")
            .bind(is_active_val)
            .bind(id)
            .execute(pool)
            .await
        {
            return json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string());
        }
        state.invalidate_cache().await;
        return (StatusCode::OK, Json(json!({ "success": true }))).into_response();
    }

    let is_featured = body.is_featured.unwrap_or(false);
    if is_featured {
        let _ = sqlx::query("UPDATE projects SET is_featured = 0")
            .execute(pool)
            .await;
    }

    let tags_json = serde_json::to_string(&body.tags.unwrap_or_default()).unwrap_or_else(|_| "[]".into());
    let is_featured_val: i8 = if is_featured { 1 } else { 0 };
    let is_active_val: i8 = if body.is_active == Some(false) { 0 } else { 1 };

    let res = sqlx::query(
        "UPDATE projects SET title = ?, description = ?, tags = ?, image = ?, link = ?, is_featured = ?, is_active = ? WHERE id = ?",
    )
    .bind(body.title.unwrap_or_default())
    .bind(body.description.unwrap_or_default())
    .bind(tags_json)
    .bind(body.image.unwrap_or_default())
    .bind(body.link.unwrap_or_default())
    .bind(is_featured_val)
    .bind(is_active_val)
    .bind(id)
    .execute(pool)
    .await;

    match res {
        Ok(_) => {
            state.invalidate_cache().await;
            (StatusCode::OK, Json(json!({ "success": true }))).into_response()
        }
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

pub async fn delete_project(
    State(state): State<AppState>,
    Query(query): Query<IdQuery>,
) -> Response {
    let Some(id) = query.id else {
        return json_err(StatusCode::BAD_REQUEST, "Missing ID");
    };
    let pool = match ensure_initialized(&state).await {
        Ok(p) => p,
        Err(e) => return json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    };

    match sqlx::query("DELETE FROM projects WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await
    {
        Ok(_) => {
            state.invalidate_cache().await;
            (StatusCode::OK, Json(json!({ "success": true }))).into_response()
        }
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

// ── Education ────────────────────────────────────────────────────────────────

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EducationPayload {
    pub id: Option<i32>,
    pub institution: String,
    pub degree: String,
    pub period: String,
    pub description: Option<String>,
    pub location: Option<String>,
    pub skills: Option<Vec<String>>,
}

pub async fn get_education(State(state): State<AppState>) -> Response {
    if state.pool.is_none() {
        let data = get_portfolio_data(&state).await;
        return (StatusCode::OK, Json(data.education)).into_response();
    }
    match get_server_education(&state).await {
        Ok(edu) => (StatusCode::OK, Json(edu)).into_response(),
        Err(err) => json_err(StatusCode::INTERNAL_SERVER_ERROR, err),
    }
}

pub async fn create_education(
    State(state): State<AppState>,
    Json(body): Json<EducationPayload>,
) -> Response {
    let pool = match ensure_initialized(&state).await {
        Ok(p) => p,
        Err(e) => return json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    };
    let skills_json = serde_json::to_string(&body.skills.unwrap_or_default()).unwrap_or_else(|_| "[]".into());

    let res = sqlx::query(
        "INSERT INTO education (institution, degree, period, description, location, skills) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(body.institution)
    .bind(body.degree)
    .bind(body.period)
    .bind(body.description.unwrap_or_default())
    .bind(body.location.unwrap_or_default())
    .bind(skills_json)
    .execute(pool)
    .await;

    match res {
        Ok(done) => {
            state.invalidate_cache().await;
            (
                StatusCode::CREATED,
                Json(json!({ "success": true, "id": done.last_insert_id() })),
            )
                .into_response()
        }
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

pub async fn update_education(
    State(state): State<AppState>,
    Json(body): Json<EducationPayload>,
) -> Response {
    let Some(id) = body.id else {
        return json_err(StatusCode::BAD_REQUEST, "Missing ID");
    };
    let pool = match ensure_initialized(&state).await {
        Ok(p) => p,
        Err(e) => return json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    };
    let skills_json = serde_json::to_string(&body.skills.unwrap_or_default()).unwrap_or_else(|_| "[]".into());

    let res = sqlx::query(
        "UPDATE education SET institution = ?, degree = ?, period = ?, description = ?, location = ?, skills = ? WHERE id = ?",
    )
    .bind(body.institution)
    .bind(body.degree)
    .bind(body.period)
    .bind(body.description.unwrap_or_default())
    .bind(body.location.unwrap_or_default())
    .bind(skills_json)
    .bind(id)
    .execute(pool)
    .await;

    match res {
        Ok(_) => {
            state.invalidate_cache().await;
            (StatusCode::OK, Json(json!({ "success": true }))).into_response()
        }
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

pub async fn delete_education(
    State(state): State<AppState>,
    Query(query): Query<IdQuery>,
) -> Response {
    let Some(id) = query.id else {
        return json_err(StatusCode::BAD_REQUEST, "Missing ID");
    };
    let pool = match ensure_initialized(&state).await {
        Ok(p) => p,
        Err(e) => return json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    };

    match sqlx::query("DELETE FROM education WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await
    {
        Ok(_) => {
            state.invalidate_cache().await;
            (StatusCode::OK, Json(json!({ "success": true }))).into_response()
        }
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

// ── Certificates ─────────────────────────────────────────────────────────────

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CertificatePayload {
    pub id: Option<i32>,
    pub title: String,
    pub issuer: String,
    pub issue_date: String,
    pub credential_url: Option<String>,
    pub pdf_url: Option<String>,
    pub image: Option<String>,
    pub skills: Option<Vec<String>>,
}

pub async fn get_certificates(State(state): State<AppState>) -> Response {
    if state.pool.is_none() {
        let data = get_portfolio_data(&state).await;
        return (StatusCode::OK, Json(data.certificates)).into_response();
    }
    match get_server_certificates(&state).await {
        Ok(certs) => (StatusCode::OK, Json(certs)).into_response(),
        Err(err) => json_err(StatusCode::INTERNAL_SERVER_ERROR, err),
    }
}

pub async fn create_certificate(
    State(state): State<AppState>,
    Json(body): Json<CertificatePayload>,
) -> Response {
    let pool = match ensure_initialized(&state).await {
        Ok(p) => p,
        Err(e) => return json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    };
    let skills_json = serde_json::to_string(&body.skills.unwrap_or_default()).unwrap_or_else(|_| "[]".into());

    let res = sqlx::query(
        "INSERT INTO certificates (title, issuer, issue_date, credential_url, pdf_url, image, skills) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(body.title)
    .bind(body.issuer)
    .bind(body.issue_date)
    .bind(body.credential_url.unwrap_or_default())
    .bind(body.pdf_url.unwrap_or_default())
    .bind(body.image.unwrap_or_default())
    .bind(skills_json)
    .execute(pool)
    .await;

    match res {
        Ok(done) => {
            state.invalidate_cache().await;
            (
                StatusCode::CREATED,
                Json(json!({ "success": true, "id": done.last_insert_id() })),
            )
                .into_response()
        }
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

pub async fn update_certificate(
    State(state): State<AppState>,
    Json(body): Json<CertificatePayload>,
) -> Response {
    let Some(id) = body.id else {
        return json_err(StatusCode::BAD_REQUEST, "Missing ID");
    };
    let pool = match ensure_initialized(&state).await {
        Ok(p) => p,
        Err(e) => return json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    };
    let skills_json = serde_json::to_string(&body.skills.unwrap_or_default()).unwrap_or_else(|_| "[]".into());

    let res = sqlx::query(
        "UPDATE certificates SET title = ?, issuer = ?, issue_date = ?, credential_url = ?, pdf_url = ?, image = ?, skills = ? WHERE id = ?",
    )
    .bind(body.title)
    .bind(body.issuer)
    .bind(body.issue_date)
    .bind(body.credential_url.unwrap_or_default())
    .bind(body.pdf_url.unwrap_or_default())
    .bind(body.image.unwrap_or_default())
    .bind(skills_json)
    .bind(id)
    .execute(pool)
    .await;

    match res {
        Ok(_) => {
            state.invalidate_cache().await;
            (StatusCode::OK, Json(json!({ "success": true }))).into_response()
        }
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

pub async fn delete_certificate(
    State(state): State<AppState>,
    Query(query): Query<IdQuery>,
) -> Response {
    let Some(id) = query.id else {
        return json_err(StatusCode::BAD_REQUEST, "Missing ID");
    };
    let pool = match ensure_initialized(&state).await {
        Ok(p) => p,
        Err(e) => return json_err(StatusCode::INTERNAL_SERVER_ERROR, e),
    };

    match sqlx::query("DELETE FROM certificates WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await
    {
        Ok(_) => {
            state.invalidate_cache().await;
            (StatusCode::OK, Json(json!({ "success": true }))).into_response()
        }
        Err(e) => json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

// ── Upload (Multipart & Base64 JSON) ─────────────────────────────────────────

fn sanitize_upload_name(original: &str) -> String {
    let path = Path::new(original);
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| format!(".{}", e))
        .unwrap_or_else(|| ".png".to_string());
    let stem = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("file")
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '_' || c == '-' { c } else { '_' })
        .collect::<String>();
    let ts = chrono::Utc::now().timestamp_millis();
    format!("{}_{}{}", stem, ts, ext)
}

pub async fn upload_file(req: Request) -> Response {
    let content_type = req
        .headers()
        .get(CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_string();

    let (file_name, bytes) = if content_type.contains("multipart/form-data") {
        let Ok(mut multipart) = Multipart::from_request(req, &()).await else {
            return json_err(StatusCode::BAD_REQUEST, "Invalid multipart payload");
        };

        let mut extracted: Option<(String, Vec<u8>)> = None;
        while let Ok(Some(field)) = multipart.next_field().await {
            if field.name() == Some("file") {
                let fname = field.file_name().unwrap_or("file.png").to_string();
                let data = match field.bytes().await {
                    Ok(b) => b.to_vec(),
                    Err(e) => return json_err(StatusCode::BAD_REQUEST, e.to_string()),
                };
                extracted = Some((sanitize_upload_name(&fname), data));
                break;
            }
        }

        match extracted {
            Some(v) => v,
            None => return json_err(StatusCode::BAD_REQUEST, "No file uploaded"),
        }
    } else {
        let Ok(body_bytes) = axum::body::to_bytes(req.into_body(), 25 * 1024 * 1024).await else {
            return json_err(StatusCode::BAD_REQUEST, "Payload too large or unreadable");
        };
        let Ok(json_body) = serde_json::from_slice::<Value>(&body_bytes) else {
            return json_err(StatusCode::BAD_REQUEST, "Invalid JSON body");
        };
        let Some(data_str) = json_body.get("data").and_then(|v| v.as_str()) else {
            return json_err(StatusCode::BAD_REQUEST, "No data provided");
        };
        let name = json_body
            .get("name")
            .and_then(|v| v.as_str())
            .unwrap_or("file.png");

        let b64_payload = data_str
            .split_once(";base64,")
            .map(|(_, b)| b)
            .unwrap_or(data_str);
        let Ok(decoded) = base64::engine::general_purpose::STANDARD.decode(b64_payload) else {
            return json_err(StatusCode::BAD_REQUEST, "Invalid base64 data");
        };
        (sanitize_upload_name(name), decoded)
    };

    let uploads_dir = Path::new("public").join("uploads");
    if let Err(e) = tokio::fs::create_dir_all(&uploads_dir).await {
        return json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string());
    }

    let dest = uploads_dir.join(&file_name);
    if let Err(e) = tokio::fs::write(&dest, bytes).await {
        return json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string());
    }

    let public_url = format!("/uploads/{}", file_name);
    (
        StatusCode::OK,
        Json(json!({ "success": true, "url": public_url })),
    )
        .into_response()
}

// ── Reset ────────────────────────────────────────────────────────────────────

pub async fn reset_db(State(state): State<AppState>) -> Response {
    let Some(pool) = state.pool.as_ref() else {
        return json_err(StatusCode::INTERNAL_SERVER_ERROR, "MySQL pool unavailable");
    };

    if let Err(e) = sqlx::query("DROP TABLE IF EXISTS projects").execute(pool).await {
        return json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string());
    }
    if let Err(e) = sqlx::query("DROP TABLE IF EXISTS profile").execute(pool).await {
        return json_err(StatusCode::INTERNAL_SERVER_ERROR, e.to_string());
    }
    if let Err(e) = crate::db::init_database(pool).await {
        return json_err(StatusCode::INTERNAL_SERVER_ERROR, e);
    }

    state.invalidate_cache().await;
    (
        StatusCode::OK,
        Json(json!({ "success": true, "message": "Database reset successfully" })),
    )
        .into_response()
}

// ── Analytics ────────────────────────────────────────────────────────────────

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsQuery {
    pub range: Option<String>,
    pub include_bots: Option<bool>,
}

pub async fn get_analytics(
    State(state): State<AppState>,
    Query(query): Query<AnalyticsQuery>,
) -> Response {
    let range = query.range.as_deref().unwrap_or("7d");
    let include_bots = query.include_bots.unwrap_or(false);

    match crate::analytics::get_analytics_summary(&state, range, include_bots).await {
        Ok(summary) => (StatusCode::OK, Json(summary)).into_response(),
        Err(err) => json_err(StatusCode::INTERNAL_SERVER_ERROR, err),
    }
}

pub async fn delete_analytics(State(state): State<AppState>) -> Response {
    match crate::analytics::clear_analytics(&state).await {
        Ok(()) => (
            StatusCode::OK,
            Json(json!({ "success": true, "message": "Analytics logs cleared" })),
        )
            .into_response(),
        Err(err) => json_err(StatusCode::INTERNAL_SERVER_ERROR, err),
    }
}
