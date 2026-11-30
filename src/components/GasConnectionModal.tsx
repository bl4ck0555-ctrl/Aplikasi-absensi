import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Link2,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { clearStoredApiUrl, getInitialData, pingApi, setStoredApiUrl } from '../services/gasApi';
import { AppDatabase } from '../types';

interface GasConnectionModalProps {
  open: boolean;
  currentUrl: string;
  canClose: boolean;
  onClose: () => void;
  onConnected: (url: string, db: AppDatabase) => void;
  onDisconnected: () => void;
}

export const GasConnectionModal: React.FC<GasConnectionModalProps> = ({
  open,
  currentUrl,
  canClose,
  onClose,
  onConnected,
  onDisconnected,
}) => {
  const [urlInput, setUrlInput] = useState(currentUrl);
  const [testing, setTesting] = useState(false);
  const [stepLabel, setStepLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (open) {
      setUrlInput(currentUrl);
      setErrorMsg('');
      setSuccessMsg('');
      setStepLabel('');
    }
  }, [open, currentUrl]);

  if (!open) return null;

  const validateUrl = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) return 'URL Web App Google Apps Script wajib diisi.';
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return 'URL harus diawali dengan https://';
      }
      return null;
    } catch {
      return 'Format URL tidak valid. Pastikan menyalin URL Web App lengkap dari Google Apps Script.';
    }
  };

  const handleTestAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const validationError = validateUrl(urlInput);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    const cleanUrl = urlInput.trim();
    setTesting(true);
    try {
      setStepLabel('Menguji koneksi (?action=ping)...');
      await pingApi(cleanUrl);

      setStepLabel('Memuat data awal dari Google Sheets (?action=getInitialData)...');
      const db = await getInitialData(cleanUrl);

      setStoredApiUrl(cleanUrl);
      setSuccessMsg(
        `Terhubung ke "${db.pengaturan.nama_lembaga}" · ${db.kelas.length} kelas & ${db.siswa.length} siswa dimuat.`
      );
      onConnected(cleanUrl, db);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal terhubung ke Google Apps Script. Periksa kembali URL dan izin deployment.';
      setErrorMsg(msg);
    } finally {
      setTesting(false);
      setStepLabel('');
    }
  };

  const handleDisconnect = () => {
    clearStoredApiUrl();
    setUrlInput('');
    setSuccessMsg('');
    setErrorMsg('');
    onDisconnected();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gas-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-xl my-auto overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-theme-soft text-theme-primary flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 id="gas-modal-title" className="text-base font-semibold text-slate-900">
                Koneksi Database Google Sheets
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Hubungkan aplikasi ke Google Apps Script Web App API URL
              </p>
            </div>
          </div>
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              disabled={testing}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
              aria-label="Tutup konfigurasi koneksi"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleTestAndSave} className="p-6 space-y-5">
          <div className="space-y-2">
            <label htmlFor="gas-url-input" className="block text-sm font-medium text-slate-800">
              URL Web App Google Apps Script
            </label>
            <div className="relative">
              <Link2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="gas-url-input"
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                disabled={testing}
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900 font-mono-tabular"
              />
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              URL disimpan secara lokal di browser (<span className="font-mono-tabular">gas_api_url</span>) dan
              digunakan untuk membaca serta menyimpan data langsung ke spreadsheet sekolah Anda.
            </p>
          </div>

          {stepLabel && (
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700">
              <Loader2 className="w-4 h-4 animate-spin text-theme-primary shrink-0" />
              <span>{stepLabel}</span>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Koneksi Gagal</p>
                <p className="mt-0.5">{errorMsg}</p>
              </div>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 leading-relaxed">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Koneksi Berhasil & Tersimpan</p>
                <p className="mt-0.5">{successMsg}</p>
              </div>
            </div>
          )}

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowGuide((prev) => !prev)}
              className="w-full flex items-center justify-between px-4 py-2.5 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors"
            >
              <span>Panduan Deployment & Endpoint Apps Script</span>
              {showGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {showGuide && (
              <div className="p-4 bg-white text-xs text-slate-600 space-y-2 border-t border-slate-200 leading-relaxed">
                <p>
                  1. Di editor Google Apps Script, pilih <strong>Deploy &rarr; New deployment &rarr; Web app</strong>.
                </p>
                <p>
                  2. Atur <strong>Execute as: Me</strong> dan <strong>Who has access: Anyone (Siapa saja)</strong> agar
                  browser diizinkan mengakses endpoint tanpa login Google ulang.
                </p>
                <p>
                  3. Endpoint yang dipanggil: <span className="font-mono-tabular">GET ?action=ping</span>,{' '}
                  <span className="font-mono-tabular">GET ?action=getInitialData</span>, serta{' '}
                  <span className="font-mono-tabular">POST</span> dengan header{' '}
                  <span className="font-mono-tabular">text/plain;charset=utf-8</span>.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div>
              {currentUrl && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={testing}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Putuskan URL
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {canClose && (
                <button
                  type="button"
                  onClick={onClose}
                  disabled={testing}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Tutup
                </button>
              )}
              <button
                type="submit"
                disabled={testing}
                className="px-4 py-2.5 text-sm font-semibold text-white bg-theme-primary rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {testing && <Loader2 className="w-4 h-4 animate-spin" />}
                Tes &amp; Simpan Koneksi
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
