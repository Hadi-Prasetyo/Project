---
name: android-camerax-cam
description: Enforces CameraX live-camera-only attendance capture, Canvas burn-in watermark, WebP compression, and automatic cache cleanup for MyTeam Cam.
---

# Android CameraX Cam Skill

**Target:** `apps/android-cam/**`

## Guardrails & Mandatory Rules

1. **Live Camera Only (No Gallery / Picker)**
   - Use AndroidX `CameraX` (`PreviewView` + `ImageCapture`).
   - Strictly forbid `Intent.ACTION_PICK`, `ActivityResultContracts.PickVisualMedia`, `ACTION_GET_CONTENT`, or any gallery selection flow.
   - Every attendance photo must originate directly from a live camera shutter capture.

2. **Burn-In Canvas Watermark**
   - Draw an immutable watermark directly onto the captured bitmap via Android `Canvas` before compression and upload.
   - Mandatory watermark fields:
     - Mode badge: `CLOCK IN` (Emerald `#10B981`) or `CLOCK OUT` (Sky `#0EA5E9` / Rose `#F43F5E` when early).
     - Employee identity: Full Name, NIP, and Division.
     - Server timestamp in `WITA` (`Asia/Makassar`, UTC+8) synced from `GET /api/server-time` — NEVER rely solely on device local clock.
     - Coordinates (`lat, lng`) and resolved human-readable address text.
     - Haversine distance from office in meters (e.g., `12.4 m dari kantor`).
     - Verification hash (6–8 lowercase hex characters from SHA-256 of photo + payload metadata).

3. **WebP Compression & Auto-Clean Cache**
   - Scale longest edge to `<= 960px` preserving aspect ratio.
   - Compress using `Bitmap.CompressFormat.WEBP_LOSSY` (API 30+) / `WEBP` (fallback) at quality `72` (target size ~80–120 KB; adaptively step down quality if > 140 KB).
   - Store strictly inside `context.cacheDir` (never public gallery / `MediaStore`).
   - Delete the local cache file (`file.delete()`) immediately after receiving HTTP `200 OK` from upload + clock confirmation.
