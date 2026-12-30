export type UserRole = 'owner' | 'admin' | 'purchasing' | 'employee';
export type LateRuleType = 'per_minute' | 'per_5_minutes' | 'per_hour';
export type OverrideStatus = 'IZIN' | 'SAKIT' | 'CUTI' | 'LIBUR' | null;
export type ClockType = 'IN' | 'OUT';
export type AttendanceStatus = 'ON_TIME' | 'LATE' | 'EARLY_OUT';
export type PayrollStatus = 'DRAFT' | 'APPROVED' | 'PAID';
export type InvoiceStatus = 'PENDING' | 'PAID';

export interface Company {
  id: string;
  name: string;
  office_lat: number;
  office_lng: number;
  geofence_radius_m: number;
  late_rule_type: LateRuleType;
  late_rate: number;
  grace_period_min: number;
  created_at: string;
}

export interface Division {
  id: string;
  company_id: string;
  name: string;
}

export interface Employee {
  id: string;
  auth_user_id: string | null;
  company_id: string;
  division_id: string | null;
  nip: string;
  full_name: string;
  phone_wa: string | null;
  role: UserRole;
  base_salary: number;
  daily_allowance: number;
  device_id_hash: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Shift {
  id: string;
  company_id: string;
  name: string;
  start_time: string; // HH:mm:ss
  end_time: string;   // HH:mm:ss
}

export interface EmployeeSchedule {
  id: string;
  employee_id: string;
  shift_id: string | null;
  work_date: string; // YYYY-MM-DD
  override_status: OverrideStatus;
  note: string | null;
}

export interface AttendanceLog {
  id: string;
  employee_id: string;
  work_date: string;
  clock_type: ClockType;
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
  idempotency_key: string | null;
  created_at: string;
}

export interface PayrollRecord {
  id: string;
  employee_id: string;
  period_month: string; // YYYY-MM
  base_salary: number;
  total_late_minutes: number;
  total_late_deduction: number;
  other_deductions: number;
  bonus_amount: number;
  net_salary: number;
  status: PayrollStatus;
  approved_by: string | null;
}

export interface PurchasingInvoice {
  id: string;
  company_id: string;
  created_by: string;
  vendor_name: string;
  amount: number;
  receipt_photo_url: string | null;
  status: InvoiceStatus;
  created_at: string;
}

export interface ManualKpiRecord {
  id: string;
  employee_id: string;
  period_month: string;
  discipline_score: number; // 0-100
  execution_score: number;  // 0-100
  teamwork_score: number;   // 0-100
  total_score: number;
  notes: string;
  evaluated_by: string;
  updated_at: string;
}

export interface AuthTokenPayload {
  sub: string;
  employee_id: string;
  company_id: string;
  nip: string;
  role: UserRole;
  device_id_hash?: string | null;
  iat: number;
  exp: number;
}
