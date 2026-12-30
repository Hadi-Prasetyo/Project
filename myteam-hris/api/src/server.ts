import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type Express, type Response } from 'express';
import {
  type AuthenticatedRequest,
  requireAuth,
  requireRoles,
  signAuthToken,
} from './auth.js';
import {
  calculateNetSalary,
  evaluateAttendanceClock,
  formatAuthoritativeServerTime,
} from './engine.js';
import {
  createSeededStore,
  type DataStore,
  getAuthoritativeInstant,
} from './store.js';
import type {
  AttendanceLog,
  ClockType,
  LateRuleType,
  OverrideStatus,
  PayrollStatus,
  UserRole,
} from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, '../uploads');
const MAX_PROOF_BYTES = 512 * 1024; // 512 KB cap (target Android WebP ~80-120 KB)
const MAX_GPS_ACCURACY_M = 50;

function isWebpBuffer(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  return (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

function renderDemoProofSvg(label: string, badge: string, color: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 720 960">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="100%" stop-color="#1E293B"/>
    </linearGradient>
  </defs>
  <rect width="720" height="960" fill="url(#bg)"/>
  <circle cx="360" cy="340" r="110" fill="#334155"/>
  <path d="M180 680 C180 540, 540 540, 540 680 Z" fill="#334155"/>
  <rect x="24" y="24" width="180" height="44" rx="10" fill="${color}"/>
  <text x="114" y="53" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="20" font-weight="700">${badge}</text>
  <rect x="24" y="750" width="672" height="186" rx="14" fill="#0B1120" fill-opacity="0.88" stroke="#334155"/>
  <text x="48" y="794" fill="#F8FAFC" font-family="sans-serif" font-size="24" font-weight="700">${label}</text>
  <text x="48" y="832" fill="#94A3B8" font-family="monospace" font-size="18">SERVER WITA • VERIFIED WATERMARK BURN-IN</text>
  <text x="48" y="868" fill="#10B981" font-family="monospace" font-size="17">GPS LOCKED • ANTIFRAUD MOCK CHECK PASSED</text>
  <text x="48" y="904" fill="#CBD5E1" font-family="monospace" font-size="16">MyTeam Cam Live Capture • WebP Proof</text>
</svg>`;
}

export function createApp(customStore?: DataStore): {
  app: Express;
  store: DataStore;
} {
  const store = customStore ?? createSeededStore();
  const app = express();

  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(
    '/api/attendance/proof-upload',
    express.raw({ type: ['image/webp', 'application/octet-stream'], limit: '1mb' })
  );

  // Healthcheck
  app.get('/api/health', async (_req, res) => {
    const hasDatabaseUrl = Boolean(
      process.env.DATABASE_URL &&
        !process.env.DATABASE_URL.includes('your-project-ref')
    );
    res.json({
      status: 'ok',
      service: 'myteam-hris-api',
      database_mode: hasDatabaseUrl ? 'postgresql' : 'seeded-demo',
      timezone: process.env.APP_TIMEZONE || 'Asia/Makassar',
    });
  });

  // --------------------------------------------------------------------------
  // 1. GET /api/server-time — Authoritative Server Time (WITA + UTC)
  // --------------------------------------------------------------------------
  app.get('/api/server-time', async (_req, res) => {
    const instant = await getAuthoritativeInstant();
    const t = formatAuthoritativeServerTime(instant);
    res.json({
      server_time_iso: t.utcIso,
      server_time_wita: t.witaIso,
      work_date: t.workDate,
      wita_time: t.witaTime,
      epoch_ms: t.epochMs,
      timezone: t.timezone,
    });
  });

  // --------------------------------------------------------------------------
  // 2. POST /api/auth/employee-login — Khusus APK MyTeam Cam + Device Binding
  // --------------------------------------------------------------------------
  app.post('/api/auth/employee-login', (req, res) => {
    const { nip, password, device_id_hash } = req.body as {
      nip?: string;
      password?: string;
      device_id_hash?: string;
    };

    if (!nip || !password || !device_id_hash) {
      res.status(400).json({
        error: 'MISSING_FIELDS',
        message: 'NIP, password, dan device_id_hash wajib diisi.',
      });
      return;
    }

    if (!/^[a-f0-9]{64}$/i.test(device_id_hash)) {
      res.status(400).json({
        error: 'INVALID_DEVICE_HASH',
        message: 'device_id_hash harus berupa SHA-256 hex 64 karakter.',
      });
      return;
    }

    const normalizedNip = nip.trim().toUpperCase();
    const employee = store.employees.find(
      (e) => e.nip.toUpperCase() === normalizedNip && e.is_active
    );
    if (!employee || store.credentials[employee.nip] !== password) {
      res.status(401).json({
        error: 'INVALID_CREDENTIALS',
        message: 'NIP atau kata sandi salah.',
      });
      return;
    }

    if (employee.role !== 'employee') {
      res.status(403).json({
        error: 'EMPLOYEE_ONLY',
        message: 'Aplikasi MyTeam Cam khusus untuk akun karyawan (role employee).',
      });
      return;
    }

    const normalizedHash = device_id_hash.toLowerCase();
    if (employee.device_id_hash && employee.device_id_hash !== normalizedHash) {
      res.status(403).json({
        error: 'DEVICE_MISMATCH',
        message:
          'Akun terikat pada perangkat lain. Hubungi Admin HR via WhatsApp untuk reset device.',
      });
      return;
    }

    // Bind device on first login
    if (!employee.device_id_hash) {
      employee.device_id_hash = normalizedHash;
    }

    const company = store.companies.find((c) => c.id === employee.company_id)!;
    const division = store.divisions.find((d) => d.id === employee.division_id);
    const adminHr = store.employees.find(
      (e) => e.company_id === company.id && e.role === 'admin'
    );

    const token = signAuthToken({
      sub: employee.auth_user_id ?? employee.id,
      employee_id: employee.id,
      company_id: employee.company_id,
      nip: employee.nip,
      role: employee.role,
      device_id_hash: employee.device_id_hash,
    });

    res.json({
      access_token: token,
      employee: {
        id: employee.id,
        nip: employee.nip,
        full_name: employee.full_name,
        role: employee.role,
        division_name: division?.name ?? '-',
        device_id_hash: employee.device_id_hash,
      },
      company: {
        id: company.id,
        name: company.name,
        office_lat: company.office_lat,
        office_lng: company.office_lng,
        geofence_radius_m: company.geofence_radius_m,
      },
      hr_admin_wa: adminHr?.phone_wa ?? '628113800002',
    });
  });

  // --------------------------------------------------------------------------
  // 3. POST /api/auth/login — Login RBAC Web Dashboard HRIS
  // --------------------------------------------------------------------------
  app.post('/api/auth/login', (req, res) => {
    const { nip, password } = req.body as { nip?: string; password?: string };
    if (!nip || !password) {
      res.status(400).json({
        error: 'MISSING_FIELDS',
        message: 'NIP dan password wajib diisi.',
      });
      return;
    }

    const normalizedNip = nip.trim().toUpperCase();
    const employee = store.employees.find(
      (e) => e.nip.toUpperCase() === normalizedNip && e.is_active
    );
    if (!employee || store.credentials[employee.nip] !== password) {
      res.status(401).json({
        error: 'INVALID_CREDENTIALS',
        message: 'NIP atau kata sandi tidak cocok.',
      });
      return;
    }

    const company = store.companies.find((c) => c.id === employee.company_id)!;
    const division = store.divisions.find((d) => d.id === employee.division_id);

    const token = signAuthToken({
      sub: employee.auth_user_id ?? employee.id,
      employee_id: employee.id,
      company_id: employee.company_id,
      nip: employee.nip,
      role: employee.role,
    });

    res.json({
      access_token: token,
      user: {
        id: employee.id,
        nip: employee.nip,
        full_name: employee.full_name,
        role: employee.role,
        division_name: division?.name ?? '-',
        company_name: company.name,
      },
    });
  });

  // --------------------------------------------------------------------------
  // 4. POST /api/attendance/proof-upload — Upload Foto Bukti WebP
  // --------------------------------------------------------------------------
  app.post(
    '/api/attendance/proof-upload',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      let imageBuffer: Buffer | null = null;

      if (Buffer.isBuffer(req.body)) {
        imageBuffer = req.body;
      } else if (req.body && typeof req.body.image_base64 === 'string') {
        const cleanB64 = req.body.image_base64.replace(
          /^data:image\/webp;base64,/,
          ''
        );
        imageBuffer = Buffer.from(cleanB64, 'base64');
      }

      if (!imageBuffer || imageBuffer.length === 0) {
        res.status(400).json({
          error: 'EMPTY_FILE',
          message: 'File bukti foto WebP kosong.',
        });
        return;
      }

      if (imageBuffer.length > MAX_PROOF_BYTES) {
        res.status(413).json({
          error: 'FILE_TOO_LARGE',
          message: 'Ukuran foto melebihi batas 512 KB. Kompres ke WebP <= 960px.',
        });
        return;
      }

      if (!isWebpBuffer(imageBuffer)) {
        res.status(415).json({
          error: 'INVALID_IMAGE_FORMAT',
          message: 'Hanya format WebP (RIFF/WEBP) yang diterima.',
        });
        return;
      }

      const fullHash = crypto
        .createHash('sha256')
        .update(imageBuffer)
        .digest('hex');
      const photoHash = fullHash.slice(0, 8);
      const filename = `${req.auth!.nip.toLowerCase()}-${photoHash}-${crypto.randomUUID().slice(0, 8)}.webp`;

      await fs.mkdir(UPLOADS_DIR, { recursive: true });
      await fs.writeFile(path.join(UPLOADS_DIR, filename), imageBuffer);

      res.json({
        photo_url: `/api/uploads/${filename}`,
        photo_hash: photoHash,
        size_bytes: imageBuffer.length,
        mime_type: 'image/webp',
      });
    }
  );

  // Serve uploaded proofs and demo SVG proofs
  app.get('/api/uploads/:filename', async (req, res) => {
    const safeName = path.basename(req.params.filename);
    if (safeName === 'demo-emp001-in.svg') {
      res
        .type('image/svg+xml')
        .send(
          renderDemoProofSvg(
            'Made Wijaya (EMP-001) • Operasional',
            'CLOCK IN',
            '#10B981'
          )
        );
      return;
    }
    if (safeName === 'demo-emp002-in.svg') {
      res
        .type('image/svg+xml')
        .send(
          renderDemoProofSvg(
            'Ni Luh Putu Sari (EMP-002) • Operasional',
            'LATE +14M',
            '#F43F5E'
          )
        );
      return;
    }
    if (safeName.startsWith('demo-receipt-')) {
      res
        .type('image/svg+xml')
        .send(
          renderDemoProofSvg(
            'Bukti Nota Purchasing Terverifikasi',
            'RECEIPT',
            '#0EA5E9'
          )
        );
      return;
    }

    const fullPath = path.join(UPLOADS_DIR, safeName);
    try {
      const content = await fs.readFile(fullPath);
      res.type('image/webp').send(content);
    } catch {
      res.status(404).json({ error: 'NOT_FOUND', message: 'File tidak ditemukan.' });
    }
  });

  // --------------------------------------------------------------------------
  // 5. POST /api/attendance/clock — Server-Authoritative Clock IN / OUT
  // --------------------------------------------------------------------------
  app.post(
    '/api/attendance/clock',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const {
        clock_type,
        photo_url,
        photo_hash,
        latitude,
        longitude,
        gps_accuracy_m,
        address_text,
        device_id_hash,
        is_mock_location,
        idempotency_key,
      } = req.body as {
        clock_type?: ClockType;
        photo_url?: string;
        photo_hash?: string;
        latitude?: number;
        longitude?: number;
        gps_accuracy_m?: number;
        address_text?: string;
        device_id_hash?: string;
        is_mock_location?: boolean;
        idempotency_key?: string;
      };

      if (clock_type !== 'IN' && clock_type !== 'OUT') {
        res.status(400).json({
          error: 'INVALID_CLOCK_TYPE',
          message: "clock_type harus 'IN' atau 'OUT'.",
        });
        return;
      }

      if (is_mock_location === true) {
        res.status(400).json({
          error: 'MOCK_LOCATION_BLOCKED',
          message: 'Fake GPS / Mock Location terdeteksi. Absensi ditolak.',
        });
        return;
      }

      if (
        typeof latitude !== 'number' ||
        typeof longitude !== 'number' ||
        Number.isNaN(latitude) ||
        Number.isNaN(longitude)
      ) {
        res.status(400).json({
          error: 'INVALID_COORDINATES',
          message: 'Koordinat latitude dan longitude tidak valid.',
        });
        return;
      }

      if (
        typeof gps_accuracy_m !== 'number' ||
        gps_accuracy_m <= 0 ||
        gps_accuracy_m > MAX_GPS_ACCURACY_M
      ) {
        res.status(400).json({
          error: 'GPS_ACCURACY_TOO_LOW',
          message: `Akurasi GPS harus <= ${MAX_GPS_ACCURACY_M}m.`,
        });
        return;
      }

      if (!photo_url || !photo_hash) {
        res.status(400).json({
          error: 'MISSING_PROOF',
          message: 'photo_url dan photo_hash bukti kamera wajib disertakan.',
        });
        return;
      }

      // Idempotency check for WorkManager offline retries
      if (idempotency_key) {
        const existing = store.attendanceLogs.find(
          (l) => l.idempotency_key === idempotency_key
        );
        if (existing) {
          res.status(200).json({
            idempotent_replay: true,
            attendance: existing,
          });
          return;
        }
      }

      const employee = store.employees.find(
        (e) => e.id === req.auth!.employee_id && e.is_active
      );
      if (!employee) {
        res.status(404).json({
          error: 'EMPLOYEE_NOT_FOUND',
          message: 'Karyawan tidak ditemukan.',
        });
        return;
      }

      if (
        employee.device_id_hash &&
        device_id_hash &&
        employee.device_id_hash !== device_id_hash.toLowerCase()
      ) {
        res.status(403).json({
          error: 'DEVICE_MISMATCH',
          message: 'Perangkat tidak sesuai dengan device_id_hash terdaftar.',
        });
        return;
      }

      const company = store.companies.find((c) => c.id === employee.company_id)!;
      const instant = await getAuthoritativeInstant();
      const serverTime = formatAuthoritativeServerTime(instant);

      const schedule = store.schedules.find(
        (s) => s.employee_id === employee.id && s.work_date === serverTime.workDate
      );
      const shift =
        store.shifts.find((sh) => sh.id === schedule?.shift_id) ??
        store.shifts.find((sh) => sh.company_id === company.id) ??
        null;

      const evaluated = evaluateAttendanceClock({
        clockType: clock_type,
        latitude,
        longitude,
        company,
        shift,
        serverTime,
      });

      const log: AttendanceLog = {
        id: crypto.randomUUID(),
        employee_id: employee.id,
        work_date: evaluated.work_date,
        clock_type,
        server_captured_at: evaluated.server_captured_at,
        photo_url,
        photo_hash: photo_hash.slice(0, 16),
        latitude,
        longitude,
        gps_accuracy_m,
        distance_from_office_m: evaluated.distance_from_office_m,
        is_within_radius: evaluated.is_within_radius,
        address_text: address_text ?? null,
        device_id_hash: device_id_hash?.toLowerCase() ?? employee.device_id_hash,
        is_mock_location: false,
        attendance_status: evaluated.attendance_status,
        late_minutes: evaluated.late_minutes,
        deduction_amount: evaluated.deduction_amount,
        idempotency_key: idempotency_key ?? null,
        created_at: serverTime.utcIso,
      };

      store.attendanceLogs.unshift(log);

      res.status(200).json({
        idempotent_replay: false,
        attendance: log,
      });
    }
  );

  // --------------------------------------------------------------------------
  // 6. GET /api/attendance/today — Status Hari Ini untuk APK MyTeam Cam
  // --------------------------------------------------------------------------
  app.get(
    '/api/attendance/today',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const instant = await getAuthoritativeInstant();
      const serverTime = formatAuthoritativeServerTime(instant);
      const employee = store.employees.find(
        (e) => e.id === req.auth!.employee_id
      );
      if (!employee) {
        res.status(404).json({ error: 'EMPLOYEE_NOT_FOUND' });
        return;
      }

      const company = store.companies.find((c) => c.id === employee.company_id)!;
      const schedule = store.schedules.find(
        (s) => s.employee_id === employee.id && s.work_date === serverTime.workDate
      );
      const shift =
        store.shifts.find((sh) => sh.id === schedule?.shift_id) ??
        store.shifts.find((sh) => sh.company_id === company.id) ??
        null;

      const logs = store.attendanceLogs.filter(
        (l) => l.employee_id === employee.id && l.work_date === serverTime.workDate
      );
      const adminHr = store.employees.find(
        (e) => e.company_id === company.id && e.role === 'admin'
      );

      res.json({
        work_date: serverTime.workDate,
        server_time_wita: serverTime.witaIso,
        shift,
        override_status: schedule?.override_status ?? null,
        override_note: schedule?.note ?? null,
        logs,
        company_geofence: {
          name: company.name,
          office_lat: company.office_lat,
          office_lng: company.office_lng,
          geofence_radius_m: company.geofence_radius_m,
        },
        hr_admin_wa: adminHr?.phone_wa ?? '628113800002',
      });
    }
  );

  // --------------------------------------------------------------------------
  // 7. WEB HRIS DASHBOARD ENDPOINTS
  // --------------------------------------------------------------------------

  app.get(
    '/api/dashboard/overview',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const instant = await getAuthoritativeInstant();
      const today = formatAuthoritativeServerTime(instant).workDate;
      const companyId = req.auth!.company_id;
      const activeEmployees = store.employees.filter(
        (e) => e.company_id === companyId && e.is_active && e.role === 'employee'
      );
      const todayLogs = store.attendanceLogs.filter((l) => l.work_date === today);
      const todayOverrides = store.schedules.filter(
        (s) => s.work_date === today && s.override_status !== null
      );

      const presentIds = new Set(
        todayLogs.filter((l) => l.clock_type === 'IN').map((l) => l.employee_id)
      );
      const lateCount = todayLogs.filter(
        (l) => l.clock_type === 'IN' && l.attendance_status === 'LATE'
      ).length;
      const outOfRadiusLogs = todayLogs.filter(
        (l) => !l.is_within_radius || l.is_mock_location
      );
      const totalDeductionToday = todayLogs.reduce(
        (sum, l) => sum + l.deduction_amount,
        0
      );

      const anomalies = outOfRadiusLogs.map((l) => {
        const emp = store.employees.find((e) => e.id === l.employee_id);
        return {
          id: l.id,
          employee_name: emp?.full_name ?? 'Unknown',
          nip: emp?.nip ?? '-',
          reason: l.is_mock_location
            ? 'Mock GPS Terdeteksi'
            : `Di Luar Geofence (${l.distance_from_office_m}m)`,
          server_captured_at: l.server_captured_at,
          severity: 'high',
        };
      });

      const recentLogs = todayLogs.slice(0, 10).map((l) => {
        const emp = store.employees.find((e) => e.id === l.employee_id);
        const div = store.divisions.find((d) => d.id === emp?.division_id);
        return {
          ...l,
          employee_name: emp?.full_name ?? '-',
          nip: emp?.nip ?? '-',
          division_name: div?.name ?? '-',
        };
      });

      res.json({
        work_date: today,
        metrics: {
          total_employees: activeEmployees.length,
          present_today: presentIds.size,
          late_today: lateCount,
          override_today: todayOverrides.length,
          anomaly_count: anomalies.length,
          total_deduction_today: totalDeductionToday,
        },
        anomalies,
        recent_logs: recentLogs,
      });
    }
  );

  app.get('/api/attendance/logs', requireAuth, (req: AuthenticatedRequest, res) => {
    const isSelfOnly = req.auth!.role === 'employee';
    const logs = store.attendanceLogs
      .filter((l) => !isSelfOnly || l.employee_id === req.auth!.employee_id)
      .map((l) => {
        const emp = store.employees.find((e) => e.id === l.employee_id);
        const div = store.divisions.find((d) => d.id === emp?.division_id);
        return {
          ...l,
          employee_name: emp?.full_name ?? '-',
          nip: emp?.nip ?? '-',
          division_name: div?.name ?? '-',
        };
      });
    res.json({ logs });
  });

  app.get('/api/schedules', requireAuth, (req: AuthenticatedRequest, res) => {
    const schedules = store.schedules.map((s) => {
      const emp = store.employees.find((e) => e.id === s.employee_id);
      const shift = store.shifts.find((sh) => sh.id === s.shift_id);
      return {
        ...s,
        employee_name: emp?.full_name ?? '-',
        nip: emp?.nip ?? '-',
        phone_wa: emp?.phone_wa ?? null,
        shift_name: shift?.name ?? '-',
        shift_time: shift ? `${shift.start_time.slice(0, 5)}–${shift.end_time.slice(0, 5)}` : '-',
      };
    });
    res.json({
      schedules,
      shifts: store.shifts,
      employees: store.employees.filter((e) => e.role === 'employee'),
    });
  });

  app.put(
    '/api/schedules/override',
    requireAuth,
    requireRoles('owner', 'admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const { employee_id, work_date, shift_id, override_status, note } =
        req.body as {
          employee_id?: string;
          work_date?: string;
          shift_id?: string | null;
          override_status?: OverrideStatus;
          note?: string;
        };

      if (!employee_id || !work_date) {
        res.status(400).json({
          error: 'MISSING_FIELDS',
          message: 'employee_id dan work_date wajib diisi.',
        });
        return;
      }

      const validOverrides = [null, 'IZIN', 'SAKIT', 'CUTI', 'LIBUR'];
      if (!validOverrides.includes(override_status ?? null)) {
        res.status(400).json({
          error: 'INVALID_OVERRIDE',
          message: 'override_status harus IZIN, SAKIT, CUTI, LIBUR, atau null.',
        });
        return;
      }

      const existing = store.schedules.find(
        (s) => s.employee_id === employee_id && s.work_date === work_date
      );
      if (existing) {
        if (shift_id !== undefined) existing.shift_id = shift_id;
        existing.override_status = override_status ?? null;
        existing.note = note ?? existing.note;
        res.json({ schedule: existing });
        return;
      }

      const created = {
        id: crypto.randomUUID(),
        employee_id,
        shift_id: shift_id ?? store.shifts[0]?.id ?? null,
        work_date,
        override_status: override_status ?? null,
        note: note ?? null,
      };
      store.schedules.push(created);
      res.status(201).json({ schedule: created });
    }
  );

  app.get('/api/master', requireAuth, (req: AuthenticatedRequest, res) => {
    const company = store.companies.find((c) => c.id === req.auth!.company_id)!;
    res.json({
      company,
      divisions: store.divisions.filter((d) => d.company_id === company.id),
      shifts: store.shifts.filter((s) => s.company_id === company.id),
      employees: store.employees
        .filter((e) => e.company_id === company.id)
        .map((e) => ({
          ...e,
          division_name:
            store.divisions.find((d) => d.id === e.division_id)?.name ?? '-',
        })),
    });
  });

  app.put(
    '/api/master/company',
    requireAuth,
    requireRoles('owner', 'admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const company = store.companies.find((c) => c.id === req.auth!.company_id)!;
      const {
        name,
        office_lat,
        office_lng,
        geofence_radius_m,
        late_rule_type,
        late_rate,
        grace_period_min,
      } = req.body as Partial<{
        name: string;
        office_lat: number;
        office_lng: number;
        geofence_radius_m: number;
        late_rule_type: LateRuleType;
        late_rate: number;
        grace_period_min: number;
      }>;

      if (name) company.name = name;
      if (typeof office_lat === 'number') company.office_lat = office_lat;
      if (typeof office_lng === 'number') company.office_lng = office_lng;
      if (typeof geofence_radius_m === 'number' && geofence_radius_m > 0) {
        company.geofence_radius_m = geofence_radius_m;
      }
      if (
        late_rule_type &&
        ['per_minute', 'per_5_minutes', 'per_hour'].includes(late_rule_type)
      ) {
        company.late_rule_type = late_rule_type;
      }
      if (typeof late_rate === 'number' && late_rate >= 0) {
        company.late_rate = late_rate;
      }
      if (typeof grace_period_min === 'number' && grace_period_min >= 0) {
        company.grace_period_min = grace_period_min;
      }

      res.json({ company });
    }
  );

  app.post(
    '/api/master/employees/:id/reset-device',
    requireAuth,
    requireRoles('owner', 'admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const emp = store.employees.find((e) => e.id === req.params.id);
      if (!emp) {
        res.status(404).json({ error: 'EMPLOYEE_NOT_FOUND' });
        return;
      }
      emp.device_id_hash = null;
      res.json({ employee: emp });
    }
  );

  app.post(
    '/api/master/employees',
    requireAuth,
    requireRoles('owner', 'admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const {
        nip,
        full_name,
        phone_wa,
        role,
        division_id,
        base_salary,
        daily_allowance,
      } = req.body as {
        nip?: string;
        full_name?: string;
        phone_wa?: string;
        role?: UserRole;
        division_id?: string;
        base_salary?: number;
        daily_allowance?: number;
      };
      if (!nip || !full_name) {
        res.status(400).json({ error: 'MISSING_FIELDS' });
        return;
      }
      const normalizedNip = nip.trim().toUpperCase();
      if (store.employees.some((e) => e.nip === normalizedNip)) {
        res.status(409).json({ error: 'DUPLICATE_NIP' });
        return;
      }
      const created = {
        id: crypto.randomUUID(),
        auth_user_id: crypto.randomUUID(),
        company_id: req.auth!.company_id,
        division_id: division_id ?? store.divisions[0]?.id ?? null,
        nip: normalizedNip,
        full_name,
        phone_wa: phone_wa ?? null,
        role: role ?? 'employee',
        base_salary: Number(base_salary ?? 4500000),
        daily_allowance: Number(daily_allowance ?? 40000),
        device_id_hash: null,
        is_active: true,
        created_at: new Date().toISOString(),
      };
      store.employees.push(created);
      store.credentials[normalizedNip] = 'employee123';
      res.status(201).json({ employee: created });
    }
  );

  app.get('/api/payroll', requireAuth, (req: AuthenticatedRequest, res) => {
    const isSelf = req.auth!.role === 'employee';
    const company = store.companies.find((c) => c.id === req.auth!.company_id)!;
    const records = store.payrollRecords
      .filter((p) => !isSelf || p.employee_id === req.auth!.employee_id)
      .map((p) => {
        const emp = store.employees.find((e) => e.id === p.employee_id);
        const div = store.divisions.find((d) => d.id === emp?.division_id);
        const approver = store.employees.find((e) => e.id === p.approved_by);
        return {
          ...p,
          employee_name: emp?.full_name ?? '-',
          nip: emp?.nip ?? '-',
          division_name: div?.name ?? '-',
          company_name: company.name,
          approved_by_name: approver?.full_name ?? null,
        };
      });
    res.json({ records });
  });

  app.patch(
    '/api/payroll/:id',
    requireAuth,
    requireRoles('owner', 'admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const record = store.payrollRecords.find((p) => p.id === req.params.id);
      if (!record) {
        res.status(404).json({ error: 'PAYROLL_NOT_FOUND' });
        return;
      }

      const { bonus_amount, other_deductions, status } = req.body as {
        bonus_amount?: number;
        other_deductions?: number;
        status?: PayrollStatus;
      };

      if (status && status !== record.status) {
        if (req.auth!.role !== 'owner') {
          res.status(403).json({
            error: 'OWNER_APPROVAL_REQUIRED',
            message: 'Hanya Owner yang dapat mengubah status ke APPROVED atau PAID.',
          });
          return;
        }
        record.status = status;
        if (status === 'APPROVED' || status === 'PAID') {
          record.approved_by = req.auth!.employee_id;
        }
      }

      if (typeof bonus_amount === 'number' && bonus_amount >= 0) {
        record.bonus_amount = bonus_amount;
      }
      if (typeof other_deductions === 'number' && other_deductions >= 0) {
        record.other_deductions = other_deductions;
      }

      record.net_salary = calculateNetSalary({
        baseSalary: record.base_salary,
        bonusAmount: record.bonus_amount,
        totalLateDeduction: record.total_late_deduction,
        otherDeductions: record.other_deductions,
      });

      res.json({ record });
    }
  );

  app.get(
    '/api/purchasing',
    requireAuth,
    requireRoles('owner', 'admin', 'purchasing'),
    (req: AuthenticatedRequest, res: Response) => {
      const invoices = store.purchasingInvoices
        .filter((inv) => inv.company_id === req.auth!.company_id)
        .map((inv) => {
          const creator = store.employees.find((e) => e.id === inv.created_by);
          return {
            ...inv,
            created_by_name: creator?.full_name ?? '-',
          };
        });
      res.json({ invoices });
    }
  );

  app.post(
    '/api/purchasing',
    requireAuth,
    requireRoles('owner', 'admin', 'purchasing'),
    (req: AuthenticatedRequest, res: Response) => {
      const { vendor_name, amount, receipt_photo_url } = req.body as {
        vendor_name?: string;
        amount?: number;
        receipt_photo_url?: string;
      };
      if (!vendor_name || typeof amount !== 'number' || amount < 0) {
        res.status(400).json({ error: 'INVALID_INVOICE' });
        return;
      }
      const created = {
        id: crypto.randomUUID(),
        company_id: req.auth!.company_id,
        created_by: req.auth!.employee_id,
        vendor_name,
        amount,
        receipt_photo_url: receipt_photo_url || '/api/uploads/demo-receipt-01.svg',
        status: 'PENDING' as const,
        created_at: new Date().toISOString(),
      };
      store.purchasingInvoices.unshift(created);
      res.status(201).json({ invoice: created });
    }
  );

  app.patch(
    '/api/purchasing/:id/status',
    requireAuth,
    requireRoles('owner', 'admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const inv = store.purchasingInvoices.find((i) => i.id === req.params.id);
      if (!inv) {
        res.status(404).json({ error: 'INVOICE_NOT_FOUND' });
        return;
      }
      inv.status = req.body.status === 'PAID' ? 'PAID' : 'PENDING';
      res.json({ invoice: inv });
    }
  );

  app.get('/api/kpi', requireAuth, (_req, res) => {
    const kpis = store.kpiRecords.map((k) => {
      const emp = store.employees.find((e) => e.id === k.employee_id);
      const evaluator = store.employees.find((e) => e.id === k.evaluated_by);
      return {
        ...k,
        employee_name: emp?.full_name ?? '-',
        nip: emp?.nip ?? '-',
        evaluated_by_name: evaluator?.full_name ?? '-',
      };
    });
    res.json({
      kpis,
      employees: store.employees.filter((e) => e.role === 'employee'),
    });
  });

  app.post(
    '/api/kpi',
    requireAuth,
    requireRoles('owner', 'admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const {
        employee_id,
        period_month,
        discipline_score,
        execution_score,
        teamwork_score,
        notes,
      } = req.body as {
        employee_id?: string;
        period_month?: string;
        discipline_score?: number;
        execution_score?: number;
        teamwork_score?: number;
        notes?: string;
      };
      if (!employee_id || !period_month) {
        res.status(400).json({ error: 'MISSING_FIELDS' });
        return;
      }
      const d = Math.min(100, Math.max(0, Number(discipline_score ?? 0)));
      const ex = Math.min(100, Math.max(0, Number(execution_score ?? 0)));
      const tw = Math.min(100, Math.max(0, Number(teamwork_score ?? 0)));
      const total = Math.round(((d + ex + tw) / 3) * 10) / 10;

      const existing = store.kpiRecords.find(
        (k) => k.employee_id === employee_id && k.period_month === period_month
      );
      if (existing) {
        existing.discipline_score = d;
        existing.execution_score = ex;
        existing.teamwork_score = tw;
        existing.total_score = total;
        existing.notes = notes ?? '';
        existing.evaluated_by = req.auth!.employee_id;
        existing.updated_at = new Date().toISOString();
        res.json({ kpi: existing });
        return;
      }

      const created = {
        id: crypto.randomUUID(),
        employee_id,
        period_month,
        discipline_score: d,
        execution_score: ex,
        teamwork_score: tw,
        total_score: total,
        notes: notes ?? '',
        evaluated_by: req.auth!.employee_id,
        updated_at: new Date().toISOString(),
      };
      store.kpiRecords.unshift(created);
      res.status(201).json({ kpi: created });
    }
  );

  // Serve built Web HRIS SPA if available (Cloud Run api/public or monorepo apps/web/dist)
  const cloudRunPublicDir = path.resolve(__dirname, '../public');
  const monorepoWebDistDir = path.resolve(__dirname, '../../apps/web/dist');
  app.use(express.static(cloudRunPublicDir));
  app.use(express.static(monorepoWebDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(cloudRunPublicDir, 'index.html'), (err) => {
      if (!err) return;
      res.sendFile(path.join(monorepoWebDistDir, 'index.html'), (err2) => {
        if (err2) next();
      });
    });
  });

  return { app, store };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const port = Number(process.env.PORT || 8080);
  const host = process.env.HOST || '0.0.0.0';
  const { app } = createApp();
  app.listen(port, host, () => {
    console.log(`[myteam-hris-api] listening on http://${host}:${port}`);
  });
}
