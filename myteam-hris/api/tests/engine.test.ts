import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateHaversineDistanceM,
  calculateLateDeduction,
  calculateNetSalary,
  evaluateAttendanceClock,
  formatAuthoritativeServerTime,
} from '../src/engine.js';
import { createApp } from '../src/server.js';
import type { Company, Shift } from '../src/types.js';

const baseCompany: Company = {
  id: '11111111-1111-1111-1111-111111111111',
  name: 'Cabang Denpasar',
  office_lat: -8.670458,
  office_lng: 115.212629,
  geofence_radius_m: 50,
  late_rule_type: 'per_5_minutes',
  late_rate: 5000,
  grace_period_min: 5,
  created_at: '2026-12-30T00:00:00Z',
};

const morningShift: Shift = {
  id: 'shift-1',
  company_id: baseCompany.id,
  name: 'Shift Pagi',
  start_time: '08:00:00',
  end_time: '17:00:00',
};

test('calculateHaversineDistanceM returns ~0m for identical points and >50m outside radius', () => {
  const zero = calculateHaversineDistanceM(
    -8.670458,
    115.212629,
    -8.670458,
    115.212629
  );
  assert.equal(zero, 0);

  const far = calculateHaversineDistanceM(
    -8.67108,
    115.21291,
    -8.670458,
    115.212629
  );
  assert.ok(far > 50 && far < 100, `Expected 50-100m, got ${far}m`);
});

test('calculateLateDeduction supports per_minute, per_5_minutes, and per_hour', () => {
  assert.equal(calculateLateDeduction(0, 'per_minute', 1000), 0);
  assert.equal(calculateLateDeduction(12, 'per_minute', 1000), 12000);
  assert.equal(calculateLateDeduction(12, 'per_5_minutes', 5000), 15000);
  assert.equal(calculateLateDeduction(10, 'per_5_minutes', 5000), 10000);
  assert.equal(calculateLateDeduction(61, 'per_hour', 25000), 50000);
});

test('evaluateAttendanceClock classifies ON_TIME, LATE, and EARLY_OUT from authoritative server time', () => {
  // 08:04:50 WITA -> within 5m grace -> ON_TIME
  const onTimeInstant = new Date('2026-12-30T08:04:50+08:00');
  const resOnTime = evaluateAttendanceClock({
    clockType: 'IN',
    latitude: -8.67045,
    longitude: 115.21263,
    company: baseCompany,
    shift: morningShift,
    serverTime: formatAuthoritativeServerTime(onTimeInstant),
  });
  assert.equal(resOnTime.attendance_status, 'ON_TIME');
  assert.equal(resOnTime.late_minutes, 0);
  assert.equal(resOnTime.deduction_amount, 0);
  assert.equal(resOnTime.is_within_radius, true);

  // 08:19:40 WITA -> 14 minutes past 08:05 grace -> ceil(14/5)*5000 = 15000
  const lateInstant = new Date('2026-12-30T08:19:40+08:00');
  const resLate = evaluateAttendanceClock({
    clockType: 'IN',
    latitude: -8.67108,
    longitude: 115.21291,
    company: baseCompany,
    shift: morningShift,
    serverTime: formatAuthoritativeServerTime(lateInstant),
  });
  assert.equal(resLate.attendance_status, 'LATE');
  assert.equal(resLate.late_minutes, 14);
  assert.equal(resLate.deduction_amount, 15000);
  assert.equal(resLate.is_within_radius, false);

  // 16:30:00 WITA Clock OUT -> EARLY_OUT
  const earlyOutInstant = new Date('2026-12-30T16:30:00+08:00');
  const resEarly = evaluateAttendanceClock({
    clockType: 'OUT',
    latitude: -8.670458,
    longitude: 115.212629,
    company: baseCompany,
    shift: morningShift,
    serverTime: formatAuthoritativeServerTime(earlyOutInstant),
  });
  assert.equal(resEarly.attendance_status, 'EARLY_OUT');
});

test('calculateNetSalary computes base + bonus - late - other', () => {
  const net = calculateNetSalary({
    baseSalary: 5000000,
    bonusAmount: 250000,
    totalLateDeduction: 15000,
    otherDeductions: 50000,
  });
  assert.equal(net, 5185000);
});

test('API enforces employee-only device binding, WebP upload, anti-fraud GPS, and idempotency', async () => {
  const { app } = createApp();
  const server = app.listen(0);
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Server time endpoint
    const timeRes = await fetch(`${baseUrl}/api/server-time`);
    assert.equal(timeRes.status, 200);
    const timeJson = (await timeRes.json()) as { timezone: string };
    assert.equal(timeJson.timezone, 'Asia/Makassar');

    // 2. Employee login binds new device_id_hash for EMP-003
    const validHash = 'a'.repeat(64);
    const loginRes = await fetch(`${baseUrl}/api/auth/employee-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nip: 'EMP-003',
        password: 'employee123',
        device_id_hash: validHash,
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginJson = (await loginRes.json()) as { access_token: string };
    assert.ok(loginJson.access_token);

    // 3. Mismatched device rejected with 403
    const mismatchRes = await fetch(`${baseUrl}/api/auth/employee-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nip: 'EMP-003',
        password: 'employee123',
        device_id_hash: 'b'.repeat(64),
      }),
    });
    assert.equal(mismatchRes.status, 403);

    // 4. WebP proof upload (minimal valid RIFF....WEBP header)
    const minimalWebp = Buffer.concat([
      Buffer.from('RIFF'),
      Buffer.from([0x14, 0x00, 0x00, 0x00]),
      Buffer.from('WEBP'),
      Buffer.from('VP8 '),
      Buffer.from([0x08, 0x00, 0x00, 0x00, 0, 0, 0, 0, 0, 0, 0, 0]),
    ]);
    const uploadRes = await fetch(`${baseUrl}/api/attendance/proof-upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${loginJson.access_token}`,
        'Content-Type': 'image/webp',
      },
      body: minimalWebp,
    });
    assert.equal(uploadRes.status, 200);
    const uploadJson = (await uploadRes.json()) as {
      photo_url: string;
      photo_hash: string;
    };
    assert.ok(uploadJson.photo_url.endsWith('.webp'));

    // 5. Mock location rejected with 400
    const mockRes = await fetch(`${baseUrl}/api/attendance/clock`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${loginJson.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        clock_type: 'IN',
        photo_url: uploadJson.photo_url,
        photo_hash: uploadJson.photo_hash,
        latitude: -8.670458,
        longitude: 115.212629,
        gps_accuracy_m: 12,
        device_id_hash: validHash,
        is_mock_location: true,
        idempotency_key: 'test-mock-1',
      }),
    });
    assert.equal(mockRes.status, 400);

    // 6. Low GPS accuracy (> 50m) rejected with 400
    const lowAccRes = await fetch(`${baseUrl}/api/attendance/clock`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${loginJson.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        clock_type: 'IN',
        photo_url: uploadJson.photo_url,
        photo_hash: uploadJson.photo_hash,
        latitude: -8.670458,
        longitude: 115.212629,
        gps_accuracy_m: 65,
        device_id_hash: validHash,
        is_mock_location: false,
        idempotency_key: 'test-acc-1',
      }),
    });
    assert.equal(lowAccRes.status, 400);

    // 7. Valid clock + idempotent replay
    const clockPayload = {
      clock_type: 'IN',
      photo_url: uploadJson.photo_url,
      photo_hash: uploadJson.photo_hash,
      latitude: -8.670458,
      longitude: 115.212629,
      gps_accuracy_m: 9.2,
      address_text: 'Kantor Cabang Denpasar',
      device_id_hash: validHash,
      is_mock_location: false,
      idempotency_key: 'test-idemp-001',
    };
    const firstClock = await fetch(`${baseUrl}/api/attendance/clock`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${loginJson.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(clockPayload),
    });
    assert.equal(firstClock.status, 200);
    const firstJson = (await firstClock.json()) as {
      idempotent_replay: boolean;
      attendance: { id: string; is_within_radius: boolean };
    };
    assert.equal(firstJson.idempotent_replay, false);
    assert.equal(firstJson.attendance.is_within_radius, true);

    const replayClock = await fetch(`${baseUrl}/api/attendance/clock`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${loginJson.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(clockPayload),
    });
    assert.equal(replayClock.status, 200);
    const replayJson = (await replayClock.json()) as {
      idempotent_replay: boolean;
      attendance: { id: string };
    };
    assert.equal(replayJson.idempotent_replay, true);
    assert.equal(replayJson.attendance.id, firstJson.attendance.id);
  } finally {
    server.close();
  }
});
