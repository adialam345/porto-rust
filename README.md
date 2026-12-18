# porto-rust

Rust (`Axum` + `SQLx` MySQL) backend & SSR SEO server with the existing React + Tailwind + GSAP + Framer Motion + Lenis frontend.

## Struktur Project
- `src/` — Backend Rust (`Axum` server, `SQLx` MySQL auto-init & seed, REST API `/api/*`, multipart upload, `sitemap.xml`, `llms.txt`, dan SSR meta + JSON-LD + `window.__PORTFOLIO_DATA__` injection).
- `frontend/` — Source React + Vite + Tailwind CSS + GSAP + Framer Motion (output build ke `dist/`).
- `public/` — Aset statis (gambar `.webp`, CV PDF, sertifikat, favicon, `robots.txt`, dan `uploads/`).

## Cara Menjalankan

### 1. Build Frontend (sudah siap di `dist/`, ulangi jika ubah UI)
```powershell
cd frontend
npm install
npm run build
```

### 2. Install Rust (jika belum terpasang)
Download dan jalankan `rustup-init.exe` dari https://rustup.rs/ (atau via `winget install Rustlang.Rustup`), lalu restart terminal.

### 3. Jalankan Server Rust
Pastikan MySQL aktif sesuai `.env` (jika MySQL sedang mati, server tetap berjalan memakai data default bawaan).
```powershell
cargo run --release
```
Server berjalan di `http://0.0.0.0:4321` (atau sesuai `HOST` & `PORT` di `.env`).
- Halaman utama: `http://localhost:4321/`
- Admin CMS: `http://localhost:4321/admin`
- SEO: `http://localhost:4321/sitemap.xml` dan `http://localhost:4321/llms.txt`

