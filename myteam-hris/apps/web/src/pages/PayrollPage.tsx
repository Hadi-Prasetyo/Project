import { CheckCircle2, FileDown, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { SkeletonTable } from '../components/SkeletonCards';
import { StatusBadge } from '../components/StatusBadge';
import type { PayrollRow, PayrollStatus, UserRole } from '../types';
import { formatRupiah } from '../utils/format';
import { downloadPayslipPdf } from '../utils/pdfSlip';

interface PayrollPageProps {
  role: UserRole;
}

export function PayrollPage({ role }: PayrollPageProps) {
  const [records, setRecords] = useState<PayrollRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isOwner = role === 'owner';

  const loadPayroll = () => {
    setLoading(true);
    api
      .getPayroll()
      .then((res) => setRecords(res.records))
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Gagal memuat payroll.')
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPayroll();
  }, []);

  const handleTransition = async (record: PayrollRow, next: PayrollStatus) => {
    setError(null);
    try {
      await api.updatePayroll(record.id, { status: next });
      loadPayroll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal mengubah status payroll.'
      );
    }
  };

  if (loading) return <SkeletonTable />;

  const totalPayout = records.reduce((acc, r) => acc + r.net_salary, 0);

  return (
    <div className="space-y-6">
      <div className="surface-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="payroll-table-caption" className="font-display text-lg font-bold">
            Payroll Bulanan & Slip Gaji PDF
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Rumus: net_salary = base_salary + bonus - potongan_terlambat -
            potongan_lain • Alur: DRAFT → APPROVED (Owner) → PAID.
          </p>
        </div>
        <div className="text-right">
          <div
            className="text-xs font-semibold"
            style={{ color: 'var(--text-secondary)' }}
          >
            Total Estimasi Payroll
          </div>
          <div className="tabular-nums-display text-xl font-bold">
            {formatRupiah(totalPayout)}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border px-4 py-2.5 text-xs font-medium"
          style={{
            backgroundColor: 'var(--status-rose-bg)',
            borderColor: 'var(--status-rose)',
            color: 'var(--status-rose-fg)',
          }}
        >
          {error}
        </div>
      )}

      <div className="surface-card p-5">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="payroll-table-caption"
          className="table-wrapper"
        >
          <table className="hris-table">
            <thead>
              <tr>
                <th>Karyawan</th>
                <th>Periode</th>
                <th>Gaji Pokok</th>
                <th>Bonus</th>
                <th>Pot. Telat</th>
                <th>Pot. Lain</th>
                <th>Gaji Bersih</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {records.map((rec) => (
                <tr key={rec.id}>
                  <th>
                    <div>{rec.employee_name}</div>
                    <div
                      className="text-xs font-normal"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {rec.nip} • {rec.division_name}
                    </div>
                  </th>
                  <td data-label="Periode" className="tabular-nums-display">
                    {rec.period_month}
                  </td>
                  <td data-label="Gaji Pokok" className="tabular-nums-display">
                    {formatRupiah(rec.base_salary)}
                  </td>
                  <td data-label="Bonus" className="tabular-nums-display">
                    {formatRupiah(rec.bonus_amount)}
                  </td>
                  <td
                    data-label="Pot. Telat"
                    className="tabular-nums-display"
                    style={{
                      color:
                        rec.total_late_deduction > 0
                          ? 'var(--status-rose-fg)'
                          : 'inherit',
                    }}
                  >
                    {formatRupiah(rec.total_late_deduction)} (
                    {rec.total_late_minutes}m)
                  </td>
                  <td data-label="Pot. Lain" className="tabular-nums-display">
                    {formatRupiah(rec.other_deductions)}
                  </td>
                  <td
                    data-label="Gaji Bersih"
                    className="tabular-nums-display font-bold"
                  >
                    {formatRupiah(rec.net_salary)}
                  </td>
                  <td data-label="Status">
                    <StatusBadge label={rec.status} />
                  </td>
                  <td data-label="Aksi">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isOwner && rec.status === 'DRAFT' && (
                        <button
                          type="button"
                          onClick={() => handleTransition(rec, 'APPROVED')}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--status-emerald-bg)',
                            color: 'var(--status-emerald-fg)',
                          }}
                        >
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          Approve
                        </button>
                      )}
                      {isOwner && rec.status === 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => handleTransition(rec, 'PAID')}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--status-sky-bg)',
                            color: 'var(--status-sky-fg)',
                          }}
                        >
                          <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                          Tandai Paid
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => downloadPayslipPdf(rec)}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                        Slip PDF
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
