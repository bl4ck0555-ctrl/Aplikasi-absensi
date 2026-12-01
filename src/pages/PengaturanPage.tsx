import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  School,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { SchoolLogo } from '../components/SchoolLogo';
import { THEME_PALETTES, applyThemeToDocument } from '../constants/themes';
import {
  deleteStaffApi,
  getStaffApi,
  savePengaturanApi,
  saveStaffApi,
} from '../services/gasApi';
import { Kelas, Pengaturan, Siswa, StaffAccount, ThemeKey } from '../types';
import { compressImageFileToBase64 } from '../utils/qrAndPdf';
import {
  formatKelasLabel,
  matchesClass,
  parseAssignedClasses,
} from '../utils/teacherScope';

interface PengaturanPageProps {
  apiUrl: string;
  pengaturan: Pengaturan;
  kelasList: Kelas[];
  siswaList: Siswa[];
  onSaved: (updated: Pengaturan) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const THEME_KEYS: ThemeKey[] = ['biru', 'indigo', 'emerald', 'teal', 'ungu'];

type PengaturanSubTab = 'identitas' | 'akun-guru';

export const PengaturanPage: React.FC<PengaturanPageProps> = ({
  apiUrl,
  pengaturan,
  kelasList,
  siswaList,
  onSaved,
  onNotify,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<PengaturanSubTab>('identitas');

  // Identitas & Tampilan state
  const [form, setForm] = useState<Pengaturan>(pengaturan);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Kelola Akun Guru state
  const [staffList, setStaffList] = useState<StaffAccount[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [staffLoadedOnce, setStaffLoadedOnce] = useState(false);
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  // Add/Edit Staff Modal state
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingOldUsername, setEditingOldUsername] = useState<string>('');
  const [staffForm, setStaffForm] = useState<StaffAccount>({
    nama: '',
    username: '',
    password: '',
    role: 'guru',
    kelas_binaan: '',
  });
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [savingStaff, setSavingStaff] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<StaffAccount | null>(null);
  const [deletingStaff, setDeletingStaff] = useState(false);

  useEffect(() => {
    setForm(pengaturan);
  }, [pengaturan]);

  const availableClassOptions = useMemo(() => {
    const map = new Map<string, string>();
    const addOption = (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      const key = trimmed.toLowerCase();
      if (!map.has(key)) map.set(key, trimmed);
    };
    kelasList.forEach((k) => addOption(k.nama_kelas));
    siswaList.forEach((s) => addOption(s.kelas));
    selectedClasses.forEach((c) => addOption(c));
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id'));
  }, [kelasList, siswaList, selectedClasses]);

  const loadStaff = useCallback(async () => {
    if (!apiUrl) return;
    setLoadingStaff(true);
    try {
      const rows = await getStaffApi(apiUrl);
      setStaffList(rows);
      setStaffLoadedOnce(true);
    } catch (err) {
      onNotify(
        'error',
        'Gagal memuat daftar akun guru',
        err instanceof Error ? err.message : 'Pastikan endpoint getStaff tersedia di Apps Script.'
      );
    } finally {
      setLoadingStaff(false);
    }
  }, [apiUrl, onNotify]);

  useEffect(() => {
    if (activeSubTab === 'akun-guru' && !staffLoadedOnce) {
      void loadStaff();
    }
  }, [activeSubTab, staffLoadedOnce, loadStaff]);

  const handleThemeSelect = (themeKey: ThemeKey) => {
    setForm((prev) => ({ ...prev, tema_warna: themeKey }));
    applyThemeToDocument(themeKey);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Format file tidak didukung', 'Pilih file gambar PNG, JPG, atau WebP.');
      return;
    }

    setUploadingLogo(true);
    try {
      const base64 = await compressImageFileToBase64(file, 180);
      setForm((prev) => ({ ...prev, logo_url: base64 }));
      onNotify(
        'info',
        'Logo berhasil dimuat',
        'Klik "Simpan Pengaturan" untuk menyimpan logo ke Google Sheets.'
      );
    } catch (err) {
      onNotify(
        'error',
        'Gagal memproses gambar',
        err instanceof Error ? err.message : 'Pastikan file gambar tidak rusak.'
      );
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleResetChanges = () => {
    setForm(pengaturan);
    applyThemeToDocument(pengaturan.tema_warna);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama_lembaga.trim()) {
      onNotify('error', 'Nama Lembaga wajib diisi');
      return;
    }

    setSaving(true);
    try {
      const payload: Pengaturan = {
        ...form,
        nama_lembaga: form.nama_lembaga.trim(),
        alamat_sekolah: form.alamat_sekolah.trim(),
        tahun_ajaran: form.tahun_ajaran.trim(),
        nama_kepsek: form.nama_kepsek.trim(),
        nip_kepsek: form.nip_kepsek.trim(),
        logo_url: form.logo_url.trim(),
        teks_sambutan: form.teks_sambutan.trim(),
      };
      await savePengaturanApi(apiUrl, payload);
      applyThemeToDocument(payload.tema_warna);
      onSaved(payload);
      onNotify(
        'success',
        'Pengaturan tersimpan',
        'Identitas lembaga dan tampilan telah diperbarui di Google Sheets.'
      );
    } catch (err) {
      onNotify(
        'error',
        'Gagal menyimpan pengaturan',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan ke Google Sheets.'
      );
    } finally {
      setSaving(false);
    }
  };

  // Staff CRUD Handlers
  const openAddStaffModal = () => {
    setEditingOldUsername('');
    setStaffForm({
      nama: '',
      username: '',
      password: '',
      role: 'guru',
      kelas_binaan: '',
    });
    setSelectedClasses([]);
    setShowModalPassword(false);
    setStaffModalOpen(true);
  };

  const openEditStaffModal = (account: StaffAccount) => {
    const parsed = parseAssignedClasses(account.kelas_binaan);
    // Align selected class labels with availableClassOptions when possible
    const normalizedSelections = parsed.map((rawCls) => {
      const match = availableClassOptions.find((opt) => matchesClass(opt, rawCls));
      return match || rawCls;
    });
    setEditingOldUsername(account.username);
    setStaffForm({
      ...account,
    });
    setSelectedClasses(normalizedSelections);
    setShowModalPassword(false);
    setStaffModalOpen(true);
  };

  const toggleClassCheckbox = (cls: string) => {
    setSelectedClasses((prev) => {
      const exists = prev.some((c) => matchesClass(c, cls));
      if (exists) {
        return prev.filter((c) => !matchesClass(c, cls));
      }
      return [...prev, cls];
    });
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.nama.trim() || !staffForm.username.trim() || !staffForm.password) {
      onNotify('error', 'Data belum lengkap', 'Nama lengkap, username, dan password wajib diisi.');
      return;
    }

    setSavingStaff(true);
    try {
      const kelasString = staffForm.role === 'admin' ? '' : selectedClasses.join(', ');
      await saveStaffApi(
        apiUrl,
        {
          nama: staffForm.nama.trim(),
          username: staffForm.username.trim(),
          password: staffForm.password,
          role: staffForm.role,
          kelas_binaan: kelasString,
        },
        editingOldUsername
      );
      setStaffModalOpen(false);
      onNotify(
        'success',
        editingOldUsername ? 'Akun diperbarui' : 'Akun ditambahkan',
        `${staffForm.nama.trim()} (${staffForm.role === 'admin' ? 'Admin' : 'Guru'}) tersimpan ke Google Sheets.`
      );
      await loadStaff();
    } catch (err) {
      onNotify(
        'error',
        'Gagal menyimpan akun',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan ke Google Sheets.'
      );
    } finally {
      setSavingStaff(false);
    }
  };

  const handleDeleteStaff = async () => {
    if (!deleteTarget) return;
    setDeletingStaff(true);
    try {
      await deleteStaffApi(apiUrl, deleteTarget.username);
      onNotify(
        'success',
        'Akun dihapus',
        `Akun ${deleteTarget.nama} (${deleteTarget.username}) telah dihapus.`
      );
      setDeleteTarget(null);
      await loadStaff();
    } catch (err) {
      onNotify(
        'error',
        'Gagal menghapus akun',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus dari Google Sheets.'
      );
    } finally {
      setDeletingStaff(false);
    }
  };

  const toggleRowPassword = (key: string) => {
    setVisiblePasswords((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Sub-Menu Tabs */}
      <div className="bg-white border border-blue-100/80 rounded-2xl shadow-sm p-1.5 inline-grid grid-cols-2 sm:inline-flex gap-1.5 w-full sm:w-auto">
        <button
          type="button"
          onClick={() => setActiveSubTab('identitas')}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all whitespace-nowrap ${
            activeSubTab === 'identitas'
              ? 'bg-gradient-to-r from-blue-700 to-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <School className="w-4 h-4 shrink-0" />
          <span>Identitas &amp; Tampilan</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('akun-guru')}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all whitespace-nowrap ${
            activeSubTab === 'akun-guru'
              ? 'bg-gradient-to-r from-blue-700 to-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span>Kelola Akun Guru</span>
        </button>
      </div>

      {activeSubTab === 'identitas' ? (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Identitas Sekolah */}
          <section className="bg-white border border-blue-100/80 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-theme-soft text-theme-primary flex items-center justify-center shrink-0">
                <School className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">Identitas Sekolah</h2>
                <p className="text-xs text-slate-500">
                  Ditampilkan pada halaman login, sidebar, header, dan kartu pelajar QR
                </p>
              </div>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="set-nama-lembaga" className="block text-sm font-medium text-slate-700">
                  Nama Lembaga <span className="text-red-500">*</span>
                </label>
                <input
                  id="set-nama-lembaga"
                  type="text"
                  required
                  value={form.nama_lembaga}
                  onChange={(e) => setForm((p) => ({ ...p, nama_lembaga: e.target.value }))}
                  placeholder="Contoh: SD NEGERI 4 KROMENGAN"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="set-alamat" className="block text-sm font-medium text-slate-700">
                  Alamat Sekolah
                </label>
                <textarea
                  id="set-alamat"
                  rows={2}
                  value={form.alamat_sekolah}
                  onChange={(e) => setForm((p) => ({ ...p, alamat_sekolah: e.target.value }))}
                  placeholder="Alamat lengkap sekolah"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900 resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-tahun-ajaran" className="block text-sm font-medium text-slate-700">
                  Tahun Ajaran
                </label>
                <input
                  id="set-tahun-ajaran"
                  type="text"
                  value={form.tahun_ajaran}
                  onChange={(e) => setForm((p) => ({ ...p, tahun_ajaran: e.target.value }))}
                  placeholder="Contoh: 2026/2027"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900 font-mono-tabular"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-kepsek" className="block text-sm font-medium text-slate-700">
                  Nama Kepala Sekolah
                </label>
                <input
                  id="set-kepsek"
                  type="text"
                  value={form.nama_kepsek}
                  onChange={(e) => setForm((p) => ({ ...p, nama_kepsek: e.target.value }))}
                  placeholder="Nama lengkap beserta gelar"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-nip" className="block text-sm font-medium text-slate-700">
                  NIP Kepala Sekolah
                </label>
                <input
                  id="set-nip"
                  type="text"
                  value={form.nip_kepsek}
                  onChange={(e) => setForm((p) => ({ ...p, nip_kepsek: e.target.value }))}
                  placeholder="Contoh: 19700101 199802 1 001"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900 font-mono-tabular"
                />
              </div>
            </div>
          </section>

          {/* Logo Sekolah */}
          <section className="bg-white border border-blue-100/80 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-theme-soft text-theme-primary flex items-center justify-center shrink-0">
                <ImageIcon className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">Logo Sekolah</h2>
                <p className="text-xs text-slate-500">
                  Masukkan URL gambar langsung atau unggah logo kecil (otomatis dikonversi ke Base64)
                </p>
              </div>
            </div>

            <div className="p-6 flex flex-col sm:flex-row items-start gap-6">
              <div className="flex flex-col items-center gap-2 shrink-0">
                <SchoolLogo
                  logoUrl={form.logo_url}
                  schoolName={form.nama_lembaga}
                  size="xl"
                  className="shadow-xs"
                />
                <span className="text-[11px] text-slate-500">Pratinjau Logo</span>
              </div>

              <div className="flex-1 w-full space-y-3">
                <div className="space-y-1.5">
                  <label htmlFor="set-logo-url" className="block text-sm font-medium text-slate-700">
                    URL Logo atau Data Base64
                  </label>
                  <input
                    id="set-logo-url"
                    type="text"
                    value={form.logo_url}
                    onChange={(e) => setForm((p) => ({ ...p, logo_url: e.target.value }))}
                    placeholder="https://... atau unggah gambar di bawah"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900 font-mono-tabular"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingLogo}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
                  >
                    {uploadingLogo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    Unggah Gambar Logo
                  </button>

                  {form.logo_url && (
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, logo_url: '' }))}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus Logo
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Gambar yang diunggah otomatis diperkecil ke ukuran optimal (&le; 180px) agar aman disimpan di sel Google Sheets.
                </p>
              </div>
            </div>
          </section>

          {/* Pengaturan Tampilan Dashboard */}
          <section className="bg-white border border-blue-100/80 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-theme-soft text-theme-primary flex items-center justify-center shrink-0">
                <Palette className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">Pengaturan Tampilan Dashboard</h2>
                <p className="text-xs text-slate-500">
                  Sesuaikan tema warna aplikasi, teks sambutan, dan komponen yang tampil di Dashboard
                </p>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Tema Warna */}
              <div className="space-y-2.5">
                <label className="block text-sm font-medium text-slate-700">Tema Warna Utama</label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {THEME_KEYS.map((key) => {
                    const palette = THEME_PALETTES[key];
                    const selected = form.tema_warna === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleThemeSelect(key)}
                        className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all ${
                          selected
                            ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-lg ${palette.swatchClass} flex items-center justify-center text-white shrink-0`}
                        >
                          {selected && <Check className="w-3.5 h-3.5" />}
                        </span>
                        <span className="text-xs font-semibold text-slate-800 truncate">{palette.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Teks Sambutan */}
              <div className="space-y-1.5">
                <label htmlFor="set-sambutan" className="block text-sm font-medium text-slate-700">
                  Teks Sambutan Dashboard
                </label>
                <textarea
                  id="set-sambutan"
                  rows={2}
                  value={form.teks_sambutan}
                  onChange={(e) => setForm((p) => ({ ...p, teks_sambutan: e.target.value }))}
                  placeholder="Pesan sambutan yang tampil di bagian atas Dashboard dan halaman login"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900 resize-none"
                />
              </div>

              {/* Sakelar Toggle Visibilitas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50/60">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Kartu Statistik</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tampilkan ringkasan jumlah siswa, kelas, dan jadwal di Dashboard
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.tampilkan_statistik}
                    onClick={() =>
                      setForm((p) => ({ ...p, tampilkan_statistik: !p.tampilkan_statistik }))
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                      form.tampilkan_statistik ? 'bg-theme-primary' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
                        form.tampilkan_statistik ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50/60">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Grafik Kehadiran</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tampilkan panel grafik tren kehadiran siswa di Dashboard
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.tampilkan_grafik}
                    onClick={() =>
                      setForm((p) => ({ ...p, tampilkan_grafik: !p.tampilkan_grafik }))
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                      form.tampilkan_grafik ? 'bg-theme-primary' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
                        form.tampilkan_grafik ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Submit Bar */}
          <div className="flex items-center justify-end gap-3 pb-6">
            <button
              type="button"
              onClick={handleResetChanges}
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              Urungkan
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-theme-primary rounded-xl transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Simpan Pengaturan
            </button>
          </div>
        </form>
      ) : (
        /* SUB-MENU: KELOLA AKUN GURU */
        <div className="space-y-4">
          <div className="bg-white border border-blue-100/80 rounded-2xl shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Kelola Akun Guru &amp; Admin</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Atur akun login Guru (Wali Kelas / Guru Mapel) dan Administrator beserta kelas binaannya.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void loadStaff()}
                disabled={loadingStaff}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingStaff ? 'animate-spin' : ''}`} />
                Muat Ulang
              </button>

              <button
                type="button"
                onClick={openAddStaffModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-blue-600 hover:brightness-95 rounded-xl shadow-xs transition-all whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Tambah Akun
              </button>
            </div>
          </div>

          <div className="bg-white border border-blue-100/80 rounded-2xl shadow-sm overflow-hidden">
            {loadingStaff && staffList.length === 0 ? (
              <div className="p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                Mengambil data akun dari Google Sheets...
              </div>
            ) : staffList.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">Belum ada akun guru/admin ditemukan</p>
                <p className="text-xs text-slate-500">
                  Klik &ldquo;Tambah Akun&rdquo; untuk membuat akun login Guru atau Admin baru.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Cards (< md) */}
                <div className="md:hidden divide-y divide-slate-100">
                  {staffList.map((staff, idx) => {
                    const rowKey = `${staff.username}-${idx}`;
                    const showPwd = Boolean(visiblePasswords[rowKey]);
                    const assigned = parseAssignedClasses(staff.kelas_binaan);

                    return (
                      <div key={rowKey} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">{staff.nama}</p>
                            <p className="text-xs text-slate-500 font-mono-tabular mt-0.5">
                              @{staff.username}
                            </p>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 ${
                              staff.role === 'admin'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : 'bg-blue-50 text-blue-700 border border-blue-200'
                            }`}
                          >
                            {staff.role === 'admin' ? (
                              <ShieldCheck className="w-3 h-3" />
                            ) : (
                              <UserCheck className="w-3 h-3" />
                            )}
                            {staff.role === 'admin' ? 'Admin' : 'Guru'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-xs bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                          <span className="text-slate-500">Password:</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tabular text-slate-800">
                              {showPwd ? staff.password || '-' : '••••••••'}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleRowPassword(rowKey)}
                              className="p-1 text-slate-400 hover:text-slate-700"
                              aria-label={showPwd ? 'Sembunyikan password' : 'Lihat password'}
                            >
                              {showPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>

                        <div className="text-xs text-slate-600">
                          <span className="text-slate-500">Kelas Binaan: </span>
                          {staff.role === 'admin' ? (
                            <span className="font-medium text-indigo-700">Semua Akses Admin</span>
                          ) : assigned.length === 0 ? (
                            <span className="font-medium text-slate-700">Semua Kelas</span>
                          ) : (
                            <span className="font-medium text-blue-700">
                              {assigned.map(formatKelasLabel).join(', ')}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => openEditStaffModal(staff)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(staff)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-xl"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4 w-12">No</th>
                        <th className="py-3 px-4">Nama Lengkap</th>
                        <th className="py-3 px-4">Username</th>
                        <th className="py-3 px-4">Password</th>
                        <th className="py-3 px-4">Peran</th>
                        <th className="py-3 px-4">Kelas Binaan</th>
                        <th className="py-3 px-4 text-right w-36">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {staffList.map((staff, idx) => {
                        const rowKey = `${staff.username}-${idx}`;
                        const showPwd = Boolean(visiblePasswords[rowKey]);
                        const assigned = parseAssignedClasses(staff.kelas_binaan);

                        return (
                          <tr key={rowKey} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-900">
                              {staff.nama}
                            </td>
                            <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700">
                              {staff.username}
                            </td>
                            <td className="py-3 px-4">
                              <div className="inline-flex items-center gap-2 font-mono-tabular text-xs text-slate-700">
                                <span>{showPwd ? staff.password || '-' : '••••••••'}</span>
                                <button
                                  type="button"
                                  onClick={() => toggleRowPassword(rowKey)}
                                  className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
                                  aria-label={showPwd ? 'Sembunyikan password' : 'Lihat password'}
                                >
                                  {showPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                  staff.role === 'admin'
                                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                    : 'bg-blue-50 text-blue-700 border border-blue-200'
                                }`}
                              >
                                {staff.role === 'admin' ? 'Admin' : 'Guru'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-700">
                              {staff.role === 'admin' ? (
                                <span className="text-slate-400 italic">Akses Penuh Admin</span>
                              ) : assigned.length === 0 ? (
                                <span className="text-slate-600 font-medium">Semua Kelas</span>
                              ) : (
                                <span className="font-medium text-blue-800">
                                  {assigned.map(formatKelasLabel).join(', ')}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditStaffModal(staff)}
                                  title="Edit akun"
                                  className="p-2 text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(staff)}
                                  title="Hapus akun"
                                  className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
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
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Akun Guru / Admin */}
      {staffModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingOldUsername ? 'Edit Akun' : 'Tambah Akun'}
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-slate-900">
                {editingOldUsername ? 'Edit Akun Guru / Admin' : 'Tambah Akun Guru / Admin'}
              </h3>
              <button
                type="button"
                onClick={() => setStaffModalOpen(false)}
                disabled={savingStaff}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStaff} className="p-6 space-y-4 overflow-y-auto">
              <div className="space-y-1.5">
                <label htmlFor="staff-nama" className="block text-sm font-medium text-slate-700">
                  Nama Lengkap <span className="text-red-500">*</span>
                </label>
                <input
                  id="staff-nama"
                  type="text"
                  required
                  value={staffForm.nama}
                  onChange={(e) => setStaffForm((p) => ({ ...p, nama: e.target.value }))}
                  placeholder="Contoh: Siti Aminah, S.Pd"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="staff-username" className="block text-sm font-medium text-slate-700">
                    Username <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="staff-username"
                    type="text"
                    required
                    value={staffForm.username}
                    onChange={(e) => setStaffForm((p) => ({ ...p, username: e.target.value }))}
                    placeholder="Contoh: guru5a"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl font-mono-tabular focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="staff-password" className="block text-sm font-medium text-slate-700">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="staff-password"
                      type={showModalPassword ? 'text' : 'password'}
                      required
                      value={staffForm.password}
                      onChange={(e) => setStaffForm((p) => ({ ...p, password: e.target.value }))}
                      placeholder="Masukkan password"
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl font-mono-tabular focus:outline-none focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowModalPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      aria-label={showModalPassword ? 'Sembunyikan password' : 'Lihat password'}
                    >
                      {showModalPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">Peran Akun</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStaffForm((p) => ({ ...p, role: 'guru' }))}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs sm:text-sm font-semibold rounded-xl border transition-all ${
                      staffForm.role === 'guru'
                        ? 'bg-blue-50 border-blue-600 text-blue-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <UserCheck className="w-4 h-4" />
                    Guru
                  </button>
                  <button
                    type="button"
                    onClick={() => setStaffForm((p) => ({ ...p, role: 'admin' }))}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs sm:text-sm font-semibold rounded-xl border transition-all ${
                      staffForm.role === 'admin'
                        ? 'bg-indigo-50 border-indigo-600 text-indigo-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Admin
                  </button>
                </div>
              </div>

              {staffForm.role === 'guru' && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-sm font-medium text-slate-700">
                      Kelas Binaan (Wali Kelas / Guru Mapel)
                    </label>
                    {selectedClasses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedClasses([])}
                        className="text-xs font-medium text-slate-500 hover:text-slate-800"
                      >
                        Kosongkan pilihan
                      </button>
                    )}
                  </div>

                  {availableClassOptions.length === 0 ? (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                      Belum ada daftar kelas. Tambahkan kelas di menu Manajemen Kelas terlebih dahulu.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-1">
                      {availableClassOptions.map((cls) => {
                        const checked = selectedClasses.some((c) => matchesClass(c, cls));
                        return (
                          <label
                            key={cls}
                            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                              checked
                                ? 'bg-blue-50 border-blue-500 text-blue-900'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleClassCheckbox(cls)}
                              className="w-4 h-4 rounded border-slate-300 text-blue-600"
                            />
                            <span className="truncate">{formatKelasLabel(cls)}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  <p className="text-xs text-slate-500 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">
                    {selectedClasses.length === 0
                      ? 'Tidak ada kelas dicentang: Guru dapat mengakses semua kelas.'
                      : selectedClasses.length === 1
                        ? `1 kelas dipilih: Otomatis tampil sebagai Wali ${formatKelasLabel(selectedClasses[0])}.`
                        : `${selectedClasses.length} kelas dipilih: Otomatis tampil sebagai Guru Mapel (${selectedClasses.map(formatKelasLabel).join(', ')}).`}
                  </p>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setStaffModalOpen(false)}
                  disabled={savingStaff}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingStaff}
                  className="px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-blue-600 hover:brightness-95 rounded-xl inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {savingStaff ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Simpan Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Staff Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Akun Guru / Admin"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus akun "${deleteTarget.nama}" (username: ${deleteTarget.username}) dari Google Sheets?`
            : ''
        }
        confirmLabel="Ya, Hapus Akun"
        loading={deletingStaff}
        onConfirm={() => void handleDeleteStaff()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
