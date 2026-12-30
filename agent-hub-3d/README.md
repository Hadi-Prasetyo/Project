# AGENT HUB 3D

Kantor virtual 3D interaktif dengan 4 agen spesialis (**Clary**, **DEV-CORE**, **Clarytha**, **Clare**), sistem guardrail anti-out-of-brief, standar **Antislop** (mode `DURING`), checkout WhatsApp, Mode Reseller, serta koneksi **Google Gemini API** (`@google/genai`, model `gemini-helium`).

## Struktur Proyek

```text
agent-hub-3d/
├── PRD.md
├── DESIGN.md
├── SKILLS.md
├── baseline/
│   ├── BASELINE_LOCK.md
│   ├── agent-hub-3d-v1.0-baseline.html         # Snapshot baseline terkunci (read-only)
│   └── agent-hub-3d-v1.1-antislop-skills.html  # Snapshot single-file Antislop + Skills
├── server/
│   └── index.js                                # Backend Node + @google/genai (Interactions API) + static dist
├── src/
│   ├── config/hubConfig.js                     # Single source of truth: Brand, WA, Antislop, 4 Agen, Skill, Prompt, Harga
│   ├── scene/
│   │   ├── Textures.js                         # Procedural CanvasTexture
│   │   ├── Architecture.js                     # Lantai, dinding, ruang rapat kaca, lounge, pantry, neon wall, tanaman
│   │   ├── AgentRig.js                         # 4 karakter 3D, meja kerja, status ring, ikon melayang
│   │   └── OfficeScene.js                      # Controller WebGL, lighting Siang/Malam, OrbitControls, raycasting
│   ├── components/
│   │   ├── HeaderHUD.jsx
│   │   ├── TaskDispatcher.jsx
│   │   ├── ResellerModal.jsx
│   │   └── BottomControls.jsx
│   └── utils/
│       ├── guardrailEngine.js                  # Routing keyword, Skill Runner lokal, dan klien /api/agent-run
│       ├── whatsappCheckout.js                 # Builder pesan WA & launcher
│       └── clipboard.js                        # Async Clipboard API + fallback
└── index.html
```

## Menjalankan Secara Lokal

1. Instal dependensi:
   ```bash
   npm install
   ```
2. Salin konfigurasi environment dan isi `GEMINI_API_KEY`:
   ```bash
   cp .env.example .env
   ```
3. Build frontend dan jalankan server penuh (3D HUD + `/api/agent-run` Gemini API):
   ```bash
   npm run build
   GEMINI_API_KEY="AIza..." npm start
   ```
4. Untuk pengembangan dengan hot-reload (2 terminal):
   ```bash
   GEMINI_API_KEY="AIza..." npm run dev:api
   npm run dev
   ```

Jika `GEMINI_API_KEY` belum diisi atau koneksi API tidak tersedia, aplikasi tetap berjalan normal dengan **Skill Runner Lokal** sebagai fallback.
