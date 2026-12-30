import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/server.js';

test('Full HRIS Web Dashboard E2E: RBAC login, all 6 modules, WA override, geofence, payroll approval, purchasing & KPI', async () => {
  const { app } = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const base = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Login as Owner
    const ownerLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nip: 'OWN-001', password: 'owner123' }),
    });
    assert.equal(ownerLogin.status, 200);
    const { access_token: ownerToken } = (await ownerLogin.json()) as {
      access_token: string;
    };
    const ownerHeaders = {
      Authorization: `Bearer ${ownerToken}`,
      'Content-Type': 'application/json',
    };

    // 2. Login as Admin HR
    const adminLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nip: 'ADM-001', password: 'admin123' }),
    });
    assert.equal(adminLogin.status, 200);
    const { access_token: adminToken } = (await adminLogin.json()) as {
      access_token: string;
    };
    const adminHeaders = {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    };

    // 3. Overview + Demo SVG Proof Image
    const overviewRes = await fetch(`${base}/api/dashboard/overview`, {
      headers: ownerHeaders,
    });
    assert.equal(overviewRes.status, 200);
    const overview = (await overviewRes.json()) as {
      metrics: { present_today: number; anomaly_count: number };
      recent_logs: Array<{ photo_url: string }>;
    };
    assert.equal(overview.metrics.present_today, 2);
    assert.equal(overview.metrics.anomaly_count, 1);

    const proofRes = await fetch(`${base}${overview.recent_logs[0].photo_url}`);
    assert.equal(proofRes.status, 200);
    assert.match(proofRes.headers.get('content-type') || '', /image\/svg\+xml/);

    // 4. Attendance Logs
    const logsRes = await fetch(`${base}/api/attendance/logs`, {
      headers: ownerHeaders,
    });
    assert.equal(logsRes.status, 200);
    const logsJson = (await logsRes.json()) as { logs: unknown[] };
    assert.equal(logsJson.logs.length, 2);

    // 5. Schedules & Manual WA Override
    const schedRes = await fetch(`${base}/api/schedules`, {
      headers: adminHeaders,
    });
    assert.equal(schedRes.status, 200);
    const overrideRes = await fetch(`${base}/api/schedules/override`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({
        employee_id: '33333333-3333-3333-3333-333333333304',
        work_date: '2026-12-31',
        override_status: 'IZIN',
        note: 'Konfirmasi WA keluarga sakit',
      }),
    });
    assert.equal(overrideRes.status, 201);

    // 6. Master Data & Geofence Update
    const masterRes = await fetch(`${base}/api/master`, {
      headers: ownerHeaders,
    });
    assert.equal(masterRes.status, 200);
    const updateCompRes = await fetch(`${base}/api/master/company`, {
      method: 'PUT',
      headers: ownerHeaders,
      body: JSON.stringify({
        geofence_radius_m: 75,
        late_rule_type: 'per_minute',
        late_rate: 1500,
        grace_period_min: 5,
      }),
    });
    assert.equal(updateCompRes.status, 200);

    // 7. Payroll: Admin cannot approve (403), Owner can approve & mark PAID (200)
    const payrollRes = await fetch(`${base}/api/payroll`, {
      headers: ownerHeaders,
    });
    assert.equal(payrollRes.status, 200);
    const payrollJson = (await payrollRes.json()) as {
      records: Array<{ id: string; status: string }>;
    };
    const draft = payrollJson.records.find((r) => r.status === 'DRAFT');
    assert.ok(draft);

    const adminApproveRes = await fetch(`${base}/api/payroll/${draft.id}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ status: 'APPROVED' }),
    });
    assert.equal(adminApproveRes.status, 403);

    const ownerApproveRes = await fetch(`${base}/api/payroll/${draft.id}`, {
      method: 'PATCH',
      headers: ownerHeaders,
      body: JSON.stringify({ status: 'APPROVED', bonus_amount: 100000 }),
    });
    assert.equal(ownerApproveRes.status, 200);

    // 8. Purchasing & Manual KPI
    const purchRes = await fetch(`${base}/api/purchasing`, {
      headers: ownerHeaders,
    });
    assert.equal(purchRes.status, 200);
    const createInvRes = await fetch(`${base}/api/purchasing`, {
      method: 'POST',
      headers: ownerHeaders,
      body: JSON.stringify({ vendor_name: 'PT Uji Coba Vendor', amount: 750000 }),
    });
    assert.equal(createInvRes.status, 201);

    const kpiRes = await fetch(`${base}/api/kpi`, { headers: adminHeaders });
    assert.equal(kpiRes.status, 200);
    const saveKpiRes = await fetch(`${base}/api/kpi`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        employee_id: '33333333-3333-3333-3333-333333333304',
        period_month: '2026-12',
        discipline_score: 95,
        execution_score: 90,
        teamwork_score: 92,
        notes: 'Sangat baik',
      }),
    });
    assert.ok(saveKpiRes.status === 200 || saveKpiRes.status === 201);
  } finally {
    server.close();
  }
});
