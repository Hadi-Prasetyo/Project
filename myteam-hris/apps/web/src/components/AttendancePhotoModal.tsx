import {
  Clock,
  Fingerprint,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { getProofImageUrl } from '../api';
import type { AttendanceLogRow } from '../types';
import { formatRupiah, formatWitaClock, shortenHash } from '../utils/format';
import { StatusBadge } from './StatusBadge';

interface AttendancePhotoModalProps {
  log: AttendanceLogRow | null;
  onClose: () => void;
}

export function AttendancePhotoModal({
  log,
  onClose,
}: AttendancePhotoModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (log && !dialog.open) {
      dialog.showModal();
    } else if (!log && dialog.open) {
      dialog.close();
    }
  }, [log]);

  // Progressive fallback for light-dismiss outside dialog bounds when closedby is unsupported
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const handleClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleClose}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      {log && (
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left pane: Watermarked live proof photo */}
          <div
            className="md:col-span-6 flex items-center justify-center p-4"
            style={{ backgroundColor: '#0B1120' }}
          >
            <img
              src={getProofImageUrl(log.photo_url)}
              alt={`Bukti foto ${log.clock_type} ${log.employee_name}`}
              className="max-h-[70vh] w-full rounded-xl object-contain"
            />
          </div>

          {/* Right pane: Authoritative server telemetry */}
          <div className="md:col-span-6 flex flex-col justify-between p-6 gap-5">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1
                    id={titleId}
                    className="font-display text-lg font-bold tracking-tight"
                  >
                    {log.employee_name}
                  </h1>
                  <p
                    className="text-xs font-medium mt-0.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {log.nip} • {log.division_name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => dialogRef.current?.close()}
                  className="rounded-lg p-1.5 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  aria-label="Tutup modal preview foto"
                  autoFocus
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <StatusBadge
                  label={`CLOCK ${log.clock_type}`}
                  tone={log.clock_type === 'IN' ? 'sky' : 'neutral'}
                />
                <StatusBadge label={log.attendance_status} />
                <StatusBadge
                  label={
                    log.is_within_radius ? 'DALAM GEOFENCE' : 'LUAR GEOFENCE'
                  }
                  tone={log.is_within_radius ? 'emerald' : 'rose'}
                />
              </div>

              <dl className="grid grid-cols-1 gap-3 text-sm">
                <div
                  className="rounded-xl border p-3"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <dt
                    className="flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    Jam Server Otoritatif (WITA)
                  </dt>
                  <dd className="tabular-nums-display mt-1 text-base font-bold">
                    {formatWitaClock(log.server_captured_at)}
                  </dd>
                </div>

                <div
                  className="rounded-xl border p-3"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <dt
                    className="flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    Lokasi & Jarak Haversine
                  </dt>
                  <dd className="mt-1 space-y-1">
                    <div className="tabular-nums-display font-semibold">
                      {log.distance_from_office_m.toFixed(1)} m dari kantor
                      (Akurasi GPS ±{log.gps_accuracy_m} m)
                    </div>
                    <div
                      className="text-xs"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {log.latitude.toFixed(6)}, {log.longitude.toFixed(6)} —{' '}
                      {log.address_text || 'Alamat tidak tersedia'}
                    </div>
                  </dd>
                </div>

                <div
                  className="rounded-xl border p-3"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <dt
                    className="flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {log.is_mock_location ? (
                      <ShieldAlert
                        className="h-3.5 w-3.5"
                        style={{ color: 'var(--status-rose)' }}
                        aria-hidden="true"
                      />
                    ) : (
                      <ShieldCheck
                        className="h-3.5 w-3.5"
                        style={{ color: 'var(--status-emerald)' }}
                        aria-hidden="true"
                      />
                    )}
                    Verifikasi Anti-Fraud & Potongan
                  </dt>
                  <dd className="mt-1 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Keterlambatan:
                      </span>
                      <div className="tabular-nums-display text-sm font-bold">
                        {log.late_minutes} menit
                      </div>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Potongan:
                      </span>
                      <div
                        className="tabular-nums-display text-sm font-bold"
                        style={{
                          color:
                            log.deduction_amount > 0
                              ? 'var(--status-rose-fg)'
                              : 'var(--status-emerald-fg)',
                        }}
                      >
                        {formatRupiah(log.deduction_amount)}
                      </div>
                    </div>
                  </dd>
                </div>

                <div
                  className="rounded-xl border p-3 text-xs"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <dt
                    className="flex items-center gap-1.5 font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <Fingerprint className="h-3.5 w-3.5" aria-hidden="true" />
                    Hash Bukti & Perangkat
                  </dt>
                  <dd className="mt-1 font-mono text-[11px] break-all">
                    Photo Hash: {log.photo_hash} • Device:{' '}
                    {shortenHash(log.device_id_hash)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
