import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_HUB_CONFIG, formatPrice, getAgentMap } from './config/hubConfig.js';
import { OfficeSceneController } from './scene/OfficeScene.js';
import { HeaderHUD } from './components/HeaderHUD.jsx';
import { TaskDispatcher } from './components/TaskDispatcher.jsx';
import { ResellerModal } from './components/ResellerModal.jsx';
import { BottomControls } from './components/BottomControls.jsx';
import {
  evaluateGuardrail,
  buildLocalSkillPlan,
  executeAgentViaGemini,
  checkGeminiBackendHealth
} from './utils/guardrailEngine.js';

export default function App() {
  const [config, setConfig] = useState(DEFAULT_HUB_CONFIG);
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneError, setSceneError] = useState('');

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isResellerOpen, setIsResellerOpen] = useState(false);
  const [isNightMode, setIsNightMode] = useState(false);
  const [isMotionPaused, setIsMotionPaused] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const [activeCam, setActiveCam] = useState('default');
  const [activeAction, setActiveAction] = useState('wave');
  const [activeAgentId, setActiveAgentId] = useState('lead');
  const [selectedTarget, setSelectedTarget] = useState('auto');
  const [selectedTier, setSelectedTier] = useState('template');
  const [briefText, setBriefText] = useState('');

  const [isRunning, setIsRunning] = useState(false);
  const [taskResult, setTaskResult] = useState(null);
  const [lastValidOrder, setLastValidOrder] = useState(null);
  const [sessionMetrics, setSessionMetrics] = useState({ tested: 0, passed: 0, blocked: 0 });
  const [sessionApiKey, setSessionApiKey] = useState(() => {
    try {
      return window.sessionStorage.getItem('agent_hub_gemini_key') || '';
    } catch {
      return '';
    }
  });
  const [geminiStatus, setGeminiStatus] = useState({
    online: false,
    hasApiKey: false,
    apiReady: false,
    reason: '',
    model: null
  });

  const canvasRef = useRef(null);
  const sceneCtrlRef = useRef(null);
  const toggleDispatcherRef = useRef(null);

  const agentMap = useMemo(() => getAgentMap(config.agents), [config.agents]);
  const activeAgent = agentMap[activeAgentId] || config.agents[0];

  useEffect(() => {
    checkGeminiBackendHealth(sessionApiKey).then(setGeminiStatus);
  }, []);

  async function handleVerifyApiKey(nextKey) {
    setSessionApiKey(nextKey);
    try {
      if (nextKey) window.sessionStorage.setItem('agent_hub_gemini_key', nextKey);
      else window.sessionStorage.removeItem('agent_hub_gemini_key');
    } catch {}
    const status = await checkGeminiBackendHealth(nextKey);
    setGeminiStatus(status);
    return status;
  }

  useEffect(() => {
    const container = canvasRef.current;
    if (!container) return;

    try {
      const ctrl = new OfficeSceneController(container, {
        agents: config.agents,
        brandName: config.brandName,
        initialMotionPaused: isMotionPaused,
        onAgentSelect: (agentId) => {
          const picked = getAgentMap(DEFAULT_HUB_CONFIG.agents)[agentId];
          if (!picked) return;
          setActiveAgentId(agentId);
          setSelectedTarget(agentId);
          setActiveCam(picked.camKey);
          setIsDrawerOpen(true);
          ctrl.setCameraPreset(picked.camKey);
        }
      });
      sceneCtrlRef.current = ctrl;
      setSceneReady(true);
      return () => {
        ctrl.dispose();
        sceneCtrlRef.current = null;
      };
    } catch (err) {
      console.error('Gagal menginisialisasi AGENT HUB 3D:', err);
      setSceneError('WebGL tidak tersedia di browser ini atau terjadi kesalahan saat memuat ruang 3D.');
      return undefined;
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isNightMode);
    const metaScheme = document.querySelector('meta[name="color-scheme"]');
    if (metaScheme) metaScheme.content = isNightMode ? 'dark' : 'light';
    sceneCtrlRef.current?.setNightMode(isNightMode);
  }, [isNightMode]);

  useEffect(() => {
    sceneCtrlRef.current?.setMotionPaused(isMotionPaused);
  }, [isMotionPaused]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isDrawerOpen && !isResellerOpen) {
        setIsDrawerOpen(false);
        toggleDispatcherRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isDrawerOpen, isResellerOpen]);

  function handleSelectCam(camKey) {
    setActiveCam(camKey);
    sceneCtrlRef.current?.setCameraPreset(camKey);
  }

  function handleSelectAction(actionKey) {
    setActiveAction(actionKey);
    if (isMotionPaused) setIsMotionPaused(false);
    sceneCtrlRef.current?.setAction(actionKey);
  }

  function handleSelectQuickAgent(agentId) {
    const profile = agentMap[agentId];
    if (!profile) return;
    setActiveAgentId(agentId);
    setSelectedTarget(agentId);
    setActiveCam(profile.camKey);
    setIsDrawerOpen(true);
    sceneCtrlRef.current?.setCameraPreset(profile.camKey);
  }

  function handleSelectTarget(targetValue) {
    setSelectedTarget(targetValue);
    setActiveAgentId(targetValue === 'auto' ? 'lead' : targetValue);
  }

  function handleSelectTier(tier) {
    setSelectedTier(tier);
    setLastValidOrder((prev) => {
      if (!prev) return null;
      const p = agentMap[prev.agentId];
      if (!p) return prev;
      return {
        ...prev,
        tier,
        price: tier === 'template' ? p.pricing.templatePrice : p.pricing.customPrice
      };
    });
  }

  function handleApplyResellerConfig(partial) {
    setConfig((prev) => ({ ...prev, ...partial }));
    if (partial.brandName) {
      sceneCtrlRef.current?.updateBrandNeon(partial.brandName);
    }
  }

  async function runTaskForTarget(targetValue, rawText) {
    const text = rawText.trim();
    if (!text) {
      setLastValidOrder(null);
      setTaskResult({
        status: 'warning',
        title: 'Brief Masih Kosong',
        time: '',
        message: 'Masukkan deskripsi kebutuhan proyek atau pilih salah satu contoh brief di atas.',
        plan: null,
        suggestedAgent: null
      });
      return;
    }

    const evaluation = evaluateGuardrail(targetValue, text, config.agents);
    const timeStr = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });

    if (!evaluation.allowed) {
      setSessionMetrics((m) => ({ ...m, tested: m.tested + 1, blocked: m.blocked + 1 }));
      sceneCtrlRef.current?.triggerAgentAlert(evaluation.agent.id, 5000);
      setLastValidOrder(null);
      setTaskResult({
        status: 'blocked',
        title: `Guardrail Diblokir (${evaluation.agent.shortName})`,
        time: timeStr,
        message: `Task ini berada di luar domain ${evaluation.agent.shortName} (${evaluation.agent.guardrails}) Disarankan dialihkan ke ${evaluation.suggestedAgent.name}.`,
        plan: null,
        suggestedAgent: evaluation.suggestedAgent
      });
      return;
    }

    const chosen = evaluation.agent;
    const price = selectedTier === 'template' ? chosen.pricing.templatePrice : chosen.pricing.customPrice;

    setActiveAgentId(chosen.id);
    if (evaluation.mode === 'auto') {
      setActiveCam(chosen.camKey);
      sceneCtrlRef.current?.setCameraPreset(chosen.camKey);
    }
    sceneCtrlRef.current?.triggerAgentActive(chosen.id, 9000);
    setIsRunning(true);
    setLastValidOrder(null);

    let plan = null;
    let executionMode = 'local';
    let modelUsed = null;
    let fallbackNote = '';

    if (geminiStatus.apiReady) {
      const apiRes = await executeAgentViaGemini({
        agentId: chosen.id,
        brief: text,
        tier: selectedTier,
        config,
        sessionApiKey
      });

      if (apiRes.ok && apiRes.data) {
        if (apiRes.data.allowed === false) {
          const suggested = agentMap[apiRes.data.suggestedAgentId] || agentMap.lead;
          setIsRunning(false);
          setSessionMetrics((m) => ({ ...m, tested: m.tested + 1, blocked: m.blocked + 1 }));
          sceneCtrlRef.current?.triggerAgentAlert(chosen.id, 5000);
          setTaskResult({
            status: 'blocked',
            title: `Guardrail Gemini Diblokir (${chosen.shortName})`,
            time: timeStr,
            message: apiRes.data.summary || `Permintaan dinilai di luar domain ${chosen.shortName}.`,
            plan: null,
            suggestedAgent: suggested.id !== chosen.id ? suggested : agentMap.lead
          });
          return;
        }

        plan = {
          title: apiRes.data.title || `Hasil Eksekusi ${chosen.shortName}`,
          summary: apiRes.data.summary || '',
          steps: Array.isArray(apiRes.data.steps) && apiRes.data.steps.length > 0
            ? apiRes.data.steps
            : buildLocalSkillPlan(chosen, text, selectedTier).steps,
          deliverables: Array.isArray(apiRes.data.deliverables) ? apiRes.data.deliverables : []
        };
        executionMode = 'gemini';
        modelUsed = apiRes.data.model || geminiStatus.model || 'gemini-helium';
      } else {
        plan = buildLocalSkillPlan(chosen, text, selectedTier);
        fallbackNote = `Catatan: menggunakan Skill Runner lokal (${apiRes.error || 'Gemini API sementara tidak merespons'}).`;
      }
    } else {
      plan = buildLocalSkillPlan(chosen, text, selectedTier);
    }

    setIsRunning(false);
    setSessionMetrics((m) => ({ ...m, tested: m.tested + 1, passed: m.passed + 1 }));
    sceneCtrlRef.current?.triggerAgentActive(chosen.id, 6000);

    const statusTitle =
      evaluation.mode === 'auto'
        ? `Auto-Route ke ${chosen.shortName}`
        : `Diterima oleh ${chosen.shortName}`;

    setTaskResult({
      status: 'passed',
      title: statusTitle,
      time: timeStr,
      message: `Guardrail memvalidasi brief pada domain ${chosen.badge}. Estimasi biaya ${formatPrice(price, config.currency)} (${chosen.pricing.deliveryEstimate}).`,
      plan,
      executionMode,
      model: modelUsed,
      fallbackNote,
      suggestedAgent: null
    });

    setLastValidOrder({
      agentId: chosen.id,
      agentName: chosen.name,
      role: chosen.role,
      tier: selectedTier,
      price,
      delivery: chosen.pricing.deliveryEstimate,
      brief: text,
      aiSummary: plan.summary,
      planSteps: plan.steps,
      executionMode
    });
  }

  function handleReroute(suggestedId) {
    const suggested = agentMap[suggestedId];
    if (!suggested) return;
    setSelectedTarget(suggested.id);
    setActiveAgentId(suggested.id);
    setActiveCam(suggested.camKey);
    sceneCtrlRef.current?.setCameraPreset(suggested.camKey);
    runTaskForTarget(suggested.id, briefText);
  }

  return (
    <>
      <main
        ref={canvasRef}
        id="canvas-container"
        role="region"
        aria-label="Ruang kantor virtual 3D AGENT HUB dengan empat karakter agen"
      />

      {(!sceneReady || sceneError) && (
        <div
          id="loading-screen"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 px-6 text-center"
        >
          {!sceneError && (
            <div
              className="w-12 h-12 border-4 border-slate-200 border-t-sky-700 rounded-full animate-spin mb-4"
              aria-hidden="true"
            />
          )}
          <p className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            AGENT <span className="text-sky-700 dark:text-sky-400">HUB</span> 3D
          </p>
          <p
            className={`text-sm mt-1.5 max-w-md ${
              sceneError ? 'text-rose-700 dark:text-rose-300 font-semibold' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {sceneError || 'Memuat ruang kantor 3D, tekstur monitor, dan empat karakter agen...'}
          </p>
          {sceneError && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 hud-btn px-4 rounded-xl text-sm font-semibold bg-sky-700 hover:bg-sky-800 text-white"
            >
              Muat Ulang Halaman
            </button>
          )}
        </div>
      )}

      <HeaderHUD
        config={config}
        isDrawerOpen={isDrawerOpen}
        onToggleDrawer={() => setIsDrawerOpen((o) => !o)}
        toggleDispatcherRef={toggleDispatcherRef}
        isMotionPaused={isMotionPaused}
        onToggleMotion={() => setIsMotionPaused((p) => !p)}
        isNightMode={isNightMode}
        onToggleLighting={() => setIsNightMode((n) => !n)}
        onOpenReseller={() => setIsResellerOpen(true)}
        sessionMetrics={sessionMetrics}
        geminiStatus={geminiStatus}
      />

      <TaskDispatcher
        config={config}
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false);
          toggleDispatcherRef.current?.focus();
        }}
        activeAgent={activeAgent}
        selectedTarget={selectedTarget}
        onSelectTarget={handleSelectTarget}
        onSelectQuickAgent={handleSelectQuickAgent}
        selectedTier={selectedTier}
        onSelectTier={handleSelectTier}
        briefText={briefText}
        onChangeBrief={setBriefText}
        isRunning={isRunning}
        taskResult={taskResult}
        lastValidOrder={lastValidOrder}
        onRunTask={() => runTaskForTarget(selectedTarget, briefText)}
        onReroute={handleReroute}
        geminiStatus={geminiStatus}
      />

      <ResellerModal
        isOpen={isResellerOpen}
        config={config}
        sessionApiKey={sessionApiKey}
        geminiStatus={geminiStatus}
        onClose={() => setIsResellerOpen(false)}
        onApplyConfig={handleApplyResellerConfig}
        onVerifyApiKey={handleVerifyApiKey}
      />

      <BottomControls
        activeCam={activeCam}
        onSelectCam={handleSelectCam}
        activeAction={activeAction}
        onSelectAction={handleSelectAction}
      />
    </>
  );
}
