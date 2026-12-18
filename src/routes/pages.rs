use std::collections::HashSet;

use axum::{
    extract::State,
    http::{header, StatusCode},
    response::{Html, IntoResponse, Response},
};
use serde_json::json;

use crate::db::get_portfolio_data;
use crate::state::AppState;

fn escape_html(input: &str) -> String {
    input
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn to_abs_url(site_origin: &str, u: &str) -> String {
    if u.is_empty() {
        String::new()
    } else if u.starts_with("http") {
        u.to_string()
    } else if u.starts_with('/') {
        format!("{site_origin}{u}")
    } else {
        format!("{site_origin}/{u}")
    }
}

fn normalize_seo_terms(raw_items: Vec<String>) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut result = Vec::new();

    for raw in raw_items {
        let mut cleaned = raw
            .trim()
            .trim_end_matches('.')
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ");

        if cleaned.eq_ignore_ascii_case("lm security") {
            cleaned = "LLM Security".into();
        } else if cleaned.eq_ignore_ascii_case("iot") {
            cleaned = "IoT".into();
        } else if cleaned.to_lowercase().contains("ybersecurity") {
            cleaned = cleaned
                .split_whitespace()
                .map(|w| {
                    if w.eq_ignore_ascii_case("ybersecurity") {
                        "Cybersecurity"
                    } else {
                        w
                    }
                })
                .collect::<Vec<_>>()
                .join(" ");
        }

        if cleaned.is_empty() {
            continue;
        }
        let key = cleaned.to_lowercase();
        if seen.insert(key) {
            result.push(cleaned);
        }
    }

    result
}

pub async fn home_page(State(state): State<AppState>) -> Response {
    let data = get_portfolio_data(&state).await;
    let site_origin = &state.config.site_url;
    let profile = &data.profile;
    let visible_projects: Vec<_> = data.projects.iter().filter(|p| p.is_active).collect();

    let seo_title = profile
        .seo_title
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| {
            format!(
                "{} (kidiepie) | Full-Stack Developer & Software Engineer",
                if profile.name.is_empty() {
                    "Adi Alam Sami Aji"
                } else {
                    &profile.name
                }
            )
        });

    let seo_desc = profile
        .seo_description
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| {
            if profile.hero_bio.is_empty() {
                "I am an Information Technology graduate from Politeknik Negeri Madiun, Full-Stack Developer & Software Engineer.".to_string()
            } else {
                profile.hero_bio.clone()
            }
        });

    let og_image = to_abs_url(
        site_origin,
        if profile.profile_image.is_empty() {
            "/profile.webp"
        } else {
            &profile.profile_image
        },
    );

    let mut raw_terms: Vec<String> = profile
        .seo_keywords
        .as_deref()
        .unwrap_or("")
        .split(',')
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect();

    raw_terms.extend(
        [
            "Full-Stack Web Development",
            "Software Engineering",
            "Laravel",
            "React",
            "Next.js",
            "Node.js",
            "Kotlin",
            "Python",
            "Tailwind CSS",
            "MySQL",
            "Firebase",
            "MikroTik",
            "Cybersecurity",
            "Internet of Things",
        ]
        .into_iter()
        .map(str::to_string),
    );
    for p in &visible_projects {
        raw_terms.extend(p.tags.clone());
    }
    for e in &data.education {
        raw_terms.extend(e.skills.clone());
    }
    for c in &data.certificates {
        raw_terms.extend(c.skills.clone());
    }
    let all_skills = normalize_seo_terms(raw_terms);
    let keywords_str = all_skills.join(", ");

    let featured = visible_projects
        .iter()
        .find(|p| p.is_featured)
        .or_else(|| visible_projects.first());

    let mut preload_set = HashSet::new();
    let mut preload_images = Vec::new();
    let mut push_preload = |img: &str| {
        if !img.is_empty() && preload_set.insert(img.to_string()) {
            preload_images.push(img.to_string());
        }
    };
    push_preload(if profile.profile_image.is_empty() {
        "/profile.webp"
    } else {
        &profile.profile_image
    });
    if let Some(feat) = featured {
        push_preload(if feat.image.is_empty() { "/ponpes.webp" } else { &feat.image });
    }
    for p in visible_projects.iter().take(6) {
        push_preload(&p.image);
    }

    let same_as: Vec<String> = [Some(&profile.github_url), profile.whatsapp_url.as_ref()]
        .into_iter()
        .flatten()
        .filter(|s| !s.is_empty())
        .cloned()
        .collect();

    let json_ld = json!({
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Person",
                "@id": format!("{site_origin}/#person"),
                "name": if profile.name.is_empty() { "Adi Alam Sami Aji" } else { &profile.name },
                "alternateName": "kidiepie",
                "url": format!("{site_origin}/"),
                "image": og_image,
                "jobTitle": "Full-Stack Developer & Software Engineer",
                "description": if profile.about_bio.is_empty() { &seo_desc } else { &profile.about_bio },
                "email": if profile.email.is_empty() { serde_json::Value::Null } else { json!(format!("mailto:{}", profile.email)) },
                "sameAs": same_as,
                "knowsAbout": all_skills,
                "alumniOf": data.education.iter().map(|edu| json!({
                    "@type": "EducationalOrganization",
                    "name": edu.institution,
                    "description": format!("{} ({})", edu.degree, edu.period),
                })).collect::<Vec<_>>(),
                "hasCredential": data.certificates.iter().map(|cert| json!({
                    "@type": "EducationalOccupationalCredential",
                    "name": cert.title,
                    "credentialCategory": "certificate",
                    "recognizedBy": {
                        "@type": "Organization",
                        "name": cert.issuer,
                    }
                })).collect::<Vec<_>>(),
            },
            {
                "@type": "WebSite",
                "@id": format!("{site_origin}/#website"),
                "url": format!("{site_origin}/"),
                "name": "kidiepie.tech — Adi Alam Sami Aji Portfolio",
                "description": seo_desc,
                "publisher": { "@id": format!("{site_origin}/#person") },
                "inLanguage": ["id", "en"],
            },
            {
                "@type": "ProfilePage",
                "@id": format!("{site_origin}/#webpage"),
                "url": format!("{site_origin}/"),
                "name": seo_title,
                "description": seo_desc,
                "isPartOf": { "@id": format!("{site_origin}/#website") },
                "mainEntity": { "@id": format!("{site_origin}/#person") },
                "primaryImageOfPage": {
                    "@type": "ImageObject",
                    "url": og_image,
                }
            },
            {
                "@type": "ItemList",
                "@id": format!("{site_origin}/#projects"),
                "name": "Portfolio Projects by Adi Alam Sami Aji",
                "itemListElement": visible_projects.iter().enumerate().map(|(i, proj)| json!({
                    "@type": "ListItem",
                    "position": i + 1,
                    "item": {
                        "@type": "CreativeWork",
                        "name": proj.title,
                        "description": proj.description,
                        "url": if proj.link.is_empty() { format!("{site_origin}/#work") } else { proj.link.clone() },
                        "image": to_abs_url(site_origin, &proj.image),
                        "keywords": proj.tags.join(", "),
                        "creator": { "@id": format!("{site_origin}/#person") },
                    }
                })).collect::<Vec<_>>(),
            }
        ]
    });

    let robots = "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
    let canonical = format!("{site_origin}/");
    let preload_tags = preload_images
        .iter()
        .map(|u| format!(r#"<link rel="preload" as="image" href="{}" />"#, escape_html(u)))
        .collect::<Vec<_>>()
        .join("\n    ");

    let json_ld_safe = serde_json::to_string(&json_ld)
        .unwrap_or_else(|_| "{}".into())
        .replace("</", "<\\/");

    let ssr_head = format!(
        r#"<title>{title}</title>
    <meta name="description" content="{desc}" />
    <meta name="keywords" content="{keywords}" />
    <meta name="author" content="{author}" />
    <meta name="robots" content="{robots}" />
    <meta name="googlebot" content="{robots}" />
    <link rel="canonical" href="{canonical}" />
    <link rel="alternate" type="text/plain" title="LLMs.txt" href="{site_origin}/llms.txt" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="kidiepie.tech" />
    <meta property="og:url" content="{canonical}" />
    <meta property="og:title" content="{title}" />
    <meta property="og:description" content="{desc}" />
    <meta property="og:image" content="{og_img}" />
    <meta property="og:image:alt" content="{title}" />
    <meta property="og:locale" content="id_ID" />
    <meta property="og:locale:alternate" content="en_US" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="{canonical}" />
    <meta name="twitter:title" content="{title}" />
    <meta name="twitter:description" content="{desc}" />
    <meta name="twitter:image" content="{og_img}" />
    {preload_tags}
    <script type="application/ld+json">{json_ld_safe}</script>"#,
        title = escape_html(&seo_title),
        desc = escape_html(&seo_desc),
        keywords = escape_html(&keywords_str),
        author = escape_html(if profile.name.is_empty() { "Adi Alam Sami Aji" } else { &profile.name }),
        robots = robots,
        canonical = escape_html(&canonical),
        site_origin = escape_html(site_origin),
        og_img = escape_html(&og_image),
        preload_tags = preload_tags,
        json_ld_safe = json_ld_safe,
    );

    let ssr_payload_safe = serde_json::to_string(&data)
        .unwrap_or_else(|_| "{}".into())
        .replace("</", "<\\/");
    let ssr_data = format!(r#"<script>window.__PORTFOLIO_DATA__ = {ssr_payload_safe};</script>"#);

    match tokio::fs::read_to_string("dist/index.html").await {
        Ok(template) => {
            let rendered = template
                .replace("<!-- SSR_HEAD -->", &ssr_head)
                .replace("<!-- SSR_DATA -->", &ssr_data);
            Html(rendered).into_response()
        }
        Err(_) => (
            StatusCode::SERVICE_UNAVAILABLE,
            [(header::CONTENT_TYPE, "text/plain; charset=utf-8")],
            "Frontend build not found at dist/index.html. Run `cd frontend && npm run build` first.",
        )
            .into_response(),
    }
}

pub async fn admin_page() -> Response {
    match tokio::fs::read_to_string("dist/admin.html").await {
        Ok(html) => Html(html).into_response(),
        Err(_) => (
            StatusCode::SERVICE_UNAVAILABLE,
            [(header::CONTENT_TYPE, "text/plain; charset=utf-8")],
            "Frontend build not found at dist/admin.html. Run `cd frontend && npm run build` first.",
        )
            .into_response(),
    }
}

