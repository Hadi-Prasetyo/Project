-- ============================================================================
-- MYTEAM HRIS + MYTEAM CAM — DUMMY SEED DATA
-- File: database/002_seed_dummy.sql
-- Isi: 1 cabang, 2 divisi, 4 role akun contoh (+ 2 karyawan), 2 shift,
--      jadwal harian + override WA, log absensi, payroll, dan nota purchasing.
-- ============================================================================

-- 1. Cabang Utama (Denpasar, Bali — Zona Waktu WITA)
INSERT INTO companies (
  id, name, office_lat, office_lng, geofence_radius_m,
  late_rule_type, late_rate, grace_period_min
) VALUES (
  '11111111-1111-1111-1111-111111111111',
  'PT MyTeam Nusantara — Cabang Denpasar',
  -8.670458,
  115.212629,
  50,
  'per_5_minutes',
  5000.00,
  5
) ON CONFLICT (id) DO NOTHING;

-- 2. Divisi (2 Divisi)
INSERT INTO divisions (id, company_id, name) VALUES
  ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111111', 'Operasional & Lapangan'),
  ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111111', 'Keuangan, HR & Purchasing')
ON CONFLICT (id) DO NOTHING;

-- 3. Karyawan & 4 Role Akun Contoh (owner, admin, purchasing, employee)
INSERT INTO employees (
  id, auth_user_id, company_id, division_id, nip, full_name,
  phone_wa, role, base_salary, daily_allowance, device_id_hash, is_active
) VALUES
  (
    '33333333-3333-3333-3333-333333333301',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222202',
    'OWN-001',
    'Budi Santoso',
    '628113800001',
    'owner',
    18000000.00,
    100000.00,
    NULL,
    TRUE
  ),
  (
    '33333333-3333-3333-3333-333333333302',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222202',
    'ADM-001',
    'Siti Rahmawati',
    '628113800002',
    'admin',
    8500000.00,
    60000.00,
    NULL,
    TRUE
  ),
  (
    '33333333-3333-3333-3333-333333333303',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222202',
    'PRC-001',
    'Rizky Pratama',
    '628113800003',
    'purchasing',
    7200000.00,
    50000.00,
    NULL,
    TRUE
  ),
  (
    '33333333-3333-3333-3333-333333333304',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa4',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222201',
    'EMP-001',
    'Made Wijaya',
    '628113800004',
    'employee',
    5200000.00,
    40000.00,
    '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
    TRUE
  ),
  (
    '33333333-3333-3333-3333-333333333305',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa5',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222201',
    'EMP-002',
    'Ni Luh Putu Sari',
    '628113800005',
    'employee',
    5000000.00,
    40000.00,
    '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae',
    TRUE
  ),
  (
    '33333333-3333-3333-3333-333333333306',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa6',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222201',
    'EMP-003',
    'Komang Aditya',
    '628113800006',
    'employee',
    4800000.00,
    40000.00,
    NULL,
    TRUE
  )
ON CONFLICT (id) DO NOTHING;

-- 4. Master Shift (2 Shift)
INSERT INTO shifts (id, company_id, name, start_time, end_time) VALUES
  ('44444444-4444-4444-4444-444444444401', '11111111-1111-1111-1111-111111111111', 'Shift Pagi', '08:00:00', '17:00:00'),
  ('44444444-4444-4444-4444-444444444402', '11111111-1111-1111-1111-111111111111', 'Shift Siang', '13:00:00', '22:00:00')
ON CONFLICT (id) DO NOTHING;

-- 5. Jadwal Shift Harian & Contoh Override Manual (dari WA)
INSERT INTO employee_schedules (id, employee_id, shift_id, work_date, override_status, note) VALUES
  ('55555555-5555-5555-5555-555555555501', '33333333-3333-3333-3333-333333333304', '44444444-4444-4444-4444-444444444401', CURRENT_DATE, NULL, 'Jadwal reguler Shift Pagi'),
  ('55555555-5555-5555-5555-555555555502', '33333333-3333-3333-3333-333333333305', '44444444-4444-4444-4444-444444444401', CURRENT_DATE, NULL, 'Jadwal reguler Shift Pagi'),
  ('55555555-5555-5555-5555-555555555503', '33333333-3333-3333-3333-333333333306', '44444444-4444-4444-4444-444444444402', CURRENT_DATE, 'SAKIT', 'Konfirmasi WA + foto surat dokter pukul 07:15 WITA')
ON CONFLICT (employee_id, work_date) DO NOTHING;

-- 6. Contoh Log Absensi (trigger otomatis menghitung Haversine, status, & potongan)
INSERT INTO attendance_logs (
  id, employee_id, work_date, clock_type, server_captured_at,
  photo_url, photo_hash, latitude, longitude, gps_accuracy_m,
  address_text, device_id_hash, is_mock_location, attendance_status, idempotency_key
) VALUES
  (
    '66666666-6666-6666-6666-666666666601',
    '33333333-3333-3333-3333-333333333304',
    CURRENT_DATE,
    'IN',
    (CURRENT_DATE::text || ' 07:54:12+08')::timestamptz,
    '/uploads/demo-emp001-in.webp',
    'a1b2c3d4',
    -8.670412,
    115.212650,
    8.5,
    'Jl. Teuku Umar No. 108, Denpasar, Bali',
    '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
    FALSE,
    'ON_TIME',
    'seed-emp001-in-today'
  ),
  (
    '66666666-6666-6666-6666-666666666602',
    '33333333-3333-3333-3333-333333333305',
    CURRENT_DATE,
    'IN',
    (CURRENT_DATE::text || ' 08:19:40+08')::timestamptz,
    '/uploads/demo-emp002-in.webp',
    'e5f6a7b8',
    -8.671080,
    115.212910,
    14.2,
    'Jl. Diponegoro, Denpasar, Bali (Luar Radius)',
    '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae',
    FALSE,
    'LATE',
    'seed-emp002-in-today'
  )
ON CONFLICT (id) DO NOTHING;

-- 7. Payroll Bulanan Contoh
INSERT INTO payroll_records (
  id, employee_id, period_month, base_salary, total_late_minutes,
  total_late_deduction, other_deductions, bonus_amount, net_salary, status, approved_by
) VALUES
  (
    '77777777-7777-7777-7777-777777777701',
    '33333333-3333-3333-3333-333333333304',
    to_char(CURRENT_DATE, 'YYYY-MM'),
    5200000.00,
    0,
    0.00,
    0.00,
    300000.00,
    5500000.00,
    'APPROVED',
    '33333333-3333-3333-3333-333333333301'
  ),
  (
    '77777777-7777-7777-7777-777777777702',
    '33333333-3333-3333-3333-333333333305',
    to_char(CURRENT_DATE, 'YYYY-MM'),
    5000000.00,
    14,
    15000.00,
    50000.00,
    0.00,
    4935000.00,
    'DRAFT',
    NULL
  )
ON CONFLICT (employee_id, period_month) DO NOTHING;

-- 8. Nota Purchasing Contoh
INSERT INTO purchasing_invoices (
  id, company_id, created_by, vendor_name, amount, receipt_photo_url, status
) VALUES
  (
    '88888888-8888-8888-8888-888888888801',
    '11111111-1111-1111-1111-111111111111',
    '33333333-3333-3333-3333-333333333303',
    'CV Bali Stationery & Office',
    1450000.00,
    '/uploads/demo-receipt-01.webp',
    'PENDING'
  ),
  (
    '88888888-8888-8888-8888-888888888802',
    '11111111-1111-1111-1111-111111111111',
    '33333333-3333-3333-3333-333333333303',
    'PT Dewata Logistik Nusantara',
    3200000.00,
    '/uploads/demo-receipt-02.webp',
    'PAID'
  )
ON CONFLICT (id) DO NOTHING;
