import React, { useEffect, useState } from 'react';
import {
  Archive,
  CalendarDays,
  Clock,
  Loader2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import {
  addHariLiburApi,
  archiveAndResetApi,
  deleteHariLiburApi,
  saveJadwalApi,
} from '../services/gasApi';
import { HariLibur, JadwalHarian } from '../types';

interface KelolaAbsenPageProps {
  apiUrl: string;
  tahunAjaran: string;
  jadwalList: JadwalHarian[];
  hariLiburList: HariLibur[];
  onDataMutated: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

function formatDateId(iso: string): string {
  if (!iso) return '-';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getDurationDays(start: string, end: string): number {
  if (!start || !end) return 1;
  const s = new Date(start);
  const e = new Date(end);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 1;
  const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, diff);
}

export const KelolaAbsenPage: React.FC<KelolaAbsenPageProps> = ({
  apiUrl,
  tahunAjaran,
  jadwalList,
  hariLiburList,
  onDataMutated,
  onNotify,
}) => {
  const [jadwal, setJadwal] = useState<JadwalHarian[]>(jadwalList);
  const [savingJadwal, setSavingJadwal] = useState(false);

  const [tglMulai, setTglMulai] = useState('');
  const [tglSelesai, setTglSelesai] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [addingLibur, setAddingLibur] = useState(false);

  const [deleteLiburTarget, setDeleteLiburTarget] = useState<HariLibur | null>(null);
  const [deletingLibur, setDeletingLibur] = useState(false);

  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    setJadwal(jadwalList);
  }, [jadwalList]);

  const updateDayField = <K extends keyof JadwalHarian>(
    index: number,
    field: K,
    value: JadwalHarian[K]
  ) => {
    setJadwal((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const handleSaveJadwal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingJadwal(true);
    try {
      await saveJadwalApi(apiUrl, jadwal);
      onNotify('success', 'Jadwal absensi disimpan', 'Pengaturan jam masuk dan pulang Senin–Minggu diperbarui.');
      await onDataMutated();
    } catch (err) {
      onNotify(
        'error',
        'Gagal menyimpan jadwal',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan jadwal.'
      );
    } finally {
      setSavingJadwal(false);
    }
  };

  const handleAddHariLibur = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tglMulai || !keterangan.trim()) {
      onNotify('error', 'Data libur belum lengkap', 'Tanggal mulai dan keterangan wajib diisi.');
      return;
    }
    const endDate = tglSelesai || tglMulai;
    if (endDate < tglMulai) {
      onNotify('error', 'Rentang tanggal tidak valid', 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    setAddingLibur(true);
    try {
      await addHariLiburApi(apiUrl, {
        tanggal_mulai: tglMulai,
        tanggal_selesai: endDate,
        keterangan: keterangan.trim(),
      });
      setTglMulai('');
      setTglSelesai('');
      setKeterangan('');
      onNotify('success', 'Hari libur ditambahkan', 'Rentang tanggal merah telah disimpan ke Google Sheets.');
      await onDataMutated();
    } catch (err) {
      onNotify(
        'error',
        'Gagal menambahkan hari libur',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan hari libur.'
      );
    } finally {
      setAddingLibur(false);
    }
  };

  const handleDeleteLibur = async () => {
    if (!deleteLiburTarget) return;
    setDeletingLibur(true);
    try {
      await deleteHariLiburApi(apiUrl, deleteLiburTarget.id);
      onNotify('success', 'Hari libur dihapus', `"${deleteLiburTarget.keterangan}" telah dihapus.`);
      setDeleteLiburTarget(null);
      await onDataMutated();
    } catch (err) {
      onNotify(
        'error',
        'Gagal menghapus hari libur',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus data.'
      );
    } finally {
      setDeletingLibur(false);
    }
  };

  const handleArchiveAndReset = async () => {
    setArchiving(true);
    try {
      await archiveAndResetApi(apiUrl, tahunAjaran);
      onNotify(
        'success',
        'Tutup Tahun (Arsip) selesai',
        'Data absensi tahun ajaran telah diarsipkan dan direset di Google Sheets.'
      );
      setArchiveOpen(false);
      await onDataMutated();
    } catch (err) {
      onNotify(
        'error',
        'Gagal mengarsipkan data',
        err instanceof Error ? err.message : 'Periksa handler archiveAndReset di Google Apps Script.'
      );
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 sm:space-y-6">
      {/* 1. Jadwal Masuk / Pulang Senin-Minggu */}
      <section className="bg-white border border-blue-100/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Jadwal Masuk &amp; Pulang Harian</h2>
              <p className="text-xs text-slate-500">
                Atur hari aktif sekolah dan batas jam masuk/pulang Senin–Minggu
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveJadwal}
            disabled={savingJadwal}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 text-xs sm:text-sm font-semibold text-white bg-theme-primary rounded-xl shadow-xs transition-all whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {savingJadwal ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Simpan Jadwal
          </button>
        </div>

        {/* Mobile Cards for Jadwal */}
        <div className="md:hidden divide-y divide-slate-100">
          {jadwal.map((row, idx) => (
            <div key={`mob-${row.hari}`} className={`p-4 space-y-3 ${row.aktif ? '' : 'bg-slate-50/70'}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-bold text-slate-900">{row.hari}</span>
                <button
                  type="button"
                  onClick={() => updateDayField(idx, 'aktif', !row.aktif)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors ${
                    row.aktif
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {row.aktif ? 'Hari Aktif' : 'Libur Rutin'}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <span className="block text-[11px] text-slate-500">Masuk</span>
                  <input
                    type="time"
                    value={row.jam_masuk}
                    disabled={!row.aktif}
                    onChange={(e) => updateDayField(idx, 'jam_masuk', e.target.value)}
                    className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-mono-tabular disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
                <div className="space-y-1">
                  <span className="block text-[11px] text-slate-500">Telat</span>
                  <input
                    type="time"
                    value={row.batas_terlambat}
                    disabled={!row.aktif}
                    onChange={(e) => updateDayField(idx, 'batas_terlambat', e.target.value)}
                    className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-mono-tabular disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
                <div className="space-y-1">
                  <span className="block text-[11px] text-slate-500">Pulang</span>
                  <input
                    type="time"
                    value={row.jam_pulang}
                    disabled={!row.aktif}
                    onChange={(e) => updateDayField(idx, 'jam_pulang', e.target.value)}
                    className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-mono-tabular disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table for Jadwal */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">Hari</th>
                <th className="py-3 px-4">Status Hari</th>
                <th className="py-3 px-4">Jam Masuk</th>
                <th className="py-3 px-4">Batas Terlambat</th>
                <th className="py-3 px-6">Jam Pulang</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {jadwal.map((row, idx) => (
                <tr key={row.hari} className={row.aktif ? 'hover:bg-slate-50/60' : 'bg-slate-50/60 text-slate-400'}>
                  <td className="py-3 px-6 font-semibold text-slate-900">{row.hari}</td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => updateDayField(idx, 'aktif', !row.aktif)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                        row.aktif
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {row.aktif ? 'Hari Aktif' : 'Libur Rutin'}
                    </button>
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="time"
                      value={row.jam_masuk}
                      disabled={!row.aktif}
                      onChange={(e) => updateDayField(idx, 'jam_masuk', e.target.value)}
                      className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white font-mono-tabular disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="time"
                      value={row.batas_terlambat}
                      disabled={!row.aktif}
                      onChange={(e) => updateDayField(idx, 'batas_terlambat', e.target.value)}
                      className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white font-mono-tabular disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </td>
                  <td className="py-3 px-6">
                    <input
                      type="time"
                      value={row.jam_pulang}
                      disabled={!row.aktif}
                      onChange={(e) => updateDayField(idx, 'jam_pulang', e.target.value)}
                      className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white font-mono-tabular disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Kelola Tanggal Merah / Hari Libur */}
      <section className="bg-white border border-blue-100/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <CalendarDays className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Kalender Hari Libur &amp; Tanggal Merah</h2>
            <p className="text-xs text-slate-500">
              Tambahkan libur nasional, cuti bersama, atau libur semester dengan rentang tanggal
            </p>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
          <form onSubmit={handleAddHariLibur} className="grid grid-cols-2 sm:grid-cols-12 gap-3 items-end">
            <div className="col-span-1 sm:col-span-3 space-y-1.5">
              <label htmlFor="libur-mulai" className="block text-xs font-medium text-slate-700">
                Tanggal Mulai <span className="text-red-500">*</span>
              </label>
              <input
                id="libur-mulai"
                type="date"
                required
                value={tglMulai}
                onChange={(e) => {
                  setTglMulai(e.target.value);
                  if (!tglSelesai || e.target.value > tglSelesai) {
                    setTglSelesai(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl font-mono-tabular focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="col-span-1 sm:col-span-3 space-y-1.5">
              <label htmlFor="libur-selesai" className="block text-xs font-medium text-slate-700">
                Tanggal Selesai
              </label>
              <input
                id="libur-selesai"
                type="date"
                value={tglSelesai}
                min={tglMulai}
                onChange={(e) => setTglSelesai(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl font-mono-tabular focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="col-span-2 sm:col-span-4 space-y-1.5">
              <label htmlFor="libur-ket" className="block text-xs font-medium text-slate-700">
                Keterangan Hari Libur <span className="text-red-500">*</span>
              </label>
              <input
                id="libur-ket"
                type="text"
                required
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Contoh: Libur Hari Raya / Cuti Bersama"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="col-span-2 sm:col-span-2">
              <button
                type="submit"
                disabled={addingLibur}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 text-sm font-semibold text-white bg-theme-primary rounded-xl shadow-xs transition-all disabled:opacity-60 whitespace-nowrap"
              >
                {addingLibur ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                Tambah
              </button>
            </div>
          </form>

          {hariLiburList.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
              Belum ada hari libur atau tanggal merah yang terdaftar.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              {/* Mobile Cards for Hari Libur */}
              <div className="md:hidden divide-y divide-slate-100">
                {hariLiburList.map((libur) => {
                  const days = getDurationDays(libur.tanggal_mulai, libur.tanggal_selesai);
                  const sameDay = libur.tanggal_mulai === libur.tanggal_selesai || !libur.tanggal_selesai;
                  return (
                    <div key={`mob-${libur.id}`} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-sm font-semibold text-slate-900 truncate">{libur.keterangan}</p>
                        <p className="text-xs font-mono-tabular text-slate-500">
                          {sameDay
                            ? formatDateId(libur.tanggal_mulai)
                            : `${formatDateId(libur.tanggal_mulai)} – ${formatDateId(libur.tanggal_selesai)}`}{' '}
                          ({days} hari)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteLiburTarget(libur)}
                        className="w-9 h-9 inline-flex items-center justify-center text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl shrink-0"
                        title="Hapus Hari Libur"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <table className="hidden md:table w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Rentang Tanggal</th>
                    <th className="py-2.5 px-4">Durasi</th>
                    <th className="py-2.5 px-4">Keterangan</th>
                    <th className="py-2.5 px-4 text-right w-24">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {hariLiburList.map((libur) => {
                    const days = getDurationDays(libur.tanggal_mulai, libur.tanggal_selesai);
                    const sameDay = libur.tanggal_mulai === libur.tanggal_selesai || !libur.tanggal_selesai;
                    return (
                      <tr key={libur.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-mono-tabular text-xs font-medium text-slate-800">
                          {sameDay
                            ? formatDateId(libur.tanggal_mulai)
                            : `${formatDateId(libur.tanggal_mulai)} – ${formatDateId(libur.tanggal_selesai)}`}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">{days} hari</td>
                        <td className="py-3 px-4 font-medium text-slate-900">{libur.keterangan}</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setDeleteLiburTarget(libur)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* 3. Tutup Tahun (Arsip) */}
      <section className="bg-white border border-rose-200 rounded-2xl shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <Archive className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Tutup Tahun Ajaran (Arsip)</h2>
            <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
              Gunakan fitur ini saat pergantian tahun ajaran (<span className="font-mono-tabular">{tahunAjaran}</span>).
              Seluruh catatan log absensi aktif akan dipindahkan ke sheet arsip di Google Sheets dan tabel absensi
              harian siap digunakan untuk tahun ajaran baru.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setArchiveOpen(true)}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
        >
          <Archive className="w-4 h-4" />
          Tutup Tahun (Arsip)
        </button>
      </section>

      <ConfirmModal
        open={Boolean(deleteLiburTarget)}
        title="Hapus Hari Libur?"
        description={`Hari libur "${deleteLiburTarget?.keterangan || ''}" akan dihapus dari kalender sekolah.`}
        confirmLabel="Hapus Libur"
        loading={deletingLibur}
        onConfirm={handleDeleteLibur}
        onCancel={() => setDeleteLiburTarget(null)}
      />

      <ConfirmModal
        open={archiveOpen}
        title="Arsipkan & Reset Tahun Ajaran?"
        description={`Tindakan ini akan memindahkan log absensi Tahun Ajaran ${tahunAjaran} ke arsip dan mereset data absensi aktif di Google Sheets. Pastikan seluruh laporan semester telah diunduh sebelumnya.`}
        confirmLabel="Arsipkan Sekarang"
        requireKeyword="ARSIP"
        loading={archiving}
        onConfirm={handleArchiveAndReset}
        onCancel={() => setArchiveOpen(false)}
      />
    </div>
  );
};
