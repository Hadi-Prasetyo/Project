export type UserRole = 'owner' | 'admin' | 'purchasing' | 'employee';
export type LateRuleType = 'per_minute' | 'per_5_minutes' | 'per_hour';
export type OverrideStatus = 'IZIN' | 'SAKIT' | 'CUTI' | 'LIBUR' | null;
export type AttendanceStatus = 'ON_TIME' | 'LATE' | 'EARLY_OUT';
export type PayrollStatus = 'DRAFT' | 'APPROVED' | 'PAID';
export type InvoiceStatus = 'PENDING' | 'PAID';

export interface AuthUser {
  id: string;
  nip: string;
  full_name: string;
  role: UserRole;
  division_name: string;
  company_name: string;
}

export interface Company {
  id: string;
  name: string;
  office_lat: number;
  office_lng: number;
  geofence_radius_m: number;
  late_rule_type: LateRuleType;
  late_rate: number;
  grace_period_min: number;
}

export interface Division {
  id: string;
  company_id: string;
  name: string;
}

export interface Shift {
  id: string;
  company_id: string;
  name: string;
  start_time: string;
  end_time: string;
}

export interface Employee {
  id: string;
  company_id: string;
  division_id: string | null;
  division_name?: string;
  nip: string;
  full_name: string;
  phone_wa: string | null;
  role: UserRole;
  base_salary: number;
  daily_allowance: number;
  device_id_hash: string | null;
  is_active: boolean;
}

export interface AttendanceLogRow {
  id: string;
  employee_id: string;
  employee_name: string;
  nip: string;
  division_name: string;
  work_date: string;
  clock_type: 'IN' | 'OUT';
  server_captured_at: string;
  photo_url: string;
  photo_hash: string;
  latitude: number;
  longitude: number;
  gps_accuracy_m: number;
  distance_from_office_m: number;
  is_within_radius: boolean;
  address_text: string | null;
  device_id_hash: string | null;
  is_mock_location: boolean;
  attendance_status: AttendanceStatus;
  late_minutes: number;
  deduction_amount: number;
}

export interface ScheduleRow {
  id: string;
  employee_id: string;
  employee_name: string;
  nip: string;
  phone_wa: string | null;
  shift_id: string | null;
  shift_name: string;
  shift_time: string;
  work_date: string;
  override_status: OverrideStatus;
  note: string | null;
}

export interface PayrollRow {
  id: string;
  employee_id: string;
  employee_name: string;
  nip: string;
  division_name: string;
  company_name: string;
  period_month: string;
  base_salary: number;
  total_late_minutes: number;
  total_late_deduction: number;
  other_deductions: number;
  bonus_amount: number;
  net_salary: number;
  status: PayrollStatus;
  approved_by: string | null;
  approved_by_name: string | null;
}

export interface PurchasingRow {
  id: string;
  vendor_name: string;
  amount: number;
  receipt_photo_url: string | null;
  status: InvoiceStatus;
  created_by_name: string;
  created_at: string;
}

export interface KpiRow {
  id: string;
  employee_id: string;
  employee_name: string;
  nip: string;
  period_month: string;
  discipline_score: number;
  execution_score: number;
  teamwork_score: number;
  total_score: number;
  notes: string;
  evaluated_by_name: string;
  updated_at: string;
}

export interface OverviewResponse {
  work_date: string;
  metrics: {
    total_employees: number;
    present_today: number;
    late_today: number;
    override_today: number;
    anomaly_count: number;
    total_deduction_today: number;
  };
  anomalies: Array<{
    id: string;
    employee_name: string;
    nip: string;
    reason: string;
    server_captured_at: string;
    severity: string;
  }>;
  recent_logs: AttendanceLogRow[];
}
