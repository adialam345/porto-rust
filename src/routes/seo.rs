use axum::{
    extract::State,
    http::{header, StatusCode},
    response::{IntoResponse, Response},
};

use crate::db::get_portfolio_data;
use crate::state::AppState;

pub async fn sitemap_xml(State(state): State<AppState>) -> Response {
    let base_url = &state.config.site_url;
    let lastmod = chrono::Utc::now().format("%Y-%m-%d").to_string();

    let xml = format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>{base_url}/</loc>
    <lastmod>{lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>{base_url}/llms.txt</loc>
    <lastmod>{lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
</urlset>"#
    );

    (
        StatusCode::OK,
        [
            (header::CONTENT_TYPE, "application/xml; charset=utf-8"),
            (header::CACHE_CONTROL, "public, max-age=3600"),
        ],
        xml,
    )
        .into_response()
}

pub async fn llms_txt(State(state): State<AppState>) -> Response {
    let base_url = &state.config.site_url;
    let data = get_portfolio_data(&state).await;
    let profile = &data.profile;

    let cv_full = if profile.cv_url.starts_with("http") {
        profile.cv_url.clone()
    } else if profile.cv_url.is_empty() {
        format!("{base_url}/CV_Adi_Alam_Sami_Aji_1.pdf")
    } else {
        format!("{base_url}{}", profile.cv_url)
    };

    let desc = profile
        .seo_description
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(&profile.hero_bio);

    let mut lines = vec![
        format!("# {} (kidiepie) — Portfolio", profile.name),
        String::new(),
        format!(
            "> {} {}",
            if profile.role2.is_empty() { "FULL-STACK" } else { &profile.role2 },
            if profile.role3.is_empty() { "DEVELOPER & SOFTWARE ENGINEER" } else { &profile.role3 }
        ),
        String::new(),
        desc.to_string(),
        String::new(),
        "## Canonical URLs".to_string(),
        format!("- [Portfolio]({base_url}/): Main portfolio website of {}.", profile.name),
        format!("- [CV (PDF)]({cv_full}): Downloadable resume and curriculum vitae."),
        format!("- [GitHub]({}): Open-source repositories and software projects.", profile.github_url),
        format!("- [LinkedIn]({}): Professional profile and work history.", profile.linkedin_url),
        format!("- [Email](mailto:{}): Direct email contact ({}).", profile.email, profile.email),
    ];

    if let Some(wa) = &profile.whatsapp_url {
        if !wa.is_empty() {
            lines.push(format!("- [WhatsApp]({wa}): Direct messaging contact."));
        }
    }

    lines.push(String::new());
    lines.push("## About".to_string());
    lines.push(profile.about_bio.clone());
    lines.push(String::new());
    lines.push("## Education".to_string());
    for edu in &data.education {
        let loc = edu
            .location
            .as_deref()
            .filter(|s| !s.is_empty())
            .map(|l| format!(", {l}"))
            .unwrap_or_default();
        let mut entry = format!("- **{}** — {} ({}){}\n  {}", edu.institution, edu.degree, edu.period, loc, edu.description);
        if !edu.skills.is_empty() {
            entry.push_str(&format!("\n  Skills: {}", edu.skills.join(", ")));
        }
        lines.push(entry);
    }

    lines.push(String::new());
    lines.push("## Certifications & Licenses".to_string());
    for cert in &data.certificates {
        let skills = if cert.skills.is_empty() {
            String::new()
        } else {
            format!(" | Skills: {}", cert.skills.join(", "))
        };
        let title_md = match cert.credential_url.as_deref().filter(|s| !s.is_empty()) {
            Some(url) => {
                let full_url = if url.starts_with("http") {
                    url.to_string()
                } else {
                    format!("{base_url}{url}")
                };
                format!("[{}]({full_url})", cert.title)
            }
            None => cert.title.clone(),
        };
        lines.push(format!(
            "- **{}** — {} ({}){}",
            title_md, cert.issuer, cert.issue_date, skills
        ));
    }

    lines.push(String::new());
    lines.push("## Projects".to_string());
    for proj in data.projects.iter().filter(|p| p.is_active) {
        let feat = if proj.is_featured { " [Featured]" } else { "" };
        let title_md = if proj.link.is_empty() {
            proj.title.clone()
        } else {
            format!("[{}]({})", proj.title, proj.link)
        };
        let mut entry = format!("- **{}**{}\n  {}", title_md, feat, proj.description);
        if !proj.tags.is_empty() {
            entry.push_str(&format!("\n  Tech Stack: {}", proj.tags.join(", ")));
        }
        lines.push(entry);
    }
    lines.push(String::new());

    (
        StatusCode::OK,
        [
            (header::CONTENT_TYPE, "text/plain; charset=utf-8"),
            (header::CACHE_CONTROL, "public, max-age=3600"),
        ],
        lines.join("\n"),
    )
        .into_response()
}

