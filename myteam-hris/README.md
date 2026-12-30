# MyTeam HRIS + MyTeam Cam

Monorepo greenfield untuk sistem HRIS & Absensi Anti-Fraud (`MyTeam Cam`).

## Struktur Proyek

- `.antigravity/skills/` — 5 skill wajib (`android-camerax-cam`, `android-anti-fraud-gps`, `android-offline-sync`, `hris-payroll-engine`, `myteam-ui-ux`)
- `database/` — `001_schema_and_rls.sql` (8 tabel inti, Haversine SQL, potongan terlambat, trigger server-authoritative, kebijakan RLS) & `002_seed_dummy.sql`
- `api/` — Backend API TypeScript/Express (`/api/server-time`, `/api/auth/employee-login`, `/api/attendance/proof-upload`, `/api/attendance/clock`, `/api/attendance/today`, + endpoint Web HRIS)
- `apps/web/` — Web Dashboard HRIS (React 19 + Vite + TypeScript + Tailwind CSS v4, Nordic Calm Light & Dark Studio, Slip Gaji PDF)
- `apps/android-cam/` — Aplikasi Android Kotlin + Jetpack Compose + CameraX + FusedLocation + Room DB + WorkManager

## Menjalankan Lokal

### 1. Backend API
```bash
cd api
cp .env.example .env
npm install
npm run dev
```

### 2. Web Dashboard HRIS
```bash
cd apps/web
cp .env.example .env
npm install
npm run dev
```

### 3. Android MyTeam Cam
Buka folder `apps/android-cam` di Android Studio atau jalankan:
```bash
cd apps/android-cam
gradle testDebugUnitTest assembleDebug
```
