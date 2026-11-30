import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Loader2,
  Palette,
  RotateCcw,
  Save,
  School,
  Trash2,
  Upload,
} from 'lucide-react';
import { SchoolLogo } from '../components/SchoolLogo';
import { THEME_PALETTES, applyThemeToDocument } from '../constants/themes';
import { savePengaturanApi } from '../services/gasApi';
import { Pengaturan, ThemeKey } from '../types';
import { compressImageFileToBase64 } from '../utils/qrAndPdf';

interface PengaturanPageProps {
  apiUrl: string;
  pengaturan: Pengaturan;
  onSaved: (updated: Pengaturan) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const THEME_KEYS: ThemeKey[] = ['biru', 'indigo', 'emerald', 'teal', 'ungu'];

export const PengaturanPage: React.FC<PengaturanPageProps> = ({
  apiUrl,
  pengaturan,
  onSaved,
  onNotify,
}) => {
  const [form, setForm] = useState<Pengaturan>(pengaturan);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setForm(pengaturan);
  }, [pengaturan]);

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
      onNotify('success', 'Pengaturan tersimpan', 'Identitas lembaga dan tampilan telah diperbarui di Google Sheets.');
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

  return (
    <form onSubmit={handleSubmit} className="max-w-5xl mx-auto space-y-6">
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
  );
};
