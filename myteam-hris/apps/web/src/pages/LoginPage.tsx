import { Lock, ShieldCheck, User } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { api, setAuthToken } from '../api';
import { ThemeToggle } from '../components/ThemeToggle';
import type { AuthUser } from '../types';

interface LoginPageProps {
  onSuccess: (user: AuthUser, token: string) => void;
}

const DEMO_ACCOUNTS = [
  { label: 'Owner', nip: 'OWN-001', pass: 'owner123', desc: 'Akses penuh & Approve Payroll' },
  { label: 'Admin HR', nip: 'ADM-001', pass: 'admin123', desc: 'Absensi, Override WA & Draft Payroll' },
  { label: 'Purchasing', nip: 'PRC-001', pass: 'purchasing123', desc: 'Nota Purchasing & Vendor' },
  { label: 'Employee', nip: 'EMP-001', pass: 'employee123', desc: 'Riwayat & Slip Gaji Pribadi' },
];

export function LoginPage({ onSuccess }: LoginPageProps) {
  const [nip, setNip] = useState('OWN-001');
  const [password, setPassword] = useState('owner123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(nip, password);
      setAuthToken(res.access_token);
      onSuccess(res.user, res.access_token);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal terhubung ke server API HRIS.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-6">
      <header className="flex items-center justify-between max-w-5xl w-full mx-auto">
        <div className="flex items-center gap-2.5">
          <div
            className="h-9 w-9 rounded-xl flex items-center justify-center font-display font-bold text-sm"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-primary-fg)',
            }}
          >
            MT
          </div>
          <div>
            <div className="font-display font-bold text-base leading-tight">
              MyTeam HRIS
            </div>
            <div
              className="text-xs"
              style={{ color: 'var(--text-secondary)' }}
            >
              Workforce, Anti-Fraud Cam & Payroll
            </div>
          </div>
        </div>
        <ThemeToggle />
      </header>

      <main className="w-full max-w-md mx-auto my-8">
        <div className="surface-card p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <div
              className="inline-flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: 'var(--status-emerald-fg)' }}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Role-Based Access Control (RBAC)
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight">
              Masuk ke Dashboard HRIS
            </h1>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Gunakan NIP dan kata sandi perusahaan Anda untuk mengakses data
              sesuai peran.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border px-3.5 py-2.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--status-rose-bg)',
                borderColor: 'var(--status-rose)',
                color: 'var(--status-rose-fg)',
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-nip"
                className="block text-xs font-semibold"
                style={{ color: 'var(--text-secondary)' }}
              >
                NIP Karyawan
              </label>
              <div className="relative">
                <User
                  className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                  aria-hidden="true"
                />
                <input
                  id="login-nip"
                  type="text"
                  required
                  value={nip}
                  onChange={(e) => setNip(e.target.value)}
                  placeholder="Contoh: OWN-001"
                  className="w-full rounded-xl border py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold"
                style={{ color: 'var(--text-secondary)' }}
              >
                Kata Sandi
              </label>
              <div className="relative">
                <Lock
                  className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl py-2.5 text-sm font-semibold transition-opacity disabled:opacity-60 cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              {loading ? 'Memverifikasi Sesi...' : 'Masuk Dashboard'}
            </button>
          </form>

          <div
            className="border-t pt-4 space-y-2.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div
              className="text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              Akun Demo Cepat (Seed Database):
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.nip}
                  type="button"
                  onClick={() => {
                    setNip(acc.nip);
                    setPassword(acc.pass);
                  }}
                  className="rounded-xl border p-2.5 text-left transition-colors cursor-pointer"
                  style={{
                    borderColor:
                      nip === acc.nip
                        ? 'var(--status-sky)'
                        : 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-canvas)',
                  }}
                >
                  <div className="text-xs font-bold">{acc.label}</div>
                  <div
                    className="text-[11px] font-mono"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {acc.nip}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>

      <footer
        className="text-center text-xs"
        style={{ color: 'var(--text-muted)' }}
      >
        MyTeam HRIS v1.0 • Server-Authoritative WITA Attendance & Payroll Engine
      </footer>
    </div>
  );
}
