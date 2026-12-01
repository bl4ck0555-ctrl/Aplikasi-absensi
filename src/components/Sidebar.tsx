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
  UserCheck,
  Users,
} from 'lucide-react';
import { NavPage, Pengaturan, UserRole, UserSession } from '../types';
import { getTeacherIdentityLabel } from '../utils/teacherScope';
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
  siswa: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'kartu-saya', label: 'Kartu Saya', icon: IdCard },
  ],
};

export function getAllowedPagesForRole(role: UserRole): NavItemConfig[] {
  return MENU_BY_ROLE[role] || MENU_BY_ROLE.guru;
}

interface SidebarProps {
  session: UserSession;
  activePage: NavPage;
  pengaturan: Pengaturan;
  onSelectPage: (page: NavPage) => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  session,
  activePage,
  pengaturan,
  onSelectPage,
  onLogout,
}) => {
  const navItems = getAllowedPagesForRole(session.role);
  const identityLabel = getTeacherIdentityLabel(session);
  const isDefaultBlue = !pengaturan.tema_warna || pengaturan.tema_warna === 'biru';

  return (
    <aside
      className={`hidden md:flex md:flex-col md:w-64 md:shrink-0 md:h-screen text-white select-none no-print border-r border-blue-900/40 ${
        isDefaultBlue ? 'bg-gradient-to-b from-slate-900 via-blue-950 to-blue-900' : ''
      }`}
      style={isDefaultBlue ? undefined : { backgroundColor: 'var(--theme-sidebar-bg)' }}
    >
      {/* School Identity Brand Header */}
      <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
        <SchoolLogo
          logoUrl={pengaturan.logo_url}
          schoolName={pengaturan.nama_lembaga}
          size="md"
          className="border-white/20 bg-white"
        />
        <div className="min-w-0">
          <p className="text-sm font-bold text-white truncate leading-snug">
            {pengaturan.nama_lembaga}
          </p>
          <p className="text-xs text-blue-200/80 truncate mt-0.5 font-mono-tabular">
            TA {pengaturan.tahun_ajaran}
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5" aria-label="Menu Utama">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPage(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all text-left whitespace-nowrap ${
                isActive
                  ? isDefaultBlue
                    ? 'bg-blue-600/90 text-white shadow-md'
                    : 'bg-theme-primary text-white shadow-md'
                  : 'text-blue-100/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Profile Identity Badge & Logout Footer */}
      <div className="p-3 border-t border-white/10 space-y-2">
        <div className="px-3 py-2.5 rounded-xl bg-white/10 border border-white/10 space-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <UserCheck className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <p className="text-xs font-bold text-white truncate">{session.nama}</p>
          </div>
          <p
            className="text-[11px] font-medium text-sky-200 leading-snug line-clamp-2"
            title={identityLabel}
          >
            {identityLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-blue-100/80 hover:text-white hover:bg-rose-500/20 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Keluar Aplikasi</span>
        </button>
      </div>
    </aside>
  );
};
