import React from 'react';
import { Database, RefreshCw } from 'lucide-react';
import { NavPage, Pengaturan, UserSession } from '../types';
import { formatKelasLabel, getTeacherIdentityLabel } from '../utils/teacherScope';
import { SchoolLogo } from './SchoolLogo';

const PAGE_TITLES: Record<NavPage, string> = {
  dashboard: 'Dashboard',
  'data-siswa': 'Data Siswa',
  'manajemen-kelas': 'Manajemen Kelas',
  'daftar-hadir': 'Daftar Hadir',
  monitoring: 'Monitoring Kehadiran',
  laporan: 'Laporan Absensi',
  'kelola-absen': 'Kelola Absen & Jadwal',
  pengaturan: 'Pengaturan Lembaga & Tampilan',
  'kartu-saya': 'Kartu Pelajar Saya',
};

interface HeaderProps {
  activePage: NavPage;
  pengaturan: Pengaturan;
  session: UserSession;
  syncing: boolean;
  onSyncData: () => void;
  onOpenConnectionModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activePage,
  pengaturan,
  session,
  syncing,
  onSyncData,
  onOpenConnectionModal,
}) => {
  return (
    <header className="sticky top-0 z-30 no-print w-full">
      {/* Mobile Compact Curved Blue Header (< md) */}
      <div className="md:hidden bg-gradient-to-r from-blue-900 via-blue-700 to-sky-600 text-white px-4 py-3 rounded-b-2xl shadow-sm flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <SchoolLogo
            logoUrl={pengaturan.logo_url}
            schoolName={pengaturan.nama_lembaga}
            size="sm"
            className="border-white/25 bg-white shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-white truncate leading-tight">
              {pengaturan.nama_lembaga}
            </p>
            <p className="text-[11px] text-blue-100 truncate mt-0.5">
              {PAGE_TITLES[activePage]}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSyncData}
          disabled={syncing}
          aria-label="Sinkronkan Data"
          title="Sinkronkan Data dari Google Sheets"
          className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 text-white flex items-center justify-center shrink-0 transition-all disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Desktop / Tablet Top Header (>= md) */}
      <div className="hidden md:flex bg-white/95 backdrop-blur-sm border-b border-blue-100/80 shadow-xs px-6 py-3.5 items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-slate-900 truncate leading-tight">
            {PAGE_TITLES[activePage]}
          </h1>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5 truncate">
            <span className="truncate">{pengaturan.nama_lembaga}</span>
            <span aria-hidden="true">/</span>
            <span className="font-mono-tabular shrink-0">{pengaturan.tahun_ajaran}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onSyncData}
            disabled={syncing}
            title="Muat ulang data terbaru dari Google Sheets"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-white bg-gradient-to-r from-blue-800 to-sky-600 hover:brightness-95 rounded-xl shadow-xs transition-all whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Menyinkronkan...' : 'Sinkronkan Data'}</span>
          </button>

          {session.role === 'admin' && (
            <button
              type="button"
              onClick={onOpenConnectionModal}
              title="Konfigurasi URL Database Google Sheets"
              className="px-3 py-2 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-100 rounded-xl transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Database className="w-4 h-4 text-blue-600" />
              <span>Database</span>
            </button>
          )}

          <div className="h-6 w-px bg-blue-100" aria-hidden="true" />

          <div className="flex flex-col items-end min-w-0 max-w-[230px]">
            <span className="text-xs font-semibold text-slate-900 truncate w-full text-right">
              {session.nama}
            </span>
            <span className="text-[11px] text-slate-500 truncate w-full text-right">
              {session.role === 'guru'
                ? getTeacherIdentityLabel(session)
                : session.role === 'siswa'
                  ? `Murid${session.kelas ? ` · ${formatKelasLabel(session.kelas)}` : ''}`
                  : 'Administrator'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
