import React from 'react';

export function HeaderHUD({
  config,
  isDrawerOpen,
  onToggleDrawer,
  toggleDispatcherRef,
  isMotionPaused,
  onToggleMotion,
  isNightMode,
  onToggleLighting,
  onOpenReseller,
  sessionMetrics,
  geminiStatus
}) {
  const brandParts = config.brandName.trim().split(/\s+/).filter(Boolean);
  const monogram =
    brandParts
      .map((w) => w[0] || '')
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'AH';
  const leadWords = brandParts.length > 1 ? `${brandParts.slice(0, -1).join(' ')} ` : '';
  const accentWord = brandParts.length > 0 ? brandParts[brandParts.length - 1] : 'AGENT HUB';

  return (
    <header className="fixed top-4 left-4 right-4 flex flex-wrap justify-between items-start gap-3 pointer-events-none z-20">
      <div className="flex flex-col items-start gap-2 pointer-events-auto">
        <div className="glass-panel rounded-2xl px-4 py-3 flex items-center gap-3">
          {/* Sky-to-indigo monogram preserved from original source brief (R-37 user override on R-01). */}
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-white font-display font-bold text-sm shadow-md shrink-0">
            <span id="hud-brand-monogram">{monogram}</span>
          </div>
          <div>
            <h1
              id="hud-brand-title"
              className="text-sm sm:text-base font-extrabold tracking-tight leading-tight text-slate-900 dark:text-slate-100"
            >
              {leadWords}
              <span className="text-sky-600 dark:text-sky-400">{accentWord}</span> 3D
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium flex items-center gap-1.5 mt-0.5">
              <span
                className="w-2 h-2 rounded-full bg-emerald-500 inline-block shrink-0"
                aria-hidden="true"
              />
              <span id="hud-agency-name">{config.agencyName}</span>
              <span aria-hidden="true">·</span>
              <span id="scene-ready-label">{isMotionPaused ? 'Dijeda' : 'Online'}</span>
            </p>
          </div>
        </div>

        <button
          ref={toggleDispatcherRef}
          id="toggle-dispatcher"
          type="button"
          aria-expanded={isDrawerOpen}
          aria-controls="dispatcher-drawer"
          onClick={onToggleDrawer}
          className="glass-panel hud-btn rounded-xl px-3.5 text-xs font-bold text-slate-900 dark:text-slate-100 hover:ring-2 hover:ring-sky-500/50 flex items-center gap-2"
        >
          <svg
            className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="14" height="14" rx="2.5" />
            <path d="M6.5 7.5h7M6.5 10.5h7M6.5 13.5h4.5" />
          </svg>
          <span>Task Dispatcher &amp; Guardrail</span>
        </button>
      </div>

      <div className="flex flex-col items-end gap-2.5 pointer-events-auto">
        <div className="flex items-center gap-2">
          <button
            id="toggle-motion"
            type="button"
            aria-pressed={isMotionPaused}
            aria-label={isMotionPaused ? 'Putar animasi 3D' : 'Jeda animasi 3D'}
            title="Jeda atau putar animasi 3D"
            onClick={onToggleMotion}
            className="glass-panel hud-btn rounded-full px-3.5 text-xs font-semibold text-slate-900 dark:text-slate-100 hover:ring-2 hover:ring-sky-400/50 flex items-center gap-1.5"
          >
            {isMotionPaused ? (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d="M6 4.5l10 5.5-10 5.5V4.5z" />
              </svg>
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <rect x="5" y="4" width="3.5" height="12" rx="1" />
                <rect x="11.5" y="4" width="3.5" height="12" rx="1" />
              </svg>
            )}
            <span id="motion-label" className="hidden md:inline">
              {isMotionPaused ? 'Putar 3D' : 'Jeda 3D'}
            </span>
          </button>

          <button
            id="open-reseller-modal"
            type="button"
            aria-label="Buka pengaturan Mode Reseller"
            onClick={onOpenReseller}
            className="glass-panel hud-btn rounded-full px-3.5 text-xs font-semibold text-slate-900 dark:text-slate-100 hover:ring-2 hover:ring-indigo-400/50 flex items-center gap-1.5"
          >
            <svg
              className="w-4 h-4 shrink-0"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <circle cx="10" cy="10" r="2.7" />
              <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4" />
            </svg>
            <span className="hidden sm:inline">Mode Reseller</span>
          </button>

          <button
            id="toggle-lighting"
            type="button"
            aria-pressed={isNightMode}
            onClick={onToggleLighting}
            className="glass-panel hud-btn rounded-full px-4 text-xs font-semibold text-slate-900 dark:text-slate-100 hover:ring-2 hover:ring-sky-400/50 flex items-center gap-2"
          >
            {isNightMode ? (
              <svg
                className="w-4 h-4 text-sky-400 shrink-0"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M15.5 12.2A6 6 0 0 1 7.8 4.5a6.2 6.2 0 1 0 7.7 7.7z" />
              </svg>
            ) : (
              <svg
                className="w-4 h-4 text-amber-600 shrink-0"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <circle cx="10" cy="10" r="3.5" />
                <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4" />
              </svg>
            )}
            <span id="lighting-label">{isNightMode ? 'Malam Neon' : 'Siang Cerah'}</span>
          </button>
        </div>

        <div
          className="glass-panel rounded-2xl px-3.5 py-2.5 hidden sm:block w-60"
          aria-label="Ringkasan validasi brief sesi ini"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-2">
            <span>Aktivitas Sesi</span>
            <span
              id="gemini-status-pill"
              title={geminiStatus.reason || ''}
              className={
                geminiStatus.apiReady
                  ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                  : 'text-sky-700 dark:text-sky-300 font-semibold'
              }
            >
              {geminiStatus.apiReady ? `Gemini (${geminiStatus.model})` : '4 Agen Aktif'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-slate-500/10 py-1.5 px-1">
              <div className="text-[11px] text-slate-600 dark:text-slate-300">Diuji</div>
              <div id="session-tested" className="text-sm font-extrabold text-sky-700 dark:text-sky-400">
                {sessionMetrics.tested}
              </div>
            </div>
            <div className="rounded-lg bg-emerald-500/10 py-1.5 px-1">
              <div className="text-[11px] text-emerald-800 dark:text-emerald-300">Lolos</div>
              <div id="session-passed" className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                {sessionMetrics.passed}
              </div>
            </div>
            <div className="rounded-lg bg-rose-500/10 py-1.5 px-1">
              <div className="text-[11px] text-rose-800 dark:text-rose-300">Diblokir</div>
              <div id="session-blocked" className="text-sm font-extrabold text-rose-700 dark:text-rose-400">
                {sessionMetrics.blocked}
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
