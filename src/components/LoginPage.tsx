import React, { useState } from 'react';
import {
  AlertCircle,
  Database,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react';
import { loginSiswa, loginStaff } from '../services/gasApi';
import { Pengaturan, UserSession } from '../types';
import { SchoolLogo } from './SchoolLogo';

interface LoginPageProps {
  apiUrl: string;
  pengaturan: Pengaturan;
  syncing: boolean;
  onSync: () => Promise<void>;
  onOpenConnection: () => void;
  onLoginSuccess: (session: UserSession) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  apiUrl,
  pengaturan,
  syncing,
  onSync,
  onOpenConnection,
  onLoginSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<'siswa' | 'staff'>('siswa');
  const [nisn, setNisn] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!apiUrl) {
      onOpenConnection();
      return;
    }

    if (activeTab === 'siswa') {
      if (!nisn.trim()) {
        setErrorMsg('Silakan masukkan NISN Anda terlebih dahulu.');
        return;
      }
      setSubmitting(true);
      try {
        const session = await loginSiswa(apiUrl, nisn);
        onLoginSuccess(session);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Login siswa gagal. Periksa kembali NISN Anda.');
      } finally {
        setSubmitting(false);
      }
    } else {
      if (!username.trim() || !password) {
        setErrorMsg('Username dan password wajib diisi.');
        return;
      }
      setSubmitting(true);
      try {
        const session = await loginStaff(apiUrl, username, password);
        onLoginSuccess(session);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Login gagal. Periksa kembali username dan password Anda.'
        );
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="w-full bg-white border-b border-slate-200 px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <SchoolLogo logoUrl={pengaturan.logo_url} schoolName={pengaturan.nama_lembaga} size="sm" />
            <span className="text-sm font-bold text-slate-900 truncate">
              {pengaturan.nama_lembaga}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {apiUrl && (
              <button
                type="button"
                onClick={onSync}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sinkronkan Data</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenConnection}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Database className="w-3.5 h-3.5 text-theme-primary" />
              <span>{apiUrl ? 'Pengaturan Database' : 'Hubungkan Sheets'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Institutional Info */}
          <div className="lg:col-span-6 space-y-6">
            <div className="flex items-center gap-4">
              <SchoolLogo logoUrl={pengaturan.logo_url} schoolName={pengaturan.nama_lembaga} size="xl" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-theme-primary tracking-wide">
                  Sistem Absensi Digital
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight leading-tight mt-0.5">
                  {pengaturan.nama_lembaga}
                </h1>
              </div>
            </div>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              {pengaturan.teks_sambutan ||
                'Portal absensi terpadu yang terhubung langsung dengan basis data Google Sheets sekolah secara real-time.'}
            </p>

            <div className="border-t border-slate-200 pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600">
              <div>
                <p className="font-semibold text-slate-900">Alamat Lembaga</p>
                <p className="mt-1 leading-relaxed">{pengaturan.alamat_sekolah || 'Belum diatur di pengaturan'}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Tahun Ajaran Aktif</p>
                <p className="mt-1 font-mono-tabular text-slate-800">{pengaturan.tahun_ajaran}</p>
              </div>
            </div>
          </div>

          {/* Right Login Card */}
          <div className="lg:col-span-6">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8 max-w-md mx-auto lg:ml-auto w-full">
              <div className="mb-6">
                <h2 className="text-xl font-bold text-slate-900">Masuk ke Sistem</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Pilih jenis akun sesuai peran Anda di sekolah.
                </p>
              </div>

              {/* 2 Login Tabs */}
              <div
                className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl mb-6"
                role="tablist"
                aria-label="Jenis Login"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'siswa'}
                  onClick={() => {
                    setActiveTab('siswa');
                    setErrorMsg('');
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                    activeTab === 'siswa'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>Siswa</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'staff'}
                  onClick={() => {
                    setActiveTab('staff');
                    setErrorMsg('');
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                    activeTab === 'staff'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Guru / Admin</span>
                </button>
              </div>

              {!apiUrl && (
                <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-2">
                  <p className="font-semibold">Database Google Sheets belum terhubung</p>
                  <p>Hubungkan URL Web App Apps Script sebelum melakukan login.</p>
                  <button
                    type="button"
                    onClick={onOpenConnection}
                    className="inline-flex items-center gap-1.5 font-semibold text-amber-900 underline"
                  >
                    Buka Pengaturan Koneksi
                  </button>
                </div>
              )}

              {errorMsg && (
                <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {activeTab === 'siswa' ? (
                  <div className="space-y-1.5">
                    <label htmlFor="login-nisn" className="block text-sm font-medium text-slate-700">
                      NISN (Nomor Induk Siswa Nasional)
                    </label>
                    <div className="relative">
                      <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-nisn"
                        type="text"
                        inputMode="numeric"
                        value={nisn}
                        onChange={(e) => setNisn(e.target.value)}
                        placeholder="Contoh: 0123456789"
                        disabled={submitting}
                        className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900 font-mono-tabular"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label htmlFor="login-username" className="block text-sm font-medium text-slate-700">
                        Username
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="login-username"
                          type="text"
                          autoComplete="username"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="Masukkan username"
                          disabled={submitting}
                          className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Masukkan password"
                          disabled={submitting}
                          className="w-full pl-10 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                          aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-theme-primary rounded-xl transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60 mt-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {activeTab === 'siswa' ? 'Masuk sebagai Siswa' : 'Masuk sebagai Guru / Admin'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
