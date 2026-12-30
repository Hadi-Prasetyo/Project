import React from 'react';

const CAMERA_ITEMS = [
  { key: 'default', label: 'Utama' },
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
  const activeCls = 'bg-sky-700 dark:bg-sky-400 text-white dark:text-slate-950 font-bold';
  const idleCls =
    'text-slate-800 dark:text-slate-100 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 font-semibold';

  return (
    <>
      <nav
        id="hud-bottom-dock"
        aria-label="Kontrol kamera dan animasi agen"
        className="fixed bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 flex justify-center pointer-events-none z-20"
      >
        <div className="glass-overlay rounded-2xl p-1.5 pointer-events-auto flex flex-col lg:flex-row items-stretch lg:items-center gap-1.5 max-w-full">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar" role="group" aria-label="Preset sudut kamera">
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 px-2 hidden sm:inline shrink-0">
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
                    isSelected ? activeCls : idleCls
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="hidden lg:block w-px h-7 bg-slate-300 dark:bg-slate-700 mx-1" aria-hidden="true" />

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar" role="group" aria-label="Mode animasi agen">
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 px-2 hidden sm:inline shrink-0">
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
                    isSelected ? activeCls : idleCls
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      <div className="fixed bottom-4 left-4 hidden 2xl:block pointer-events-none z-10">
        <div className="solid-surface rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-slate-300">
          Seret: Putar · Scroll: Zoom · Klik Kanan: Geser
        </div>
      </div>
    </>
  );
}
