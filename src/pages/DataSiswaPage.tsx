import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileSpreadsheet,
  Loader2,
  Printer,
  QrCode,
  Search,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { SchoolLogo } from '../components/SchoolLogo';
import { THEME_PALETTES } from '../constants/themes';
import { deleteSiswaApi, importSiswaApi, saveSiswaApi } from '../services/gasApi';
import { Kelas, Pengaturan, Siswa } from '../types';
import {
  ParsedExcelRow,
  downloadTemplateSiswaXlsx,
  parseSiswaExcelFile,
} from '../utils/excel';
import { downloadKartuSiswaPdfA4, generateQrDataUrl } from '../utils/qrAndPdf';

interface DataSiswaPageProps {
  apiUrl: string;
  pengaturan: Pengaturan;
  kelasList: Kelas[];
  siswaList: Siswa[];
  onDataMutated: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const EMPTY_SISWA: Siswa = {
  id: '',
  nisn: '',
  nama: '',
  kelas: '',
  jenis_kelamin: 'L',
  nama_ortu: '',
  no_hp_ortu: '',
  status: 'Aktif',
};

export const DataSiswaPage: React.FC<DataSiswaPageProps> = ({
  apiUrl,
  pengaturan,
  kelasList,
  siswaList,
  onDataMutated,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [kelasFilter, setKelasFilter] = useState('ALL');
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Add/Edit Student Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [formSiswa, setFormSiswa] = useState<Siswa>(EMPTY_SISWA);
  const [saving, setSaving] = useState(false);

  // Delete Confirm
  const [deleteTarget, setDeleteTarget] = useState<Siswa | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Excel Import Modal
  const [importOpen, setImportOpen] = useState(false);
  const [parsedRows, setParsedRows] = useState<ParsedExcelRow[]>([]);
  const [importFileName, setImportFileName] = useState('');
  const [importing, setImporting] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  // QR Card Print Modal
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrStudents, setQrStudents] = useState<Siswa[]>([]);
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [generatingQr, setGeneratingQr] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const availableClasses = useMemo(() => {
    const names = new Set<string>();
    kelasList.forEach((k) => {
      if (k.nama_kelas) names.add(k.nama_kelas);
    });
    siswaList.forEach((s) => {
      if (s.kelas) names.add(s.kelas);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'id'));
  }, [kelasList, siswaList]);

  const filteredSiswa = useMemo(() => {
    const q = search.trim().toLowerCase();
    return siswaList.filter((s) => {
      const matchClass =
        kelasFilter === 'ALL' || s.kelas.trim().toLowerCase() === kelasFilter.toLowerCase();
      if (!matchClass) return false;
      if (!q) return true;
      return (
        s.nama.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        s.kelas.toLowerCase().includes(q)
      );
    });
  }, [siswaList, search, kelasFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredSiswa.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, kelasFilter, pageSize]);

  const paginatedSiswa = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredSiswa.slice(start, start + pageSize);
  }, [filteredSiswa, safePage, pageSize]);

  const getRowKey = (s: Siswa) => `${s.id}::${s.nisn}`;

  const allOnPageSelected =
    paginatedSiswa.length > 0 && paginatedSiswa.every((s) => selectedIds.has(getRowKey(s)));

  const toggleSelectPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        paginatedSiswa.forEach((s) => next.delete(getRowKey(s)));
      } else {
        paginatedSiswa.forEach((s) => next.add(getRowKey(s)));
      }
      return next;
    });
  };

  const toggleSelectOne = (s: Siswa) => {
    const key = getRowKey(s);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const openAddSiswa = () => {
    setEditing(false);
    setFormSiswa({
      ...EMPTY_SISWA,
      kelas: availableClasses[0] || '',
    });
    setFormOpen(true);
  };

  const openEditSiswa = (s: Siswa) => {
    setEditing(true);
    setFormSiswa({ ...s });
    setFormOpen(true);
  };

  const handleSaveSiswa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSiswa.nisn.trim() || !formSiswa.nama.trim() || !formSiswa.kelas.trim()) {
      onNotify('error', 'Data belum lengkap', 'NISN, Nama Lengkap, dan Kelas wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const payload: Siswa = {
        ...formSiswa,
        id: formSiswa.id || formSiswa.nisn.trim(),
        nisn: formSiswa.nisn.trim(),
        nama: formSiswa.nama.trim(),
        kelas: formSiswa.kelas.trim(),
        nama_ortu: (formSiswa.nama_ortu || '').trim(),
        no_hp_ortu: (formSiswa.no_hp_ortu || '').trim(),
      };
      await saveSiswaApi(apiUrl, payload);
      onNotify(
        'success',
        editing ? 'Data siswa diperbarui' : 'Siswa berhasil ditambahkan',
        `${payload.nama} (${payload.kelas}) telah disimpan ke Google Sheets.`
      );
      setFormOpen(false);
      await onDataMutated();
    } catch (err) {
      onNotify(
        'error',
        'Gagal menyimpan siswa',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan data.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSiswa = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteSiswaApi(apiUrl, { id: deleteTarget.id, nisn: deleteTarget.nisn });
      onNotify('success', 'Siswa dihapus', `${deleteTarget.nama} telah dihapus dari Google Sheets.`);
      setDeleteTarget(null);
      await onDataMutated();
    } catch (err) {
      onNotify(
        'error',
        'Gagal menghapus siswa',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus data.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleExcelSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseSiswaExcelFile(file);
      setParsedRows(rows);
      setImportFileName(file.name);
      setImportOpen(true);
    } catch (err) {
      onNotify(
        'error',
        'Gagal membaca file Excel',
        err instanceof Error ? err.message : 'Pastikan format file .xlsx sesuai template.'
      );
    } finally {
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const validImportRows = useMemo(
    () => parsedRows.filter((r) => r.valid).map((r) => r.siswa),
    [parsedRows]
  );

  const handleConfirmImport = async () => {
    if (validImportRows.length === 0) return;
    setImporting(true);
    try {
      await importSiswaApi(apiUrl, validImportRows);
      onNotify(
        'success',
        'Import siswa berhasil',
        `${validImportRows.length} data siswa berhasil diimpor ke Google Sheets.`
      );
      setImportOpen(false);
      setParsedRows([]);
      await onDataMutated();
    } catch (err) {
      onNotify(
        'error',
        'Import gagal',
        err instanceof Error ? err.message : 'Gagal mengirim data import ke Google Sheets.'
      );
    } finally {
      setImporting(false);
    }
  };

  const openQrPreview = async (targetStudents: Siswa[]) => {
    if (targetStudents.length === 0) {
      onNotify('info', 'Tidak ada siswa dipilih', 'Pilih minimal satu siswa atau gunakan filter kelas terlebih dahulu.');
      return;
    }

    setQrStudents(targetStudents);
    setQrModalOpen(true);
    setGeneratingQr(true);

    try {
      const entries = await Promise.all(
        targetStudents.map(async (s) => {
          const url = await generateQrDataUrl(s.nisn || s.id, 200);
          return [getRowKey(s), url] as const;
        })
      );
      const map: Record<string, string> = {};
      entries.forEach(([k, v]) => {
        map[k] = v;
      });
      setQrImages(map);
    } catch {
      onNotify('error', 'Gagal membuat QR Code');
    } finally {
      setGeneratingQr(false);
    }
  };

  const handlePrintSelectedOrFiltered = () => {
    const selected = filteredSiswa.filter((s) => selectedIds.has(getRowKey(s)));
    const targets = selected.length > 0 ? selected : filteredSiswa;
    void openQrPreview(targets);
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      const palette = THEME_PALETTES[pengaturan.tema_warna] || THEME_PALETTES.indigo;
      await downloadKartuSiswaPdfA4(qrStudents, pengaturan, palette.primary);
      onNotify('success', 'PDF Kartu Pelajar diunduh', `${qrStudents.length} kartu disusun 8 kartu per halaman A4.`);
    } catch (err) {
      onNotify(
        'error',
        'Gagal membuat PDF',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat mengekspor PDF.'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  // Chunk students into pages of 8 for A4 print preview
  const a4Pages = useMemo(() => {
    const chunks: Siswa[][] = [];
    for (let i = 0; i < qrStudents.length; i += 8) {
      chunks.push(qrStudents.slice(i, i + 8));
    }
    return chunks;
  }, [qrStudents]);

  const selectedCountInFilter = useMemo(
    () => filteredSiswa.filter((s) => selectedIds.has(getRowKey(s))).length,
    [filteredSiswa, selectedIds]
  );

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5">
      {/* Action & Filter Toolbar */}
      <div className="bg-white border border-blue-100/80 rounded-2xl shadow-sm p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 sm:min-w-[220px] sm:max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau NISN..."
                className="w-full pl-10 pr-4 py-2.5 sm:py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600"
              />
            </div>

            <select
              value={kelasFilter}
              onChange={(e) => setKelasFilter(e.target.value)}
              aria-label="Filter kelas"
              className="w-full sm:w-auto px-3.5 py-2.5 sm:py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-blue-600"
            >
              <option value="ALL">Semua Kelas ({siswaList.length})</option>
              {availableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  Kelas {cls}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadTemplateSiswaXlsx(availableClasses[0] || '1A')}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Template Excel
            </button>

            <input
              ref={importInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleExcelSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Import Excel
            </button>

            <button
              type="button"
              onClick={handlePrintSelectedOrFiltered}
              disabled={filteredSiswa.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <QrCode className="w-3.5 h-3.5" />
              {selectedCountInFilter > 0
                ? `Cetak QR (${selectedCountInFilter})`
                : `Cetak QR (${filteredSiswa.length})`}
            </button>

            <button
              type="button"
              onClick={openAddSiswa}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 text-xs sm:text-sm font-semibold text-white bg-theme-primary rounded-xl shadow-xs transition-all whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              Tambah Siswa
            </button>
          </div>
        </div>

        {/* Quiet Metadata Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Menampilkan <strong className="text-slate-800 tabular-nums">{filteredSiswa.length}</strong> siswa
            </span>
            {selectedCountInFilter > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-theme-primary font-medium tabular-nums">
                  {selectedCountInFilter} dipilih
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="underline text-slate-500 hover:text-slate-800"
                >
                  Reset
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline">Baris per halaman:</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              aria-label="Baris per halaman"
              className="px-2.5 py-1 border border-slate-200 rounded-lg bg-white text-slate-800 font-mono-tabular"
            >
              <option value={10}>10 / hal</option>
              <option value={25}>25 / hal</option>
              <option value={50}>50 / hal</option>
            </select>
          </div>
        </div>
      </div>

      {/* Students List (Mobile Cards + Desktop Table) */}
      <div className="bg-white border border-blue-100/80 rounded-2xl shadow-sm overflow-hidden">
        {paginatedSiswa.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {search || kelasFilter !== 'ALL' ? 'Tidak ada siswa yang cocok' : 'Belum ada data siswa'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {search || kelasFilter !== 'ALL'
                  ? 'Coba ubah filter kelas atau kata kunci pencarian.'
                  : 'Tambahkan siswa secara manual atau impor massal menggunakan file Excel (.xlsx).'}
              </p>
            </div>
            {!search && kelasFilter === 'ALL' && (
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={openAddSiswa}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-theme-primary rounded-xl"
                >
                  <UserPlus className="w-4 h-4" />
                  Tambah Siswa
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Vertical Student Cards */}
            <div className="md:hidden">
              <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allOnPageSelected}
                    onChange={toggleSelectPage}
                    className="rounded border-slate-300"
                  />
                  Pilih semua di halaman ini
                </label>
              </div>
              <div className="divide-y divide-slate-100">
                {paginatedSiswa.map((siswa, idx) => {
                  const key = getRowKey(siswa);
                  const rowNum = (safePage - 1) * pageSize + idx + 1;
                  const checked = selectedIds.has(key);

                  return (
                    <div
                      key={`mob-${key}`}
                      className={`p-3.5 flex items-center justify-between gap-2.5 transition-colors ${
                        checked ? 'bg-blue-50/50' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectOne(siswa)}
                          aria-label={`Pilih ${siswa.nama}`}
                          className="mt-1 rounded border-slate-300 shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-slate-400 tabular-nums shrink-0">
                              {rowNum}.
                            </span>
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {siswa.nama}
                            </p>
                          </div>
                          <p className="text-xs text-slate-500 font-mono-tabular truncate">
                            {siswa.nisn || '-'} · Kelas {siswa.kelas || '-'} ·{' '}
                            {siswa.jenis_kelamin === 'P' ? 'P' : 'L'}
                          </p>
                          {(siswa.nama_ortu || siswa.no_hp_ortu) && (
                            <p className="text-[11px] text-slate-400 truncate">
                              Wali: {siswa.nama_ortu || '-'}
                              {siswa.no_hp_ortu ? ` (${siswa.no_hp_ortu})` : ''}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openQrPreview([siswa])}
                          title="Cetak Kartu QR Siswa"
                          className="w-9 h-9 inline-flex items-center justify-center text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditSiswa(siswa)}
                          title="Edit Siswa"
                          className="w-9 h-9 inline-flex items-center justify-center text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(siswa)}
                          title="Hapus Siswa"
                          className="w-9 h-9 inline-flex items-center justify-center text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 w-10">
                      <input
                        type="checkbox"
                        checked={allOnPageSelected}
                        onChange={toggleSelectPage}
                        aria-label="Pilih semua siswa di halaman ini"
                        className="rounded border-slate-300"
                      />
                    </th>
                    <th className="py-3 px-3 w-12">No</th>
                    <th className="py-3 px-4">NISN</th>
                    <th className="py-3 px-4">Nama Lengkap</th>
                    <th className="py-3 px-4">Kelas</th>
                    <th className="py-3 px-4">L/P</th>
                    <th className="py-3 px-4">Orang Tua / Wali</th>
                    <th className="py-3 px-4 text-right w-44">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {paginatedSiswa.map((siswa, idx) => {
                    const key = getRowKey(siswa);
                    const rowNum = (safePage - 1) * pageSize + idx + 1;
                    const checked = selectedIds.has(key);

                    return (
                      <tr
                        key={key}
                        className={`transition-colors ${
                          checked ? 'bg-theme-soft/50' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="py-2.5 px-4">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectOne(siswa)}
                            aria-label={`Pilih ${siswa.nama}`}
                            className="rounded border-slate-300"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 tabular-nums">{rowNum}</td>
                        <td className="py-2.5 px-4 font-mono-tabular text-xs font-medium text-slate-800">
                          {siswa.nisn || '-'}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{siswa.nama}</td>
                        <td className="py-2.5 px-4 text-slate-700 font-medium">{siswa.kelas || '-'}</td>
                        <td className="py-2.5 px-4 text-slate-600">{siswa.jenis_kelamin === 'P' ? 'P' : 'L'}</td>
                        <td className="py-2.5 px-4 text-xs text-slate-600">
                          <div>{siswa.nama_ortu || '-'}</div>
                          {siswa.no_hp_ortu && (
                            <div className="font-mono-tabular text-slate-400">{siswa.no_hp_ortu}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openQrPreview([siswa])}
                              title="Cetak Kartu QR Siswa"
                              className="p-1.5 text-slate-600 hover:text-theme-primary hover:bg-slate-100 rounded-lg transition-colors"
                            >
                              <QrCode className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditSiswa(siswa)}
                              title="Edit Siswa"
                              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(siswa)}
                              title="Hapus Siswa"
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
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

        {/* Pagination Footer */}
        {filteredSiswa.length > 0 && (
          <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-2 text-xs text-slate-600">
            <span className="tabular-nums">
              Hal. <strong>{safePage}</strong> / <strong>{totalPages}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-2 sm:py-1.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sebelumnya</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-2 sm:py-1.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40"
              >
                <span className="hidden sm:inline">Berikutnya</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Student Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-lg my-auto overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editing ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                disabled={saving}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSiswa} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="sis-nisn" className="block text-sm font-medium text-slate-700">
                    NISN <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="sis-nisn"
                    type="text"
                    required
                    value={formSiswa.nisn}
                    onChange={(e) => setFormSiswa((p) => ({ ...p, nisn: e.target.value }))}
                    placeholder="Contoh: 0123456789"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900 font-mono-tabular"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="sis-kelas" className="block text-sm font-medium text-slate-700">
                    Kelas <span className="text-red-500">*</span>
                  </label>
                  {availableClasses.length > 0 ? (
                    <select
                      id="sis-kelas"
                      required
                      value={formSiswa.kelas}
                      onChange={(e) => setFormSiswa((p) => ({ ...p, kelas: e.target.value }))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-slate-900"
                    >
                      <option value="">-- Pilih Kelas --</option>
                      {availableClasses.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="sis-kelas"
                      type="text"
                      required
                      value={formSiswa.kelas}
                      onChange={(e) => setFormSiswa((p) => ({ ...p, kelas: e.target.value }))}
                      placeholder="Contoh: 1A"
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
                    />
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sis-nama" className="block text-sm font-medium text-slate-700">
                  Nama Lengkap <span className="text-red-500">*</span>
                </label>
                <input
                  id="sis-nama"
                  type="text"
                  required
                  value={formSiswa.nama}
                  onChange={(e) => setFormSiswa((p) => ({ ...p, nama: e.target.value }))}
                  placeholder="Nama lengkap siswa"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">Jenis Kelamin</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { val: 'L', label: 'Laki-laki (L)' },
                    { val: 'P', label: 'Perempuan (P)' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setFormSiswa((p) => ({ ...p, jenis_kelamin: opt.val }))}
                      className={`py-2 px-3 text-sm font-medium rounded-xl border transition-colors ${
                        formSiswa.jenis_kelamin === opt.val
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="sis-ortu" className="block text-sm font-medium text-slate-700">
                    Nama Orang Tua / Wali
                  </label>
                  <input
                    id="sis-ortu"
                    type="text"
                    value={formSiswa.nama_ortu || ''}
                    onChange={(e) => setFormSiswa((p) => ({ ...p, nama_ortu: e.target.value }))}
                    placeholder="Opsional"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="sis-hp" className="block text-sm font-medium text-slate-700">
                    No HP Orang Tua
                  </label>
                  <input
                    id="sis-hp"
                    type="tel"
                    value={formSiswa.no_hp_ortu || ''}
                    onChange={(e) => setFormSiswa((p) => ({ ...p, no_hp_ortu: e.target.value }))}
                    placeholder="08..."
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900 font-mono-tabular"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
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
                  {editing ? 'Simpan Perubahan' : 'Simpan Siswa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Excel Preview Modal */}
      {importOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900">Pratinjau Import Excel</h3>
                  <p className="text-xs text-slate-500">
                    {importFileName} · {validImportRows.length} dari {parsedRows.length} baris valid
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                disabled={importing}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-4">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2 px-3">Baris</th>
                    <th className="py-2 px-3">NISN</th>
                    <th className="py-2 px-3">Nama Lengkap</th>
                    <th className="py-2 px-3">Kelas</th>
                    <th className="py-2 px-3">L/P</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsedRows.map((row) => (
                    <tr key={row.rowNumber} className={row.valid ? '' : 'bg-red-50/70'}>
                      <td className="py-2 px-3 font-mono-tabular text-slate-500">{row.rowNumber}</td>
                      <td className="py-2 px-3 font-mono-tabular">{row.siswa.nisn || '-'}</td>
                      <td className="py-2 px-3 font-medium text-slate-900">{row.siswa.nama || '-'}</td>
                      <td className="py-2 px-3">{row.siswa.kelas || '-'}</td>
                      <td className="py-2 px-3">{row.siswa.jenis_kelamin}</td>
                      <td className="py-2 px-3">
                        {row.valid ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Siap Impor
                          </span>
                        ) : (
                          <span className="text-red-600 font-medium">{row.error}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-600">
                Hanya baris berstatus <strong>Siap Impor</strong> ({validImportRows.length}) yang akan dikirim.
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  disabled={importing}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={importing || validImportRows.length === 0}
                  className="px-4 py-2 text-sm font-semibold text-white bg-theme-primary rounded-xl inline-flex items-center gap-2 disabled:opacity-50"
                >
                  {importing && <Loader2 className="w-4 h-4 animate-spin" />}
                  Impor {validImportRows.length} Siswa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* A4 8-Cards-Per-Page QR Student Card Print Modal */}
      {qrModalOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-slate-900/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          {/* Modal Top Action Bar */}
          <div className="bg-white border-b border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 no-print">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Pratinjau Cetak Kartu Pelajar QR Code (A4)
              </h3>
              <p className="text-xs text-slate-500 tabular-nums">
                {qrStudents.length} kartu · {a4Pages.length} halaman A4 (8 kartu per halaman)
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={downloadingPdf || generatingQr}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-theme-primary rounded-xl disabled:opacity-60"
              >
                {downloadingPdf ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Unduh PDF (A4)
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                disabled={generatingQr}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
              >
                <Printer className="w-4 h-4" />
                Cetak Langsung
              </button>

              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl"
                aria-label="Tutup pratinjau"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Scrollable A4 Sheets Preview */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-8" id="print-kartu-area">
            {generatingQr ? (
              <div className="flex items-center justify-center py-20 text-white gap-3">
                <Loader2 className="w-6 h-6 animate-spin" />
                <span className="text-sm font-medium">Menyiapkan QR Code kartu pelajar...</span>
              </div>
            ) : (
              a4Pages.map((pageGroup, pageIdx) => (
                <div
                  key={pageIdx}
                  className="a4-print-page bg-white mx-auto shadow-2xl border border-slate-200 p-[10mm] w-full max-w-[210mm] min-h-[275mm]"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[6mm]">
                    {pageGroup.map((s) => {
                      const qrSrc = qrImages[getRowKey(s)];
                      return (
                        <div
                          key={getRowKey(s)}
                          className="border border-slate-300 rounded-xl overflow-hidden bg-white flex flex-col justify-between h-[62mm]"
                        >
                          {/* Card Header */}
                          <div
                            className="px-3.5 py-2.5 text-white flex items-center gap-2.5"
                            style={{ backgroundColor: 'var(--theme-primary)' }}
                          >
                            <SchoolLogo
                              logoUrl={pengaturan.logo_url}
                              schoolName={pengaturan.nama_lembaga}
                              size="sm"
                              className="border-white/30 bg-white"
                            />
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold leading-tight truncate">
                                {pengaturan.nama_lembaga}
                              </p>
                              <p className="text-[9px] text-white/85 tracking-wide">
                                KARTU PELAJAR ABSENSI DIGITAL
                              </p>
                            </div>
                          </div>

                          {/* Card Body */}
                          <div className="flex-1 px-3.5 py-2.5 flex items-center justify-between gap-3">
                            <div className="min-w-0 space-y-1.5 flex-1">
                              <div>
                                <p className="text-[9px] text-slate-400 font-medium">NAMA SISWA</p>
                                <p className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                                  {s.nama}
                                </p>
                              </div>
                              <div>
                                <p className="text-[9px] text-slate-400 font-medium">NISN</p>
                                <p className="text-xs font-semibold font-mono-tabular text-slate-900">
                                  {s.nisn || '-'}
                                </p>
                              </div>
                              <div>
                                <p className="text-[9px] text-slate-400 font-medium">KELAS</p>
                                <p className="text-[11px] font-bold text-theme-primary">
                                  {s.kelas || '-'} ({s.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki'})
                                </p>
                              </div>
                            </div>

                            <div className="shrink-0 p-1 bg-white border border-slate-200 rounded-lg">
                              {qrSrc ? (
                                <img
                                  src={qrSrc}
                                  alt={`QR NISN ${s.nisn}`}
                                  className="w-[24mm] h-[24mm] block"
                                />
                              ) : (
                                <div className="w-[24mm] h-[24mm] bg-slate-100 flex items-center justify-center text-[10px] text-slate-400">
                                  QR
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Card Footer */}
                          <div className="px-3.5 py-1.5 bg-slate-50 border-t border-slate-100 text-[9px] text-slate-500 truncate">
                            {pengaturan.alamat_sekolah || `Tahun Ajaran ${pengaturan.tahun_ajaran}`}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Data Siswa?"
        description={`Data siswa "${deleteTarget?.nama || ''}" (NISN: ${deleteTarget?.nisn || '-'}) akan dihapus permanen dari Google Sheets.`}
        confirmLabel="Hapus Siswa"
        loading={deleting}
        onConfirm={handleDeleteSiswa}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
