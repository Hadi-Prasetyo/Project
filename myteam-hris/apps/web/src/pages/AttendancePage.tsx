import { Eye, Filter } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { SkeletonTable } from '../components/SkeletonCards';
import { StatusBadge } from '../components/StatusBadge';
import type { AttendanceLogRow } from '../types';
import { formatRupiah, formatWitaClock } from '../utils/format';

interface AttendancePageProps {
  onSelectPhoto: (log: AttendanceLogRow) => void;
}

type FilterMode = 'ALL' | 'ON_TIME' | 'LATE' | 'OUT_OF_RADIUS';

export function AttendancePage({ onSelectPhoto }: AttendancePageProps) {
  const [logs, setLogs] = useState<AttendanceLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterMode>('ALL');

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .getAttendanceLogs()
      .then((res) => setLogs(res.logs))
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Gagal memuat log absensi.')
      )
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return logs.filter((l) => {
      if (filter === 'ON_TIME') return l.attendance_status === 'ON_TIME';
      if (filter === 'LATE') return l.attendance_status === 'LATE';
      if (filter === 'OUT_OF_RADIUS') return !l.is_within_radius;
      return true;
    });
  }, [logs, filter]);

  if (loading) return <SkeletonTable />;
  if (error) {
    return (
      <div
        role="alert"
        className="surface-card p-6 text-sm"
        style={{ color: 'var(--status-rose-fg)' }}
      >
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="attendance-table-title" className="font-display text-lg font-bold">
              Log Absensi & Bukti Kamera MyTeam Cam
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Klik "Preview Split" untuk memeriksa watermark burn-in, jarak
              Haversine, dan hash perangkat.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Filter
              className="h-4 w-4"
              style={{ color: 'var(--text-secondary)' }}
              aria-hidden="true"
            />
            {(
              [
                ['ALL', 'Semua'],
                ['ON_TIME', 'Tepat Waktu'],
                ['LATE', 'Terlambat'],
                ['OUT_OF_RADIUS', 'Luar Geofence'],
              ] as Array<[FilterMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFilter(mode)}
                className="rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor:
                    filter === mode
                      ? 'var(--accent-primary)'
                      : 'var(--bg-canvas)',
                  color:
                    filter === mode
                      ? 'var(--accent-primary-fg)'
                      : 'var(--text-primary)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="attendance-table-title"
          className="table-wrapper"
        >
          <table className="hris-table">
            <thead>
              <tr>
                <th>Karyawan</th>
                <th>Tanggal</th>
                <th>Tipe</th>
                <th>Jam Server</th>
                <th>Haversine</th>
                <th>Status</th>
                <th>Terlambat</th>
                <th>Potongan</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((log) => (
                <tr key={log.id}>
                  <th>
                    <div>{log.employee_name}</div>
                    <div
                      className="text-xs font-normal"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {log.nip} • {log.division_name}
                    </div>
                  </th>
                  <td data-label="Tanggal" className="tabular-nums-display">
                    {log.work_date}
                  </td>
                  <td data-label="Tipe">
                    <StatusBadge
                      label={`CLOCK ${log.clock_type}`}
                      tone={log.clock_type === 'IN' ? 'sky' : 'neutral'}
                    />
                  </td>
                  <td data-label="Jam Server" className="tabular-nums-display">
                    {formatWitaClock(log.server_captured_at)}
                  </td>
                  <td data-label="Haversine" className="tabular-nums-display">
                    <StatusBadge
                      label={`${log.distance_from_office_m.toFixed(1)} m`}
                      tone={log.is_within_radius ? 'emerald' : 'rose'}
                    />
                  </td>
                  <td data-label="Status">
                    <StatusBadge label={log.attendance_status} />
                  </td>
                  <td data-label="Terlambat" className="tabular-nums-display">
                    {log.late_minutes} mnt
                  </td>
                  <td data-label="Potongan" className="tabular-nums-display">
                    {formatRupiah(log.deduction_amount)}
                  </td>
                  <td data-label="Aksi">
                    <button
                      type="button"
                      onClick={() => onSelectPhoto(log)}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Preview Split
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center py-8 text-xs">
                    Tidak ada data absensi pada filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
