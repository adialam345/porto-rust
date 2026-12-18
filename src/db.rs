use sqlx::mysql::{MySqlPoolOptions, MySqlRow};
use sqlx::{MySqlPool, Row};
use tracing::warn;

use crate::config::AppConfig;
use crate::models::{
    default_certificates, default_education, default_profile, default_projects, CertificateItem,
    EducationItem, PortfolioData, ProfileData, ProjectItem,
};
use crate::state::AppState;

pub async fn connect_pool(config: &AppConfig) -> Option<MySqlPool> {
    match MySqlPoolOptions::new()
        .max_connections(10)
        .acquire_timeout(std::time::Duration::from_secs(5))
        .connect(&config.mysql_url())
        .await
    {
        Ok(pool) => Some(pool),
        Err(err) => {
            warn!("Failed to connect to MySQL ({}): {}. Running with fallback defaults.", config.db_name, err);
            None
        }
    }
}

pub async fn ensure_initialized(state: &AppState) -> Result<&MySqlPool, String> {
    let pool = state
        .pool
        .as_ref()
        .ok_or_else(|| "MySQL connection pool is unavailable".to_string())?;

    state
        .db_initialized
        .get_or_try_init(|| async {
            init_database(pool).await?;
            Ok::<(), String>(())
        })
        .await?;

    Ok(pool)
}

async fn try_alter(pool: &MySqlPool, sql: &str) {
    let _ = sqlx::query(sql).execute(pool).await;
}

pub async fn init_database(pool: &MySqlPool) -> Result<(), String> {
    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS projects (
            id INT AUTO_INCREMENT PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            description TEXT NOT NULL,
            tags JSON,
            image VARCHAR(512) NOT NULL,
            link VARCHAR(512),
            is_featured TINYINT(1) DEFAULT 0,
            is_active TINYINT(1) DEFAULT 1,
            display_order INT DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        "#,
    )
    .execute(pool)
    .await
    .map_err(|e| format!("Failed creating projects table: {e}"))?;

    try_alter(pool, "ALTER TABLE projects ADD COLUMN display_order INT DEFAULT 0").await;
    try_alter(pool, "ALTER TABLE projects ADD COLUMN is_active TINYINT(1) DEFAULT 1").await;

    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS profile (
            id INT PRIMARY KEY DEFAULT 1,
            name VARCHAR(255),
            role1 VARCHAR(255),
            role2 VARCHAR(255),
            role3 VARCHAR(255),
            hero_bio TEXT,
            about_headline1 VARCHAR(255),
            about_headline2 VARCHAR(255),
            about_bio TEXT,
            profile_image VARCHAR(512),
            cv_url VARCHAR(512),
            github_url VARCHAR(512),
            linkedin_url VARCHAR(512),
            instagram_url VARCHAR(512),
            whatsapp_url VARCHAR(512),
            email VARCHAR(255),
            seo_title VARCHAR(255),
            seo_description TEXT,
            seo_keywords TEXT
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        "#,
    )
    .execute(pool)
    .await
    .map_err(|e| format!("Failed creating profile table: {e}"))?;

    try_alter(
        pool,
        "ALTER TABLE profile ADD COLUMN whatsapp_url VARCHAR(512) DEFAULT 'https://wa.me/6287823872633'",
    )
    .await;
    try_alter(pool, "ALTER TABLE profile ADD COLUMN seo_title VARCHAR(255) DEFAULT ''").await;
    try_alter(pool, "ALTER TABLE profile ADD COLUMN seo_description TEXT").await;
    try_alter(pool, "ALTER TABLE profile ADD COLUMN seo_keywords TEXT").await;

    let profile_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM profile")
        .fetch_one(pool)
        .await
        .map_err(|e| e.to_string())?;

    if profile_count == 0 {
        let def = default_profile();
        sqlx::query(
            r#"
            INSERT INTO profile (
                id, name, role1, role2, role3, hero_bio,
                about_headline1, about_headline2, about_bio,
                profile_image, cv_url, github_url, linkedin_url, instagram_url, whatsapp_url, email
            ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            "#,
        )
        .bind(&def.name)
        .bind("Teknik Informatika Graduate")
        .bind(&def.role2)
        .bind("& SOFTWARE ENGINEER")
        .bind(&def.hero_bio)
        .bind(&def.about_headline1)
        .bind(&def.about_headline2)
        .bind(&def.about_bio)
        .bind(&def.profile_image)
        .bind(&def.cv_url)
        .bind(&def.github_url)
        .bind(&def.linkedin_url)
        .bind(&def.instagram_url)
        .bind(def.whatsapp_url.as_deref().unwrap_or("https://wa.me/6287823872633"))
        .bind(&def.email)
        .execute(pool)
        .await
        .map_err(|e| e.to_string())?;
    }

    let project_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM projects")
        .fetch_one(pool)
        .await
        .map_err(|e| e.to_string())?;

    if project_count == 0 {
        for p in default_projects() {
            let tags_json = serde_json::to_string(&p.tags).unwrap_or_else(|_| "[]".into());
            sqlx::query(
                "INSERT INTO projects (title, description, tags, image, link, is_featured, is_active, display_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            )
            .bind(&p.title)
            .bind(&p.description)
            .bind(tags_json)
            .bind(&p.image)
            .bind(&p.link)
            .bind(if p.is_featured { 1i8 } else { 0i8 })
            .bind(if p.is_active { 1i8 } else { 0i8 })
            .bind(p.display_order)
            .execute(pool)
            .await
            .map_err(|e| e.to_string())?;
        }
    }

    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS education (
            id INT AUTO_INCREMENT PRIMARY KEY,
            institution VARCHAR(255) NOT NULL,
            degree VARCHAR(255) NOT NULL,
            period VARCHAR(100) NOT NULL,
            description TEXT,
            location VARCHAR(255),
            skills JSON,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        "#,
    )
    .execute(pool)
    .await
    .map_err(|e| format!("Failed creating education table: {e}"))?;

    let edu_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM education")
        .fetch_one(pool)
        .await
        .map_err(|e| e.to_string())?;

    if edu_count == 0 {
        for edu in default_education() {
            let skills_json = serde_json::to_string(&edu.skills).unwrap_or_else(|_| "[]".into());
            sqlx::query(
                "INSERT INTO education (institution, degree, period, description, location, skills) VALUES (?, ?, ?, ?, ?, ?)",
            )
            .bind(&edu.institution)
            .bind(&edu.degree)
            .bind(&edu.period)
            .bind(&edu.description)
            .bind(edu.location.as_deref().unwrap_or(""))
            .bind(skills_json)
            .execute(pool)
            .await
            .map_err(|e| e.to_string())?;
        }
    }

    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS certificates (
            id INT AUTO_INCREMENT PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            issuer VARCHAR(255) NOT NULL,
            issue_date VARCHAR(100) NOT NULL,
            credential_url VARCHAR(512),
            pdf_url VARCHAR(512),
            image VARCHAR(512),
            skills JSON,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        "#,
    )
    .execute(pool)
    .await
    .map_err(|e| format!("Failed creating certificates table: {e}"))?;

    let cert_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM certificates")
        .fetch_one(pool)
        .await
        .map_err(|e| e.to_string())?;

    if cert_count == 0 {
        for c in default_certificates() {
            let skills_json = serde_json::to_string(&c.skills).unwrap_or_else(|_| "[]".into());
            sqlx::query(
                "INSERT INTO certificates (title, issuer, issue_date, credential_url, pdf_url, image, skills) VALUES (?, ?, ?, ?, ?, ?, ?)",
            )
            .bind(&c.title)
            .bind(&c.issuer)
            .bind(&c.issue_date)
            .bind(c.credential_url.as_deref().unwrap_or(""))
            .bind(c.pdf_url.as_deref().unwrap_or(""))
            .bind(c.image.as_deref().unwrap_or(""))
            .bind(skills_json)
            .execute(pool)
            .await
            .map_err(|e| e.to_string())?;
        }
    }

    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS page_visits (
            id BIGINT AUTO_INCREMENT PRIMARY KEY,
            path VARCHAR(255) NOT NULL DEFAULT '/',
            ip_address VARCHAR(64) NOT NULL,
            country VARCHAR(16) NOT NULL DEFAULT '',
            city VARCHAR(128) NOT NULL DEFAULT '',
            referrer VARCHAR(512) NOT NULL DEFAULT '',
            user_agent VARCHAR(512) NOT NULL DEFAULT '',
            browser VARCHAR(64) NOT NULL DEFAULT 'Other',
            os VARCHAR(64) NOT NULL DEFAULT 'Other',
            device_type VARCHAR(32) NOT NULL DEFAULT 'Desktop',
            is_bot TINYINT(1) NOT NULL DEFAULT 0,
            visitor_hash VARCHAR(64) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_page_visits_created (created_at),
            INDEX idx_page_visits_hash (visitor_hash)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        "#,
    )
    .execute(pool)
    .await
    .map_err(|e| format!("Failed creating page_visits table: {e}"))?;

    try_alter(pool, "ALTER TABLE page_visits ADD COLUMN city VARCHAR(128) NOT NULL DEFAULT '' AFTER country").await;

    Ok(())
}

fn parse_string_list(row: &MySqlRow, col: &str) -> Vec<String> {
    if let Ok(Some(val)) = row.try_get::<Option<serde_json::Value>, _>(col) {
        if let Ok(list) = serde_json::from_value::<Vec<String>>(val.clone()) {
            return list;
        }
        if let Some(s) = val.as_str() {
            if let Ok(list) = serde_json::from_str::<Vec<String>>(s) {
                return list;
            }
        }
    }
    if let Ok(Some(s)) = row.try_get::<Option<String>, _>(col) {
        if let Ok(list) = serde_json::from_str::<Vec<String>>(&s) {
            return list;
        }
    }
    Vec::new()
}

fn non_empty_or(opt: Option<String>, fallback: String) -> String {
    match opt {
        Some(s) if !s.is_empty() => s,
        _ => fallback,
    }
}

pub async fn get_server_profile(state: &AppState) -> Result<ProfileData, String> {
    let pool = ensure_initialized(state).await?;
    let row_opt = sqlx::query("SELECT * FROM profile WHERE id = 1")
        .fetch_optional(pool)
        .await
        .map_err(|e| e.to_string())?;

    let def = default_profile();
    let Some(r) = row_opt else {
        return Ok(def);
    };

    Ok(ProfileData {
        name: non_empty_or(r.try_get("name").ok().flatten(), def.name),
        role1: non_empty_or(r.try_get("role1").ok().flatten(), def.role1),
        role2: non_empty_or(r.try_get("role2").ok().flatten(), def.role2),
        role3: non_empty_or(r.try_get("role3").ok().flatten(), def.role3),
        hero_bio: non_empty_or(r.try_get("hero_bio").ok().flatten(), def.hero_bio),
        about_headline1: non_empty_or(r.try_get("about_headline1").ok().flatten(), def.about_headline1),
        about_headline2: non_empty_or(r.try_get("about_headline2").ok().flatten(), def.about_headline2),
        about_bio: non_empty_or(r.try_get("about_bio").ok().flatten(), def.about_bio),
        profile_image: non_empty_or(r.try_get("profile_image").ok().flatten(), "/profile.webp".into()),
        cv_url: non_empty_or(r.try_get("cv_url").ok().flatten(), def.cv_url),
        github_url: non_empty_or(r.try_get("github_url").ok().flatten(), def.github_url),
        linkedin_url: non_empty_or(r.try_get("linkedin_url").ok().flatten(), def.linkedin_url),
        instagram_url: non_empty_or(r.try_get("instagram_url").ok().flatten(), def.instagram_url),
        whatsapp_url: r
            .try_get::<Option<String>, _>("whatsapp_url")
            .ok()
            .flatten()
            .filter(|s| !s.is_empty())
            .or(def.whatsapp_url),
        email: non_empty_or(r.try_get("email").ok().flatten(), def.email),
        seo_title: Some(r.try_get::<Option<String>, _>("seo_title").ok().flatten().unwrap_or_default()),
        seo_description: Some(r.try_get::<Option<String>, _>("seo_description").ok().flatten().unwrap_or_default()),
        seo_keywords: r
            .try_get::<Option<String>, _>("seo_keywords")
            .ok()
            .flatten()
            .or(def.seo_keywords),
    })
}

pub async fn get_server_projects(state: &AppState) -> Result<Vec<ProjectItem>, String> {
    let pool = ensure_initialized(state).await?;
    let rows = sqlx::query("SELECT * FROM projects ORDER BY display_order ASC, id DESC")
        .fetch_all(pool)
        .await
        .map_err(|e| e.to_string())?;

    Ok(rows
        .iter()
        .map(|r| {
            let is_featured: i8 = r.try_get::<Option<i8>, _>("is_featured").ok().flatten().unwrap_or(0);
            let is_active: i8 = r.try_get::<Option<i8>, _>("is_active").ok().flatten().unwrap_or(1);
            ProjectItem {
                id: r.try_get("id").unwrap_or_default(),
                title: r.try_get("title").unwrap_or_default(),
                description: r.try_get("description").unwrap_or_default(),
                tags: parse_string_list(r, "tags"),
                image: non_empty_or(r.try_get("image").ok().flatten(), "/ponpes.webp".into()),
                link: r.try_get::<Option<String>, _>("link").ok().flatten().unwrap_or_default(),
                is_featured: is_featured != 0,
                is_active: is_active != 0,
                display_order: r.try_get::<Option<i32>, _>("display_order").ok().flatten().unwrap_or(0),
            }
        })
        .collect())
}

pub async fn get_server_education(state: &AppState) -> Result<Vec<EducationItem>, String> {
    let pool = ensure_initialized(state).await?;
    let rows = sqlx::query("SELECT * FROM education ORDER BY id ASC")
        .fetch_all(pool)
        .await
        .map_err(|e| e.to_string())?;

    Ok(rows
        .iter()
        .map(|r| EducationItem {
            id: r.try_get("id").unwrap_or_default(),
            institution: r.try_get("institution").unwrap_or_default(),
            degree: r.try_get("degree").unwrap_or_default(),
            period: r.try_get("period").unwrap_or_default(),
            description: r.try_get::<Option<String>, _>("description").ok().flatten().unwrap_or_default(),
            location: r.try_get::<Option<String>, _>("location").ok().flatten(),
            skills: parse_string_list(r, "skills"),
        })
        .collect())
}

pub async fn get_server_certificates(state: &AppState) -> Result<Vec<CertificateItem>, String> {
    let pool = ensure_initialized(state).await?;
    let rows = sqlx::query("SELECT * FROM certificates ORDER BY id ASC")
        .fetch_all(pool)
        .await
        .map_err(|e| e.to_string())?;

    Ok(rows
        .iter()
        .map(|r| CertificateItem {
            id: r.try_get("id").unwrap_or_default(),
            title: r.try_get("title").unwrap_or_default(),
            issuer: r.try_get("issuer").unwrap_or_default(),
            issue_date: r.try_get("issue_date").unwrap_or_default(),
            credential_url: r.try_get::<Option<String>, _>("credential_url").ok().flatten(),
            pdf_url: r.try_get::<Option<String>, _>("pdf_url").ok().flatten(),
            image: r.try_get::<Option<String>, _>("image").ok().flatten(),
            skills: parse_string_list(r, "skills"),
        })
        .collect())
}

pub async fn get_portfolio_data(state: &AppState) -> PortfolioData {
    if let Some(cached) = state.get_cached().await {
        return cached;
    }

    let result = tokio::try_join!(
        get_server_profile(state),
        get_server_projects(state),
        get_server_education(state),
        get_server_certificates(state),
    );

    match result {
        Ok((profile, projects, education, certificates)) => {
            let data = PortfolioData {
                profile,
                projects,
                education,
                certificates,
            };
            state.set_cached(data.clone()).await;
            data
        }
        Err(err) => {
            warn!("Falling back to default portfolio data on SSR: {}", err);
            PortfolioData {
                profile: default_profile(),
                projects: default_projects(),
                education: default_education(),
                certificates: default_certificates(),
            }
        }
    }
}

