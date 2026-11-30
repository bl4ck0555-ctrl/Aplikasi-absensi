import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Lock,
  RefreshCw,
  Search,
} from 'lucide-react';
import { getAbsensiApi, updateStatusAbsensiApi } from '../services/gasApi';
import { AbsensiRecord, Kelas, Siswa, UserSession } from '../types';
import { getTodayIso, normalizeAttendanceStatus } from '../utils/attendance';

interface MonitoringPageProps {
  apiUrl: string;
  session: UserSession;
  kelasList: Kelas[];
  siswaList: Siswa[];
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const STATUS_OPTIONS = ['Belum Absen', 'Hadir', 'Sakit', 'Izin', 'Alpa'] as const;

export const MonitoringPage: React.FC<MonitoringPageProps> = ({
  apiUrl,
  session,
  kelasList,
  siswaList,
  onNotify,
}) => {
  const lockedTeacherClass =
    session.role === 'guru'
      ? (session.kelas_binaan || session.wali_kelas_dari || '').trim()
      : '';

  const [tanggal, setTanggal] = useState<string>(() => getTodayIso());
  const [kelasFilter, setKelasFilter] = useState<string>(() => lockedTeacherClass || 'ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState(15);
  const [currentPage, setCurrentPage] = useState(1);

  const [absensiList, setAbsensiList] = useState<AbsensiRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingNisn, setUpdatingNisn] = useState<string | null>(null);

  useEffect(() => {
    if (lockedTeacherClass) {
      setKelasFilter(lockedTeacherClass);
    }
  }, [lockedTeacherClass]);

  const loadMonitoring = useCallback(async () => {
    if (!apiUrl || !tanggal) return;
    setLoading(true);
    try {
      const rows = await getAbsensiApi(apiUrl, tanggal, tanggal);
      setAbsensiList(rows);
    } catch (err) {
      onNotify(
        'error',
        'Gagal memuat monitoring',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat membaca Google Sheets.'
      );
    } finally {
      setLoading(false);
    }
  }, [apiUrl, tanggal, onNotify]);

  useEffect(() => {
    void loadMonitoring();
  }, [loadMonitoring]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    kelasList.forEach((k) => k.nama_kelas && set.add(k.nama_kelas));
    siswaList.forEach((s) => s.kelas && set.add(s.kelas));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [kelasList, siswaList]);

  const absensiByNisn = useMemo(() => {
    const map = new Map<string, AbsensiRecord>();
    absensiList.forEach((rec) => {
      if (rec.nisn) map.set(rec.nisn.trim(), rec);
    });
    return map;
  }, [absensiList]);

  const combinedRows = useMemo(() => {
    const activeKelas = lockedTeacherClass || kelasFilter;
    const q = search.trim().toLowerCase();

    return siswaList
      .map((s) => {
        const rec = absensiByNisn.get(s.nisn.trim());
        const normalizedStatus = rec
          ? normalizeAttendanceStatus(rec.status)
          : 'Belum Absen';
        return {
          siswa: s,
          record: rec,
          status: normalizedStatus,
        };
      })
      .filter((row) => {
        if (
          activeKelas !== 'ALL' &&
          row.siswa.kelas.trim().toLowerCase() !== activeKelas.toLowerCase()
        ) {
          return false;
        }
        if (statusFilter !== 'ALL' && row.status !== statusFilter) {
          return false;
        }
        if (q) {
          return (
            row.siswa.nama.toLowerCase().includes(q) ||
            row.siswa.nisn.toLowerCase().includes(q)
          );
        }
        return true;
      });
  }, [siswaList, absensiByNisn, lockedTeacherClass, kelasFilter, statusFilter, search]);

  useEffect(() => {
    setCurrentPage(1);
  }, [kelasFilter, statusFilter, search, pageSize, tanggal]);

  const totalPages = Math.max(1, Math.ceil(combinedRows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return combinedRows.slice(start, start + pageSize);
  }, [combinedRows, safePage, pageSize]);

  const handleStatusChange = async (siswa: Siswa, newStatus: string) => {
    setUpdatingNisn(siswa.nisn);
    try {
      await updateStatusAbsensiApi(apiUrl, {
        tanggal,
        nisn: siswa.nisn,
        nama: siswa.nama,
        kelas: siswa.kelas,
        status: newStatus,
        input_oleh: session.nama,
      });

      setAbsensiList((prev) => {
        const idx = prev.findIndex((r) => r.nisn.trim() === siswa.nisn.trim());
        const updatedRec: AbsensiRecord = {
          ...(idx >= 0 ? prev[idx] : { jam_datang: '', jam_pulang: '' }),
          tanggal,
          nisn: siswa.nisn,
          nama: siswa.nama,
          kelas: siswa.kelas,
          status: newStatus,
          input_oleh: session.nama,
        };
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = updatedRec;
          return copy;
        }
        return [...prev, updatedRec];
      });

      onNotify('success', 'Status diperbarui', `${siswa.nama} diubah menjadi ${newStatus}.`);
    } catch (err) {
      onNotify(
        'error',
        'Gagal memperbarui status',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim ke Google Sheets.'
      );
    } finally {
      setUpdatingNisn(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau NISN..."
                className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
              />
            </div>

            {lockedTeacherClass ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold bg-slate-100 border border-slate-200 rounded-xl text-slate-800">
                <Lock className="w-3.5 h-3.5 text-slate-500" />
                Kelas {lockedTeacherClass}
              </div>
            ) : (
              <select
                value={kelasFilter}
                onChange={(e) => setKelasFilter(e.target.value)}
                aria-label="Filter kelas"
                className="px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                <option value="ALL">Semua Kelas</option>
                {availableClasses.map((c) => (
                  <option key={c} value={c}>
                    Kelas {c}
                  </option>
                ))}
              </select>
            )}

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter status"
              className="px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white"
            >
              <option value="ALL">Semua Status</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono-tabular bg-white"
            />
          </div>

          <button
            type="button"
            onClick={() => void loadMonitoring()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Segarkan
          </button>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
          <span className="tabular-nums">
            Menampilkan <strong>{combinedRows.length}</strong> siswa pada tanggal{' '}
            <span className="font-mono-tabular">{tanggal}</span>
          </span>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className="px-2 py-1 border border-slate-300 rounded-lg bg-white font-mono-tabular"
          >
            <option value={15}>15 / hal</option>
            <option value={30}>30 / hal</option>
            <option value={50}>50 / hal</option>
          </select>
        </div>
      </div>

      {/* Monitoring Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {loading && absensiList.length === 0 ? (
          <div className="p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            Memuat data monitoring...
          </div>
        ) : paginatedRows.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">
            Tidak ada data siswa yang sesuai dengan filter monitoring.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-12">No</th>
                  <th className="py-3 px-4">NISN</th>
                  <th className="py-3 px-4">Nama Siswa</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4">Datang</th>
                  <th className="py-3 px-4">Pulang</th>
                  <th className="py-3 px-4 text-right w-48">Ubah Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedRows.map((row, idx) => {
                  const rowNum = (safePage - 1) * pageSize + idx + 1;
                  const isUpdating = updatingNisn === row.siswa.nisn;

                  const selectStyle =
                    row.status === 'Hadir'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : row.status === 'Sakit'
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : row.status === 'Izin'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : row.status === 'Alpa'
                            ? 'bg-blue-50 text-blue-800 border-blue-200'
                            : 'bg-slate-50 text-slate-700 border-slate-300';

                  return (
                    <tr key={`${row.siswa.id}-${row.siswa.nisn}`} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">{rowNum}</td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700">
                        {row.siswa.nisn}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{row.siswa.nama}</td>
                      <td className="py-3 px-4 text-slate-700">{row.siswa.kelas}</td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700">
                        {row.record?.jam_datang || '--:--'}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700">
                        {row.record?.jam_pulang || '--:--'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {isUpdating && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" />}
                          <select
                            value={row.status}
                            disabled={isUpdating}
                            onChange={(e) => void handleStatusChange(row.siswa, e.target.value)}
                            aria-label={`Ubah status ${row.siswa.nama}`}
                            className={`px-3 py-1.5 text-xs font-semibold border rounded-lg focus:outline-none ${selectStyle}`}
                          >
                            {STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st} className="bg-white text-slate-900">
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {combinedRows.length > 0 && (
          <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
            <span className="tabular-nums">
              Halaman <strong>{safePage}</strong> dari <strong>{totalPages}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg disabled:opacity-40"
              >
                Berikutnya
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
