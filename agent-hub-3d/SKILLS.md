# AGENT HUB 3D: Antislop & Agent Skills Registry

Dokumen ini merangkum standar Antislop dan paket skill spesifik yang ditanamkan ke dalam [index.html](index.html) (`CONFIG.antislopStandard` dan `CONFIG.agents`), terpisah dari snapshot baseline terkunci di [baseline/agent-hub-3d-v1.0-baseline.html](baseline/agent-hub-3d-v1.0-baseline.html).

## Standar Antislop Aktif (Mode: DURING)

- **Design Read:** Interactive 3D agency command studio untuk UMKM, freelancer, dan pembeli agensi, dial `ENERGY 2 / RHYTHM 2 / MOTION 2`.
- **R-02 (Copywriting):** Tanpa karakter em dash; menggunakan titik dua dan kalimat langsung.
- **R-03 (Mobile Layout):** Target sentuh minimal 44x44px, tanpa horizontal overflow pada viewport 390px hingga desktop.
- **R-04 & R-16 (Ikon & Copy):** Emoji dekoratif dihapus dan diganti ikon SVG fungsional yang relevan; tanpa buzzword AI.
- **R-10 (Glassmorphism Cap):** Dibatasi tepat pada 2 elemen overlay fokus (toolbar kamera bawah dan dialog Mode Reseller); panel lainnya menggunakan permukaan solid berkontras tinggi.
- **R-17 & R-38 (Kejujuran Data):** Metrik acak fiktif (`142 / 8 / 98.4%`) dihapus dan diganti penghitung sesi aktual (`Diuji / Lolos / Diblokir`) mulai dari `0`.
- **R-25, R-32, R-34, R-39 (Aksesibilitas):** Seluruh pasangan warna light dan dark lulus WCAG AA (>= 4.5:1), focus ring `:focus-visible` kontras tinggi, penutupan drawer & `<dialog>` lewat `Escape`, serta tombol **Jeda 3D / Putar 3D** yang menghormati `prefers-reduced-motion: reduce`.
- **antislop-code:** Komentar banner dekoratif dihapus; komentar hanya menyimpan batasan dan perilaku non-trivial.

## Pemetaan Skill per Agen (`CONFIG.agents`)

| Agen | Peran | Skill Tertanam (`skillsPack`) | Aturan Antislop Agen |
| :--- | :--- | :--- | :--- |
| **Clary (`lead`)** | Lead Support (Intake & Routing) | `brief-intake-triage`, `guardrail-scope-routing`, `pricing-timeline-estimator`, `antislop-client-copy` | `antislop-copywriting`, `R-17`, `R-27`, `R-38` |
| **DEV-CORE (`tech`)** | Tech & Dev (Engineering) | `modern-web-architecture`, `rca-debugging-profiling`, `security-sql-review`, `antislop-code-hygiene` | `antislop-code`, `antislop-ui`, `R-26`, `R-33`, `R-35`, `R-40` |
| **Clarytha (`creative`)** | Creative & Content | `antislop-copywriting`, `short-video-hook-9x16`, `storyboard-visual-direction`, `trend-angle-research` | `antislop-copywriting`, `antislop-ui`, `R-02`, `R-23`, `R-36` |
| **Clare (`admin`)** | Admin & Analytics (QC) | `antislop-human-a11y-qa`, `kpi-performance-audit`, `sop-handover-checklist`, `guardrail-compliance-review` | `antislop-human`, `antislop-layoutmobile`, `R-03`, `R-17`, `R-25`, `R-32`, `R-39` |
