---
name: hris-payroll-engine
description: Backend and SQL payroll, geofence Haversine, late deduction calculation, and manual WA override rules for MyTeam HRIS.
---

# HRIS Payroll Engine Skill

**Target:** `database/**`, `api/**`, `apps/web/**`

## Guardrails & Mandatory Rules

1. **Server/SQL Re-Verification of Haversine Distance**
   - Never trust client-reported distance or `is_within_radius`.
   - Recompute Haversine great-circle distance in meters on backend & SQL against `companies.office_lat`, `companies.office_lng`, and `companies.geofence_radius_m`.

2. **Server-Authoritative Late Minutes & Deduction Calculation**
   - Always derive `work_date` and `server_captured_at` on the server (WITA / `Asia/Makassar`).
   - Formula:
     - `late_minutes = max(0, floor_or_diff_minutes(server_captured_at, shift_start + grace_period_min))`
     - `per_minute`: `late_minutes * late_rate`
     - `per_5_minutes`: `ceil(late_minutes / 5.0) * late_rate`
     - `per_hour`: `ceil(late_minutes / 60.0) * late_rate`
   - Status classification:
     - Clock IN: `late_minutes > 0` -> `LATE`, else `ON_TIME`.
     - Clock OUT: captured before `shift.end_time` -> `EARLY_OUT`, else `ON_TIME`.

3. **Manual Override (WA Confirmation by Admin HR)**
   - Admin HR / Owner can manually assign `employee_schedules.override_status` (`IZIN`, `SAKIT`, `CUTI`, `LIBUR`) with audit `note` from WhatsApp confirmation.

4. **Monthly Payroll Lifecycle & PDF Payslip**
   - Formula: `net_salary = base_salary + bonus_amount - total_late_deduction - other_deductions`.
   - Strict status flow: `DRAFT` -> `APPROVED` (Owner only) -> `PAID` (+ printable/downloadable PDF Slip Gaji).
