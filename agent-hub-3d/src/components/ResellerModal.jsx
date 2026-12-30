import React, { useEffect, useRef, useState } from 'react';
import { copyText } from '../utils/clipboard.js';

export function ResellerModal({ isOpen, config, onClose, onApplyConfig }) {
  const dialogRef = useRef(null);
  const [brandName, setBrandName] = useState(config.brandName);
  const [agencyName, setAgencyName] = useState(config.agencyName);
  const [whatsappNumber, setWhatsappNumber] = useState(config.whatsappNumber);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      setBrandName(config.brandName);
      setAgencyName(config.agencyName);
      setWhatsappNumber(config.whatsappNumber);
      setFeedback('');
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, config.brandName, config.agencyName, config.whatsappNumber]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => onClose();
    dialog.setAttribute('closedby', 'any');
    dialog.addEventListener('close', handleClose);

    // Fallback light-dismiss for browsers without native <dialog closedby="any">.
    let cleanupBackdrop = () => {};
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onDown = (e) => { pressedOutside = isOutside(e); };
      const onUp = (e) => { if (pressedOutside && isOutside(e)) dialog.close(); };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupBackdrop = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupBackdrop();
    };
  }, [onClose]);

  function handleApply() {
    onApplyConfig({
      brandName: brandName.trim() || 'AGENT HUB',
      agencyName: agencyName.trim() || 'Clary Project Team',
      whatsappNumber: whatsappNumber.replace(/[^0-9]/g, '') || '6281234567890'
    });
    setFeedback('Perubahan brand, dinding neon 3D, dan nomor WA diterapkan ke pratinjau.');
  }

  async function handleCopyJson() {
    const updated = {
      ...config,
      brandName: brandName.trim() || config.brandName,
      agencyName: agencyName.trim() || config.agencyName,
      whatsappNumber: whatsappNumber.replace(/[^0-9]/g, '') || config.whatsappNumber
    };
    const ok = await copyText(JSON.stringify(updated, null, 2));
    setFeedback(
      ok
        ? 'Konfigurasi JSON (termasuk skill agen dan aturan Antislop) berhasil disalin.'
        : 'Gagal menyalin konfigurasi JSON.'
    );
  }

  return (
    <dialog
      ref={dialogRef}
      id="reseller-modal"
      className="reseller-dialog"
      aria-labelledby="reseller-modal-title"
    >
      <div className="glass-overlay rounded-2xl w-full p-5 text-slate-900 dark:text-slate-100">
        <div className="flex items-start justify-between gap-2 mb-4">
          <div>
            <h2 id="reseller-modal-title" className="text-base font-bold">
              Pengaturan Brand &amp; WA (Mode Reseller)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Ubah nama brand, tim agensi, dan nomor WhatsApp tujuan secara langsung.
            </p>
          </div>
          <button
            id="close-reseller-modal"
            type="button"
            aria-label="Tutup pengaturan Mode Reseller"
            onClick={() => dialogRef.current?.close()}
            className="hud-btn w-11 h-11 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-700/70 flex items-center justify-center shrink-0"
          >
            <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label htmlFor="reseller-brand-input" className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
              Nama Brand (Header &amp; Dinding Neon 3D)
            </label>
            <input
              id="reseller-brand-input"
              type="text"
              autoFocus
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="reseller-agency-input" className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
              Nama Agensi / Tim
            </label>
            <input
              id="reseller-agency-input"
              type="text"
              value={agencyName}
              onChange={(e) => setAgencyName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="reseller-wa-input" className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
              Nomor WhatsApp Admin (Format 628...)
            </label>
            <input
              id="reseller-wa-input"
              type="text"
              placeholder="6281234567890"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              className="w-full min-h-[44px] rounded-xl px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <button
              id="reseller-apply-btn"
              type="button"
              onClick={handleApply}
              className="flex-1 hud-btn px-4 rounded-xl font-bold bg-sky-700 hover:bg-sky-800 dark:bg-sky-400 dark:hover:bg-sky-300 text-white dark:text-slate-950"
            >
              Terapkan ke Pratinjau
            </button>
            <button
              id="reseller-copy-json-btn"
              type="button"
              onClick={handleCopyJson}
              className="hud-btn px-4 rounded-xl font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white"
            >
              Salin Konfigurasi JSON
            </button>
          </div>

          {feedback && (
            <p id="reseller-feedback" role="status" className="text-xs text-emerald-800 dark:text-emerald-300 font-semibold text-center pt-1">
              {feedback}
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}
