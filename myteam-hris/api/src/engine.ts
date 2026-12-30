import type {
  AttendanceStatus,
  ClockType,
  Company,
  LateRuleType,
  Shift,
} from './types.js';

const EARTH_RADIUS_M = 6371000;
const APP_TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Makassar'; // WITA (UTC+8)

export interface AuthoritativeTime {
  utcIso: string;
  witaIso: string;
  workDate: string; // YYYY-MM-DD in WITA
  witaTime: string; // HH:mm:ss in WITA
  epochMs: number;
  timezone: string;
}

/**
 * Formats an authoritative server Date instant into WITA (Asia/Makassar) components.
 * Client timestamps are never trusted for ON_TIME vs LATE decisions.
 */
export function formatAuthoritativeServerTime(instant: Date = new Date()): AuthoritativeTime {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(instant);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '00';

  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hour = get('hour') === '24' ? '00' : get('hour');
  const minute = get('minute');
  const second = get('second');

  const workDate = `${year}-${month}-${day}`;
  const witaTime = `${hour}:${minute}:${second}`;
  const witaIso = `${workDate}T${witaTime}+08:00`;

  return {
    utcIso: instant.toISOString(),
    witaIso,
    workDate,
    witaTime,
    epochMs: instant.getTime(),
    timezone: APP_TIMEZONE,
  };
}

/**
 * Recomputes great-circle distance in meters using the Haversine formula.
 */
export function calculateHaversineDistanceM(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const clampedA = Math.min(1, Math.max(0, a));
  const c = 2 * Math.asin(Math.sqrt(clampedA));
  return Math.round(EARTH_RADIUS_M * c * 100) / 100;
}

/**
 * Calculates late deduction amount according to company rule:
 * - per_minute: late_minutes * rate
 * - per_5_minutes: ceil(late_minutes / 5) * rate
 * - per_hour: ceil(late_minutes / 60) * rate
 */
export function calculateLateDeduction(
  lateMinutes: number,
  ruleType: LateRuleType,
  lateRate: number
): number {
  const effMinutes = Math.max(0, Math.floor(lateMinutes));
  const effRate = Math.max(0, lateRate);
  if (effMinutes === 0 || effRate === 0) return 0;

  switch (ruleType) {
    case 'per_minute':
      return Math.round(effMinutes * effRate * 100) / 100;
    case 'per_5_minutes':
      return Math.round(Math.ceil(effMinutes / 5) * effRate * 100) / 100;
    case 'per_hour':
      return Math.round(Math.ceil(effMinutes / 60) * effRate * 100) / 100;
    default:
      throw new Error(`Unsupported late_rule_type: ${String(ruleType)}`);
  }
}

function parseTimeToSeconds(timeStr: string): number {
  const [h = '0', m = '0', s = '0'] = timeStr.split(':');
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

export interface ClockEvaluationInput {
  clockType: ClockType;
  latitude: number;
  longitude: number;
  company: Company;
  shift: Shift | null;
  serverTime: AuthoritativeTime;
}

export interface ClockEvaluationResult {
  work_date: string;
  server_captured_at: string;
  distance_from_office_m: number;
  is_within_radius: boolean;
  attendance_status: AttendanceStatus;
  late_minutes: number;
  deduction_amount: number;
}

/**
 * Authoritative backend evaluation of geofence distance, ON_TIME / LATE / EARLY_OUT,
 * late minutes, and deduction amount.
 */
export function evaluateAttendanceClock(
  input: ClockEvaluationInput
): ClockEvaluationResult {
  const { clockType, latitude, longitude, company, shift, serverTime } = input;

  const distanceM = calculateHaversineDistanceM(
    latitude,
    longitude,
    company.office_lat,
    company.office_lng
  );
  const isWithinRadius = distanceM <= company.geofence_radius_m;

  let attendanceStatus: AttendanceStatus = 'ON_TIME';
  let lateMinutes = 0;
  let deductionAmount = 0;

  if (shift) {
    const capturedSec = parseTimeToSeconds(serverTime.witaTime);
    const startSec = parseTimeToSeconds(shift.start_time);
    const endSec = parseTimeToSeconds(shift.end_time);

    if (clockType === 'IN') {
      const allowedStartSec = startSec + company.grace_period_min * 60;
      const diffSec = capturedSec - allowedStartSec;
      lateMinutes = Math.max(0, Math.floor(diffSec / 60));
      if (lateMinutes > 0) {
        attendanceStatus = 'LATE';
        deductionAmount = calculateLateDeduction(
          lateMinutes,
          company.late_rule_type,
          company.late_rate
        );
      }
    } else if (clockType === 'OUT') {
      const effectiveEndSec = endSec <= startSec ? endSec + 86400 : endSec;
      const effectiveCapturedSec =
        endSec <= startSec && capturedSec < startSec
          ? capturedSec + 86400
          : capturedSec;
      if (effectiveCapturedSec < effectiveEndSec) {
        attendanceStatus = 'EARLY_OUT';
      }
    }
  }

  return {
    work_date: serverTime.workDate,
    server_captured_at: serverTime.witaIso,
    distance_from_office_m: distanceM,
    is_within_radius: isWithinRadius,
    attendance_status: attendanceStatus,
    late_minutes: lateMinutes,
    deduction_amount: deductionAmount,
  };
}

/**
 * Computes net monthly salary:
 * net_salary = base_salary + bonus_amount - total_late_deduction - other_deductions
 */
export function calculateNetSalary(params: {
  baseSalary: number;
  bonusAmount: number;
  totalLateDeduction: number;
  otherDeductions: number;
}): number {
  const net =
    params.baseSalary +
    params.bonusAmount -
    params.totalLateDeduction -
    params.otherDeductions;
  return Math.round(net * 100) / 100;
}
