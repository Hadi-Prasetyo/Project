# Product Requirements Document (PRD) — AGENT HUB 3D

**Nama Produk:** AGENT HUB 3D — Kantor & 4 Agen Interaktif  
**Organisasi / Tim:** Clary Project Team  
**Versi Dokumen:** 1.0  
**Target Platform:** Web Browser (Desktop & Mobile), Single-File HTML Module (siap di-refactor ke React/Vite di Google Antigravity)

---

## 1. Latar Belakang & Tujuan Produk
**AGENT HUB 3D** adalah modul web kantor virtual 3D interaktif yang menampilkan 4 karakter AI/spesialis dengan sistem *guardrail* anti-*out-of-brief*. Produk ini dirancang untuk memiliki dua fungsi utama:
1. **Front-End Virtual Agency:** Halaman utama interaktif untuk menerima order jasa digital & kreatif dengan validasi *brief* otomatis sebelum masuk ke WhatsApp Admin.
2. **Produk Digital / Template Reseller:** Modul *single-file* yang mudah dikustomisasi (nama brand, nomor WA, daftar skill, dan harga) untuk dijual ulang ke agensi kecil, *freelancer*, atau UMKM.

---

## 2. Daftar Agen, Skill & Guardrail (Anti-Out-of-Brief)
Sistem wajib memastikan setiap agen hanya mengerjakan *task* sesuai domain keahliannya.

| ID Agen | Nama & Peran | Skill Utama (In-Scope) | Batasan Ketat (Guardrail / Out-of-Scope) | Paket Template | Paket Custom | Estimasi |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `lead` | **Clary** — Lead Support | Intake Brief, Triase Permintaan, Estimasi Harga/Waktu & Routing Task. | Tidak menulis kode produksi, tidak membuat aset desain/video, tidak mengubah data analitik. | Rp 150.000 | Rp 750.000 | 1–2 Hari Kerja |
| `tech` | **DEV-CORE** — Tech & Dev | Arsitektur Web (React/Vite/Tailwind/Supabase), API & SQL, Debugging RCA, Code Review & Security. | Hanya mengeksekusi task teknis sesuai spesifikasi brief; menolak perubahan skema/fitur di luar brief & menolak konten kreatif/marketing. | Rp 350.000 | Rp 2.500.000 | 3–7 Hari Kerja |
| `creative` | **Clarytha** — Creative & Content | Riset Tren & Hook 3 Detik, Scriptwriting Video Pendek 9:16, Storyboard/Visual Design & Copywriting. | Hanya memproduksi aset konten/visual sesuai brief; tidak mengubah logika backend/database atau struktur harga. | Rp 200.000 | Rp 1.200.000 | 2–4 Hari Kerja |
| `admin` | **Clare** — Admin & Analytics | Audit Performa Konten, Pelaporan Metrik/KPI, Manajemen SOP & Checklist QC Handover. | Hanya memvalidasi dan melaporkan data/kualitas sesuai brief; tidak mengeksekusi coding atau produksi konten baru. | Rp 175.000 | Rp 950.000 | 1–3 Hari Kerja |

---

## 3. Fitur Utama & Kebutuhan Fungsional

### 3.1 Lingkungan 3D Interaktif (Three.js)
- **Ruang Kantor Modern:** Lantai kayu, dinding kaca ruang rapat, area lounge & pantry, jendela besar, tanaman hias, dan dinding neon `AGENT HUB`.
- **4 Karakter Agen 3D:** Masing-masing memiliki meja kerja, monitor bertekstur dinamis (*Chat*, *Dashboard*, *Code*, *Creative*), ikon UI melayang, serta *status ring* di lantai.
- **Animasi Agen:** Mendukung mode `Sapa (wave)`, `Mengetik (typing)`, `Bekerja Normal (idle)`, serta animasi *alert* (geleng kepala + ring merah berkedip) saat *brief* diblokir *guardrail*.
- **Kamera Medium-Wide & Preset:** Framing default luas namun tetap dekat dan jelas, disertai preset fokus untuk masing-masing agen, Ruang Rapat, dan Lounge.
- **Interaksi Raycasting:** Klik langsung karakter agen di dalam scene 3D untuk mengarahkan kamera dan membuka kartu skill & paket layanannya.

### 3.2 Task Dispatcher & Validasi Guardrail
- **Input Brief & Contoh Cepat:** Pengguna dapat mengetik *brief* atau memilih contoh *brief* cepat untuk pengujian.
- **Mode Auto-Route:** Mendeteksi kata kunci (*keywords*) dari *brief* dan otomatis mengarahkan *task* ke agen yang paling tepat.
- **Validasi Manual & Re-routing:** Jika agen yang dipilih tidak sesuai dengan *brief*, sistem menampilkan peringatan blokir merah beserta tombol **Alihkan** ke agen yang direkomendasikan.

### 3.3 Fitur Komersialisasi & Monetisasi
- **Blok `CONFIG` Terpusat:** Seluruh identitas brand, nama agensi, nomor WhatsApp, mata uang, dan data 4 agen dikelola dari satu objek JSON `CONFIG`.
- **Mode Reseller (Modal Pengaturan):** Live preview untuk mengganti `brandName`, `agencyName`, dan `whatsappNumber`, serta tombol **Salin JSON** untuk mempermudah *deployment* ke klien baru.
- **Skema Harga per Agen:** Toggle pilihan paket **Template / Katalog** vs **Custom / Penuh** langsung di kartu skill agen.
- **Checkout ke WhatsApp:** Saat *brief* lolos *guardrail*, muncul tombol **Kirim Order ke WhatsApp** (`https://wa.me/...`) dengan format pesan terstruktur, ditambah tombol cadangan **Salin Pesan WA**.

---

## 4. Kebutuhan Non-Fungsional & Roadmap Refactor (Google Antigravity)
- **Responsivitas:** Panel HUD menggunakan *glassmorphism* dan *scrollable bar* agar nyaman di layar desktop maupun *mobile*.
- **Mode Pencahayaan:** Toggle instan antara **Siang Cerah** dan **Malam Neon** yang juga menyesuaikan tema HUD (*light/dark*).
- **Rencana Pengembangan Lanjutan:**
  1. Memisahkan `agent_hub_3d.html` menjadi modul React/Vite yang bersih di Google Antigravity (`src/config/agents.js`, `src/scene/`, `src/components/HUD/`).
  2. Menghubungkan *Task Dispatcher* ke LLM API (misal Gemini API) agar setiap agen benar-benar mengeksekusi *output* sesuai *system prompt* dan *guardrail* masing-masing.
  3. Menambahkan integrasi *webhook* Google Sheets / Supabase untuk pencatatan order masuk.