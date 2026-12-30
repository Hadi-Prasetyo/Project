---
name: android-offline-sync
description: Offline-first Room DB queue and WorkManager idempotent upload pipeline for MyTeam Cam.
---

# Android Offline Sync Skill

**Target:** `apps/android-cam/**`

## Guardrails & Mandatory Rules

1. **Local Queue with Room DB**
   - Persist failed or offline attendance captures in Room (`PendingAttendanceEntity`) with a client-generated `idempotencyKey` (UUID), `clockType`, `photoPath` (inside `cacheDir`), `photoHash`, `latitude`, `longitude`, `gpsAccuracyM`, `addressText`, `deviceIdHash`, `isMockLocation`, `estimatedServerTimeIso`, `syncStatus` (`PENDING` | `UPLOADING` | `FAILED`), and `retryCount`.

2. **Idempotent WorkManager Sync**
   - Schedule `AttendanceSyncWorker` (`CoroutineWorker`) with `Constraints(requiredNetworkType = NetworkType.CONNECTED)` and `BackoffPolicy.EXPONENTIAL`.
   - Strict idempotent upload sequence per queued item:
     1. Upload compressed WebP proof via `POST /api/attendance/proof-upload` (skip if `uploadedPhotoUrl` already cached on entity).
     2. Submit attendance via `POST /api/attendance/clock` with `idempotency_key`.
     3. Only upon HTTP `200 OK`, delete the Room row AND delete the cached local WebP file (`File(entity.photoPath).delete()`).

3. **Read-Only History Tab & No Leave Form**
   - History tab shows today's synced records plus pending offline records badged `Menunggu Sinyal` (Amber `#F59E0B`).
   - Strictly NO edit button, NO delete button, and NO leave/sick (`Izin`/`Sakit`) submission form in the Android app.
   - Provide a direct WhatsApp deep-link button (`https://wa.me/...`) to contact Admin HR for manual override.
