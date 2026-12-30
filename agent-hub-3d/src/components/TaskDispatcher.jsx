import React, { useState, useRef } from 'react';
import { formatPrice } from '../config/hubConfig.js';
import { copyText } from '../utils/clipboard.js';
import { buildWhatsAppMessage, openWhatsAppOrder } from '../utils/whatsappCheckout.js';

const QUICK_SAMPLES = [
  {
    label: 'Intake Brief',
    text: 'Buatkan estimasi harga, waktu, dan routing brief proyek website baru'
  },
  {
    label: 'Debug React/SQL',
    text: 'Debugging RCA error React Vite dan optimasi API SQL Supabase'
  },
  {
    label: 'Script 9:16',
    text: 'Tulis script video pendek 9:16 dengan hook 3 detik dan storyboard'
  },
  {
    label: 'Audit KPI & QC',
    text: 'Audit performa konten bulanan, laporan KPI dan checklist QC handover'
  }
];

const AGENT_BUTTON_STYLES = {
  lead: 'border-sky-700/30 bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200 dark:border-sky-400/40',
  tech: 'border-cyan-700/30 bg-cyan-100 text-cyan-900 dark:bg-cyan-950 dark:text-cyan-200 dark:border-cyan-400/40',
  creative: 'border-orange-700/30 bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200 dark:border-orange-400/40',
  admin: 'border-emerald-700/30 bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-400/40'
};

export function TaskDispatcher({
  config,
  isOpen,
  onClose,
  activeAgent,
  selectedTarget,
  onSelectTarget,
  onSelectQuickAgent,
  selectedTier,
  onSelectTier,
  briefText,
  onChangeBrief,
  isRunning,
  taskResult,
  lastValidOrder,
  onRunTask,
  onReroute,
  geminiStatus
}) {
  const [activeTab, setActiveTab] = useState('runner');
  const [waCopyLabel, setWaCopyLabel] = useState('Salin Ringkasan WA');
  const [promptCopyLabel, setPromptCopyLabel] = useState('Salin System Prompt');
  const briefRef = useRef(null);
  const waTimerRef = useRef(null);
  const promptTimerRef = useRef(null);

  async function handleCopyWa() {
    if (!lastValidOrder) return;
    const ok = await copyText(buildWhatsAppMessage(lastValidOrder, config));
    clearTimeout(waTimerRef.current);
    setWaCopyLabel(ok ? 'Ringkasan WA Tersalin' : 'Gagal Menyalin');
    waTimerRef.current = setTimeout(() => setWaCopyLabel('Salin Ringkasan WA'), 2200);
  }

  async function handleCopyPrompt() {
    const ok = await copyText(activeAgent.systemPrompt);
    clearTimeout(promptTimerRef.current);
    setPromptCopyLabel(ok ? 'Prompt Tersalin' : 'Gagal Menyalin');
    promptTimerRef.current = setTimeout(() => setPromptCopyLabel('Salin System Prompt'), 2200);
  }

  const activeTabCls =
    'drawer-tab hud-btn rounded-lg text-xs font-bold bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm';
  const idleTabCls =
    'drawer-tab hud-btn rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white';

  const resultToneCls =
    taskResult?.status === 'passed'
      ? 'bg-emerald-50 dark:bg-emerald-950 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100'
      : taskResult?.status === 'blocked'
        ? 'bg-rose-50 dark:bg-rose-950 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-100'
        : 'bg-amber-50 dark:bg-amber-950 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200';

  return (
    <aside
      id="dispatcher-drawer"
      aria-label="Task Dispatcher dan Skill Inspector Agen"
      className={`fixed top-3 left-3 bottom-24 sm:top-20 sm:left-4 sm:bottom-24 w-[min(25rem,calc(100vw-1.5rem))] z-30 transition-transform duration-300 pointer-events-auto flex flex-col ${
        isOpen ? 'translate-x-0' : '-translate-x-[120%]'
      }`}
    >
      <div className="solid-surface rounded-2xl p-4 flex flex-col h-full overflow-y-auto no-scrollbar">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-700">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Task Dispatcher
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Validasi brief, jalankan agen via {geminiStatus.hasApiKey ? 'Gemini API' : 'Skill Runner'}, lalu kirim WA.
            </p>
          </div>
          <button
            id="close-dispatcher"
            type="button"
            aria-label="Tutup Task Dispatcher"
            onClick={onClose}
            className="hud-btn w-11 h-11 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0"
          >
            <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 my-3" role="group" aria-label="Pilih agen untuk fokus kamera dan inspeksi">
          {config.agents.map((agent) => {
            const isSelected = activeAgent.id === agent.id;
            return (
              <button
                key={agent.id}
                type="button"
                data-select-agent={agent.id}
                onClick={() => onSelectQuickAgent(agent.id)}
                className={`agent-quick-btn hud-btn rounded-lg px-2 text-xs font-bold border ${AGENT_BUTTON_STYLES[agent.id]} ${
                  isSelected ? 'ring-2 ring-slate-900 dark:ring-white' : ''
                }`}
              >
                {agent.shortName}
              </button>
            );
          })}
        </div>

        <section
          id="agent-profile-card"
          aria-labelledby="card-agent-name"
          className="pb-3 mb-3 border-b border-slate-200 dark:border-slate-700"
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <h3 id="card-agent-name" className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {activeAgent.name}
            </h3>
            <span
              id="card-agent-badge"
              className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200 whitespace-nowrap shrink-0"
            >
              {activeAgent.badge}
            </span>
          </div>
          <p id="card-agent-skill" className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 mb-2">
            {activeAgent.skills}
          </p>
          <p className="text-xs leading-relaxed text-rose-900 dark:text-rose-200 bg-rose-50 dark:bg-rose-950 rounded-lg p-2.5 border border-rose-200 dark:border-rose-800">
            <strong className="font-bold">Batasan Guardrail:</strong>{' '}
            <span id="card-agent-boundary">{activeAgent.guardrails}</span>
          </p>
        </section>

        <div role="tablist" aria-label="Tampilan panel agen" className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-3">
          <button
            id="tab-runner"
            type="button"
            role="tab"
            aria-selected={activeTab === 'runner'}
            aria-controls="panel-runner"
            onClick={() => setActiveTab('runner')}
            className={activeTab === 'runner' ? activeTabCls : idleTabCls}
          >
            Brief &amp; Runner
          </button>
          <button
            id="tab-skills"
            type="button"
            role="tab"
            aria-selected={activeTab === 'skills'}
            aria-controls="panel-skills"
            onClick={() => setActiveTab('skills')}
            className={activeTab === 'skills' ? activeTabCls : idleTabCls}
          >
            Skill Inspector ({activeAgent.skillsPack.length})
          </button>
        </div>

        {activeTab === 'runner' ? (
          <div id="panel-runner" role="tabpanel" aria-labelledby="tab-runner" className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Pilih Paket Layanan</span>
                <span id="card-agent-delivery" className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                  Estimasi: {activeAgent.pricing.deliveryEstimate}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-tier="template"
                  aria-pressed={selectedTier === 'template'}
                  onClick={() => onSelectTier('template')}
                  className={`tier-btn hud-btn rounded-xl p-2.5 text-left ${
                    selectedTier === 'template'
                      ? 'border-2 border-sky-700 dark:border-sky-400 bg-sky-50 dark:bg-sky-950 text-slate-900 dark:text-slate-100'
                      : 'border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:border-slate-400 dark:hover:border-slate-500'
                  }`}
                >
                  <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Template / Katalog
                  </span>
                  <span id="card-price-template" className="block text-sm font-extrabold mt-0.5 text-slate-900 dark:text-slate-100">
                    {formatPrice(activeAgent.pricing.templatePrice, config.currency)}
                  </span>
                </button>
                <button
                  type="button"
                  data-tier="custom"
                  aria-pressed={selectedTier === 'custom'}
                  onClick={() => onSelectTier('custom')}
                  className={`tier-btn hud-btn rounded-xl p-2.5 text-left ${
                    selectedTier === 'custom'
                      ? 'border-2 border-sky-700 dark:border-sky-400 bg-sky-50 dark:bg-sky-950 text-slate-900 dark:text-slate-100'
                      : 'border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:border-slate-400 dark:hover:border-slate-500'
                  }`}
                >
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Custom / Penuh
                  </span>
                  <span id="card-price-custom" className="block text-sm font-extrabold mt-0.5 text-slate-900 dark:text-slate-100">
                    {formatPrice(activeAgent.pricing.customPrice, config.currency)}
                  </span>
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="task-agent-select" className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                Target Agen
              </label>
              <select
                id="task-agent-select"
                value={selectedTarget}
                onChange={(e) => onSelectTarget(e.target.value)}
                className="w-full min-h-[44px] rounded-xl px-3 py-2 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-slate-100"
              >
                <option value="auto">Auto-Route (Deteksi Otomatis)</option>
                {config.agents.map((a, i) => (
                  <option key={a.id} value={a.id}>
                    {i + 1}. {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1.5">
                Contoh Brief Uji Cepat
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {QUICK_SAMPLES.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => {
                      onChangeBrief(sample.text);
                      briefRef.current?.focus();
                    }}
                    className="sample-brief hud-btn text-xs font-medium px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300/80 dark:border-slate-600 text-left"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="task-brief-input" className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                Deskripsi Brief
              </label>
              <textarea
                ref={briefRef}
                id="task-brief-input"
                rows={3}
                value={briefText}
                onChange={(e) => onChangeBrief(e.target.value)}
                placeholder="Tuliskan kebutuhan proyek, target waktu, atau masalah yang ingin ditangani..."
                className="w-full rounded-xl px-3 py-2.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 resize-y"
              />
            </div>

            <button
              id="run-task-btn"
              type="button"
              disabled={isRunning}
              onClick={onRunTask}
              className="w-full hud-btn rounded-xl text-xs font-bold bg-sky-700 hover:bg-sky-800 dark:bg-sky-400 dark:hover:bg-sky-300 text-white dark:text-slate-950 flex items-center justify-center gap-2"
            >
              {isRunning ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white dark:border-slate-900/30 dark:border-t-slate-950 rounded-full animate-spin" aria-hidden="true" />
                  <span>Memproses Brief dengan Agen...</span>
                </>
              ) : (
                <span>Validasi &amp; Jalankan Skill Agen</span>
              )}
            </button>

            {isRunning && (
              <div
                id="task-loading-state"
                role="status"
                className="rounded-xl p-3 text-xs border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950 text-sky-900 dark:text-sky-100"
              >
                Agen sedang memeriksa guardrail dan menyusun hasil kerja melalui{' '}
                {geminiStatus.hasApiKey ? `Gemini API (${geminiStatus.model})` : 'Skill Runner'}...
              </div>
            )}

            {!isRunning && !taskResult && (
              <div
                id="task-empty-state"
                className="rounded-xl p-3 text-xs border border-dashed border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60"
              >
                Belum ada brief yang dijalankan. Pilih contoh brief atau ketik kebutuhan Anda, lalu tekan tombol validasi untuk melihat hasil guardrail dan eksekusi skill agen.
              </div>
            )}

            {!isRunning && taskResult && (
              <div id="task-result-box" className={`rounded-xl p-3 text-xs border ${resultToneCls}`} role="status" aria-live="polite">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span id="result-status-title" className="font-bold">
                    {taskResult.title}
                  </span>
                  {taskResult.time && (
                    <span id="result-time" className="text-[11px] opacity-80 shrink-0">
                      {taskResult.time}
                    </span>
                  )}
                </div>
                <p id="result-message" className="leading-relaxed">
                  {taskResult.message}
                </p>

                {taskResult.plan && (
                  <div id="skill-runner-output" className="mt-3 pt-3 border-t border-emerald-700/20 dark:border-emerald-300/20 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span id="runner-title" className="font-bold text-xs">
                        {taskResult.plan.title}
                      </span>
                      <span
                        id="runner-mode-badge"
                        className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100 whitespace-nowrap shrink-0"
                      >
                        {taskResult.executionMode === 'gemini' ? `Gemini (${taskResult.model})` : 'Skill Lokal'}
                      </span>
                    </div>
                    {taskResult.plan.summary && (
                      <p id="runner-summary" className="text-xs leading-relaxed">
                        {taskResult.plan.summary}
                      </p>
                    )}
                    <ul id="runner-checklist" className="space-y-1.5 list-disc pl-4 text-xs leading-relaxed">
                      {taskResult.plan.steps.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ul>
                    {taskResult.plan.deliverables?.length > 0 && (
                      <p className="text-[11px] font-semibold pt-1">
                        Deliverables: {taskResult.plan.deliverables.join(', ')}
                      </p>
                    )}
                    {taskResult.fallbackNote && (
                      <p className="text-[11px] opacity-80">{taskResult.fallbackNote}</p>
                    )}
                  </div>
                )}

                {taskResult.suggestedAgent && (
                  <button
                    id="result-reroute-btn"
                    type="button"
                    onClick={() => onReroute(taskResult.suggestedAgent.id)}
                    className="mt-3 w-full hud-btn rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-800 dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950"
                  >
                    Alihkan ke {taskResult.suggestedAgent.shortName}
                  </button>
                )}

                {lastValidOrder && taskResult.status === 'passed' && (
                  <div id="wa-checkout-actions" className="mt-3 pt-3 border-t border-emerald-700/20 dark:border-emerald-300/20 space-y-2">
                    <button
                      id="wa-send-btn"
                      type="button"
                      onClick={() => openWhatsAppOrder(lastValidOrder, config)}
                      className="w-full hud-btn rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-400 dark:hover:bg-emerald-300 text-white dark:text-slate-950 flex items-center justify-center gap-2"
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <path d="M3 10l14-6-4 13-3.5-4.5L3 10z" />
                      </svg>
                      <span>Kirim Order ke WhatsApp</span>
                    </button>
                    <button
                      id="wa-copy-btn"
                      type="button"
                      onClick={handleCopyWa}
                      className="w-full hud-btn rounded-xl text-xs font-semibold bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 flex items-center justify-center gap-2"
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <rect x="7" y="7" width="9" height="10" rx="1.5" />
                        <path d="M4 13V4.5A1.5 1.5 0 0 1 5.5 3H13" />
                      </svg>
                      <span id="wa-copy-label">{waCopyLabel}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div id="panel-skills" role="tabpanel" aria-labelledby="tab-skills" className="space-y-3">
            <div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-2">
                Skill Tertanam pada Agen
              </h4>
              <ul id="inspector-skills-list" className="space-y-2">
                {activeAgent.skillsPack.map((sk) => (
                  <li
                    key={sk.id}
                    className="rounded-xl p-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{sk.title}</span>
                      <code className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                        {sk.id}
                      </code>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">{sk.focus}</p>
                    <p className="text-[11px] font-semibold text-sky-800 dark:text-sky-300 mt-1">
                      Output: {sk.deliverable}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                Aturan Antislop Aktif
              </h4>
              <ul id="inspector-antislop-list" className="space-y-1 list-disc pl-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeAgent.antislopRules.map((rule, idx) => (
                  <li key={idx}>{rule}</li>
                ))}
              </ul>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">System Prompt Agen</h4>
                <button
                  id="copy-system-prompt-btn"
                  type="button"
                  onClick={handleCopyPrompt}
                  className="hud-btn px-3 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-sky-400 dark:hover:bg-sky-300 text-white dark:text-slate-950"
                >
                  <span id="copy-prompt-label">{promptCopyLabel}</span>
                </button>
              </div>
              <pre
                id="inspector-system-prompt"
                tabIndex={0}
                className="rounded-xl p-3 text-[11px] leading-relaxed bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600 whitespace-pre-wrap break-words max-h-48 overflow-y-auto"
              >
                {activeAgent.systemPrompt}
              </pre>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
