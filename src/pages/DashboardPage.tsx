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

  const teacherClassFilter = useMemo(() => {
    if (session.role === 'guru' || session.role === 'wakel') {
      return (session.kelas_binaan || session.wali_kelas_dari || '').trim();
    }
    return '';
  }, [session]);

  const scopedSiswa = useMemo(() => {
    if (session.role === 'guru' && teacherClassFilter) {
      return siswa.filter(
        (s) => s.kelas.trim().toLowerCase() === teacherClassFilter.toLowerCase()
      );
    }
    if (session.role === 'wakel' && teacherClassFilter) {
      return siswa.filter(
        (s) => s.kelas.trim().toLowerCase() === teacherClassFilter.toLowerCase()
      );
    }
    return siswa;
  }, [siswa, session.role, teacherClassFilter]);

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
    { label: 'Hadir', value: stats.hadir, color: 'bg-emerald-500', soft: 'text-emerald-700 bg-emerald-50' },
    { label: 'Sakit', value: stats.sakit, color: 'bg-rose-500', soft: 'text-rose-700 bg-rose-50' },
    { label: 'Izin', value: stats.izin, color: 'bg-amber-500', soft: 'text-amber-700 bg-amber-50' },
    { label: 'Alpa', value: stats.alpa, color: 'bg-blue-500', soft: 'text-blue-700 bg-blue-50' },
    { label: 'Belum Absen', value: stats.belum, color: 'bg-slate-400', soft: 'text-slate-700 bg-slate-100' },
  ];
  const maxChartVal = Math.max(1, ...chartItems.map((c) => c.value));

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Welcome Banner */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          <SchoolLogo logoUrl={pengaturan.logo_url} schoolName={pengaturan.nama_lembaga} size="lg" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <span>{formatIsoToIndonesian(todayIso)}</span>
              {teacherClassFilter && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-theme-primary font-semibold">
                    Kelas Binaan: {teacherClassFilter}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Halo, {session.nama}
            </h2>
            <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
              {pengaturan.teks_sambutan || `Selamat datang di Sistem Absensi Digital ${pengaturan.nama_lembaga}.`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs space-y-1 min-w-[200px]">
            <p className="font-semibold text-slate-900">Jadwal Hari {todaySchedule.dayName}</p>
            {holidayInfo.isHoliday ? (
              <p className="text-red-600 font-semibold">{holidayInfo.reason}</p>
            ) : todaySchedule.schedule?.aktif ? (
              <p className="font-mono-tabular text-slate-600">
                Masuk {todaySchedule.schedule.jam_masuk} · Pulang {todaySchedule.schedule.jam_pulang}
              </p>
            ) : (
              <p className="text-slate-500">Hari Libur Rutin</p>
            )}
          </div>

          <button
            type="button"
            onClick={() => void loadTodayAbsensi()}
            disabled={loadingAbsensi}
            title="Segarkan statistik absensi hari ini"
            className="p-2.5 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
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
        <section className="bg-red-600 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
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
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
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
                    ? 'bg-red-50 text-red-700 border border-red-200'
                    : myStatusLabel === 'Hadir'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : myStatusLabel === 'Sakit'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : myStatusLabel === 'Izin'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : myStatusLabel === 'Alpa'
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                }`}
              >
                {holidayInfo.isHoliday ? 'HARI LIBUR' : myStatusLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <p className="text-xs text-slate-500 font-medium">Jam Datang</p>
                <p className="text-2xl font-bold font-mono-tabular text-slate-900">
                  {myTodayRecord?.jam_datang || '--:--'}
                </p>
                {myTodayRecord?.keterangan_waktu && (
                  <p className="text-xs text-slate-600">{myTodayRecord.keterangan_waktu}</p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <p className="text-xs text-slate-500 font-medium">Jam Pulang</p>
                <p className="text-2xl font-bold font-mono-tabular text-slate-900">
                  {myTodayRecord?.jam_pulang || '--:--'}
                </p>
                <p className="text-xs text-slate-500">
                  {myTodayRecord?.jam_pulang ? 'Tercatat pulang' : 'Belum scan pulang'}
                </p>
              </div>
            </div>
          </div>

          <div className="md:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-theme-soft text-theme-primary flex items-center justify-center">
                <IdCard className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Kartu Pelajar QR Code</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Gunakan Kartu Pelajar Digital Anda untuk melakukan scan absensi masuk dan pulang di gerbang sekolah.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kartu-saya')}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-theme-primary rounded-xl inline-flex items-center justify-center gap-2"
            >
              Buka Kartu Saya
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* ROLE ADMIN, GURU, WAKEL: 5 Kartu Statistik (if enabled) */}
          {pengaturan.tampilkan_statistik && (
            <section
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4"
              aria-label="Statistik Kehadiran Hari Ini"
            >
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-medium">Total Siswa</span>
                  <Users className="w-4 h-4 text-theme-primary" />
                </div>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">{stats.total}</p>
                <p className="text-xs text-slate-500">
                  {teacherClassFilter ? `Kelas ${teacherClassFilter}` : 'Seluruh kelas'}
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                <div className="flex items-center justify-between text-emerald-700">
                  <span className="text-xs font-semibold">Hadir</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-bold text-emerald-700 tabular-nums">{stats.hadir}</p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {stats.total > 0 ? `${Math.round((stats.hadir / stats.total) * 100)}% hadir` : '0%'}
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                <div className="flex items-center justify-between text-rose-700">
                  <span className="text-xs font-semibold">Sakit</span>
                  <UserMinus className="w-4 h-4 text-rose-600" />
                </div>
                <p className="text-2xl font-bold text-rose-700 tabular-nums">{stats.sakit}</p>
                <p className="text-xs text-slate-500">Tercatat hari ini</p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                <div className="flex items-center justify-between text-amber-700">
                  <span className="text-xs font-semibold">Izin</span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <p className="text-2xl font-bold text-amber-700 tabular-nums">{stats.izin}</p>
                <p className="text-xs text-slate-500">Tercatat hari ini</p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 col-span-2 sm:col-span-1">
                <div className="flex items-center justify-between text-blue-700">
                  <span className="text-xs font-semibold">Alpa</span>
                  <UserX className="w-4 h-4 text-blue-600" />
                </div>
                <p className="text-2xl font-bold text-blue-700 tabular-nums">{stats.alpa}</p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {stats.belum} belum absen
                </p>
              </div>
            </section>
          )}

          {/* Grafik Batang Kehadiran Hari Ini (if enabled) */}
          {pengaturan.tampilkan_grafik && (
            <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Grafik Kehadiran Hari Ini
                  </h3>
                  <p className="text-xs text-slate-500">
                    Distribusi status presensi siswa pada {formatIsoToIndonesian(todayIso)}
                    {teacherClassFilter ? ` · Kelas ${teacherClassFilter}` : ''}
                  </p>
                </div>
                <span className="text-xs font-mono-tabular text-slate-500">
                  Total {stats.total} siswa
                </span>
              </div>

              <div className="grid grid-cols-5 gap-3 sm:gap-6 pt-4 items-end h-52 border-b border-slate-100 pb-3">
                {chartItems.map((item) => {
                  const pct = Math.round((item.value / maxChartVal) * 100);
                  const heightPct = item.value === 0 ? 4 : Math.max(12, pct);
                  return (
                    <div
                      key={item.label}
                      className="flex flex-col items-center justify-end h-full gap-2"
                    >
                      <span className="text-xs font-bold font-mono-tabular text-slate-800">
                        {item.value}
                      </span>
                      <div className="w-full max-w-[64px] flex-1 flex items-end justify-center">
                        <div
                          className={`w-full rounded-t-xl transition-all duration-300 ${item.color}`}
                          style={{ height: `${heightPct}%` }}
                          title={`${item.label}: ${item.value} siswa`}
                        />
                      </div>
                      <span className="text-xs font-medium text-slate-600 text-center truncate max-w-full">
                        {item.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Quick Actions: Specifically Admin gets full Akses Cepat; Guru & Wakel get their accessible shortcuts */}
          {session.role === 'admin' ? (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-700">Akses Cepat Administrator</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {adminQuickActions.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.page}
                      type="button"
                      onClick={() => onNavigate(item.page)}
                      className="group bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-5 text-left transition-all flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-9 h-9 rounded-xl bg-theme-soft text-theme-primary flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-800 group-hover:translate-x-0.5 transition-all" />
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
              <h3 className="text-sm font-semibold text-slate-700">Akses Cepat</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {session.role === 'guru' && (
                  <>
                    <button
                      type="button"
                      onClick={() => onNavigate('daftar-hadir')}
                      className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-5 text-left flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">Daftar Hadir &amp; Scan QR</p>
                        <p className="text-xs text-slate-500 mt-0.5">Input presensi kelas {teacherClassFilter || 'aktif'}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('monitoring')}
                      className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-5 text-left flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">Monitoring</p>
                        <p className="text-xs text-slate-500 mt-0.5">Pantau kehadiran siswa hari ini</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('laporan')}
                  className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-5 text-left flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Laporan Absensi</p>
                    <p className="text-xs text-slate-500 mt-0.5">Rekap harian, mingguan, bulanan &amp; Excel</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
