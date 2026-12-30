import type {
  AuthUser,
  AttendanceLogRow,
  Company,
  Division,
  Employee,
  KpiRow,
  LateRuleType,
  OverrideStatus,
  OverviewResponse,
  PayrollRow,
  PayrollStatus,
  PurchasingRow,
  ScheduleRow,
  Shift,
} from './types';

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ||
  '';

let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getProofImageUrl(pathOrUrl: string | null): string {
  if (!pathOrUrl) return '';
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    return pathOrUrl;
  }
  return `${API_BASE}${pathOrUrl}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as T & {
    message?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.message || data.error || `HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  getServerTime: () =>
    request<{
      server_time_iso: string;
      server_time_wita: string;
      work_date: string;
      wita_time: string;
      timezone: string;
    }>('/api/server-time'),

  login: (nip: string, password: string) =>
    request<{ access_token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ nip, password }),
    }),

  getOverview: () => request<OverviewResponse>('/api/dashboard/overview'),

  getAttendanceLogs: () =>
    request<{ logs: AttendanceLogRow[] }>('/api/attendance/logs'),

  getSchedules: () =>
    request<{
      schedules: ScheduleRow[];
      shifts: Shift[];
      employees: Employee[];
    }>('/api/schedules'),

  upsertScheduleOverride: (payload: {
    employee_id: string;
    work_date: string;
    shift_id?: string | null;
    override_status: OverrideStatus;
    note?: string;
  }) =>
    request<{ schedule: ScheduleRow }>('/api/schedules/override', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getMaster: () =>
    request<{
      company: Company;
      divisions: Division[];
      shifts: Shift[];
      employees: Employee[];
    }>('/api/master'),

  updateCompanySettings: (payload: {
    name?: string;
    office_lat: number;
    office_lng: number;
    geofence_radius_m: number;
    late_rule_type: LateRuleType;
    late_rate: number;
    grace_period_min: number;
  }) =>
    request<{ company: Company }>('/api/master/company', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  resetEmployeeDevice: (employeeId: string) =>
    request<{ employee: Employee }>(
      `/api/master/employees/${employeeId}/reset-device`,
      { method: 'POST' }
    ),

  getPayroll: () => request<{ records: PayrollRow[] }>('/api/payroll'),

  updatePayroll: (
    payrollId: string,
    payload: {
      bonus_amount?: number;
      other_deductions?: number;
      status?: PayrollStatus;
    }
  ) =>
    request<{ record: PayrollRow }>(`/api/payroll/${payrollId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getPurchasing: () =>
    request<{ invoices: PurchasingRow[] }>('/api/purchasing'),

  createInvoice: (payload: { vendor_name: string; amount: number }) =>
    request<{ invoice: PurchasingRow }>('/api/purchasing', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateInvoiceStatus: (invoiceId: string, status: 'PENDING' | 'PAID') =>
    request<{ invoice: PurchasingRow }>(
      `/api/purchasing/${invoiceId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    ),

  getKpi: () =>
    request<{ kpis: KpiRow[]; employees: Employee[] }>('/api/kpi'),

  saveKpi: (payload: {
    employee_id: string;
    period_month: string;
    discipline_score: number;
    execution_score: number;
    teamwork_score: number;
    notes: string;
  }) =>
    request<{ kpi: KpiRow }>('/api/kpi', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
