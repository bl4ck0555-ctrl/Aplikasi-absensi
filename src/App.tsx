import { useCallback, useEffect, useState } from 'react';
import { GasConnectionModal } from './components/GasConnectionModal';
import { Header } from './components/Header';
import { LoginPage } from './components/LoginPage';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Sidebar, getAllowedPagesForRole } from './components/Sidebar';
import { ToastContainer } from './components/Toast';
import { DEFAULT_JADWAL, DEFAULT_PENGATURAN, applyThemeToDocument } from './constants/themes';
import { DaftarHadirPage } from './pages/DaftarHadirPage';
import { DashboardPage } from './pages/DashboardPage';
import { DataSiswaPage } from './pages/DataSiswaPage';
import { KartuSayaPage } from './pages/KartuSayaPage';
import { KelolaAbsenPage } from './pages/KelolaAbsenPage';
import { LaporanPage } from './pages/LaporanPage';
import { ManajemenKelasPage } from './pages/ManajemenKelasPage';
import { MonitoringPage } from './pages/MonitoringPage';
import { PengaturanPage } from './pages/PengaturanPage';
import {
  getCachedDatabase,
  getInitialData,
  getStoredApiUrl,
  getStoredSession,
  setCachedDatabase,
  setStoredSession,
} from './services/gasApi';
import {
  AppDatabase,
  Kelas,
  NavPage,
  Pengaturan,
  Siswa,
  ToastMessage,
  UserSession,
} from './types';

const EMPTY_DB: AppDatabase = {
  pengaturan: DEFAULT_PENGATURAN,
  kelas: [],
  siswa: [],
  jadwal: DEFAULT_JADWAL,
  hariLibur: [],
  lastSyncedAt: '',
};

export default function App() {
  const [apiUrl, setApiUrl] = useState<string>(() => getStoredApiUrl());
  const [connectionModalOpen, setConnectionModalOpen] = useState<boolean>(() => !getStoredApiUrl());
  const [db, setDb] = useState<AppDatabase>(() => getCachedDatabase() || EMPTY_DB);
  const [session, setSession] = useState<UserSession | null>(() => getStoredSession());
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [syncing, setSyncing] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Apply dynamic theme color whenever pengaturan changes
  useEffect(() => {
    applyThemeToDocument(db.pengaturan.tema_warna);
  }, [db.pengaturan.tema_warna]);

  // Keep activePage valid for current user role
  useEffect(() => {
    if (!session) return;
    const allowed = getAllowedPagesForRole(session.role).map((item) => item.id);
    if (!allowed.includes(activePage)) {
      setActivePage(allowed[0] || 'dashboard');
    }
  }, [session, activePage]);

  const syncFromSheets = useCallback(
    async (targetUrl?: string, silent = false) => {
      const urlToUse = targetUrl ?? apiUrl;
      if (!urlToUse) {
        setConnectionModalOpen(true);
        return;
      }

      setSyncing(true);
      try {
        const freshDb = await getInitialData(urlToUse);
        setDb(freshDb);
        if (!silent) {
          notify(
            'success',
            'Data disinkronkan',
            `${freshDb.kelas.length} kelas & ${freshDb.siswa.length} siswa dimuat dari Google Sheets.`
          );
        }
      } catch (err) {
        notify(
          'error',
          'Gagal menyinkronkan data',
          err instanceof Error ? err.message : 'Periksa koneksi internet dan URL Apps Script.'
        );
      } finally {
        setSyncing(false);
      }
    },
    [apiUrl, notify]
  );

  // Initial background sync when apiUrl is already saved
  useEffect(() => {
    if (apiUrl) {
      void syncFromSheets(apiUrl, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConnected = (newUrl: string, freshDb: AppDatabase) => {
    setApiUrl(newUrl);
    setDb(freshDb);
    setConnectionModalOpen(false);
    notify('success', 'Terhubung ke Google Sheets', `Lembaga: ${freshDb.pengaturan.nama_lembaga}`);
  };

  const handleDisconnected = () => {
    setApiUrl('');
    setSession(null);
    setStoredSession(null);
    notify('info', 'Koneksi diputus', 'URL API telah dihapus dari penyimpanan lokal.');
  };

  const handleLoginSuccess = (newSession: UserSession) => {
    setSession(newSession);
    setStoredSession(newSession);
    setActivePage('dashboard');
    notify('success', `Selamat datang, ${newSession.nama}`);
  };

  const handleLogout = () => {
    setSession(null);
    setStoredSession(null);
    setActivePage('dashboard');
    notify('info', 'Anda telah keluar dari aplikasi');
  };

  const handlePengaturanSaved = (updated: Pengaturan) => {
    setDb((prev) => {
      const next = { ...prev, pengaturan: updated, lastSyncedAt: new Date().toISOString() };
      setCachedDatabase(next);
      return next;
    });
  };

  const handleLocalKelasUpdated = (nextKelas: Kelas[], nextSiswa: Siswa[]) => {
    setDb((prev) => {
      const next = {
        ...prev,
        kelas: nextKelas,
        siswa: nextSiswa,
        lastSyncedAt: new Date().toISOString(),
      };
      setCachedDatabase(next);
      return next;
    });
  };

  const renderPage = () => {
    if (!session) return null;

    switch (activePage) {
      case 'dashboard':
        return <DashboardPage apiUrl={apiUrl} db={db} session={session} onNavigate={setActivePage} />;
      case 'data-siswa':
        return (
          <DataSiswaPage
            apiUrl={apiUrl}
            pengaturan={db.pengaturan}
            kelasList={db.kelas}
            siswaList={db.siswa}
            onDataMutated={() => syncFromSheets(apiUrl, true)}
            onNotify={notify}
          />
        );
      case 'manajemen-kelas':
        return (
          <ManajemenKelasPage
            apiUrl={apiUrl}
            kelasList={db.kelas}
            siswaList={db.siswa}
            onDataMutated={() => syncFromSheets(apiUrl, true)}
            onLocalKelasUpdated={handleLocalKelasUpdated}
            onNotify={notify}
          />
        );
      case 'kelola-absen':
        return (
          <KelolaAbsenPage
            apiUrl={apiUrl}
            tahunAjaran={db.pengaturan.tahun_ajaran}
            jadwalList={db.jadwal}
            hariLiburList={db.hariLibur}
            onDataMutated={() => syncFromSheets(apiUrl, true)}
            onNotify={notify}
          />
        );
      case 'pengaturan':
        return (
          <PengaturanPage
            apiUrl={apiUrl}
            pengaturan={db.pengaturan}
            kelasList={db.kelas}
            siswaList={db.siswa}
            onSaved={handlePengaturanSaved}
            onNotify={notify}
          />
        );
      case 'kartu-saya':
        return (
          <KartuSayaPage
            apiUrl={apiUrl}
            session={session}
            pengaturan={db.pengaturan}
            siswaList={db.siswa}
            jadwal={db.jadwal}
            hariLibur={db.hariLibur}
            onNotify={notify}
          />
        );
      case 'daftar-hadir':
        return (
          <DaftarHadirPage
            apiUrl={apiUrl}
            session={session}
            kelasList={db.kelas}
            siswaList={db.siswa}
            onNotify={notify}
          />
        );
      case 'monitoring':
        return (
          <MonitoringPage
            apiUrl={apiUrl}
            session={session}
            kelasList={db.kelas}
            siswaList={db.siswa}
            onNotify={notify}
          />
        );
      case 'laporan':
        return (
          <LaporanPage
            apiUrl={apiUrl}
            session={session}
            pengaturan={db.pengaturan}
            kelasList={db.kelas}
            siswaList={db.siswa}
            jadwal={db.jadwal}
            hariLibur={db.hariLibur}
            onNotify={notify}
          />
        );
      default:
        return <DashboardPage apiUrl={apiUrl} db={db} session={session} onNavigate={setActivePage} />;
    }
  };

  return (
    <>
      {!session ? (
        <LoginPage
          apiUrl={apiUrl}
          pengaturan={db.pengaturan}
          syncing={syncing}
          onSync={() => syncFromSheets(apiUrl, false)}
          onOpenConnection={() => setConnectionModalOpen(true)}
          onLoginSuccess={handleLoginSuccess}
        />
      ) : (
        <div className="min-h-screen w-full max-w-full overflow-x-hidden md:flex md:h-screen md:overflow-hidden bg-[#F4F7FB]">
          <Sidebar
            session={session}
            activePage={activePage}
            pengaturan={db.pengaturan}
            onSelectPage={setActivePage}
            onLogout={handleLogout}
          />

          <div className="flex-1 min-w-0 flex flex-col max-w-full md:h-screen md:overflow-y-auto bg-[#F4F7FB]">
            <Header
              activePage={activePage}
              pengaturan={db.pengaturan}
              session={session}
              syncing={syncing}
              onSyncData={() => void syncFromSheets(apiUrl, false)}
              onOpenConnectionModal={() => setConnectionModalOpen(true)}
            />

            <main className="flex-1 px-3.5 py-4 md:p-6 lg:p-8 pb-24 md:pb-8">
              {renderPage()}
            </main>
          </div>

          <MobileBottomNav
            role={session.role}
            activePage={activePage}
            onSelectPage={setActivePage}
            onOpenConnectionModal={() => setConnectionModalOpen(true)}
            onLogout={handleLogout}
          />
        </div>
      )}

      <GasConnectionModal
        open={connectionModalOpen}
        currentUrl={apiUrl}
        canClose={true}
        onClose={() => setConnectionModalOpen(false)}
        onConnected={handleConnected}
        onDisconnected={handleDisconnected}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
