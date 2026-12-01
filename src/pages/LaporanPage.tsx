import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Loader2,
  Lock,
  RefreshCw,
  X,
} from 'lucide-react';
import { getAbsensiApi } from '../services/gasApi';
import {
  AbsensiRecord,
  HariLibur,
  JadwalHarian,
  Kelas,
  Pengaturan,
  Siswa,
  UserSession,
} from '../types';
import {
  BULAN_INDONESIA,
  formatIsoToDdMmYyyy,
  getMonthDatesIso,
  getTodayIso,
  getWeekDatesIso,
  isDateHoliday,
  isFutureDate,
  normalizeAttendanceStatus,
} from '../utils/attendance';
import {
  LaporanMode,
  exportLaporanExcelFormatted,
} from '../utils/exportLaporanExcel';
import {
  formatKelasLabel,
  getTeacherAssignedClasses,
  matchesClass,
} from '../utils/teacherScope';

interface LaporanPageProps {
  apiUrl: string;
  session: UserSession;
  pengaturan: Pengaturan;
  kelasList: Kelas[];
  siswaList: Siswa[];
  jadwal: JadwalHarian[];
  hariLibur: HariLibur[];
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export const LaporanPage: React.FC<LaporanPageProps> = ({
  apiUrl,
  session,
  pengaturan,
  kelasList,
  siswaList,
  jadwal,
  hariLibur,
  onNotify,
}) => {
  const assignedClasses = useMemo(() => getTeacherAssignedClasses(session), [session]);
  const isSingleLockedGuru = session.role === 'guru' && assignedClasses.length === 1;
  const isMultiAssignedGuru = session.role === 'guru' && assignedClasses.length > 1;
  const lockedTeacherClass = isSingleLockedGuru ? assignedClasses[0] : '';

  const todayIso = getTodayIso();
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  const [mode, setMode] = useState<LaporanMode>('harian');
  const [kelasFilter, setKelasFilter] = useState<string>(() => {
    if (isSingleLockedGuru || isMultiAssignedGuru) return assignedClasses[0];
    return kelasList[0]?.nama_kelas || 'ALL';
  });

  const [dailyDate, setDailyDate] = useState<string>(todayIso);
  const [weeklyStartDate, setWeeklyStartDate] = useState<string>(todayIso);
  const [selectedBulan, setSelectedBulan] = useState<number>(currentMonth);
  const [selectedTahun, setSelectedTahun] = useState<number>(currentYear);

  const [records, setRecords] = useState<AbsensiRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Pre-Export Modal for Guru Kelas Name & NIP
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [guruNama, setGuruNama] = useState('');
  const [guruNip, setGuruNip] = useState('');
  const [tempatTanggal, setTempatTanggal] = useState(
    `Kromengan, ............................ ${currentYear}.`
  );
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (isSingleLockedGuru) {
      setKelasFilter(assignedClasses[0]);
    } else if (isMultiAssignedGuru) {
      setKelasFilter((prev) =>
        assignedClasses.some((c) => matchesClass(c, prev)) ? prev : assignedClasses[0]
      );
    }
  }, [isSingleLockedGuru, isMultiAssignedGuru, assignedClasses]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    kelasList.forEach((k) => k.nama_kelas && set.add(k.nama_kelas));
    siswaList.forEach((s) => s.kelas && set.add(s.kelas));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [kelasList, siswaList]);

  const selectableClasses = useMemo(() => {
    if (isMultiAssignedGuru) return assignedClasses;
    return availableClasses;
  }, [isMultiAssignedGuru, assignedClasses, availableClasses]);

  const activeDates = useMemo(() => {
    if (mode === 'harian') return [dailyDate];
    if (mode === 'mingguan') return getWeekDatesIso(weeklyStartDate);
    return getMonthDatesIso(selectedTahun, selectedBulan);
  }, [mode, dailyDate, weeklyStartDate, selectedBulan, selectedTahun]);

  const startDate = activeDates[0] || todayIso;
  const endDate = activeDates[activeDates.length - 1] || todayIso;

  const loadLaporanData = useCallback(async () => {
    if (!apiUrl || !startDate || !endDate) return;
    setLoading(true);
    try {
      const data = await getAbsensiApi(apiUrl, startDate, endDate);
      setRecords(data);
    } catch (err) {
      onNotify(
        'error',
        'Gagal memuat laporan absensi',
        err instanceof Error ? err.message : 'Periksa koneksi Google Sheets.'
      );
    } finally {
      setLoading(false);
    }
  }, [apiUrl, startDate, endDate, onNotify]);

  useEffect(() => {
    void loadLaporanData();
  }, [loadLaporanData]);

  const effectiveKelasFilter = lockedTeacherClass || kelasFilter;
  const kelasLabel = effectiveKelasFilter === 'ALL' ? 'Semua Kelas' : effectiveKelasFilter;

  const scopedSiswa = useMemo(() => {
    if (effectiveKelasFilter === 'ALL') return siswaList;
    return siswaList.filter((s) => matchesClass(s.kelas, effectiveKelasFilter));
  }, [siswaList, effectiveKelasFilter]);

  const recordLookup = useMemo(() => {
    const map = new Map<string, AbsensiRecord>();
    records.forEach((r) => {
      if (r.nisn && r.tanggal) {
        map.set(`${r.nisn.trim()}::${r.tanggal}`, r);
      }
    });
    return map;
  }, [records]);

  const statusCodeLookup = useMemo(() => {
    const map = new Map<string, 'H' | 'S' | 'I' | 'A' | ''>();
    scopedSiswa.forEach((s) => {
      activeDates.forEach((dIso) => {
        const key = `${s.nisn.trim()}::${dIso}`;
        const rec = recordLookup.get(key);
        if (!rec) {
          map.set(key, '');
          return;
        }
        const norm = normalizeAttendanceStatus(rec.status);
        if (norm === 'Hadir') map.set(key, 'H');
        else if (norm === 'Sakit') map.set(key, 'S');
        else if (norm === 'Izin') map.set(key, 'I');
        else if (norm === 'Alpa') map.set(key, 'A');
        else map.set(key, '');
      });
    });
    return map;
  }, [scopedSiswa, activeDates, recordLookup]);

  const openExportDialog = () => {
    const matchedClass = kelasList.find((k) => matchesClass(k.nama_kelas, effectiveKelasFilter));
    setGuruNama(matchedClass?.wali_kelas || (session.role !== 'admin' ? session.nama : ''));
    setGuruNip('');
    setExportModalOpen(true);
  };

  const handleConfirmExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setExporting(true);
    try {
      await exportLaporanExcelFormatted({
        mode,
        kelasLabel,
        pengaturan,
        dates: activeDates,
        siswaList: scopedSiswa,
        statusLookup: statusCodeLookup,
        jadwal,
        hariLibur,
        guruKelasNama: guruNama.trim(),
        guruKelasNip: guruNip.trim(),
        tempatTanggal: tempatTanggal.trim(),
        selectedBulan,
        selectedTahun,
      });
      setExportModalOpen(false);
      onNotify('success', 'Laporan Excel diunduh', `File daftar hadir (${mode}) berhasil diekspor.`);
    } catch (err) {
      onNotify(
        'error',
        'Gagal mengekspor Excel',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat membuat file Excel.'
      );
    } finally {
      setExporting(false);
    }
  };

  const yearOptions = useMemo(() => {
    return [currentYear - 2, currentYear - 1, currentYear, currentYear + 1];
  }, [currentYear]);

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5">
      {/* Top Mode Tabs & Filters */}
      <div className="bg-white border border-blue-100/80 rounded-2xl shadow-sm p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* 3 Tabs */}
          <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-full sm:w-auto">
            {(
              [
                { id: 'harian', short: 'Harian', label: 'Laporan Harian' },
                { id: 'mingguan', short: 'Mingguan', label: 'Laporan Mingguan' },
                { id: 'bulanan', short: 'Bulanan', label: 'Laporan Bulanan' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`px-2 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all whitespace-nowrap text-center ${
                  mode === tab.id
                    ? 'bg-theme-primary text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="sm:hidden">{tab.short}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Export Excel Button */}
          <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadLaporanData()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Muat Ulang
            </button>
            <button
              type="button"
              onClick={openExportDialog}
              disabled={scopedSiswa.length === 0}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Export Excel
            </button>
          </div>
        </div>

        {/* Dynamic Period & Class Filters */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 pt-3 border-t border-slate-100">
          {isSingleLockedGuru ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold bg-blue-50 border border-blue-100 rounded-xl text-blue-800 self-start">
              <Lock className="w-3.5 h-3.5 text-blue-600" />
              {formatKelasLabel(lockedTeacherClass)}
            </div>
          ) : (
            <select
              value={kelasFilter}
              onChange={(e) => setKelasFilter(e.target.value)}
              aria-label="Filter kelas laporan"
              className="w-full sm:w-auto px-3.5 py-2.5 sm:py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-blue-600"
            >
              {!isMultiAssignedGuru && <option value="ALL">Semua Kelas</option>}
              {selectableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {formatKelasLabel(cls)}
                </option>
              ))}
            </select>
          )}

          {mode === 'harian' && (
            <div className="flex items-center gap-2">
              <label htmlFor="lap-harian" className="text-xs font-medium text-slate-600 shrink-0">
                Tanggal:
              </label>
              <input
                id="lap-harian"
                type="date"
                value={dailyDate}
                onChange={(e) => setDailyDate(e.target.value)}
                className="flex-1 sm:flex-none px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono-tabular bg-white focus:outline-none focus:border-blue-600"
              />
            </div>
          )}

          {mode === 'mingguan' && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="flex items-center gap-2">
                <label htmlFor="lap-mingguan" className="text-xs font-medium text-slate-600 shrink-0">
                  Mulai Minggu:
                </label>
                <input
                  id="lap-mingguan"
                  type="date"
                  value={weeklyStartDate}
                  onChange={(e) => setWeeklyStartDate(e.target.value)}
                  className="flex-1 sm:flex-none px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono-tabular bg-white focus:outline-none focus:border-blue-600"
                />
              </div>
              <span className="text-[11px] sm:text-xs text-slate-500 font-mono-tabular">
                (Sen {formatIsoToDdMmYyyy(startDate)} – Min {formatIsoToDdMmYyyy(endDate)})
              </span>
            </div>
          )}

          {mode === 'bulanan' && (
            <div className="grid grid-cols-2 sm:flex items-center gap-2">
              <select
                value={selectedBulan}
                onChange={(e) => setSelectedBulan(Number(e.target.value))}
                aria-label="Pilih bulan"
                className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-blue-600"
              >
                {BULAN_INDONESIA.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={selectedTahun}
                onChange={(e) => setSelectedTahun(Number(e.target.value))}
                aria-label="Pilih tahun"
                className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white font-mono-tabular focus:outline-none focus:border-blue-600"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Report Table Viewport */}
      <div className="bg-white border border-blue-100/80 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            Mengambil data absensi dari Google Sheets...
          </div>
        ) : scopedSiswa.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">
            Tidak ada siswa ditemukan pada kelas terpilih.
          </div>
        ) : mode === 'harian' ? (
          /* HARIAN DETAIL (Mobile Cards + Desktop Table) */
          (() => {
            const hol = isDateHoliday(dailyDate, jadwal, hariLibur);
            const fut = isFutureDate(dailyDate);
            return (
              <>
                {hol.isHoliday && (
                  <div className="px-4 sm:px-5 py-3 bg-rose-50 border-b border-rose-200 text-xs font-semibold text-rose-700">
                    Tanggal {formatIsoToDdMmYyyy(dailyDate)} ditandai sebagai Hari Libur: {hol.reason}
                  </div>
                )}

                {/* Mobile Cards for Harian */}
                <div className="md:hidden divide-y divide-slate-100">
                  {scopedSiswa.map((s, idx) => {
                    const rec = recordLookup.get(`${s.nisn.trim()}::${dailyDate}`);
                    const statusLabel = hol.isHoliday
                      ? 'Libur (L)'
                      : fut
                        ? '-'
                        : rec
                          ? normalizeAttendanceStatus(rec.status)
                          : 'Alpa';

                    const badgeCls = hol.isHoliday
                      ? 'bg-rose-100 text-rose-700'
                      : statusLabel === 'Hadir'
                        ? 'bg-emerald-50 text-emerald-700'
                        : statusLabel === 'Sakit'
                          ? 'bg-rose-50 text-rose-700'
                          : statusLabel === 'Izin'
                            ? 'bg-amber-50 text-amber-800'
                            : fut
                              ? 'bg-slate-100 text-slate-400'
                              : 'bg-indigo-50 text-indigo-700';

                    return (
                      <div
                        key={`mob-${s.id}-${s.nisn}`}
                        className={`p-3.5 flex items-center justify-between gap-3 ${
                          hol.isHoliday ? 'bg-rose-50/30' : ''
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-slate-400 tabular-nums shrink-0">
                              {idx + 1}.
                            </span>
                            <p className="text-sm font-semibold text-slate-900 truncate">{s.nama}</p>
                          </div>
                          <p className="text-xs text-slate-500 font-mono-tabular truncate">
                            {s.nisn} · Kelas {s.kelas}
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono-tabular">
                            Datang: <strong className="text-slate-700">{rec?.jam_datang || '--:--'}</strong> ·
                            Pulang: <strong className="text-slate-700">{rec?.jam_pulang || '--:--'}</strong>
                          </p>
                        </div>

                        <span className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold shrink-0 ${badgeCls}`}>
                          {statusLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table for Harian */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4 w-12">No</th>
                        <th className="py-3 px-4">NISN</th>
                        <th className="py-3 px-4">Nama</th>
                        <th className="py-3 px-4">Kelas</th>
                        <th className="py-3 px-4">Jam Datang</th>
                        <th className="py-3 px-4">Jam Pulang</th>
                        <th className="py-3 px-4">Keterangan Waktu</th>
                        <th className="py-3 px-4 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {scopedSiswa.map((s, idx) => {
                        const rec = recordLookup.get(`${s.nisn.trim()}::${dailyDate}`);
                        const statusLabel = hol.isHoliday
                          ? 'Libur (L)'
                          : fut
                            ? '-'
                            : rec
                              ? normalizeAttendanceStatus(rec.status)
                              : 'Alpa / Belum Absen';

                        return (
                          <tr key={`${s.id}-${s.nisn}`} className={hol.isHoliday ? 'bg-rose-50/40' : 'hover:bg-slate-50/80'}>
                            <td className="py-2.5 px-4 text-xs text-slate-500 tabular-nums">{idx + 1}</td>
                            <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-700">{s.nisn}</td>
                            <td className="py-2.5 px-4 font-semibold text-slate-900">{s.nama}</td>
                            <td className="py-2.5 px-4 text-slate-700">{s.kelas}</td>
                            <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-700">
                              {rec?.jam_datang || '--:--'}
                            </td>
                            <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-700">
                              {rec?.jam_pulang || '--:--'}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-600">
                              {rec?.keterangan_waktu || '-'}
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <span
                                className={`inline-block px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                  hol.isHoliday
                                    ? 'bg-rose-100 text-rose-700'
                                    : statusLabel === 'Hadir'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : statusLabel === 'Sakit'
                                        ? 'bg-rose-50 text-rose-700'
                                        : statusLabel === 'Izin'
                                          ? 'bg-amber-50 text-amber-800'
                                          : fut
                                            ? 'bg-slate-100 text-slate-400'
                                            : 'bg-indigo-50 text-indigo-700'
                                }`}
                              >
                                {statusLabel}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()
        ) : (
          /* MINGGUAN & BULANAN MATRIX TABLE WITH STICKY LEFT COLUMNS */
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-700 font-semibold">
                  <th
                    rowSpan={2}
                    className="sticky left-0 z-20 bg-slate-50 py-2.5 px-2 border-r border-slate-200 w-10 min-w-[40px] max-w-[40px] text-center"
                  >
                    No
                  </th>
                  <th
                    rowSpan={2}
                    className="sticky left-[40px] z-20 bg-slate-50 py-2.5 px-3 border-r border-slate-200 min-w-[148px] sm:min-w-[200px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]"
                  >
                    Nama Siswa
                  </th>
                  <th
                    colSpan={activeDates.length}
                    className="py-1.5 px-2 text-center border-b border-r border-slate-200 bg-blue-50 text-blue-900"
                  >
                    Tanggal
                  </th>
                  <th colSpan={3} className="py-1.5 px-2 text-center border-b border-slate-200 bg-amber-50 text-amber-900">
                    Keterangan
                  </th>
                </tr>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700">
                  {activeDates.map((dIso) => {
                    const hol = isDateHoliday(dIso, jadwal, hariLibur);
                    const dayNum = Number(dIso.split('-')[2]);
                    return (
                      <th
                        key={dIso}
                        title={hol.isHoliday ? `${dIso}: ${hol.reason}` : dIso}
                        className={`py-1.5 px-1.5 text-center border-r border-slate-200 min-w-[28px] font-mono-tabular ${
                          hol.isHoliday ? 'bg-rose-100 text-rose-700' : 'bg-blue-50/60'
                        }`}
                      >
                        {dayNum}
                      </th>
                    );
                  })}
                  <th className="py-1.5 px-2 text-center bg-amber-50/70 border-r border-slate-200 w-9">S</th>
                  <th className="py-1.5 px-2 text-center bg-amber-50/70 border-r border-slate-200 w-9">I</th>
                  <th className="py-1.5 px-2 text-center bg-amber-50/70 w-9">A</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedSiswa.map((s, idx) => {
                  let sTotal = 0;
                  let iTotal = 0;
                  let aTotal = 0;

                  return (
                    <tr key={`${s.id}-${s.nisn}`} className="group hover:bg-slate-50/80">
                      <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 py-2 px-2 text-center text-slate-500 border-r border-slate-100 w-10 min-w-[40px] max-w-[40px] tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="sticky left-[40px] z-10 bg-white group-hover:bg-slate-50 py-2 px-3 font-semibold text-slate-900 border-r border-slate-100 whitespace-nowrap max-w-[165px] sm:max-w-none truncate shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">
                        {s.nama}
                      </td>
                      {activeDates.map((dIso) => {
                        const hol = isDateHoliday(dIso, jadwal, hariLibur);
                        if (hol.isHoliday) {
                          return (
                            <td
                              key={dIso}
                              title={hol.reason}
                              className="py-2 px-1 text-center font-bold bg-rose-50 text-rose-600 border-r border-slate-100"
                            >
                              L
                            </td>
                          );
                        }
                        if (isFutureDate(dIso)) {
                          return (
                            <td
                              key={dIso}
                              className="py-2 px-1 text-center text-slate-300 border-r border-slate-100"
                            >
                              {/* future */}
                            </td>
                          );
                        }

                        const code = statusCodeLookup.get(`${s.nisn.trim()}::${dIso}`) || 'A';
                        if (code === 'S') sTotal += 1;
                        else if (code === 'I') iTotal += 1;
                        else if (code === 'A') aTotal += 1;

                        const cellClass =
                          code === 'H'
                            ? 'bg-emerald-50 text-emerald-700 font-bold'
                            : code === 'S'
                              ? 'bg-rose-100 text-rose-800 font-bold'
                              : code === 'I'
                                ? 'bg-amber-100 text-amber-900 font-bold'
                                : 'bg-indigo-50 text-indigo-700 font-bold';

                        return (
                          <td
                            key={dIso}
                            className={`py-2 px-1 text-center border-r border-slate-100 ${cellClass}`}
                          >
                            {code}
                          </td>
                        );
                      })}
                      <td className="py-2 px-2 text-center font-bold tabular-nums border-r border-slate-100">
                        {sTotal}
                      </td>
                      <td className="py-2 px-2 text-center font-bold tabular-nums border-r border-slate-100">
                        {iTotal}
                      </td>
                      <td className="py-2 px-2 text-center font-bold tabular-nums">
                        {aTotal}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Legend Bar */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 px-1">
        <span>Keterangan Matriks:</span>
        <span><strong className="text-emerald-700">H</strong> = Hadir</span>
        <span><strong className="text-rose-700">S</strong> = Sakit</span>
        <span><strong className="text-amber-700">I</strong> = Izin</span>
        <span><strong className="text-indigo-700">A</strong> = Alpa / Belum Absen</span>
        <span><strong className="text-rose-600">L</strong> = Hari Libur</span>
      </div>

      {/* Pre-Export Signature Confirmation Modal */}
      {exportModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Konfirmasi Tanda Tangan Export Excel
              </h3>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                disabled={exporting}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmExport} className="p-6 space-y-4">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                <p>
                  Kepala Sekolah: <strong className="text-slate-900">{pengaturan.nama_kepsek || '-'}</strong>
                </p>
                <p className="font-mono-tabular">NIP: {pengaturan.nip_kepsek || '-'}</p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="exp-tempat" className="block text-sm font-medium text-slate-700">
                  Tempat &amp; Tanggal Tanda Tangan
                </label>
                <input
                  id="exp-tempat"
                  type="text"
                  value={tempatTanggal}
                  onChange={(e) => setTempatTanggal(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="exp-guru" className="block text-sm font-medium text-slate-700">
                  Nama Guru Kelas {kelasLabel === 'Semua Kelas' ? '' : kelasLabel}
                </label>
                <input
                  id="exp-guru"
                  type="text"
                  value={guruNama}
                  onChange={(e) => setGuruNama(e.target.value)}
                  placeholder="Nama lengkap guru kelas"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="exp-nip" className="block text-sm font-medium text-slate-700">
                  NIP Guru Kelas
                </label>
                <input
                  id="exp-nip"
                  type="text"
                  value={guruNip}
                  onChange={(e) => setGuruNip(e.target.value)}
                  placeholder="Opsional, isi '-' jika tidak ada"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl font-mono-tabular focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setExportModalOpen(false)}
                  disabled={exporting}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={exporting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
                  Unduh Excel (.xlsx)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
