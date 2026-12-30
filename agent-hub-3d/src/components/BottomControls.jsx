import React from 'react';

const CAMERA_ITEMS = [
  { key: 'default', label: 'Utama (Luas Pas)' },
  { key: 'agent', label: '1. Clary' },
  { key: 'tech', label: '2. DEV-CORE' },
  { key: 'creative', label: '3. Clarytha' },
  { key: 'admin', label: '4. Clare' },
  { key: 'meeting', label: 'Ruang Rapat' },
  { key: 'lounge', label: 'Lounge' }
];

const ACTION_ITEMS = [
  { key: 'wave', label: 'Sapa' },
  { key: 'typing', label: 'Mengetik' },
  { key: 'idle', label: 'Bekerja Normal' }
];

export function BottomControls({ activeCam, onSelectCam, activeAction, onSelectAction }) {
  const activeCamCls = 'bg-sky-700 dark:bg-sky-400 text-white dark:text-slate-950 font-bold shadow-sm';
  const activeActCls = 'bg-indigo-600 dark:bg-indigo-400 text-white dark:text-slate-950 font-bold shadow-sm';
  const idleCls =
    'text-slate-800 dark:text-slate-100 hover:bg-slate-500/10 font-semibold';

  return (
    <>
      <nav
        id="hud-bottom-dock"
        aria-label="Kontrol kamera dan animasi agen"
        className="fixed bottom-4 left-4 right-4 flex flex-col lg:flex-row justify-center items-center gap-3 pointer-events-none z-20"
      >
        <div
          className="glass-panel rounded-2xl p-1.5 pointer-events-auto flex items-center gap-1 overflow-x-auto max-w-full no-scrollbar"
          role="group"
          aria-label="Preset sudut kamera"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 px-2 hidden sm:inline shrink-0">
            Kamera
          </span>
          {CAMERA_ITEMS.map((item) => {
            const isSelected = activeCam === item.key;
            return (
              <button
                key={item.key}
                type="button"
                data-cam={item.key}
                aria-pressed={isSelected}
                onClick={() => onSelectCam(item.key)}
                className={`cam-btn hud-btn px-3 rounded-xl text-xs whitespace-nowrap ${
                  isSelected ? activeCamCls : idleCls
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div
          className="glass-panel rounded-2xl p-1.5 pointer-events-auto flex items-center gap-1 overflow-x-auto max-w-full no-scrollbar"
          role="group"
          aria-label="Mode animasi agen"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 px-2 hidden sm:inline shrink-0">
            Aksi
          </span>
          {ACTION_ITEMS.map((item) => {
            const isSelected = activeAction === item.key;
            return (
              <button
                key={item.key}
                type="button"
                data-action={item.key}
                aria-pressed={isSelected}
                onClick={() => onSelectAction(item.key)}
                className={`action-btn hud-btn px-3 rounded-xl text-xs whitespace-nowrap ${
                  isSelected ? activeActCls : idleCls
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="fixed bottom-4 left-4 hidden 2xl:block pointer-events-none z-10">
        <div className="glass-panel rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-slate-300">
          Seret: Putar · Scroll: Zoom · Klik Kanan: Geser
        </div>
      </div>
    </>
  );
}
