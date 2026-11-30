import React, { useState } from 'react';
import {
  Activity,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  Database,
  FileBarChart2,
  IdCard,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { NavPage, UserRole } from '../types';

interface MobileBottomNavProps {
  role: UserRole;
  activePage: NavPage;
  onSelectPage: (page: NavPage) => void;
  onOpenConnectionModal: () => void;
  onLogout: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  role,
  activePage,
  onSelectPage,
  onOpenConnectionModal,
  onLogout,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);

  const adminMorePages: NavPage[] = ['data-siswa', 'manajemen-kelas', 'kelola-absen', 'pengaturan'];
  const isMoreActive = adminMorePages.includes(activePage);

  const handleSelect = (page: NavPage) => {
    setMoreOpen(false);
    onSelectPage(page);
  };

  return (
    <>
      {/* Fixed Bottom Navigation Bar (< md) */}
      <nav
        aria-label="Navigasi Bawah"
        className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 md:hidden no-print"
      >
        {role === 'admin' && (
          <div className="grid grid-cols-5 items-center h-16 px-1">
            {[
              { id: 'dashboard' as NavPage, label: 'Dashboard', icon: LayoutDashboard },
              { id: 'daftar-hadir' as NavPage, label: 'Hadir', icon: ClipboardCheck },
              { id: 'monitoring' as NavPage, label: 'Monitor', icon: Activity },
              { id: 'laporan' as NavPage, label: 'Laporan', icon: FileBarChart2 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelect(tab.id)}
                  className={`flex flex-col items-center justify-center min-h-[44px] px-1 py-1 rounded-xl transition-colors ${
                    active ? 'text-blue-700 font-semibold' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <div
                    className={`px-2.5 py-1 rounded-lg transition-colors ${
                      active ? 'bg-blue-50 text-blue-700' : ''
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] leading-tight mt-0.5 truncate max-w-full">
                    {tab.label}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={`flex flex-col items-center justify-center min-h-[44px] px-1 py-1 rounded-xl transition-colors ${
                isMoreActive || moreOpen
                  ? 'text-blue-700 font-semibold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <div
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  isMoreActive || moreOpen ? 'bg-blue-50 text-blue-700' : ''
                }`}
              >
                <MoreHorizontal className="w-5 h-5" />
              </div>
              <span className="text-[10px] leading-tight mt-0.5 truncate max-w-full">Lainnya</span>
            </button>
          </div>
        )}

        {role === 'guru' && (
          <div className="grid grid-cols-5 items-center h-16 px-1">
            {[
              { id: 'dashboard' as NavPage, label: 'Dashboard', icon: LayoutDashboard },
              { id: 'daftar-hadir' as NavPage, label: 'Hadir', icon: ClipboardCheck },
              { id: 'monitoring' as NavPage, label: 'Monitor', icon: Activity },
              { id: 'laporan' as NavPage, label: 'Laporan', icon: FileBarChart2 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelect(tab.id)}
                  className={`flex flex-col items-center justify-center min-h-[44px] px-1 py-1 rounded-xl transition-colors ${
                    active ? 'text-blue-700 font-semibold' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <div className={`px-2.5 py-1 rounded-lg ${active ? 'bg-blue-50 text-blue-700' : ''}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] leading-tight mt-0.5 truncate max-w-full">
                    {tab.label}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onLogout}
              className="flex flex-col items-center justify-center min-h-[44px] px-1 py-1 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <div className="px-2.5 py-1 rounded-lg">
                <LogOut className="w-5 h-5" />
              </div>
              <span className="text-[10px] leading-tight mt-0.5 truncate max-w-full">Keluar</span>
            </button>
          </div>
        )}

        {role === 'wakel' && (
          <div className="grid grid-cols-3 items-center h-16 px-2">
            {[
              { id: 'dashboard' as NavPage, label: 'Dashboard', icon: LayoutDashboard },
              { id: 'laporan' as NavPage, label: 'Laporan', icon: FileBarChart2 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelect(tab.id)}
                  className={`flex flex-col items-center justify-center min-h-[44px] px-2 py-1 rounded-xl transition-colors ${
                    active ? 'text-blue-700 font-semibold' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <div className={`px-3 py-1 rounded-lg ${active ? 'bg-blue-50 text-blue-700' : ''}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] leading-tight mt-0.5 truncate max-w-full">
                    {tab.label}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onLogout}
              className="flex flex-col items-center justify-center min-h-[44px] px-2 py-1 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <div className="px-3 py-1 rounded-lg">
                <LogOut className="w-5 h-5" />
              </div>
              <span className="text-[10px] leading-tight mt-0.5 truncate max-w-full">Keluar</span>
            </button>
          </div>
        )}

        {role === 'siswa' && (
          <div className="grid grid-cols-3 items-center h-16 px-2">
            {[
              { id: 'dashboard' as NavPage, label: 'Dashboard', icon: LayoutDashboard },
              { id: 'kartu-saya' as NavPage, label: 'Kartu Saya', icon: IdCard },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelect(tab.id)}
                  className={`flex flex-col items-center justify-center min-h-[44px] px-2 py-1 rounded-xl transition-colors ${
                    active ? 'text-blue-700 font-semibold' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <div className={`px-3 py-1 rounded-lg ${active ? 'bg-blue-50 text-blue-700' : ''}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] leading-tight mt-0.5 truncate max-w-full">
                    {tab.label}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onLogout}
              className="flex flex-col items-center justify-center min-h-[44px] px-2 py-1 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <div className="px-3 py-1 rounded-lg">
                <LogOut className="w-5 h-5" />
              </div>
              <span className="text-[10px] leading-tight mt-0.5 truncate max-w-full">Keluar</span>
            </button>
          </div>
        )}
      </nav>

      {/* Admin "Lainnya" Bottom Sheet Drawer */}
      {moreOpen && role === 'admin' && (
        <div
          className="fixed inset-0 z-50 md:hidden flex items-end bg-slate-900/50 backdrop-blur-xs no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Lainnya"
        >
          <div
            className="fixed inset-0"
            onClick={() => setMoreOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full bg-white rounded-t-3xl shadow-2xl p-5 pb-8 space-y-4">
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" aria-hidden="true" />

            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Menu Administrasi</h3>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-xl"
                aria-label="Tutup menu lainnya"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'data-siswa' as NavPage, label: 'Data Siswa', icon: Users },
                { id: 'manajemen-kelas' as NavPage, label: 'Manajemen Kelas', icon: BookOpen },
                { id: 'kelola-absen' as NavPage, label: 'Kelola Absen', icon: CalendarClock },
                { id: 'pengaturan' as NavPage, label: 'Pengaturan', icon: Settings },
              ].map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all min-h-[52px] ${
                      active
                        ? 'bg-blue-50 border-blue-200 text-blue-700 font-semibold'
                        : 'bg-slate-50 border-slate-100 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="text-xs sm:text-sm truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenConnectionModal();
                }}
                className="flex items-center justify-center gap-2 py-3 px-3 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
              >
                <Database className="w-4 h-4 text-blue-600" />
                Database Sheets
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onLogout();
                }}
                className="flex items-center justify-center gap-2 py-3 px-3 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl"
              >
                <LogOut className="w-4 h-4" />
                Keluar Aplikasi
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
