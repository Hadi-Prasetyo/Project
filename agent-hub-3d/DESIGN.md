# Design System & Technical Architecture — AGENT HUB 3D

Dokumen ini menjadi panduan visual, arsitektur scene 3D, dan struktur kode untuk merapikan **AGENT HUB 3D** di Google Antigravity.

---

## 1. Visual Language & Design Tokens

### 1.1 Tipografi
- **Display / Heading:** `Space Grotesk` (Bold / SemiBold)
- **Body / UI Controls:** `Plus Jakarta Sans`, fallback `Inter`

### 1.2 Palet Warna
| Peran | Mode Siang Cerah | Mode Malam Neon | Penggunaan |
| :--- | :--- | :--- | :--- |
| **Background Canvas** | `#eef2f6` | `#0b1120` | Latar belakang scene & fog |
| **Surface Glass HUD** | `rgba(255, 255, 255, 0.78)` | `rgba(15, 23, 42, 0.72)` | Panel kontrol, kartu skill, modal |
| **Primary Accent** | `#0ea5e9` (Sky 500) | `#38bdf8` (Sky 400) | Tombol kamera aktif, brand highlight |
| **Clary (`lead`)** | `#0ea5e9` | `#0ea5e9` | Ring status & badge Intake |
| **DEV-CORE (`tech`)** | `#06b6d4` | `#22d3ee` | Ring status & aksen layar kode |
| **Clarytha (`creative`)** | `#f97316` | `#fb923c` | Ring status & jaket kreatif |
| **Clare (`admin`)** | `#10b981` | `#34d399` | Ring status & badge analitik |
| **Success / Valid** | `#10b981` (Emerald) | `#34d399` | Brief lolos guardrail, tombol WA |
| **Alert / Blocked** | `#ef4444` (Rose/Red) | `#f87171` | Brief diblokir guardrail |

### 1.3 Efek UI (Glassmorphism)
- `backdrop-filter: blur(12px)`
- Border tipis semi-transparan (`1px solid rgba(255,255,255,0.6)` pada mode terang, `rgba(148,163,184,0.2)` pada mode gelap).
- Micro-interaction pada tombol: `transform: scale(0.95)` saat diklik (`active`).

---

## 2. Tata Letak & Koordinat Scene 3D
Satuan menggunakan unit Three.js (`1 unit ≈ 1 meter`):

- **Dimensi Ruangan:** Lebar `18` (X: `-9` hingga `+9`), Kedalaman `14` (Z: `-5.8` hingga `+8.2`), Tinggi dinding `5.2`.
- **Posisi 4 Agen & Meja Kerja:**
  - **Clary (`lead`):** `(0.25, 0.6, 0.22)` — Tengah depan (jas biru tua, headset, dual-monitor).
  - **DEV-CORE (`tech`):** `(-4.75, 0.58, 1.15)` — Kiri depan (hoodie gelap, headphone cyan, monitor kode).
  - **Clarytha (`creative`):** `(4.58, 0.58, 0.98)` — Kanan depan (jaket oranye, monitor desain & tablet).
  - **Clare (`admin`):** `(0.2, 0.58, -2.65)` — Tengah belakang dekat ruang rapat/lounge (blazer sage, monitor analitik).
- **Area Pendukung:**
  - **Ruang Rapat Kaca:** Pusat di `(-3.8, 0, -3.5)`.
  - **Area Lounge & Sofa:** Sekitar `(4.5, 0, -1.8)`.
  - **Pantry & Mesin Kopi:** Pojok kanan belakang `(7.1, 0, -5.2)`.
  - **Neon Sign `AGENT HUB`:** Dinding belakang `(3.8, 3.05, -5.62)`.

---

## 3. Arsitektur Komponen (Rekomendasi Refactor)
Saat dipindahkan ke Google Antigravity, struktur idealnya adalah sebagai berikut:

```text
agent-hub-3d/
├── PRD.md
├── DESIGN.md
├── src/
│   ├── config/
│   │   └── hubConfig.js          # Single source of truth: Brand, WA, 4 Agen, Skill, Guardrail, Harga
│   ├── scene/
│   │   ├── OfficeScene.js        # Setup renderer, lighting Siang/Malam, OrbitControls
│   │   ├── Architecture.js       # Lantai, dinding, ruang rapat kaca, lounge, pantry, neon wall
│   │   ├── Textures.js           # Procedural CanvasTexture (chat, dashboard, code, creative, cup)
│   │   └── AgentRig.js           # Factory karakter 3D, status ring, animasi wave/typing/alert
│   ├── components/
│   │   ├── HeaderHUD.jsx         # Brand title, status online, toggle lighting, Mode Reseller
│   │   ├── TaskDispatcher.jsx    # Drawer input brief, kartu skill, pilihan paket, validasi guardrail
│   │   ├── ResellerModal.jsx     # Form live preview & export JSON CONFIG
│   │   └── BottomControls.jsx    # Preset kamera & tombol aksi animasi
│   └── utils/
│       ├── guardrailEngine.js    # Logika scoring keyword, Auto-Route & re-route suggestion
│       └── whatsappCheckout.js   # Builder pesan WhatsApp terstruktur & copy fallback
```

---

## 4. Kontrak Data `CONFIG` & Skill Injection
Untuk menanamkan *skill* atau *system prompt* AI sungguhan ke masing-masing agen di Google Antigravity, tambahkan properti `systemPrompt` pada setiap objek di `CONFIG.agents`:

```json
{
  "id": "tech",
  "name": "DEV-CORE — Tech & Dev",
  "role": "Engineering",
  "skills": "Arsitektur Web, API & SQL, Debugging RCA, Code Review & Security.",
  "guardrails": "Hanya mengeksekusi task teknis sesuai brief; menolak konten kreatif/marketing.",
  "systemPrompt": "Anda adalah DEV-CORE. Hanya jawab pertanyaan teknis React/Vite/Tailwind/Supabase/SQL. Tolak dengan sopan permintaan di luar engineering dan arahkan ke Clarytha (konten) atau Clare (analitik).",
  "pricing": {
    "templatePrice": 350000,
    "customPrice": 2500000,
    "deliveryEstimate": "3–7 Hari Kerja"
  }
}
```