---
name: myteam-ui-ux
description: Nordic Calm Light & Dark Studio design system, typography, semantic status colors, and WCAG 2.2 AA standards for MyTeam HRIS Web and MyTeam Cam Android.
---

# MyTeam UI/UX Design System Skill

**Target:** `apps/web/**` & `apps/android-cam/**`

## Visual Tokens

- **Nordic Calm Light (Default):**
  - Background: `#F8FAFC`
  - Surface / Card: `#FFFFFF`
  - Border: `#E2E8F0`
  - Primary Text: `#0F172A`
  - Secondary Text: `#475569`
- **Dark Studio (Toggleable):**
  - Background: `#0B1120`
  - Surface / Card: `#111827`
  - Border: `#1E293B`
  - Primary Text: `#F8FAFC`
  - Secondary Text: `#94A3B8`

## Semantic Status Palette

- **Emerald `#10B981`:** `ON_TIME`, GPS locked & valid, `PAID` / `APPROVED`.
- **Amber `#F59E0B`:** Weak GPS (`> 25m`–`50m`), `DRAFT`, `PENDING`, `Menunggu Sinyal`.
- **Rose `#F43F5E`:** `LATE`, `EARLY_OUT`, Mock GPS detected, out of geofence.
- **Sky `#0EA5E9`:** Manual overrides (`IZIN`, `SAKIT`, `CUTI`, `LIBUR`), info badges.

## Typography & Layout Standards

- **Display / Numbers / Currency / Clocks:** `Space Grotesk` with `font-variant-numeric: tabular-nums`.
- **Body / Tables / Forms:** `Plus Jakarta Sans`.
- **Surface Style:** Border-first cards (`1px solid`), `rounded-xl` (`12px`), subtle elevation only on overlays.
- **Loading States:** Skeleton loaders matching final card/table dimensions.
- **Web Attendance Modal:** Native accessible split layout (left: watermarked proof photo; right: server time, Haversine distance, GPS accuracy, device hash, late deduction breakdown).
- **Android APK:** Single-hand bottom dock with touch targets `>= 48dp`, high-contrast overlays, WCAG 2.2 AA (`>= 4.5:1`).
