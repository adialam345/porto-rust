# porto-rust

Rust (`Axum` + `SQLx` MySQL) backend & SSR SEO server with the existing React + Tailwind + GSAP + Framer Motion + Lenis frontend.

## Struktur Project
- `src/` — Backend Rust (`Axum` server, `SQLx` MySQL auto-init & seed, REST API `/api/*`, multipart upload, `sitemap.xml`, `llms.txt`, dan SSR meta + JSON-LD + `window.__PORTFOLIO_DATA__` injection).
- `frontend/` — Source React + Vite + Tailwind CSS + GSAP + Framer Motion (output build ke `dist/`).
- `public/` — Aset statis (gambar `.webp`, CV PDF, sertifikat, favicon, `robots.txt`, dan `uploads/`).
- `Dockerfile`, `docker-compose.yml`, `.dockerignore` — Deployment Docker multi-stage untuk VPS / aaPanel.

## Menjalankan di Lokal

### 1. Build Frontend (opsional jika ubah UI)
```powershell
cd frontend
npm install
npm run build
```

### 2. Jalankan Server Rust
Pastikan Rust & `.env` sudah siap (salin dari `.env.example`):
```powershell
cargo run --release
```
Server berjalan di `http://localhost:4321/` dan Admin CMS di `http://localhost:4321/admin`.

## Deploy ke VPS aaPanel dengan Docker

`docker-compose.yml` memakai `network_mode: host` agar `.env` dengan `DB_HOST=127.0.0.1` langsung terhubung ke MariaDB bawaan aaPanel tanpa konfigurasi tambahan.

1. **Siapkan database di aaPanel -> Databases**:
   Buat database `portofolio` dan user `portofolio` sesuai `.env`.
2. **Clone repo & buat `.env` di VPS**:
   ```bash
   cd /www/wwwroot
   git clone https://github.com/adialam345/porto-rust.git
   cd porto-rust
   cp .env.example .env
   nano .env
   ```
3. **Jalankan via Docker Compose**:
   ```bash
   docker compose up -d --build
   ```
   *(Jika RAM VPS <= 1 GB, aktifkan Swap 2 GB terlebih dahulu lewat aaPanel Linux Tools sebelum build.)*
4. **Pasang Reverse Proxy di aaPanel -> Website**:
   Tambahkan domain kamu + aktifkan SSL, lalu set **Reverse Proxy** ke `http://127.0.0.1:4321`.
5. **Update dari Lokal ke VPS**:
   Di lokal `git push`, lalu di VPS jalankan:
   ```bash
   git pull && docker compose up -d --build
   ```
