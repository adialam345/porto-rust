use std::sync::Arc;
use std::time::{Duration, Instant};

use sqlx::MySqlPool;
use tokio::sync::{OnceCell, RwLock};

use crate::config::AppConfig;
use crate::models::PortfolioData;

const CACHE_TTL: Duration = Duration::from_secs(15);

pub struct CachedPortfolio {
    pub data: PortfolioData,
    pub fetched_at: Instant,
}

#[derive(Clone)]
pub struct AppState {
    pub config: AppConfig,
    pub pool: Option<MySqlPool>,
    pub db_initialized: Arc<OnceCell<()>>,
    pub cache: Arc<RwLock<Option<CachedPortfolio>>>,
}

impl AppState {
    pub fn new(config: AppConfig, pool: Option<MySqlPool>) -> Self {
        Self {
            config,
            pool,
            db_initialized: Arc::new(OnceCell::new()),
            cache: Arc::new(RwLock::new(None)),
        }
    }

    pub async fn get_cached(&self) -> Option<PortfolioData> {
        let guard = self.cache.read().await;
        if let Some(entry) = guard.as_ref() {
            if entry.fetched_at.elapsed() < CACHE_TTL {
                return Some(entry.data.clone());
            }
        }
        None
    }

    pub async fn set_cached(&self, data: PortfolioData) {
        let mut guard = self.cache.write().await;
        *guard = Some(CachedPortfolio {
            data,
            fetched_at: Instant::now(),
        });
    }

    pub async fn invalidate_cache(&self) {
        let mut guard = self.cache.write().await;
        *guard = None;
    }
}

