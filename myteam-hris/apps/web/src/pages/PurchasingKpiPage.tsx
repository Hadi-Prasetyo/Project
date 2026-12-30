import { Award, Plus, Receipt } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { api } from '../api';
import { SkeletonTable } from '../components/SkeletonCards';
import { StatusBadge } from '../components/StatusBadge';
import type { Employee, KpiRow, PurchasingRow, UserRole } from '../types';
import { formatRupiah, formatShortDate } from '../utils/format';

interface PurchasingKpiPageProps {
  role: UserRole;
}

export function PurchasingKpiPage({ role }: PurchasingKpiPageProps) {
  const [invoices, setInvoices] = useState<PurchasingRow[]>([]);
  const [kpis, setKpis] = useState<KpiRow[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);

  const [vendorName, setVendorName] = useState('');
  const [amount, setAmount] = useState('');

  const [kpiEmpId, setKpiEmpId] = useState('');
  const [discipline, setDiscipline] = useState('90');
  const [execution, setExecution] = useState('88');
  const [teamwork, setTeamwork] = useState('90');
  const [kpiNotes, setKpiNotes] = useState('');

  const canManagePurchasing =
    role === 'owner' || role === 'admin' || role === 'purchasing';
  const canMarkPaid = role === 'owner' || role === 'admin';
  const canEditKpi = role === 'owner' || role === 'admin';

  const loadAll = async () => {
    setLoading(true);
    try {
      const [kpiRes, purchRes] = await Promise.all([
        api.getKpi(),
        canManagePurchasing ? api.getPurchasing() : Promise.resolve({ invoices: [] }),
      ]);
      setKpis(kpiRes.kpis);
      setEmployees(kpiRes.employees);
      if (!kpiEmpId && kpiRes.employees[0]) setKpiEmpId(kpiRes.employees[0].id);
      setInvoices(purchRes.invoices);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreateInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (!vendorName || !amount) return;
    await api.createInvoice({ vendor_name: vendorName, amount: Number(amount) });
    setVendorName('');
    setAmount('');
    void loadAll();
  };

  const handleSaveKpi = async (e: FormEvent) => {
    e.preventDefault();
    if (!kpiEmpId) return;
    await api.saveKpi({
      employee_id: kpiEmpId,
      period_month: new Date().toISOString().slice(0, 7),
      discipline_score: Number(discipline),
      execution_score: Number(execution),
      teamwork_score: Number(teamwork),
      notes: kpiNotes,
    });
    setKpiNotes('');
    void loadAll();
  };

  if (loading) return <SkeletonTable />;

  return (
    <div className="space-y-6">
      {canManagePurchasing && (
        <section className="surface-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4" aria-hidden="true" />
            <h2 id="purchasing-table-caption" className="font-display text-base font-bold">
              Nota Purchasing & Pembayaran Vendor
            </h2>
          </div>

          <form
            onSubmit={handleCreateInvoice}
            className="flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              required
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              placeholder="Nama Vendor / Supplier"
              className="flex-1 rounded-xl border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            />
            <input
              type="number"
              required
              min={0}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Nominal (IDR)"
              className="sm:w-48 rounded-xl border px-3 py-2 text-sm tabular-nums-display"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Catat Nota
            </button>
          </form>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="purchasing-table-caption"
            className="table-wrapper"
          >
            <table className="hris-table">
              <thead>
                <tr>
                  <th>Vendor</th>
                  <th>Nominal</th>
                  <th>Dicatat Oleh</th>
                  <th>Tanggal</th>
                  <th>Status</th>
                  {canMarkPaid && <th>Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <th>{inv.vendor_name}</th>
                    <td data-label="Nominal" className="tabular-nums-display font-semibold">
                      {formatRupiah(inv.amount)}
                    </td>
                    <td data-label="Dicatat Oleh">{inv.created_by_name}</td>
                    <td data-label="Tanggal">{formatShortDate(inv.created_at)}</td>
                    <td data-label="Status">
                      <StatusBadge label={inv.status} />
                    </td>
                    {canMarkPaid && (
                      <td data-label="Aksi">
                        {inv.status === 'PENDING' ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.updateInvoiceStatus(inv.id, 'PAID');
                              void loadAll();
                            }}
                            className="rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--status-emerald-bg)',
                              color: 'var(--status-emerald-fg)',
                            }}
                          >
                            Tandai Paid
                          </button>
                        ) : (
                          <span
                            className="text-xs"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            Lunas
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
      )}

      {/* KPI Manual */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4" aria-hidden="true" />
          <h2 id="kpi-table-caption" className="font-display text-base font-bold">
            Penilaian KPI Manual Bulanan
          </h2>
        </div>

        {canEditKpi && (
          <form onSubmit={handleSaveKpi} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="space-y-1 text-xs font-semibold">
                <span style={{ color: 'var(--text-secondary)' }}>Karyawan</span>
                <select
                  value={kpiEmpId}
                  onChange={(e) => setKpiEmpId(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.full_name} ({e.nip})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs font-semibold">
                <span style={{ color: 'var(--text-secondary)' }}>
                  Disiplin (0–100)
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={discipline}
                  onChange={(e) => setDiscipline(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-sm tabular-nums-display"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                />
              </label>

              <label className="space-y-1 text-xs font-semibold">
                <span style={{ color: 'var(--text-secondary)' }}>
                  Eksekusi (0–100)
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={execution}
                  onChange={(e) => setExecution(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-sm tabular-nums-display"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                />
              </label>

              <label className="space-y-1 text-xs font-semibold">
                <span style={{ color: 'var(--text-secondary)' }}>
                  Kerja Tim (0–100)
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={teamwork}
                  onChange={(e) => setTeamwork(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-sm tabular-nums-display"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                />
              </label>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={kpiNotes}
                onChange={(e) => setKpiNotes(e.target.value)}
                placeholder="Catatan evaluasi kinerja bulanan..."
                className="flex-1 rounded-xl border px-3 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              />
              <button
                type="submit"
                className="rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-fg)',
                }}
              >
                Simpan Skor KPI
              </button>
            </div>
          </form>
        )}

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="kpi-table-caption"
          className="table-wrapper"
        >
          <table className="hris-table">
            <thead>
              <tr>
                <th>Karyawan</th>
                <th>Periode</th>
                <th>Disiplin</th>
                <th>Eksekusi</th>
                <th>Kerja Tim</th>
                <th>Skor Total</th>
                <th>Catatan</th>
              </tr>
            </thead>
            <tbody>
              {kpis.map((k) => (
                <tr key={k.id}>
                  <th>
                    <div>{k.employee_name}</div>
                    <div
                      className="text-xs font-normal"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {k.nip}
                    </div>
                  </th>
                  <td data-label="Periode" className="tabular-nums-display">
                    {k.period_month}
                  </td>
                  <td data-label="Disiplin" className="tabular-nums-display">
                    {k.discipline_score}
                  </td>
                  <td data-label="Eksekusi" className="tabular-nums-display">
                    {k.execution_score}
                  </td>
                  <td data-label="Kerja Tim" className="tabular-nums-display">
                    {k.teamwork_score}
                  </td>
                  <td data-label="Skor Total">
                    <StatusBadge
                      label={`${k.total_score.toFixed(1)}`}
                      tone={
                        k.total_score >= 85
                          ? 'emerald'
                          : k.total_score >= 70
                            ? 'amber'
                            : 'rose'
                      }
                    />
                  </td>
                  <td data-label="Catatan" className="text-xs">
                    {k.notes || '-'}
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
