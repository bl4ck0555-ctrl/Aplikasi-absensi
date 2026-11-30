import { JadwalHarian, Pengaturan, ThemeKey } from '../types';

export interface ThemePalette {
  key: ThemeKey;
  label: string;
  primary: string;
  primaryHover: string;
  gradFrom: string;
  gradTo: string;
  primarySoft: string;
  primaryBorder: string;
  primaryText: string;
  sidebarBg: string;
  sidebarActive: string;
  swatchClass: string;
}

export const THEME_PALETTES: Record<ThemeKey, ThemePalette> = {
  biru: {
    key: 'biru',
    label: 'Biru Modern',
    primary: '#2563eb',
    primaryHover: '#1d4ed8',
    gradFrom: '#1d4ed8',
    gradTo: '#2563eb',
    primarySoft: '#eff6ff',
    primaryBorder: '#bfdbfe',
    primaryText: '#1e40af',
    sidebarBg: '#172554',
    sidebarActive: '#2563eb',
    swatchClass: 'bg-blue-600',
  },
  indigo: {
    key: 'indigo',
    label: 'Indigo',
    primary: '#4f46e5',
    primaryHover: '#4338ca',
    gradFrom: '#4338ca',
    gradTo: '#4f46e5',
    primarySoft: '#eef2ff',
    primaryBorder: '#c7d2fe',
    primaryText: '#3730a3',
    sidebarBg: '#1e1b4b',
    sidebarActive: '#4f46e5',
    swatchClass: 'bg-indigo-600',
  },
  emerald: {
    key: 'emerald',
    label: 'Emerald',
    primary: '#059669',
    primaryHover: '#047857',
    gradFrom: '#047857',
    gradTo: '#059669',
    primarySoft: '#ecfdf5',
    primaryBorder: '#a7f3d0',
    primaryText: '#065f46',
    sidebarBg: '#064e3b',
    sidebarActive: '#059669',
    swatchClass: 'bg-emerald-600',
  },
  ungu: {
    key: 'ungu',
    label: 'Ungu',
    primary: '#7c3aed',
    primaryHover: '#6d28d9',
    gradFrom: '#6d28d9',
    gradTo: '#7c3aed',
    primarySoft: '#f5f3ff',
    primaryBorder: '#ddd6fe',
    primaryText: '#5b21b6',
    sidebarBg: '#2e1065',
    sidebarActive: '#7c3aed',
    swatchClass: 'bg-violet-600',
  },
  teal: {
    key: 'teal',
    label: 'Teal',
    primary: '#0d9488',
    primaryHover: '#0f766e',
    gradFrom: '#0f766e',
    gradTo: '#0d9488',
    primarySoft: '#f0fdfa',
    primaryBorder: '#99f6e4',
    primaryText: '#115e59',
    sidebarBg: '#134e4a',
    sidebarActive: '#0d9488',
    swatchClass: 'bg-teal-600',
  },
};

export function normalizeThemeKey(raw?: string): ThemeKey {
  const val = (raw || '').toLowerCase().trim();
  if (val === 'emerald' || val === 'hijau') return 'emerald';
  if (val === 'indigo') return 'indigo';
  if (val === 'ungu' || val === 'purple' || val === 'violet') return 'ungu';
  if (val === 'teal') return 'teal';
  if (val === 'biru' || val === 'biru sekolah' || val === 'biru modern' || val === 'blue') return 'biru';
  return 'biru';
}

export function applyThemeToDocument(themeKey: ThemeKey): void {
  const palette = THEME_PALETTES[themeKey] || THEME_PALETTES.biru;
  const root = document.documentElement;
  root.style.setProperty('--theme-primary', palette.primary);
  root.style.setProperty('--theme-primary-hover', palette.primaryHover);
  root.style.setProperty('--theme-grad-from', palette.gradFrom);
  root.style.setProperty('--theme-grad-to', palette.gradTo);
  root.style.setProperty('--theme-primary-soft', palette.primarySoft);
  root.style.setProperty('--theme-primary-border', palette.primaryBorder);
  root.style.setProperty('--theme-primary-text', palette.primaryText);
  root.style.setProperty('--theme-sidebar-bg', palette.sidebarBg);
  root.style.setProperty('--theme-sidebar-active', palette.sidebarActive);
}

export const DEFAULT_PENGATURAN: Pengaturan = {
  nama_lembaga: 'SD NEGERI 4 KROMENGAN',
  alamat_sekolah: 'Jl. Pendidikan No. 4, Kec. Kromengan, Kab. Malang',
  tahun_ajaran: '2026/2027',
  nama_kepsek: '',
  nip_kepsek: '',
  logo_url: '',
  tema_warna: 'biru',
  teks_sambutan: 'Selamat datang di Sistem Absensi Digital. Pantau kedisiplinan siswa secara cepat dan terpadu.',
  tampilkan_statistik: true,
  tampilkan_grafik: true,
};

export const DEFAULT_JADWAL: JadwalHarian[] = [
  { hari: 'Senin', aktif: true, jam_masuk: '07:00', batas_terlambat: '07:15', jam_pulang: '13:00' },
  { hari: 'Selasa', aktif: true, jam_masuk: '07:00', batas_terlambat: '07:15', jam_pulang: '13:00' },
  { hari: 'Rabu', aktif: true, jam_masuk: '07:00', batas_terlambat: '07:15', jam_pulang: '13:00' },
  { hari: 'Kamis', aktif: true, jam_masuk: '07:00', batas_terlambat: '07:15', jam_pulang: '13:00' },
  { hari: 'Jumat', aktif: true, jam_masuk: '07:00', batas_terlambat: '07:15', jam_pulang: '11:00' },
  { hari: 'Sabtu', aktif: true, jam_masuk: '07:00', batas_terlambat: '07:15', jam_pulang: '12:00' },
  { hari: 'Minggu', aktif: false, jam_masuk: '07:00', batas_terlambat: '07:15', jam_pulang: '12:00' },
];
