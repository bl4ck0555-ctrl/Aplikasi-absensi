import React from 'react';
import { Database, Menu, RefreshCw } from 'lucide-react';
import { NavPage, Pengaturan, UserRole, UserSession } from '../types';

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

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  guru: 'Guru',
  wakel: 'Wali Kelas',
  siswa: 'Siswa',
};

interface HeaderProps {
  activePage: NavPage;
  pengaturan: Pengaturan;
  session: UserSession;
  syncing: boolean;
  onOpenMobileMenu: () => void;
  onSyncData: () => void;
  onOpenConnectionModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activePage,
  pengaturan,
  session,
  syncing,
  onOpenMobileMenu,
  onSyncData,
  onOpenConnectionModal,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 no-print">
      <div className="flex items-center justify-between gap-4">
        {/* Left: Mobile Trigger + Title & Clean Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Buka menu navigasi"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate leading-tight">
              {PAGE_TITLES[activePage]}
            </h1>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 mt-0.5 truncate">
              <span className="truncate">{pengaturan.nama_lembaga}</span>
              <span aria-hidden="true">/</span>
              <span className="font-mono-tabular shrink-0">{pengaturan.tahun_ajaran}</span>
            </div>
          </div>
        </div>

        {/* Right: Sync Button, Connection Modal Trigger, User Info */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onSyncData}
            disabled={syncing}
            title="Muat ulang data terbaru dari Google Sheets"
            className="inline-flex items-center gap-2 px-3 py-2 text-xs sm:text-sm font-medium text-white bg-theme-primary rounded-xl transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{syncing ? 'Menyinkronkan...' : 'Sinkronkan Data'}</span>
          </button>

          {session.role === 'admin' && (
            <button
              type="button"
              onClick={onOpenConnectionModal}
              title="Konfigurasi URL Database Google Sheets"
              className="p-2 sm:px-3 sm:py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Database className="w-4 h-4 text-theme-primary" />
              <span className="hidden md:inline">Database</span>
            </button>
          )}

          <div className="hidden md:block h-6 w-px bg-slate-200" aria-hidden="true" />

          <div className="hidden md:flex flex-col items-end min-w-0 max-w-[180px]">
            <span className="text-xs font-semibold text-slate-900 truncate w-full text-right">
              {session.nama}
            </span>
            <span className="text-[11px] text-slate-500">
              {ROLE_LABELS[session.role]}
              {session.kelas ? ` · ${session.kelas}` : ''}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
