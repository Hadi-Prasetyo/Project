import crypto from 'node:crypto';
import { Pool } from 'pg';
import {
  calculateHaversineDistanceM,
  calculateLateDeduction,
  formatAuthoritativeServerTime,
} from './engine.js';
import type {
  AttendanceLog,
  Company,
  Division,
  Employee,
  EmployeeSchedule,
  ManualKpiRecord,
  PayrollRecord,
  PurchasingInvoice,
  Shift,
} from './types.js';

export interface DataStore {
  companies: Company[];
  divisions: Division[];
  employees: Employee[];
  shifts: Shift[];
  schedules: EmployeeSchedule[];
  attendanceLogs: AttendanceLog[];
  payrollRecords: PayrollRecord[];
  purchasingInvoices: PurchasingInvoice[];
  kpiRecords: ManualKpiRecord[];
  credentials: Record<string, string>; // nip -> demo password
}

let pgPool: Pool | null = null;

export function getPgPool(): Pool | null {
  if (pgPool) return pgPool;
  const conn = process.env.DATABASE_URL;
  if (!conn || conn.includes('your-project-ref')) return null;
  pgPool = new Pool({ connectionString: conn, max: 5 });
  return pgPool;
}

export async function getAuthoritativeInstant(): Promise<Date> {
  const pool = getPgPool();
  if (pool) {
    try {
      const res = await pool.query<{ now: Date }>('SELECT now() AS now');
      if (res.rows[0]?.now) return new Date(res.rows[0].now);
    } catch {
      // Fallback to application server clock if DB is unreachable
    }
  }
  return new Date();
}

export function createSeededStore(): DataStore {
  const now = formatAuthoritativeServerTime(new Date());
  const today = now.workDate;
  const periodMonth = today.slice(0, 7);

  const company: Company = {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'PT MyTeam Nusantara — Cabang Denpasar',
    office_lat: -8.670458,
    office_lng: 115.212629,
    geofence_radius_m: 50,
    late_rule_type: 'per_5_minutes',
    late_rate: 5000,
    grace_period_min: 5,
    created_at: now.utcIso,
  };

  const divisions: Division[] = [
    {
      id: '22222222-2222-2222-2222-222222222201',
      company_id: company.id,
      name: 'Operasional & Lapangan',
    },
    {
      id: '22222222-2222-2222-2222-222222222202',
      company_id: company.id,
      name: 'Keuangan, HR & Purchasing',
    },
  ];

  const employees: Employee[] = [
    {
      id: '33333333-3333-3333-3333-333333333301',
      auth_user_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
      company_id: company.id,
      division_id: divisions[1].id,
      nip: 'OWN-001',
      full_name: 'Budi Santoso',
      phone_wa: '628113800001',
      role: 'owner',
      base_salary: 18000000,
      daily_allowance: 100000,
      device_id_hash: null,
      is_active: true,
      created_at: now.utcIso,
    },
    {
      id: '33333333-3333-3333-3333-333333333302',
      auth_user_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2',
      company_id: company.id,
      division_id: divisions[1].id,
      nip: 'ADM-001',
      full_name: 'Siti Rahmawati',
      phone_wa: '628113800002',
      role: 'admin',
      base_salary: 8500000,
      daily_allowance: 60000,
      device_id_hash: null,
      is_active: true,
      created_at: now.utcIso,
    },
    {
      id: '33333333-3333-3333-3333-333333333303',
      auth_user_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3',
      company_id: company.id,
      division_id: divisions[1].id,
      nip: 'PRC-001',
      full_name: 'Rizky Pratama',
      phone_wa: '628113800003',
      role: 'purchasing',
      base_salary: 7200000,
      daily_allowance: 50000,
      device_id_hash: null,
      is_active: true,
      created_at: now.utcIso,
    },
    {
      id: '33333333-3333-3333-3333-333333333304',
      auth_user_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa4',
      company_id: company.id,
      division_id: divisions[0].id,
      nip: 'EMP-001',
      full_name: 'Made Wijaya',
      phone_wa: '628113800004',
      role: 'employee',
      base_salary: 5200000,
      daily_allowance: 40000,
      device_id_hash:
        '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
      is_active: true,
      created_at: now.utcIso,
    },
    {
      id: '33333333-3333-3333-3333-333333333305',
      auth_user_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa5',
      company_id: company.id,
      division_id: divisions[0].id,
      nip: 'EMP-002',
      full_name: 'Ni Luh Putu Sari',
      phone_wa: '628113800005',
      role: 'employee',
      base_salary: 5000000,
      daily_allowance: 40000,
      device_id_hash:
        '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae',
      is_active: true,
      created_at: now.utcIso,
    },
    {
      id: '33333333-3333-3333-3333-333333333306',
      auth_user_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa6',
      company_id: company.id,
      division_id: divisions[0].id,
      nip: 'EMP-003',
      full_name: 'Komang Aditya',
      phone_wa: '628113800006',
      role: 'employee',
      base_salary: 4800000,
      daily_allowance: 40000,
      device_id_hash: null,
      is_active: true,
      created_at: now.utcIso,
    },
  ];

  const shifts: Shift[] = [
    {
      id: '44444444-4444-4444-4444-444444444401',
      company_id: company.id,
      name: 'Shift Pagi',
      start_time: '08:00:00',
      end_time: '17:00:00',
    },
    {
      id: '44444444-4444-4444-4444-444444444402',
      company_id: company.id,
      name: 'Shift Siang',
      start_time: '13:00:00',
      end_time: '22:00:00',
    },
  ];

  const schedules: EmployeeSchedule[] = [
    {
      id: '55555555-5555-5555-5555-555555555501',
      employee_id: employees[3].id,
      shift_id: shifts[0].id,
      work_date: today,
      override_status: null,
      note: 'Jadwal reguler Shift Pagi',
    },
    {
      id: '55555555-5555-5555-5555-555555555502',
      employee_id: employees[4].id,
      shift_id: shifts[0].id,
      work_date: today,
      override_status: null,
      note: 'Jadwal reguler Shift Pagi',
    },
    {
      id: '55555555-5555-5555-5555-555555555503',
      employee_id: employees[5].id,
      shift_id: shifts[1].id,
      work_date: today,
      override_status: 'SAKIT',
      note: 'Konfirmasi WA + foto surat dokter pukul 07:15 WITA',
    },
  ];

  const dist1 = calculateHaversineDistanceM(
    -8.670412,
    115.21265,
    company.office_lat,
    company.office_lng
  );
  const dist2 = calculateHaversineDistanceM(
    -8.67108,
    115.21291,
    company.office_lat,
    company.office_lng
  );
  const lateMin2 = 14; // 08:19:40 vs 08:00 + 5m grace

  const attendanceLogs: AttendanceLog[] = [
    {
      id: '66666666-6666-6666-6666-666666666601',
      employee_id: employees[3].id,
      work_date: today,
      clock_type: 'IN',
      server_captured_at: `${today}T07:54:12+08:00`,
      photo_url: '/api/uploads/demo-emp001-in.svg',
      photo_hash: 'a1b2c3d4',
      latitude: -8.670412,
      longitude: 115.21265,
      gps_accuracy_m: 8.5,
      distance_from_office_m: dist1,
      is_within_radius: dist1 <= company.geofence_radius_m,
      address_text: 'Jl. Teuku Umar No. 108, Denpasar, Bali',
      device_id_hash: employees[3].device_id_hash,
      is_mock_location: false,
      attendance_status: 'ON_TIME',
      late_minutes: 0,
      deduction_amount: 0,
      idempotency_key: 'seed-emp001-in-today',
      created_at: `${today}T07:54:12+08:00`,
    },
    {
      id: '66666666-6666-6666-6666-666666666602',
      employee_id: employees[4].id,
      work_date: today,
      clock_type: 'IN',
      server_captured_at: `${today}T08:19:40+08:00`,
      photo_url: '/api/uploads/demo-emp002-in.svg',
      photo_hash: 'e5f6a7b8',
      latitude: -8.67108,
      longitude: 115.21291,
      gps_accuracy_m: 14.2,
      distance_from_office_m: dist2,
      is_within_radius: dist2 <= company.geofence_radius_m,
      address_text: 'Jl. Diponegoro, Denpasar, Bali (Luar Radius)',
      device_id_hash: employees[4].device_id_hash,
      is_mock_location: false,
      attendance_status: 'LATE',
      late_minutes: lateMin2,
      deduction_amount: calculateLateDeduction(
        lateMin2,
        company.late_rule_type,
        company.late_rate
      ),
      idempotency_key: 'seed-emp002-in-today',
      created_at: `${today}T08:19:40+08:00`,
    },
  ];

  const payrollRecords: PayrollRecord[] = [
    {
      id: '77777777-7777-7777-7777-777777777701',
      employee_id: employees[3].id,
      period_month: periodMonth,
      base_salary: 5200000,
      total_late_minutes: 0,
      total_late_deduction: 0,
      other_deductions: 0,
      bonus_amount: 300000,
      net_salary: 5500000,
      status: 'APPROVED',
      approved_by: employees[0].id,
    },
    {
      id: '77777777-7777-7777-7777-777777777702',
      employee_id: employees[4].id,
      period_month: periodMonth,
      base_salary: 5000000,
      total_late_minutes: lateMin2,
      total_late_deduction: 15000,
      other_deductions: 50000,
      bonus_amount: 0,
      net_salary: 4935000,
      status: 'DRAFT',
      approved_by: null,
    },
    {
      id: '77777777-7777-7777-7777-777777777703',
      employee_id: employees[5].id,
      period_month: periodMonth,
      base_salary: 4800000,
      total_late_minutes: 0,
      total_late_deduction: 0,
      other_deductions: 0,
      bonus_amount: 150000,
      net_salary: 4950000,
      status: 'DRAFT',
      approved_by: null,
    },
  ];

  const purchasingInvoices: PurchasingInvoice[] = [
    {
      id: '88888888-8888-8888-8888-888888888801',
      company_id: company.id,
      created_by: employees[2].id,
      vendor_name: 'CV Bali Stationery & Office',
      amount: 1450000,
      receipt_photo_url: '/api/uploads/demo-receipt-01.svg',
      status: 'PENDING',
      created_at: now.utcIso,
    },
    {
      id: '88888888-8888-8888-8888-888888888802',
      company_id: company.id,
      created_by: employees[2].id,
      vendor_name: 'PT Dewata Logistik Nusantara',
      amount: 3200000,
      receipt_photo_url: '/api/uploads/demo-receipt-02.svg',
      status: 'PAID',
      created_at: now.utcIso,
    },
  ];

  const kpiRecords: ManualKpiRecord[] = [
    {
      id: crypto.randomUUID(),
      employee_id: employees[3].id,
      period_month: periodMonth,
      discipline_score: 96,
      execution_score: 92,
      teamwork_score: 90,
      total_score: 92.7,
      notes: 'Kehadiran konsisten tepat waktu dan laporan harian lengkap.',
      evaluated_by: employees[1].id,
      updated_at: now.utcIso,
    },
    {
      id: crypto.randomUUID(),
      employee_id: employees[4].id,
      period_month: periodMonth,
      discipline_score: 78,
      execution_score: 88,
      teamwork_score: 86,
      total_score: 84.0,
      notes: 'Perlu peningkatan ketepatan waktu clock-in Shift Pagi.',
      evaluated_by: employees[1].id,
      updated_at: now.utcIso,
    },
  ];

  return {
    companies: [company],
    divisions,
    employees,
    shifts,
    schedules,
    attendanceLogs,
    payrollRecords,
    purchasingInvoices,
    kpiRecords,
    credentials: {
      'OWN-001': 'owner123',
      'ADM-001': 'admin123',
      'PRC-001': 'purchasing123',
      'EMP-001': 'employee123',
      'EMP-002': 'employee123',
      'EMP-003': 'employee123',
    },
  };
}
