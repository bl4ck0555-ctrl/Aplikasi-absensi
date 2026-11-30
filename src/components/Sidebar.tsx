import React from 'react';
import {
  Activity,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  FileBarChart2,
  IdCard,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { NavPage, Pengaturan, UserRole } from '../types';
import { SchoolLogo } from './SchoolLogo';

export interface NavItemConfig {
  id: NavPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MENU_BY_ROLE: Record<UserRole, NavItemConfig[]> = {
  admin: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'data-siswa', label: 'Data Siswa', icon: Users },
    { id: 'manajemen-kelas', label: 'Manajemen Kelas', icon: BookOpen },
    { id: 'daftar-hadir', label: 'Daftar Hadir', icon: ClipboardCheck },
    { id: 'monitoring', label: 'Monitoring', icon: Activity },
    { id: 'laporan', label: 'Laporan', icon: FileBarChart2 },
    { id: 'kelola-absen', label: 'Kelola Absen', icon: CalendarClock },
    { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
  ],
  guru: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'daftar-hadir', label: 'Daftar Hadir', icon: ClipboardCheck },
    { id: 'monitoring', label: 'Monitoring', icon: Activity },
    { id: 'laporan', label: 'Laporan', icon: FileBarChart2 },
  ],
  wakel: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'laporan', label: 'Laporan', icon: FileBarChart2 },
  ],
  siswa: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'kartu-saya', label: 'Kartu Saya', icon: IdCard },
  ],
};

export function getAllowedPagesForRole(role: UserRole): NavItemConfig[] {
  return MENU_BY_ROLE[role] || MENU_BY_ROLE.guru;
}

interface SidebarProps {
  role: UserRole;
  activePage: NavPage;
  pengaturan: Pengaturan;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectPage: (page: NavPage) => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  role,
  activePage,
  pengaturan,
  mobileOpen,
  onCloseMobile,
  onSelectPage,
  onLogout,
}) => {
  const navItems = getAllowedPagesForRole(role);

  const sidebarContent = (
    <div
      className="h-full flex flex-col text-white select-none"
      style={{ backgroundColor: 'var(--theme-sidebar-bg)' }}
    >
      {/* School Identity Brand Header */}
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <SchoolLogo
            logoUrl={pengaturan.logo_url}
            schoolName={pengaturan.nama_lembaga}
            size="md"
            className="border-white/20"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate leading-snug">
              {pengaturan.nama_lembaga}
            </p>
            <p className="text-xs text-white/70 truncate mt-0.5 font-mono-tabular">
              TA {pengaturan.tahun_ajaran}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-white/70 hover:text-white rounded-lg"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Menu Utama">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectPage(item.id);
                onCloseMobile();
              }}
              style={
                isActive
                  ? { backgroundColor: 'var(--theme-sidebar-active)' }
                  : undefined
              }
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors text-left whitespace-nowrap ${
                isActive
                  ? 'text-white shadow-xs'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Logout Footer */}
      <div className="p-3 border-t border-white/10">
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-white/80 hover:text-white hover:bg-red-500/20 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Keluar Aplikasi</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 h-screen sticky top-0 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[82vw] h-full shadow-2xl z-10">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
