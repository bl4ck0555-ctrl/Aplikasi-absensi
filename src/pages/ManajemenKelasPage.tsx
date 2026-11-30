import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Edit3,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { addKelasApi, deleteKelasApi, updateKelasApi } from '../services/gasApi';
import { Kelas, Siswa } from '../types';

interface ManajemenKelasPageProps {
  apiUrl: string;
  kelasList: Kelas[];
  siswaList: Siswa[];
  onDataMutated: () => Promise<void>;
  onLocalKelasUpdated: (nextKelas: Kelas[], nextSiswa: Siswa[]) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export const ManajemenKelasPage: React.FC<ManajemenKelasPageProps> = ({
  apiUrl,
  kelasList,
  siswaList,
  onDataMutated,
  onLocalKelasUpdated,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingKelas, setEditingKelas] = useState<Kelas | null>(null);
  const [namaKelas, setNamaKelas] = useState('');
  const [waliKelas, setWaliKelas] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Kelas | null>(null);
  const [deleting, setDeleting] = useState(false);

  const kelasStats = useMemo(() => {
    const map = new Map<string, { total: number; laki: number; perempuan: number }>();
    siswaList.forEach((s) => {
      const key = s.kelas.trim().toLowerCase();
      const prev = map.get(key) || { total: 0, laki: 0, perempuan: 0 };
      prev.total += 1;
      if (s.jenis_kelamin === 'P') prev.perempuan += 1;
      else prev.laki += 1;
      map.set(key, prev);
    });
    return map;
  }, [siswaList]);

  const filteredKelas = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return kelasList;
    return kelasList.filter(
      (k) =>
        k.nama_kelas.toLowerCase().includes(q) ||
        k.wali_kelas.toLowerCase().includes(q)
    );
  }, [kelasList, search]);

  const openAddModal = () => {
    setEditingKelas(null);
    setNamaKelas('');
    setWaliKelas('');
    setModalOpen(true);
  };

  const openEditModal = (kelas: Kelas) => {
    setEditingKelas(kelas);
    setNamaKelas(kelas.nama_kelas);
    setWaliKelas(kelas.wali_kelas);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = namaKelas.trim();
    const cleanWali = waliKelas.trim();
    if (!cleanName) {
      onNotify('error', 'Nama kelas wajib diisi');
      return;
    }

    const duplicate = kelasList.find(
      (k) =>
        k.nama_kelas.toLowerCase() === cleanName.toLowerCase() &&
        k.id !== editingKelas?.id
    );
    if (duplicate) {
      onNotify('error', 'Nama kelas sudah ada', `Kelas "${cleanName}" sudah terdaftar.`);
      return;
    }

    setSaving(true);
    try {
      if (editingKelas) {
        await updateKelasApi(apiUrl, {
          id: editingKelas.id,
          nama_lama: editingKelas.nama_kelas,
          nama_baru: cleanName,
          wali_kelas: cleanWali,
        });

        const updatedKelas = kelasList.map((k) =>
          k.id === editingKelas.id
            ? { ...k, nama_kelas: cleanName, wali_kelas: cleanWali }
            : k
        );
        const updatedSiswa = siswaList.map((s) =>
          s.kelas.trim().toLowerCase() === editingKelas.nama_kelas.trim().toLowerCase()
            ? { ...s, kelas: cleanName }
            : s
        );
        onLocalKelasUpdated(updatedKelas, updatedSiswa);
        onNotify(
          'success',
          'Kelas berhasil diperbarui',
          editingKelas.nama_kelas !== cleanName
            ? `Nama kelas diubah ke "${cleanName}" dan seluruh data siswa terkait ikut diperbarui.`
            : `Data kelas "${cleanName}" berhasil disimpan.`
        );
      } else {
        await addKelasApi(apiUrl, {
          nama_kelas: cleanName,
          wali_kelas: cleanWali,
        });
        onNotify('success', 'Kelas berhasil ditambahkan', `Kelas "${cleanName}" telah disimpan ke Google Sheets.`);
      }
      setModalOpen(false);
      await onDataMutated();
    } catch (err) {
      onNotify(
        'error',
        'Gagal menyimpan kelas',
        err instanceof Error ? err.message : 'Periksa koneksi Google Apps Script.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteKelasApi(apiUrl, {
        id: deleteTarget.id,
        nama_kelas: deleteTarget.nama_kelas,
      });
      const updatedKelas = kelasList.filter((k) => k.id !== deleteTarget.id);
      onLocalKelasUpdated(updatedKelas, siswaList);
      onNotify('success', 'Kelas dihapus', `Kelas "${deleteTarget.nama_kelas}" berhasil dihapus.`);
      setDeleteTarget(null);
      await onDataMutated();
    } catch (err) {
      onNotify(
        'error',
        'Gagal menghapus kelas',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus kelas.'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4 sm:space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-blue-100/80 rounded-2xl shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama kelas atau wali kelas..."
            className="w-full pl-10 pr-4 py-2.5 sm:py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3">
          <span className="text-xs text-slate-500 tabular-nums">
            Total <strong className="text-slate-900">{kelasList.length}</strong> kelas
          </span>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 sm:py-2 text-sm font-semibold text-white bg-theme-primary rounded-xl shadow-xs transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Kelas
          </button>
        </div>
      </div>

      {/* Classes List (Mobile Cards + Desktop Table) */}
      <div className="bg-white border border-blue-100/80 rounded-2xl shadow-sm overflow-hidden">
        {filteredKelas.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {search ? 'Kelas tidak ditemukan' : 'Belum ada data kelas'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {search
                  ? 'Coba ubah kata kunci pencarian Anda.'
                  : 'Tambahkan rombongan belajar pertama untuk mulai mengelompokkan siswa.'}
              </p>
            </div>
            {!search && (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-theme-primary rounded-xl"
              >
                <Plus className="w-4 h-4" />
                Tambah Kelas Pertama
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Vertical Class Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredKelas.map((kls, idx) => {
                const stats = kelasStats.get(kls.nama_kelas.trim().toLowerCase()) || {
                  total: 0,
                  laki: 0,
                  perempuan: 0,
                };
                const canDelete = stats.total === 0;

                return (
                  <div key={`mob-${kls.id}`} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                          {idx + 1}.
                        </span>
                        <p className="text-sm font-bold text-slate-900 truncate">
                          Kelas {kls.nama_kelas}
                        </p>
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        Wali: {kls.wali_kelas || 'Belum ditentukan'}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        <strong className="text-blue-700">{stats.total} siswa</strong> (L: {stats.laki} · P: {stats.perempuan})
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(kls)}
                        title="Edit Kelas"
                        className="w-9 h-9 inline-flex items-center justify-center text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!canDelete) {
                            onNotify(
                              'info',
                              'Kelas tidak dapat dihapus',
                              `Masih terdapat ${stats.total} siswa di kelas ${kls.nama_kelas}. Pindahkan atau hapus siswa terlebih dahulu.`
                            );
                            return;
                          }
                          setDeleteTarget(kls);
                        }}
                        title="Hapus Kelas"
                        className={`w-9 h-9 inline-flex items-center justify-center rounded-xl transition-colors ${
                          canDelete
                            ? 'text-rose-600 bg-rose-50 hover:bg-rose-100'
                            : 'text-slate-400 bg-slate-50'
                        }`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 w-12">No</th>
                    <th className="py-3 px-4">Nama Kelas</th>
                    <th className="py-3 px-4">Wali Kelas</th>
                    <th className="py-3 px-4 text-right">Laki-laki</th>
                    <th className="py-3 px-4 text-right">Perempuan</th>
                    <th className="py-3 px-4 text-right">Total Siswa</th>
                    <th className="py-3 px-4 text-right w-40">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredKelas.map((kls, idx) => {
                    const stats = kelasStats.get(kls.nama_kelas.trim().toLowerCase()) || {
                      total: 0,
                      laki: 0,
                      perempuan: 0,
                    };
                    const canDelete = stats.total === 0;

                    return (
                      <tr key={kls.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 text-slate-500 tabular-nums">{idx + 1}</td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{kls.nama_kelas}</td>
                        <td className="py-3 px-4 text-slate-600">
                          {kls.wali_kelas || <span className="text-slate-400">Belum ditentukan</span>}
                        </td>
                        <td className="py-3 px-4 text-right text-slate-700 tabular-nums">{stats.laki}</td>
                        <td className="py-3 px-4 text-right text-slate-700 tabular-nums">{stats.perempuan}</td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-slate-400" />
                            {stats.total}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(kls)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!canDelete) {
                                  onNotify(
                                    'info',
                                    'Kelas tidak dapat dihapus',
                                    `Masih terdapat ${stats.total} siswa di kelas ${kls.nama_kelas}. Pindahkan atau hapus siswa terlebih dahulu.`
                                  );
                                  return;
                                }
                                setDeleteTarget(kls);
                              }}
                              title={
                                canDelete
                                  ? 'Hapus kelas kosong'
                                  : 'Hanya kelas kosong (0 siswa) yang dapat dihapus'
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                                canDelete
                                  ? 'text-red-600 hover:bg-red-50'
                                  : 'text-slate-400 cursor-not-allowed bg-slate-50'
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Class Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editingKelas ? 'Edit Data Kelas' : 'Tambah Kelas Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="kelas-nama" className="block text-sm font-medium text-slate-700">
                  Nama Kelas <span className="text-red-500">*</span>
                </label>
                <input
                  id="kelas-nama"
                  type="text"
                  required
                  value={namaKelas}
                  onChange={(e) => setNamaKelas(e.target.value)}
                  placeholder="Contoh: 1A, 4B, atau VII-A"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
                />
                {editingKelas && editingKelas.nama_kelas !== namaKelas.trim() && (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-1">
                    Mengubah nama kelas akan otomatis memperbarui kolom kelas pada{' '}
                    <strong>
                      {kelasStats.get(editingKelas.nama_kelas.trim().toLowerCase())?.total || 0}
                    </strong>{' '}
                    siswa di kelas ini.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="kelas-wali" className="block text-sm font-medium text-slate-700">
                  Nama Wali Kelas
                </label>
                <input
                  id="kelas-wali"
                  type="text"
                  value={waliKelas}
                  onChange={(e) => setWaliKelas(e.target.value)}
                  placeholder="Opsional, nama guru wali kelas"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-theme-primary rounded-xl inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingKelas ? 'Simpan Perubahan' : 'Tambah Kelas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Kelas?"
        description={`Kelas "${deleteTarget?.nama_kelas || ''}" tidak memiliki siswa terdaftar dan akan dihapus permanen dari Google Sheets.`}
        confirmLabel="Hapus Kelas"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
