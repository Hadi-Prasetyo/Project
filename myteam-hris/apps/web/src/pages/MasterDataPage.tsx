import { MapPin, RefreshCcw, Save, SlidersHorizontal } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { api } from '../api';
import { SkeletonTable } from '../components/SkeletonCards';
import { StatusBadge } from '../components/StatusBadge';
import type { Company, Employee, LateRuleType, Shift, UserRole } from '../types';
import { formatRupiah, shortenHash } from '../utils/format';

interface MasterDataPageProps {
  role: UserRole;
}

export function MasterDataPage({ role }: MasterDataPageProps) {
  const [company, setCompany] = useState<Company | null>(null);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [officeLat, setOfficeLat] = useState('');
  const [officeLng, setOfficeLng] = useState('');
  const [radiusM, setRadiusM] = useState('50');
  const [lateRule, setLateRule] = useState<LateRuleType>('per_5_minutes');
  const [lateRate, setLateRate] = useState('5000');
  const [graceMin, setGraceMin] = useState('5');

  const canEdit = role === 'owner' || role === 'admin';

  const loadMaster = () => {
    setLoading(true);
    setError(null);
    api
      .getMaster()
      .then((res) => {
        setCompany(res.company);
        setShifts(res.shifts);
        setEmployees(res.employees);
        setOfficeLat(String(res.company.office_lat));
        setOfficeLng(String(res.company.office_lng));
        setRadiusM(String(res.company.geofence_radius_m));
        setLateRule(res.company.late_rule_type);
        setLateRate(String(res.company.late_rate));
        setGraceMin(String(res.company.grace_period_min));
      })
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Gagal memuat master data.')
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMaster();
  }, []);

  const handleSaveCompany = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await api.updateCompanySettings({
        office_lat: Number(officeLat),
        office_lng: Number(officeLng),
        geofence_radius_m: Number(radiusM),
        late_rule_type: lateRule,
        late_rate: Number(lateRate),
        grace_period_min: Number(graceMin),
      });
      setFeedback('Pengaturan Geofence & Aturan Potongan berhasil diperbarui.');
      loadMaster();
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Gagal memperbarui pengaturan.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetDevice = async (emp: Employee) => {
    await api.resetEmployeeDevice(emp.id);
    setFeedback(
      `Device ID milik ${emp.full_name} (${emp.nip}) direset. Karyawan dapat login ulang di perangkat baru.`
    );
    loadMaster();
  };

  if (loading) return <SkeletonTable />;
  if (error || !company) {
    return (
      <div
        role="alert"
        className="surface-card p-6 text-sm"
        style={{ color: 'var(--status-rose-fg)' }}
      >
        {error || 'Data perusahaan tidak tersedia.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSaveCompany} className="surface-card p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Geofence Cabang & Aturan Potongan Keterlambatan
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {company.name} — Dihitung ulang di backend & fungsi SQL Haversine.
            </p>
          </div>
          {canEdit && (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          )}
        </div>

        {feedback && (
          <div
            className="rounded-xl border px-3.5 py-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--status-emerald-bg)',
              borderColor: 'var(--status-emerald)',
              color: 'var(--status-emerald-fg)',
            }}
          >
            {feedback}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="space-y-1 text-xs font-semibold">
            <span style={{ color: 'var(--text-secondary)' }}>Office Latitude</span>
            <input
              type="number"
              step="any"
              disabled={!canEdit}
              value={officeLat}
              onChange={(e) => setOfficeLat(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-sm tabular-nums-display"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            />
          </label>

          <label className="space-y-1 text-xs font-semibold">
            <span style={{ color: 'var(--text-secondary)' }}>Office Longitude</span>
            <input
              type="number"
              step="any"
              disabled={!canEdit}
              value={officeLng}
              onChange={(e) => setOfficeLng(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-sm tabular-nums-display"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            />
          </label>

          <label className="space-y-1 text-xs font-semibold">
            <span style={{ color: 'var(--text-secondary)' }}>
              Radius Geofence (meter)
            </span>
            <input
              type="number"
              min={10}
              disabled={!canEdit}
              value={radiusM}
              onChange={(e) => setRadiusM(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-sm tabular-nums-display"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            />
          </label>

          <label className="space-y-1 text-xs font-semibold">
            <span
              className="flex items-center gap-1"
              style={{ color: 'var(--text-secondary)' }}
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              Skema Potongan Telat
            </span>
            <select
              disabled={!canEdit}
              value={lateRule}
              onChange={(e) => setLateRule(e.target.value as LateRuleType)}
              className="w-full rounded-xl border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <option value="per_minute">Per Menit (late_minutes * rate)</option>
              <option value="per_5_minutes">
                Per 5 Menit (ceil(late/5) * rate)
              </option>
              <option value="per_hour">Per Jam (ceil(late/60) * rate)</option>
            </select>
          </label>

          <label className="space-y-1 text-xs font-semibold">
            <span style={{ color: 'var(--text-secondary)' }}>
              Tarif Potongan (IDR)
            </span>
            <input
              type="number"
              min={0}
              step={500}
              disabled={!canEdit}
              value={lateRate}
              onChange={(e) => setLateRate(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-sm tabular-nums-display"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            />
          </label>

          <label className="space-y-1 text-xs font-semibold">
            <span style={{ color: 'var(--text-secondary)' }}>
              Grace Period (menit)
            </span>
            <input
              type="number"
              min={0}
              max={60}
              disabled={!canEdit}
              value={graceMin}
              onChange={(e) => setGraceMin(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-sm tabular-nums-display"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          {shifts.map((s) => (
            <span
              key={s.id}
              className="rounded-xl border px-3 py-1.5 text-xs font-semibold"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
              }}
            >
              {s.name}: {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)} WITA
            </span>
          ))}
        </div>
      </form>

      <section className="surface-card p-5 space-y-4">
        <h2 id="master-emp-caption" className="font-display text-base font-bold">
          Master Karyawan & Binding Perangkat (`device_id_hash`)
        </h2>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="master-emp-caption"
          className="table-wrapper"
        >
          <table className="hris-table">
            <thead>
              <tr>
                <th>Karyawan</th>
                <th>Divisi</th>
                <th>Role</th>
                <th>Gaji Pokok</th>
                <th>Device Binding</th>
                {canEdit && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {employees.map((emp) => (
                <tr key={emp.id}>
                  <th>
                    <div>{emp.full_name}</div>
                    <div
                      className="text-xs font-normal"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {emp.nip}
                    </div>
                  </th>
                  <td data-label="Divisi">{emp.division_name}</td>
                  <td data-label="Role">
                    <StatusBadge
                      label={emp.role.toUpperCase()}
                      tone={emp.role === 'owner' ? 'emerald' : 'sky'}
                    />
                  </td>
                  <td data-label="Gaji Pokok" className="tabular-nums-display">
                    {formatRupiah(emp.base_salary)}
                  </td>
                  <td data-label="Device Binding" className="font-mono text-xs">
                    {shortenHash(emp.device_id_hash)}
                  </td>
                  {canEdit && (
                    <td data-label="Aksi">
                      {emp.device_id_hash ? (
                        <button
                          type="button"
                          onClick={() => handleResetDevice(emp)}
                          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer"
                          style={{
                            borderColor: 'var(--status-amber)',
                            color: 'var(--status-amber-fg)',
                          }}
                        >
                          <RefreshCcw className="h-3 w-3" aria-hidden="true" />
                          Reset Device
                        </button>
                      ) : (
                        <span
                          className="text-xs"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Siap bind
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
