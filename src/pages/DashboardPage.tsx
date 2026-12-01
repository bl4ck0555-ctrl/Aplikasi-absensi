import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CalendarOff,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileBarChart2,
  IdCard,
  Loader2,
  RefreshCw,
  Settings,
  UserCheck,
  UserMinus,
  Users,
  UserX,
} from 'lucide-react';
import { SchoolLogo } from '../components/SchoolLogo';
import { getAbsensiApi } from '../services/gasApi';
import { AbsensiRecord, AppDatabase, NavPage, UserSession } from '../types';
import {
  formatIsoToIndonesian,
  getTodayIso,
  isDateHoliday,
  normalizeAttendanceStatus,
} from '../utils/attendance';
import {
  formatKelasLabel,
  getTeacherAssignedClasses,
  getTeacherIdentityLabel,
  matchesAnyClass,
  matchesClass,
} from '../utils/teacherScope';

interface DashboardPageProps {
  apiUrl: string;
  db: AppDatabase;
  session: UserSession;
  onNavigate: (page: NavPage) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  apiUrl,
  db,
  session,
  onNavigate,
}) => {
  const { pengaturan, siswa, jadwal, hariLibur } = db;
  const todayIso = getTodayIso();

  const [todayAbsensi, setTodayAbsensi] = useState<AbsensiRecord[]>([]);
  const [loadingAbsensi, setLoadingAbsensi] = useState(false);

  const loadTodayAbsensi = useCallback(async () => {
    if (!apiUrl) return;
    setLoadingAbsensi(true);
    try {
      const records = await getAbsensiApi(apiUrl, todayIso, todayIso);
      setTodayAbsensi(records);
    } catch {
      // Keep last state silently on background dashboard fetch
    } finally {
      setLoadingAbsensi(false);
    }
  }, [apiUrl, todayIso]);

  useEffect(() => {
    void loadTodayAbsensi();
  }, [loadTodayAbsensi]);

  const holidayInfo = useMemo(
    () => isDateHoliday(todayIso, jadwal, hariLibur),
    [todayIso, jadwal, hariLibur]
  );

  const assignedClasses = useMemo(() => getTeacherAssignedClasses(session), [session]);
  const teacherIdentityLabel = useMemo(() => getTeacherIdentityLabel(session), [session]);

  const [selectedGuruClass, setSelectedGuruClass] = useState<string>('ALL_ASSIGNED');

  useEffect(() => {
    setSelectedGuruClass('ALL_ASSIGNED');
  }, [session.id, session.role, session.kelas_binaan]);

  const activeScopeLabel = useMemo(() => {
    if (session.role !== 'guru' || assignedClasses.length === 0) return 'Seluruh kelas';
    if (assignedClasses.length === 1) return formatKelasLabel(assignedClasses[0]);
    if (selectedGuruClass === 'ALL_ASSIGNED') return 'Semua Kelas Ampuan';
    return formatKelasLabel(selectedGuruClass);
  }, [session.role, assignedClasses, selectedGuruClass]);

  const scopedSiswa = useMemo(() => {
    if (session.role !== 'guru' || assignedClasses.length === 0) return siswa;
    if (assignedClasses.length === 1) {
      return siswa.filter((s) => matchesClass(s.kelas, assignedClasses[0]));
    }
    if (selectedGuruClass === 'ALL_ASSIGNED') {
      return siswa.filter((s) => matchesAnyClass(s.kelas, assignedClasses));
    }
    return siswa.filter((s) => matchesClass(s.kelas, selectedGuruClass));
  }, [siswa, session.role, assignedClasses, selectedGuruClass]);

  const absensiByNisn = useMemo(() => {
    const map = new Map<string, AbsensiRecord>();
    todayAbsensi.forEach((rec) => {
      if (rec.nisn) map.set(rec.nisn.trim(), rec);
    });
    return map;
  }, [todayAbsensi]);

  const stats = useMemo(() => {
    let hadir = 0;
    let sakit = 0;
    let izin = 0;
    let alpa = 0;
    let belum = 0;

    scopedSiswa.forEach((s) => {
      const rec = absensiByNisn.get(s.nisn.trim());
      if (!rec) {
        belum += 1;
        return;
      }
      const norm = normalizeAttendanceStatus(rec.status);
      if (norm === 'Hadir') hadir += 1;
      else if (norm === 'Sakit') sakit += 1;
      else if (norm === 'Izin') izin += 1;
      else if (norm === 'Alpa') alpa += 1;
      else belum += 1;
    });

    return {
      total: scopedSiswa.length,
      hadir,
      sakit,
      izin,
      alpa,
      belum,
    };
  }, [scopedSiswa, absensiByNisn]);

  const myTodayRecord = useMemo(() => {
    if (session.role !== 'siswa') return undefined;
    const myNisn = (session.nisn || session.id).trim();
    return absensiByNisn.get(myNisn);
  }, [session, absensiByNisn]);

  const myStatusLabel = myTodayRecord
    ? normalizeAttendanceStatus(myTodayRecord.status)
    : 'Belum Absen';

  const todaySchedule = useMemo(() => {
    const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const dayName = dayNames[new Date().getDay()];
    return {
      dayName,
      schedule: jadwal.find((j) => j.hari.toLowerCase() === dayName.toLowerCase()),
    };
  }, [jadwal]);

  const adminQuickActions = [
    {
      page: 'daftar-hadir' as NavPage,
      title: 'Scan QR & Daftar Hadir',
      desc: 'Buka scanner QR layar penuh atau input absensi harian',
      icon: ClipboardCheck,
    },
    {
      page: 'monitoring' as NavPage,
      title: 'Monitoring Realtime',
      desc: 'Pantau dan ubah status kehadiran siswa hari ini',
      icon: UserCheck,
    },
    {
      page: 'laporan' as NavPage,
      title: 'Laporan & Export Excel',
      desc: 'Rekap harian, mingguan, bulanan & cetak Excel A4',
      icon: FileBarChart2,
    },
    {
      page: 'data-siswa' as NavPage,
      title: 'Data Siswa & Kartu QR',
      desc: 'Kelola biodata siswa, impor Excel & cetak kartu',
      icon: Users,
    },
    {
      page: 'manajemen-kelas' as NavPage,
      title: 'Manajemen Kelas',
      desc: 'Kelola rombongan belajar dan wali kelas',
      icon: BookOpen,
    },
    {
      page: 'kelola-absen' as NavPage,
      title: 'Kelola Absen & Libur',
      desc: 'Jadwal masuk/pulang, tanggal merah & tutup tahun',
      icon: CalendarClock,
    },
    {
      page: 'pengaturan' as NavPage,
      title: 'Pengaturan Lembaga',
      desc: 'Identitas sekolah, logo, tema warna & tampilan',
      icon: Settings,
    },
  ];

  const chartItems = [
    { label: 'Hadir', short: 'Hadir', value: stats.hadir, color: 'bg-teal-500' },
    { label: 'Sakit', short: 'Sakit', value: stats.sakit, color: 'bg-rose-500' },
    { label: 'Izin', short: 'Izin', value: stats.izin, color: 'bg-amber-500' },
    { label: 'Alpa', short: 'Alpa', value: stats.alpa, color: 'bg-sky-500' },
    { label: 'Belum Absen', short: 'Belum', value: stats.belum, color: 'bg-slate-400' },
  ];
  const maxChartVal = Math.max(1, ...chartItems.map((c) => c.value));

  return (
    <div className="max-w-7xl mx-auto space-y-5 w-full">
      {/* Welcome Banner Utama (Horizontal Gradient: Biru Tua -> Biru Cerulean) */}
      <section className="bg-gradient-to-r from-blue-900 via-blue-700 to-sky-600 text-white rounded-2xl shadow-sm p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <SchoolLogo
            logoUrl={pengaturan.logo_url}
            schoolName={pengaturan.nama_lembaga}
            size="lg"
            className="hidden sm:flex bg-white border-white/30"
          />
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-blue-100">
              <span>{formatIsoToIndonesian(todayIso)}</span>
              {session.role === 'guru' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-white font-semibold bg-white/15 border border-white/25 px-2.5 py-0.5 rounded-lg">
                    {teacherIdentityLabel}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-base sm:text-xl font-bold text-white truncate">
              Halo, {session.nama}
            </h2>
            <p className="text-xs sm:text-sm text-blue-100/95 max-w-2xl leading-relaxed">
              {pengaturan.teks_sambutan || `Selamat datang di Sistem Absensi Digital ${pengaturan.nama_lembaga}.`}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
          <div className="bg-white/15 border border-white/20 backdrop-blur-xs rounded-xl px-3.5 py-2.5 text-xs space-y-0.5 flex-1 sm:flex-initial sm:min-w-[195px]">
            <p className="font-semibold text-white">Jadwal Hari {todaySchedule.dayName}</p>
            {holidayInfo.isHoliday ? (
              <p className="text-rose-200 font-semibold truncate">{holidayInfo.reason}</p>
            ) : todaySchedule.schedule?.aktif ? (
              <p className="font-mono-tabular text-blue-50">
                Masuk {todaySchedule.schedule.jam_masuk} · Pulang {todaySchedule.schedule.jam_pulang}
              </p>
            ) : (
              <p className="text-blue-100">Hari Libur Rutin</p>
            )}
          </div>

          <button
            type="button"
            onClick={() => void loadTodayAbsensi()}
            disabled={loadingAbsensi}
            title="Segarkan statistik absensi hari ini"
            className="w-10 h-10 flex items-center justify-center text-white bg-white/15 hover:bg-white/25 border border-white/20 rounded-xl transition-colors shrink-0"
            aria-label="Segarkan absensi hari ini"
          >
            {loadingAbsensi ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
          </button>
        </div>
      </section>

      {/* Holiday Notice Banner (when today is holiday) */}
      {holidayInfo.isHoliday && (
        <section className="bg-rose-600 text-white rounded-2xl shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <CalendarOff className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-wide">HARI LIBUR</p>
              <p className="text-xs text-white/90 mt-0.5">
                {holidayInfo.reason} · Tidak ada jadwal absensi aktif pada hari ini.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono-tabular bg-white/15 px-3 py-1.5 rounded-lg self-start sm:self-center">
            {formatIsoToIndonesian(todayIso)}
          </span>
        </section>
      )}

      {/* ROLE SISWA VIEW */}
      {session.role === 'siswa' ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-7 bg-white rounded-2xl shadow-sm border border-blue-100/80 p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Status Kehadiran Hari Ini</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  NISN <span className="font-mono-tabular">{session.nisn || '-'}</span> · Kelas{' '}
                  <strong>{session.kelas || '-'}</strong>
                </p>
              </div>
              <span
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  holidayInfo.isHoliday
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : myStatusLabel === 'Hadir'
                      ? 'bg-teal-50 text-teal-700 border border-teal-200'
                      : myStatusLabel === 'Sakit'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : myStatusLabel === 'Izin'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : myStatusLabel === 'Alpa'
                            ? 'bg-sky-50 text-sky-700 border border-sky-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                }`}
              >
                {holidayInfo.isHoliday ? 'HARI LIBUR' : myStatusLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-xl bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-200 space-y-1">
                <p className="text-xs text-indigo-700 font-medium">Jam Datang</p>
                <p className="text-xl sm:text-2xl font-bold font-mono-tabular text-slate-900">
                  {myTodayRecord?.jam_datang || '--:--'}
                </p>
                {myTodayRecord?.keterangan_waktu && (
                  <p className="text-xs text-slate-600">{myTodayRecord.keterangan_waktu}</p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-sky-50 to-cyan-50 border border-sky-200 space-y-1">
                <p className="text-xs text-sky-700 font-medium">Jam Pulang</p>
                <p className="text-xl sm:text-2xl font-bold font-mono-tabular text-slate-900">
                  {myTodayRecord?.jam_pulang || '--:--'}
                </p>
                <p className="text-xs text-slate-600">
                  {myTodayRecord?.jam_pulang ? 'Tercatat pulang' : 'Belum scan pulang'}
                </p>
              </div>
            </div>
          </div>

          <div className="md:col-span-5 bg-white rounded-2xl shadow-sm border border-blue-100/80 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                <IdCard className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Kartu Pelajar QR Code</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Gunakan Kartu Pelajar Digital Anda untuk melakukan scan absensi masuk dan pulang di sekolah.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kartu-saya')}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-blue-800 to-sky-600 hover:brightness-95 rounded-xl shadow-xs inline-flex items-center justify-center gap-2"
            >
              Buka Kartu Saya
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Guru Mapel (> 1 kelas): Pil/Tab Switcher Kelas Ampuan */}
          {session.role === 'guru' && assignedClasses.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 bg-white border border-blue-100/80 rounded-2xl shadow-xs p-2.5">
              <span className="text-xs font-semibold text-slate-500 px-2">
                Filter Kelas Ampuan:
              </span>
              <button
                type="button"
                onClick={() => setSelectedGuruClass('ALL_ASSIGNED')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all ${
                  selectedGuruClass === 'ALL_ASSIGNED'
                    ? 'bg-gradient-to-r from-blue-700 to-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Semua Kelas Ampuan
              </button>
              {assignedClasses.map((cls) => {
                const isActive = selectedGuruClass === cls;
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setSelectedGuruClass(cls)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-blue-700 to-blue-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {formatKelasLabel(cls)}
                  </button>
                );
              })}
            </div>
          )}

          {/* ROLE ADMIN & GURU: 5 Kartu Statistik Variasi Gradasi Harmonis */}
          {pengaturan.tampilkan_statistik && (
            <section
              className="grid grid-cols-2 md:grid-cols-5 gap-3"
              aria-label="Statistik Kehadiran Hari Ini"
            >
              {/* 1. Total Siswa: Indigo -> Biru */}
              <div className="bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-200 rounded-2xl shadow-xs p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-indigo-900">Total Siswa</span>
                  <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Users className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-2xl sm:text-3xl font-bold text-indigo-950 tabular-nums">{stats.total}</p>
                <p className="text-[11px] text-indigo-700/90 truncate">
                  {activeScopeLabel}
                </p>
              </div>

              {/* 2. Hadir: Toska -> Emerald */}
              <div className="bg-gradient-to-br from-teal-50 to-emerald-50 border border-teal-200 rounded-2xl shadow-xs p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-teal-900">Hadir</span>
                  <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-2xl sm:text-3xl font-bold text-teal-950 tabular-nums">{stats.hadir}</p>
                <p className="text-[11px] text-teal-700/90 tabular-nums">
                  {stats.total > 0 ? `${Math.round((stats.hadir / stats.total) * 100)}% hadir` : '0% hadir'}
                </p>
              </div>

              {/* 3. Sakit: Rose -> Pink */}
              <div className="bg-gradient-to-br from-rose-50 to-pink-50 border border-rose-200 rounded-2xl shadow-xs p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-rose-900">Sakit</span>
                  <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <UserMinus className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-2xl sm:text-3xl font-bold text-rose-950 tabular-nums">{stats.sakit}</p>
                <p className="text-[11px] text-rose-700/90">Tercatat hari ini</p>
              </div>

              {/* 4. Izin: Amber -> Orange */}
              <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-2xl shadow-xs p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-amber-900">Izin</span>
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-2xl sm:text-3xl font-bold text-amber-950 tabular-nums">{stats.izin}</p>
                <p className="text-[11px] text-amber-800/90">Tercatat hari ini</p>
              </div>

              {/* 5. Alpa / Belum Absen: Sky -> Cyan */}
              <div className="bg-gradient-to-br from-sky-50 to-cyan-50 border border-sky-200 rounded-2xl shadow-xs p-4 sm:p-5 space-y-2.5 col-span-2 md:col-span-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-sky-900">Alpa / Belum</span>
                  <div className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <UserX className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <p className="text-2xl sm:text-3xl font-bold text-sky-950 tabular-nums">{stats.alpa}</p>
                  <span className="text-xs font-medium text-sky-700 tabular-nums">
                    alpa · {stats.belum} belum
                  </span>
                </div>
                <p className="text-[11px] text-sky-700/90">Rekap harian aktif</p>
              </div>
            </section>
          )}

          {/* Grafik Batang Kehadiran Hari Ini (if enabled) */}
          {pengaturan.tampilkan_grafik && (
            <section className="bg-white rounded-2xl shadow-sm border border-blue-100/80 p-4 sm:p-6 space-y-4 w-full overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    Grafik Kehadiran Hari Ini
                  </h3>
                  <p className="text-xs text-slate-500 truncate">
                    {formatIsoToIndonesian(todayIso)} · {activeScopeLabel}
                  </p>
                </div>
                <span className="text-xs font-mono-tabular text-blue-700 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-lg shrink-0">
                  Total {stats.total} siswa
                </span>
              </div>

              <div className="w-full grid grid-cols-5 gap-2 sm:gap-5 pt-3 items-end h-44 sm:h-52 border-b border-slate-100 pb-3">
                {chartItems.map((item) => {
                  const pct = Math.round((item.value / maxChartVal) * 100);
                  const heightPct = item.value === 0 ? 6 : Math.max(14, pct);
                  return (
                    <div
                      key={item.label}
                      className="flex flex-col items-center justify-end h-full gap-1.5 min-w-0"
                    >
                      <span className="text-xs font-bold font-mono-tabular text-slate-800">
                        {item.value}
                      </span>
                      <div className="w-full max-w-[56px] flex-1 flex items-end justify-center">
                        <div
                          className={`w-full rounded-t-xl transition-all duration-300 ${item.color}`}
                          style={{ height: `${heightPct}%` }}
                          title={`${item.label}: ${item.value} siswa`}
                        />
                      </div>
                      <span className="text-[11px] sm:text-xs font-medium text-slate-600 text-center truncate w-full">
                        <span className="sm:hidden">{item.short}</span>
                        <span className="hidden sm:inline">{item.label}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Quick Actions: Admin gets full Akses Cepat; Guru gets their accessible shortcuts */}
          {session.role === 'admin' ? (
            <section className="space-y-3">
              <h3 className="text-sm font-bold text-slate-700">Akses Cepat Administrator</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {adminQuickActions.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.page}
                      type="button"
                      onClick={() => onNavigate(item.page)}
                      className="group bg-white rounded-2xl shadow-sm border border-blue-100/80 hover:border-blue-300 p-4 sm:p-5 text-left transition-all flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                          <Icon className="w-4 h-4" />
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">{item.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : (
            <section className="space-y-3">
              <h3 className="text-sm font-bold text-slate-700">Akses Cepat Guru</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('daftar-hadir')}
                  className="bg-white rounded-2xl shadow-sm border border-blue-100/80 hover:border-blue-300 p-4 sm:p-5 text-left flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Daftar Hadir &amp; Scan QR</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Input presensi ({activeScopeLabel})
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-blue-600 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('monitoring')}
                  className="bg-white rounded-2xl shadow-sm border border-blue-100/80 hover:border-blue-300 p-4 sm:p-5 text-left flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Monitoring</p>
                    <p className="text-xs text-slate-500 mt-0.5">Pantau kehadiran siswa hari ini</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-blue-600 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('laporan')}
                  className="bg-white rounded-2xl shadow-sm border border-blue-100/80 hover:border-blue-300 p-4 sm:p-5 text-left flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Laporan Absensi</p>
                    <p className="text-xs text-slate-500 mt-0.5">Rekap harian, mingguan, bulanan &amp; Excel</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-blue-600 shrink-0" />
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
