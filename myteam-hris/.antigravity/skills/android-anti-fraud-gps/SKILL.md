---
name: android-anti-fraud-gps
description: Anti-fraud GPS validation, mock-location blocking, server-time enforcement, and device binding rules for MyTeam Cam and API.
---

# Android Anti-Fraud GPS Skill

**Target:** `apps/android-cam/**` & `api/**`

## Guardrails & Mandatory Rules

1. **High-Accuracy GPS & Mock Location Blocking**
   - Use `FusedLocationProviderClient` with `Priority.PRIORITY_HIGH_ACCURACY`.
   - Inspect `location.isMock` (API 31+) and `location.isFromMockProvider` (pre-API 31).
   - Hard-block the camera shutter button and show a Rose `#F43F5E` alert banner whenever:
     - Mock location / Fake GPS is detected (`isMock == true`), OR
     - Horizontal accuracy exceeds 50 meters (`location.accuracy > 50f`), OR
     - Location fix is unavailable or stale.

2. **Authoritative Server Time Only**
   - Fetch authoritative time from `GET /api/server-time` before capture and compute monotonic offset using `SystemClock.elapsedRealtime()`.
   - Never use `System.currentTimeMillis()` or `Date.now()` to classify `ON_TIME`, `LATE`, or `EARLY_OUT`.
   - Backend API MUST always override/determine `server_captured_at` and attendance status from the server clock.

3. **Device Binding (`device_id_hash`)**
   - Compute `device_id_hash = sha256(Settings.Secure.getString(contentResolver, Settings.Secure.ANDROID_ID))` (64-char hex).
   - Send `device_id_hash` on login (`POST /api/auth/employee-login`) and clock submissions (`POST /api/attendance/clock`).
   - Backend binds the first login's `device_id_hash` to the employee record and rejects mismatched devices to prevent buddy punching (titip absen).
