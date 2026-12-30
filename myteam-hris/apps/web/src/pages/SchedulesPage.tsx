import { MessageCircle, Save } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { api } from '../api';
import { SkeletonTable } from '../components/SkeletonCards';
import { StatusBadge } from '../components/StatusBadge';
import type { Employee, OverrideStatus, ScheduleRow, Shift, UserRole } from '../types';

interface SchedulesPageProps {
  role: UserRole;
}

export function SchedulesPage({ role }: SchedulesPageProps) {
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [employeeId, setEmployeeId] = useState('');
  const [workDate, setWorkDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [shiftId, setShiftId] = useState('');
  const [overrideStatus, setOverrideStatus] = useState<string>('IZIN');
  const [note, setNote] = useState('');

  const canEdit = role === 'owner' || role === 'admin';

  const loadData = () => {
    setLoading(true);
    api
      .getSchedules()
      .then((res) => {
        setSchedules(res.schedules);
        setShifts(res.shifts);
        setEmployees(res.employees);
        if (!employeeId && res.employees[0]) setEmployeeId(res.employees[0].id);
        if (!shiftId && res.shifts[0]) setShiftId(res.shifts[0].id);
      })
      .catch((err: unknown) =>
        setFeedback(err instanceof Error ? err.message : 'Gagal memuat jadwal.')
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!employeeId) return;
    setSaving(true);
    setFeedback(null);
    try {
      const normalizedOverride: OverrideStatus =
        overrideStatus === 'NORMAL'
          ? null
          : (overrideStatus as OverrideStatus);
      await api.upsertScheduleOverride({
        employee_id: employeeId,
        work_date: workDate,
        shift_id: shiftId || null,
        override_status: normalizedOverride,
        note,
      });
      setFeedback('Jadwal & override manual berhasil disimpan.');
      setNote('');
      loadData();
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Gagal menyimpan override.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <SkeletonTable />;

  return (
    <div className="space-y-6">
      {canEdit && (
        <form onSubmit={handleSave} className="surface-card p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold">
              Input Jadwal Shift & Override Izin/Sakit Manual (dari WhatsApp)
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Karyawan tidak memiliki form izin/sakit di APK MyTeam Cam. Admin HR
              mencatat status IZIN, SAKIT, CUTI, atau LIBUR di sini pasca
              konfirmasi WA.
            </p>
          </div>

          {feedback && (
            <div
              className="rounded-xl border px-3.5 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--status-sky-bg)',
                borderColor: 'var(--status-sky)',
                color: 'var(--status-sky-fg)',
              }}
            >
              {feedback}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1 text-xs font-semibold">
              <span style={{ color: 'var(--text-secondary)' }}>Karyawan</span>
              <select
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.nip})
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-semibold">
              <span style={{ color: 'var(--text-secondary)' }}>Tanggal Kerja</span>
              <input
                type="date"
                value={workDate}
                onChange={(e) => setWorkDate(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              />
            </label>

            <label className="space-y-1 text-xs font-semibold">
              <span style={{ color: 'var(--text-secondary)' }}>Shift</span>
              <select
                value={shiftId}
                onChange={(e) => setShiftId(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)})
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-semibold">
              <span style={{ color: 'var(--text-secondary)' }}>
                Status Override WA
              </span>
              <select
                value={overrideStatus}
                onChange={(e) => setOverrideStatus(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <option value="NORMAL">Jadwal Normal (Tanpa Override)</option>
                <option value="IZIN">IZIN</option>
                <option value="SAKIT">SAKIT</option>
                <option value="CUTI">CUTI</option>
                <option value="LIBUR">LIBUR</option>
              </select>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan konfirmasi WhatsApp (misal: Surat dokter dikirim pukul 07:15 WITA)"
              className="flex-1 rounded-xl border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? 'Menyimpan...' : 'Simpan Override'}
            </button>
          </div>
        </form>
      )}

      <section className="surface-card p-5 space-y-4">
        <h2 id="schedule-table-title" className="font-display text-base font-bold">
          Daftar Jadwal Shift & Override Harian
        </h2>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="schedule-table-title"
          className="table-wrapper"
        >
          <table className="hris-table">
            <thead>
              <tr>
                <th>Karyawan</th>
                <th>Tanggal</th>
                <th>Shift</th>
                <th>Override WA</th>
                <th>Catatan</th>
                <th>WhatsApp</th>
              </tr>
            </thead>
            <tbody>
              {schedules.map((row) => (
                <tr key={row.id}>
                  <th>
                    <div>{row.employee_name}</div>
                    <div
                      className="text-xs font-normal"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {row.nip}
                    </div>
                  </th>
                  <td data-label="Tanggal" className="tabular-nums-display">
                    {row.work_date}
                  </td>
                  <td data-label="Shift">
                    {row.shift_name} ({row.shift_time})
                  </td>
                  <td data-label="Override WA">
                    {row.override_status ? (
                      <StatusBadge label={row.override_status} tone="sky" />
                    ) : (
                      <StatusBadge label="REGULER" tone="neutral" />
                    )}
                  </td>
                  <td data-label="Catatan" className="text-xs">
                    {row.note || '-'}
                  </td>
                  <td data-label="WhatsApp">
                    {row.phone_wa ? (
                      <a
                        href={`https://wa.me/${row.phone_wa}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold"
                        style={{
                          borderColor: 'var(--status-emerald)',
                          color: 'var(--status-emerald-fg)',
                        }}
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Chat WA
                      </a>
                    ) : (
                      '-'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
