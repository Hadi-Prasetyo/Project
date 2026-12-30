-- ============================================================================
-- MYTEAM HRIS + MYTEAM CAM — DATABASE SCHEMA, FUNCTIONS & RLS POLICIES
-- File: database/001_schema_and_rls.sql
-- Dialect: PostgreSQL 15+ / Supabase compatible
-- Timezone standard: Asia/Makassar (WITA, UTC+8)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. CORE TABLES (8 TABEL INTI)
-- ----------------------------------------------------------------------------

-- 1. Perusahaan / Cabang (Multi-tenant & Geofencing)
CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  office_lat DOUBLE PRECISION NOT NULL,
  office_lng DOUBLE PRECISION NOT NULL,
  geofence_radius_m INTEGER NOT NULL DEFAULT 50 CHECK (geofence_radius_m > 0),
  late_rule_type VARCHAR(20) NOT NULL DEFAULT 'per_minute'
    CHECK (late_rule_type IN ('per_minute', 'per_5_minutes', 'per_hour')),
  late_rate NUMERIC(12,2) NOT NULL DEFAULT 1000 CHECK (late_rate >= 0),
  grace_period_min INTEGER NOT NULL DEFAULT 0 CHECK (grace_period_min >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Divisi
CREATE TABLE IF NOT EXISTS divisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  UNIQUE(company_id, name)
);

-- 3. Karyawan & Akun
CREATE TABLE IF NOT EXISTS employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  division_id UUID REFERENCES divisions(id) ON DELETE SET NULL,
  nip VARCHAR(30) UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone_wa VARCHAR(20),
  role VARCHAR(20) NOT NULL DEFAULT 'employee'
    CHECK (role IN ('owner', 'admin', 'purchasing', 'employee')),
  base_salary NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (base_salary >= 0),
  daily_allowance NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (daily_allowance >= 0),
  device_id_hash VARCHAR(64),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Master Shift
CREATE TABLE IF NOT EXISTS shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  UNIQUE(company_id, name)
);

-- 5. Jadwal Shift Harian & Override Manual (dari WA)
CREATE TABLE IF NOT EXISTS employee_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  shift_id UUID REFERENCES shifts(id) ON DELETE SET NULL,
  work_date DATE NOT NULL,
  override_status VARCHAR(20)
    CHECK (override_status IS NULL OR override_status IN ('IZIN', 'SAKIT', 'CUTI', 'LIBUR')),
  note TEXT,
  UNIQUE(employee_id, work_date)
);

-- 6. Log Absensi (Integrasi APK MyTeam Cam)
CREATE TABLE IF NOT EXISTS attendance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  work_date DATE NOT NULL,
  clock_type VARCHAR(10) NOT NULL CHECK (clock_type IN ('IN', 'OUT')),
  server_captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  photo_url TEXT NOT NULL,
  photo_hash VARCHAR(16) NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  gps_accuracy_m REAL,
  distance_from_office_m REAL,
  is_within_radius BOOLEAN NOT NULL DEFAULT TRUE,
  address_text TEXT,
  device_id_hash VARCHAR(64),
  is_mock_location BOOLEAN NOT NULL DEFAULT FALSE,
  attendance_status VARCHAR(20) NOT NULL
    CHECK (attendance_status IN ('ON_TIME', 'LATE', 'EARLY_OUT')),
  late_minutes INTEGER NOT NULL DEFAULT 0 CHECK (late_minutes >= 0),
  deduction_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (deduction_amount >= 0),
  idempotency_key VARCHAR(64) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Payroll Bulanan
CREATE TABLE IF NOT EXISTS payroll_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  period_month VARCHAR(7) NOT NULL CHECK (period_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  base_salary NUMERIC(12,2) NOT NULL CHECK (base_salary >= 0),
  total_late_minutes INTEGER NOT NULL DEFAULT 0 CHECK (total_late_minutes >= 0),
  total_late_deduction NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total_late_deduction >= 0),
  other_deductions NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (other_deductions >= 0),
  bonus_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (bonus_amount >= 0),
  net_salary NUMERIC(12,2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'APPROVED', 'PAID')),
  approved_by UUID REFERENCES employees(id),
  UNIQUE(employee_id, period_month)
);

-- 8. Nota Purchasing
CREATE TABLE IF NOT EXISTS purchasing_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES employees(id),
  vendor_name TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  receipt_photo_url TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'PAID')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. INDEXES
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_attendance_emp_date ON attendance_logs(employee_id, work_date);
CREATE INDEX IF NOT EXISTS idx_attendance_work_date ON attendance_logs(work_date);
CREATE INDEX IF NOT EXISTS idx_schedule_date ON employee_schedules(work_date);
CREATE INDEX IF NOT EXISTS idx_employees_company ON employees(company_id);
CREATE INDEX IF NOT EXISTS idx_employees_auth_user ON employees(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_payroll_period ON payroll_records(period_month);
CREATE INDEX IF NOT EXISTS idx_purchasing_company_status ON purchasing_invoices(company_id, status);

-- ----------------------------------------------------------------------------
-- 3. HAVERSINE & LATE DEDUCTION SQL FUNCTIONS
-- ----------------------------------------------------------------------------

-- Menghitung jarak great-circle (meter) dengan rumus Haversine (R = 6,371,000 m)
CREATE OR REPLACE FUNCTION calculate_haversine_distance_m(
  lat1 DOUBLE PRECISION,
  lng1 DOUBLE PRECISION,
  lat2 DOUBLE PRECISION,
  lng2 DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  r_earth CONSTANT DOUBLE PRECISION := 6371000.0;
  d_lat DOUBLE PRECISION;
  d_lng DOUBLE PRECISION;
  a DOUBLE PRECISION;
  c DOUBLE PRECISION;
BEGIN
  d_lat := radians(lat2 - lat1);
  d_lng := radians(lng2 - lng1);
  a := power(sin(d_lat / 2.0), 2)
       + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(d_lng / 2.0), 2);
  a := LEAST(1.0, GREATEST(0.0, a));
  c := 2.0 * asin(sqrt(a));
  RETURN round((r_earth * c)::numeric, 2)::double precision;
END;
$$;

-- Menghitung nominal potongan keterlambatan berdasarkan aturan perusahaan
CREATE OR REPLACE FUNCTION calculate_late_deduction(
  p_late_minutes INTEGER,
  p_rule_type VARCHAR,
  p_late_rate NUMERIC
)
RETURNS NUMERIC(12,2)
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  eff_minutes INTEGER := GREATEST(0, COALESCE(p_late_minutes, 0));
  eff_rate NUMERIC := GREATEST(0, COALESCE(p_late_rate, 0));
BEGIN
  IF eff_minutes = 0 THEN
    RETURN 0.00;
  END IF;

  IF p_rule_type = 'per_minute' THEN
    RETURN round((eff_minutes * eff_rate)::numeric, 2);
  ELSIF p_rule_type = 'per_5_minutes' THEN
    RETURN round((ceil(eff_minutes / 5.0) * eff_rate)::numeric, 2);
  ELSIF p_rule_type = 'per_hour' THEN
    RETURN round((ceil(eff_minutes / 60.0) * eff_rate)::numeric, 2);
  ELSE
    RAISE EXCEPTION 'Unsupported late_rule_type: %', p_rule_type;
  END IF;
END;
$$;

-- Menghitung late_minutes, status, dan potongan secara server-authoritative (WITA)
CREATE OR REPLACE FUNCTION compute_attendance_metrics(
  p_employee_id UUID,
  p_clock_type VARCHAR,
  p_latitude DOUBLE PRECISION,
  p_longitude DOUBLE PRECISION,
  p_server_captured_at TIMESTAMPTZ DEFAULT now()
)
RETURNS TABLE (
  work_date DATE,
  distance_from_office_m REAL,
  is_within_radius BOOLEAN,
  attendance_status VARCHAR(20),
  late_minutes INTEGER,
  deduction_amount NUMERIC(12,2)
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_company companies%ROWTYPE;
  v_local_ts TIMESTAMP;
  v_work_date DATE;
  v_shift shifts%ROWTYPE;
  v_has_shift BOOLEAN := FALSE;
  v_dist DOUBLE PRECISION;
  v_within BOOLEAN;
  v_late_min INTEGER := 0;
  v_status VARCHAR(20) := 'ON_TIME';
  v_deduction NUMERIC(12,2) := 0.00;
  v_shift_start_ts TIMESTAMP;
  v_shift_end_ts TIMESTAMP;
BEGIN
  SELECT c.* INTO v_company
  FROM employees e
  JOIN companies c ON c.id = e.company_id
  WHERE e.id = p_employee_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Employee % not found', p_employee_id;
  END IF;

  -- Konversi ke WITA (Asia/Makassar) untuk menentukan tanggal kerja & selisih shift
  v_local_ts := p_server_captured_at AT TIME ZONE 'Asia/Makassar';
  v_work_date := v_local_ts::date;

  -- Hitung jarak Haversine ulang di sisi SQL
  v_dist := calculate_haversine_distance_m(
    p_latitude, p_longitude,
    v_company.office_lat, v_company.office_lng
  );
  v_within := (v_dist <= v_company.geofence_radius_m);

  -- Cari jadwal shift harian karyawan; fallback ke shift pertama perusahaan jika belum dijadwalkan
  SELECT s.* INTO v_shift
  FROM employee_schedules es
  JOIN shifts s ON s.id = es.shift_id
  WHERE es.employee_id = p_employee_id
    AND es.work_date = v_work_date
  LIMIT 1;

  IF FOUND THEN
    v_has_shift := TRUE;
  ELSE
    SELECT s.* INTO v_shift
    FROM shifts s
    WHERE s.company_id = v_company.id
    ORDER BY s.start_time ASC
    LIMIT 1;
    v_has_shift := FOUND;
  END IF;

  IF v_has_shift THEN
    v_shift_start_ts := v_work_date + v_shift.start_time;
    v_shift_end_ts := v_work_date + v_shift.end_time;
    IF v_shift.end_time <= v_shift.start_time THEN
      v_shift_end_ts := v_shift_end_ts + INTERVAL '1 day';
    END IF;

    IF p_clock_type = 'IN' THEN
      v_late_min := GREATEST(
        0,
        floor(
          EXTRACT(EPOCH FROM (v_local_ts - (v_shift_start_ts + make_interval(mins => v_company.grace_period_min)))) / 60.0
        )::INTEGER
      );
      IF v_late_min > 0 THEN
        v_status := 'LATE';
        v_deduction := calculate_late_deduction(v_late_min, v_company.late_rule_type, v_company.late_rate);
      ELSE
        v_status := 'ON_TIME';
        v_deduction := 0.00;
      END IF;
    ELSIF p_clock_type = 'OUT' THEN
      v_late_min := 0;
      v_deduction := 0.00;
      IF v_local_ts < v_shift_end_ts THEN
        v_status := 'EARLY_OUT';
      ELSE
        v_status := 'ON_TIME';
      END IF;
    END IF;
  END IF;

  RETURN QUERY SELECT v_work_date, v_dist::REAL, v_within, v_status, v_late_min, v_deduction;
END;
$$;

-- Trigger untuk memastikan seluruh insert absensi divalidasi ulang menggunakan jam server & SQL Haversine
CREATE OR REPLACE FUNCTION trg_enforce_attendance_server_metrics()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_metrics RECORD;
BEGIN
  IF NEW.is_mock_location IS TRUE THEN
    RAISE EXCEPTION 'Mock location / Fake GPS is prohibited';
  END IF;

  IF NEW.gps_accuracy_m IS NOT NULL AND NEW.gps_accuracy_m > 50.0 THEN
    RAISE EXCEPTION 'GPS accuracy %.2fm exceeds maximum allowed 50m', NEW.gps_accuracy_m;
  END IF;

  -- Jika dipanggil langsung tanpa preset dari seed, gunakan now() sebagai waktu server otoritatif
  IF NEW.server_captured_at IS NULL THEN
    NEW.server_captured_at := now();
  END IF;

  SELECT * INTO v_metrics
  FROM compute_attendance_metrics(
    NEW.employee_id,
    NEW.clock_type,
    NEW.latitude,
    NEW.longitude,
    NEW.server_captured_at
  );

  NEW.work_date := v_metrics.work_date;
  NEW.distance_from_office_m := v_metrics.distance_from_office_m;
  NEW.is_within_radius := v_metrics.is_within_radius;
  NEW.attendance_status := v_metrics.attendance_status;
  NEW.late_minutes := v_metrics.late_minutes;
  NEW.deduction_amount := v_metrics.deduction_amount;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_attendance_server_metrics ON attendance_logs;
CREATE TRIGGER trg_attendance_server_metrics
  BEFORE INSERT ON attendance_logs
  FOR EACH ROW
  EXECUTE FUNCTION trg_enforce_attendance_server_metrics();

-- Helper untuk menghitung payroll bulanan (DRAFT) per perusahaan
CREATE OR REPLACE FUNCTION generate_monthly_payroll(
  p_company_id UUID,
  p_period_month VARCHAR
)
RETURNS SETOF payroll_records
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  INSERT INTO payroll_records (
    employee_id,
    period_month,
    base_salary,
    total_late_minutes,
    total_late_deduction,
    other_deductions,
    bonus_amount,
    net_salary,
    status
  )
  SELECT
    e.id AS employee_id,
    p_period_month AS period_month,
    e.base_salary,
    COALESCE(SUM(a.late_minutes), 0)::INTEGER AS total_late_minutes,
    COALESCE(SUM(a.deduction_amount), 0.00)::NUMERIC(12,2) AS total_late_deduction,
    0.00::NUMERIC(12,2) AS other_deductions,
    0.00::NUMERIC(12,2) AS bonus_amount,
    (e.base_salary - COALESCE(SUM(a.deduction_amount), 0.00))::NUMERIC(12,2) AS net_salary,
    'DRAFT' AS status
  FROM employees e
  LEFT JOIN attendance_logs a
    ON a.employee_id = e.id
   AND to_char(a.work_date, 'YYYY-MM') = p_period_month
   AND a.clock_type = 'IN'
  WHERE e.company_id = p_company_id
    AND e.is_active = TRUE
  GROUP BY e.id, e.base_salary
  ON CONFLICT (employee_id, period_month) DO UPDATE
  SET
    base_salary = EXCLUDED.base_salary,
    total_late_minutes = EXCLUDED.total_late_minutes,
    total_late_deduction = EXCLUDED.total_late_deduction,
    net_salary = EXCLUDED.base_salary + payroll_records.bonus_amount
                 - EXCLUDED.total_late_deduction - payroll_records.other_deductions
  WHERE payroll_records.status = 'DRAFT'
  RETURNING *;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) HELPERS & POLICIES PER ROLE
-- ----------------------------------------------------------------------------

-- Resolve auth UID yang kompatibel dengan Supabase auth.uid() maupun JWT PostgreSQL standar
CREATE OR REPLACE FUNCTION app_current_auth_uid()
RETURNS UUID
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_sub TEXT;
BEGIN
  v_sub := NULLIF(current_setting('request.jwt.claim.sub', true), '');
  IF v_sub IS NOT NULL THEN
    RETURN v_sub::UUID;
  END IF;
  RETURN NULL;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION app_current_employee_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM employees WHERE auth_user_id = app_current_auth_uid() AND is_active = TRUE LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION app_current_company_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT company_id FROM employees WHERE auth_user_id = app_current_auth_uid() AND is_active = TRUE LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION app_current_role()
RETURNS VARCHAR
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM employees WHERE auth_user_id = app_current_auth_uid() AND is_active = TRUE LIMIT 1;
$$;

-- Aktifkan RLS pada seluruh 8 tabel inti
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE divisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchasing_invoices ENABLE ROW LEVEL SECURITY;

-- COMPANIES
DROP POLICY IF EXISTS companies_select_same_tenant ON companies;
CREATE POLICY companies_select_same_tenant ON companies
  FOR SELECT USING (id = app_current_company_id());

DROP POLICY IF EXISTS companies_modify_owner_admin ON companies;
CREATE POLICY companies_modify_owner_admin ON companies
  FOR UPDATE USING (id = app_current_company_id() AND app_current_role() IN ('owner', 'admin'))
  WITH CHECK (id = app_current_company_id() AND app_current_role() IN ('owner', 'admin'));

-- DIVISIONS
DROP POLICY IF EXISTS divisions_select_same_tenant ON divisions;
CREATE POLICY divisions_select_same_tenant ON divisions
  FOR SELECT USING (company_id = app_current_company_id());

DROP POLICY IF EXISTS divisions_manage_owner_admin ON divisions;
CREATE POLICY divisions_manage_owner_admin ON divisions
  FOR ALL USING (company_id = app_current_company_id() AND app_current_role() IN ('owner', 'admin'))
  WITH CHECK (company_id = app_current_company_id() AND app_current_role() IN ('owner', 'admin'));

-- EMPLOYEES
DROP POLICY IF EXISTS employees_select_policy ON employees;
CREATE POLICY employees_select_policy ON employees
  FOR SELECT USING (
    company_id = app_current_company_id()
    AND (
      app_current_role() IN ('owner', 'admin', 'purchasing')
      OR id = app_current_employee_id()
    )
  );

DROP POLICY IF EXISTS employees_manage_owner_admin ON employees;
CREATE POLICY employees_manage_owner_admin ON employees
  FOR ALL USING (company_id = app_current_company_id() AND app_current_role() IN ('owner', 'admin'))
  WITH CHECK (company_id = app_current_company_id() AND app_current_role() IN ('owner', 'admin'));

-- SHIFTS
DROP POLICY IF EXISTS shifts_select_same_tenant ON shifts;
CREATE POLICY shifts_select_same_tenant ON shifts
  FOR SELECT USING (company_id = app_current_company_id());

DROP POLICY IF EXISTS shifts_manage_owner_admin ON shifts;
CREATE POLICY shifts_manage_owner_admin ON shifts
  FOR ALL USING (company_id = app_current_company_id() AND app_current_role() IN ('owner', 'admin'))
  WITH CHECK (company_id = app_current_company_id() AND app_current_role() IN ('owner', 'admin'));

-- EMPLOYEE_SCHEDULES (Override Izin/Sakit hanya oleh Owner & Admin HR)
DROP POLICY IF EXISTS schedules_select_policy ON employee_schedules;
CREATE POLICY schedules_select_policy ON employee_schedules
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM employees e
      WHERE e.id = employee_schedules.employee_id
        AND e.company_id = app_current_company_id()
        AND (
          app_current_role() IN ('owner', 'admin')
          OR e.id = app_current_employee_id()
        )
    )
  );

DROP POLICY IF EXISTS schedules_manage_owner_admin ON employee_schedules;
CREATE POLICY schedules_manage_owner_admin ON employee_schedules
  FOR ALL USING (
    app_current_role() IN ('owner', 'admin')
    AND EXISTS (
      SELECT 1 FROM employees e
      WHERE e.id = employee_schedules.employee_id
        AND e.company_id = app_current_company_id()
    )
  )
  WITH CHECK (
    app_current_role() IN ('owner', 'admin')
    AND EXISTS (
      SELECT 1 FROM employees e
      WHERE e.id = employee_schedules.employee_id
        AND e.company_id = app_current_company_id()
    )
  );

-- ATTENDANCE_LOGS (Karyawan hanya boleh SELECT & INSERT miliknya sendiri; tidak boleh UPDATE/DELETE)
DROP POLICY IF EXISTS attendance_select_policy ON attendance_logs;
CREATE POLICY attendance_select_policy ON attendance_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM employees e
      WHERE e.id = attendance_logs.employee_id
        AND e.company_id = app_current_company_id()
        AND (
          app_current_role() IN ('owner', 'admin')
          OR e.id = app_current_employee_id()
        )
    )
  );

DROP POLICY IF EXISTS attendance_insert_employee ON attendance_logs;
CREATE POLICY attendance_insert_employee ON attendance_logs
  FOR INSERT WITH CHECK (
    employee_id = app_current_employee_id()
    AND is_mock_location = FALSE
  );

DROP POLICY IF EXISTS attendance_owner_admin_audit ON attendance_logs;
CREATE POLICY attendance_owner_admin_audit ON attendance_logs
  FOR UPDATE USING (
    app_current_role() IN ('owner', 'admin')
    AND EXISTS (
      SELECT 1 FROM employees e
      WHERE e.id = attendance_logs.employee_id
        AND e.company_id = app_current_company_id()
    )
  );

-- PAYROLL_RECORDS (Admin bisa kelola DRAFT; hanya Owner yang dapat mengubah ke APPROVED/PAID)
DROP POLICY IF EXISTS payroll_select_policy ON payroll_records;
CREATE POLICY payroll_select_policy ON payroll_records
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM employees e
      WHERE e.id = payroll_records.employee_id
        AND e.company_id = app_current_company_id()
        AND (
          app_current_role() IN ('owner', 'admin')
          OR e.id = app_current_employee_id()
        )
    )
  );

DROP POLICY IF EXISTS payroll_insert_owner_admin ON payroll_records;
CREATE POLICY payroll_insert_owner_admin ON payroll_records
  FOR INSERT WITH CHECK (
    app_current_role() IN ('owner', 'admin')
    AND status = 'DRAFT'
    AND EXISTS (
      SELECT 1 FROM employees e
      WHERE e.id = payroll_records.employee_id
        AND e.company_id = app_current_company_id()
    )
  );

DROP POLICY IF EXISTS payroll_update_admin_draft ON payroll_records;
CREATE POLICY payroll_update_admin_draft ON payroll_records
  FOR UPDATE USING (
    app_current_role() = 'admin'
    AND status = 'DRAFT'
    AND EXISTS (
      SELECT 1 FROM employees e
      WHERE e.id = payroll_records.employee_id
        AND e.company_id = app_current_company_id()
    )
  )
  WITH CHECK (
    app_current_role() = 'admin'
    AND status = 'DRAFT'
  );

DROP POLICY IF EXISTS payroll_update_owner_all ON payroll_records;
CREATE POLICY payroll_update_owner_all ON payroll_records
  FOR UPDATE USING (
    app_current_role() = 'owner'
    AND EXISTS (
      SELECT 1 FROM employees e
      WHERE e.id = payroll_records.employee_id
        AND e.company_id = app_current_company_id()
    )
  )
  WITH CHECK (
    app_current_role() = 'owner'
  );

-- PURCHASING_INVOICES (Purchasing, Admin, dan Owner)
DROP POLICY IF EXISTS purchasing_select_policy ON purchasing_invoices;
CREATE POLICY purchasing_select_policy ON purchasing_invoices
  FOR SELECT USING (
    company_id = app_current_company_id()
    AND app_current_role() IN ('owner', 'admin', 'purchasing')
  );

DROP POLICY IF EXISTS purchasing_insert_policy ON purchasing_invoices;
CREATE POLICY purchasing_insert_policy ON purchasing_invoices
  FOR INSERT WITH CHECK (
    company_id = app_current_company_id()
    AND created_by = app_current_employee_id()
    AND app_current_role() IN ('owner', 'admin', 'purchasing')
  );

DROP POLICY IF EXISTS purchasing_update_owner_admin ON purchasing_invoices;
CREATE POLICY purchasing_update_owner_admin ON purchasing_invoices
  FOR UPDATE USING (
    company_id = app_current_company_id()
    AND app_current_role() IN ('owner', 'admin', 'purchasing')
  )
  WITH CHECK (
    company_id = app_current_company_id()
    AND (
      app_current_role() IN ('owner', 'admin')
      OR (app_current_role() = 'purchasing' AND status = 'PENDING')
    )
  );
