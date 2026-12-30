import {
  AlertTriangle,
  CalendarOff,
  CheckCircle2,
  Clock4,
  Eye,
  ShieldAlert,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { SkeletonCards, SkeletonTable } from '../components/SkeletonCards';
import { StatusBadge } from '../components/StatusBadge';
import type { AttendanceLogRow, OverviewResponse } from '../types';
import { formatRupiah, formatWitaClock } from '../utils/format';

interface OverviewPageProps {
  onSelectPhoto: (log: AttendanceLogRow) => void;
}

export function OverviewPage({ onSelectPhoto }: OverviewPageProps) {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getOverview()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Gagal memuat ringkasan.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonCards count={4} />
        <SkeletonTable />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        role="alert"
        className="surface-card p-6 text-sm"
        style={{ color: 'var(--status-rose-fg)' }}
      >
        {error || 'Data ringkasan tidak tersedia.'}
      </div>
    );
  }

  const cards = [
    {
      title: 'Hadir Hari Ini',
      value: `${data.metrics.present_today}/${data.metrics.total_employees}`,
      sub: 'Karyawan aktif tercatat Clock IN',
      icon: CheckCircle2,
      color: 'var(--status-emerald)',
    },
    {
      title: 'Terlambat (LATE)',
      value: String(data.metrics.late_today),
      sub: `Potongan hari ini: ${formatRupiah(data.metrics.total_deduction_today)}`,
      icon: Clock4,
      color: 'var(--status-rose)',
    },
    {
      title: 'Override WA (Izin/Sakit)',
      value: String(data.metrics.override_today),
      sub: 'Input manual oleh Admin HR',
      icon: CalendarOff,
      color: 'var(--status-sky)',
    },
    {
      title: 'Peringatan Anomali',
      value: String(data.metrics.anomaly_count),
      sub: 'Luar geofence atau mock GPS',
      icon: AlertTriangle,
      color:
        data.metrics.anomaly_count > 0
          ? 'var(--status-rose)'
          : 'var(--status-emerald)',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="surface-card p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span
                  className="text-xs font-semibold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {card.title}
                </span>
                <Icon
                  className="h-4 w-4"
                  style={{ color: card.color }}
                  aria-hidden="true"
                />
              </div>
              <div className="tabular-nums-display text-2xl font-bold tracking-tight">
                {card.value}
              </div>
              <div
                className="text-xs"
                style={{ color: 'var(--text-secondary)' }}
              >
                {card.sub}
              </div>
            </div>
          );
        })}
      </div>

      {/* Peringatan Anomali */}
      {data.anomalies.length > 0 && (
        <section
          aria-labelledby="anomaly-heading"
          className="surface-card p-5 space-y-3"
          style={{
            borderColor: 'var(--status-rose)',
            backgroundColor: 'var(--status-rose-bg)',
          }}
        >
          <div className="flex items-center gap-2">
            <ShieldAlert
              className="h-5 w-5"
              style={{ color: 'var(--status-rose-fg)' }}
              aria-hidden="true"
            />
            <h2
              id="anomaly-heading"
              className="font-display text-base font-bold"
              style={{ color: 'var(--status-rose-fg)' }}
            >
              Peringatan Anomali Absensi ({data.anomalies.length})
            </h2>
          </div>
          <ul className="space-y-2">
            {data.anomalies.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs"
                style={{ backgroundColor: 'var(--bg-surface)' }}
              >
                <div>
                  <span className="font-bold">{item.employee_name}</span>{' '}
                  <span style={{ color: 'var(--text-secondary)' }}>
                    ({item.nip})
                  </span>{' '}
                  — <span className="font-semibold">{item.reason}</span>
                </div>
                <span className="tabular-nums-display font-medium">
                  {formatWitaClock(item.server_captured_at)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Recent Attendance */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="recent-logs-caption" className="font-display text-base font-bold">
              Log Absensi Terbaru ({data.work_date})
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Seluruh jam & jarak divalidasi langsung di sisi server (WITA).
            </p>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="recent-logs-caption"
          className="table-wrapper"
        >
          <table className="hris-table">
            <thead>
              <tr>
                <th>Karyawan</th>
                <th>Tipe</th>
                <th>Jam Server</th>
                <th>Jarak</th>
                <th>Status</th>
                <th>Potongan</th>
                <th>Bukti</th>
              </tr>
            </thead>
            <tbody>
              {data.recent_logs.map((log) => (
                <tr key={log.id}>
                  <th>
                    <div>{log.employee_name}</div>
                    <div
                      className="text-xs font-normal"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {log.nip}
                    </div>
                  </th>
                  <td data-label="Tipe">
                    <StatusBadge
                      label={`CLOCK ${log.clock_type}`}
                      tone={log.clock_type === 'IN' ? 'sky' : 'neutral'}
                    />
                  </td>
                  <td data-label="Jam Server" className="tabular-nums-display">
                    {formatWitaClock(log.server_captured_at)}
                  </td>
                  <td data-label="Jarak" className="tabular-nums-display">
                    <span
                      style={{
                        color: log.is_within_radius
                          ? 'var(--status-emerald-fg)'
                          : 'var(--status-rose-fg)',
                      }}
                    >
                      {log.distance_from_office_m.toFixed(1)} m
                    </span>
                  </td>
                  <td data-label="Status">
                    <StatusBadge label={log.attendance_status} />
                  </td>
                  <td data-label="Potongan" className="tabular-nums-display">
                    {formatRupiah(log.deduction_amount)}
                  </td>
                  <td data-label="Bukti">
                    <button
                      type="button"
                      onClick={() => onSelectPhoto(log)}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Foto Split
                    </button>
                  </td>
                </tr>
              ))}
              {data.recent_logs.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-xs">
                    Belum ada log absensi hari ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
