mod analytics;
mod config;
mod db;
mod models;
mod routes;
mod state;

use std::net::SocketAddr;

use axum::{
    extract::{DefaultBodyLimit, Request},
    http::{header, HeaderValue},
    middleware::{self, Next},
    response::Response,
    routing::{get, post},
    Router,
};
use tower_http::{
    compression::CompressionLayer,
    cors::CorsLayer,
    services::ServeDir,
    trace::TraceLayer,
};
use tracing::info;
use tracing_subscriber::EnvFilter;

use config::AppConfig;
use db::{connect_pool, init_database};
use state::AppState;

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();

    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .init();

    let config = AppConfig::from_env();
    let pool = connect_pool(&config).await;

    let init_ok = if let Some(ref p) = pool {
        match init_database(p).await {
            Ok(()) => true,
            Err(err) => {
                tracing::warn!("Initial DB schema check warning: {}", err);
                false
            }
        }
    } else {
        false
    };

    let app_state = AppState::new(config.clone(), pool);
    if init_ok {
        let _ = app_state.db_initialized.set(());
    }

    let app = Router::new()
        .route("/", get(routes::pages::home_page))
        .route("/admin", get(routes::pages::admin_page))
        .route("/sitemap.xml", get(routes::seo::sitemap_xml))
        .route("/llms.txt", get(routes::seo::llms_txt))
        .route(
            "/api/profile",
            get(routes::api::get_profile).put(routes::api::update_profile),
        )
        .route(
            "/api/projects",
            get(routes::api::get_projects)
                .post(routes::api::create_project)
                .put(routes::api::update_project)
                .delete(routes::api::delete_project),
        )
        .route(
            "/api/education",
            get(routes::api::get_education)
                .post(routes::api::create_education)
                .put(routes::api::update_education)
                .delete(routes::api::delete_education),
        )
        .route(
            "/api/certificates",
            get(routes::api::get_certificates)
                .post(routes::api::create_certificate)
                .put(routes::api::update_certificate)
                .delete(routes::api::delete_certificate),
        )
        .route("/api/upload", post(routes::api::upload_file))
        .route("/api/reset", post(routes::api::reset_db))
        .route(
            "/api/analytics",
            get(routes::api::get_analytics).delete(routes::api::delete_analytics),
        )
        .nest_service("/assets", ServeDir::new("dist/assets"))
        .nest_service("/uploads", ServeDir::new("public/uploads"))
        .fallback_service(ServeDir::new("public"))
        .with_state(app_state)
        .layer(middleware::from_fn(static_cache_headers))
        .layer(DefaultBodyLimit::max(25 * 1024 * 1024))
        .layer(CompressionLayer::new())
        .layer(CorsLayer::permissive())
        .layer(TraceLayer::new_for_http());

    let addr: SocketAddr = format!("{}:{}", config.host, config.port)
        .parse()
        .expect("Invalid HOST:PORT address");

    info!("porto-rust server listening on http://{}", addr);
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind TCP listener");
    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .await
    .expect("Server error");
}

async fn static_cache_headers(req: Request, next: Next) -> Response {
    let path = req.uri().path().to_string();
    let mut res = next.run(req).await;

    if res.status().is_success() && !res.headers().contains_key(header::CACHE_CONTROL) {
        let cache_value = if path.starts_with("/assets/") {
            Some("public, max-age=31536000, immutable")
        } else if path.starts_with("/uploads/")
            || path.ends_with(".webp")
            || path.ends_with(".png")
            || path.ends_with(".jpg")
            || path.ends_with(".jpeg")
            || path.ends_with(".svg")
            || path.ends_with(".pdf")
            || path.ends_with(".woff2")
        {
            Some("public, max-age=2592000")
        } else {
            None
        };

        if let Some(val) = cache_value {
            res.headers_mut()
                .insert(header::CACHE_CONTROL, HeaderValue::from_static(val));
        }
    }

    res
}
