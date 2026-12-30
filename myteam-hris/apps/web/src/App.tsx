import {
  CalendarClock,
  Camera,
  Database,
  LayoutDashboard,
  LogOut,
  Receipt,
  WalletCards,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, setAuthToken } from './api';
import { AttendancePhotoModal } from './components/AttendancePhotoModal';
import { StatusBadge } from './components/StatusBadge';
import { ThemeToggle } from './components/ThemeToggle';
import { AttendancePage } from './pages/AttendancePage';
import { LoginPage } from './pages/LoginPage';
import { MasterDataPage } from './pages/MasterDataPage';
import { OverviewPage } from './pages/OverviewPage';
import { PayrollPage } from './pages/PayrollPage';
import { PurchasingKpiPage } from './pages/PurchasingKpiPage';
import { SchedulesPage } from './pages/SchedulesPage';
import type { AttendanceLogRow, AuthUser, UserRole } from './types';

type TabKey =
  | 'overview'
  | 'attendance'
  | 'schedules'
  | 'master'
  | 'payroll'
  | 'purchasing';

interface NavItem {
  key: TabKey;
  label: string;
  icon: typeof LayoutDashboard;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    key: 'overview',
    label: 'Overview',
    icon: LayoutDashboard,
    roles: ['owner', 'admin', 'purchasing', 'employee'],
  },
  {
    key: 'attendance',
    label: 'Absensi & Foto',
    icon: Camera,
    roles: ['owner', 'admin', 'employee'],
  },
  {
    key: 'schedules',
    label: 'Shift & Override WA',
    icon: CalendarClock,
    roles: ['owner', 'admin', 'employee'],
  },
  {
    key: 'master',
    label: 'Master & Geofence',
    icon: Database,
    roles: ['owner', 'admin'],
  },
  {
    key: 'payroll',
    label: 'Payroll & Slip PDF',
    icon: WalletCards,
    roles: ['owner', 'admin', 'employee'],
  },
  {
    key: 'purchasing',
    label: 'Purchasing & KPI',
    icon: Receipt,
    roles: ['owner', 'admin', 'purchasing'],
  },
];

export function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [selectedLog, setSelectedLog] = useState<AttendanceLogRow | null>(null);
  const [serverClock, setServerClock] = useState<string>('--:--:-- WITA');

  useEffect(() => {
    if (!user) return;
    const syncClock = () => {
      api
        .getServerTime()
        .then((res) => setServerClock(`${res.wita_time} WITA`))
        .catch(() => {
          // Keep last known server clock
        });
    };
    syncClock();
    const timer = window.setInterval(syncClock, 30000);
    return () => window.clearInterval(timer);
  }, [user]);

  if (!user) {
    return (
      <LoginPage
        onSuccess={(loggedInUser, token) => {
          setAuthToken(token);
          setUser(loggedInUser);
          setActiveTab(
            loggedInUser.role === 'purchasing' ? 'purchasing' : 'overview'
          );
        }}
      />
    );
  }

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  return (
    <div className="min-h-screen flex flex-col">
      <header
        className="sticky top-0 z-20 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-9 w-9 shrink-0 rounded-xl flex items-center justify-center font-display font-bold text-sm"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              MT
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm sm:text-base truncate">
                MyTeam HRIS
              </div>
              <div
                className="text-xs truncate"
                style={{ color: 'var(--text-secondary)' }}
              >
                {user.company_name}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div
              className="hidden md:flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs tabular-nums-display font-semibold"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
              }}
              title="Jam Server Otoritatif WITA"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: 'var(--status-emerald)' }}
                aria-hidden="true"
              />
              {serverClock}
            </div>

            <ThemeToggle />

            <div className="hidden sm:flex items-center gap-2 pl-2 border-l" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="text-right leading-tight">
                <div className="text-xs font-bold">{user.full_name}</div>
                <StatusBadge label={user.role.toUpperCase()} tone="sky" />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setAuthToken(null);
                setUser(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
              }}
              aria-label="Keluar dari akun"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>

        {/* Navigation Bar */}
        <nav
          aria-label="Navigasi Utama HRIS"
          className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto pb-2.5"
        >
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveTab(item.key)}
                className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                style={{
                  backgroundColor: active
                    ? 'var(--accent-primary)'
                    : 'transparent',
                  color: active
                    ? 'var(--accent-primary-fg)'
                    : 'var(--text-secondary)',
                }}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'overview' && (
          <OverviewPage onSelectPhoto={(log) => setSelectedLog(log)} />
        )}
        {activeTab === 'attendance' && (
          <AttendancePage onSelectPhoto={(log) => setSelectedLog(log)} />
        )}
        {activeTab === 'schedules' && <SchedulesPage role={user.role} />}
        {activeTab === 'master' && <MasterDataPage role={user.role} />}
        {activeTab === 'payroll' && <PayrollPage role={user.role} />}
        {activeTab === 'purchasing' && <PurchasingKpiPage role={user.role} />}
      </main>

      <AttendancePhotoModal
        log={selectedLog}
        onClose={() => setSelectedLog(null)}
      />
    </div>
  );
}

export default App;
