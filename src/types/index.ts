export type UserRole = 'admin' | 'guru' | 'siswa';

export type ThemeKey = 'indigo' | 'emerald' | 'biru' | 'ungu' | 'teal';

export type NavPage =
  | 'dashboard'
  | 'data-siswa'
  | 'manajemen-kelas'
  | 'daftar-hadir'
  | 'monitoring'
  | 'laporan'
  | 'kelola-absen'
  | 'pengaturan'
  | 'kartu-saya';

export interface Pengaturan {
  nama_lembaga: string;
  alamat_sekolah: string;
  tahun_ajaran: string;
  nama_kepsek: string;
  nip_kepsek: string;
  logo_url: string;
  tema_warna: ThemeKey;
  teks_sambutan: string;
  tampilkan_statistik: boolean;
  tampilkan_grafik: boolean;
}

export interface Kelas {
  id: string;
  nama_kelas: string;
  wali_kelas: string;
  tingkat?: string;
}

export interface Siswa {
  id: string;
  nisn: string;
  nama: string;
  kelas: string;
  jenis_kelamin: 'L' | 'P' | string;
  nama_ortu?: string;
  no_hp_ortu?: string;
  status?: string;
}

export interface JadwalHarian {
  hari: string;
  aktif: boolean;
  jam_masuk: string;
  batas_terlambat: string;
  jam_pulang: string;
}

export interface HariLibur {
  id: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  keterangan: string;
}

export interface UserSession {
  id: string;
  nama: string;
  role: UserRole;
  username?: string;
  nisn?: string;
  kelas?: string;
  jenis_kelamin?: string;
  wali_kelas_dari?: string;
  kelas_binaan?: string;
}

export interface StaffAccount {
  id?: string;
  nama: string;
  username: string;
  password: string;
  role: 'admin' | 'guru';
  kelas_binaan: string;
}

export type AttendanceMode = 'DATANG' | 'PULANG';

export type GasAttendanceMode = 'masuk' | 'pulang';

export type AttendanceStatus =
  | 'Hadir'
  | 'Sakit'
  | 'Izin'
  | 'Alpa'
  | 'Belum Absen';

export interface AbsensiRecord {
  id?: string;
  tanggal: string;
  nisn: string;
  nama: string;
  kelas: string;
  jam_datang: string;
  jam_pulang: string;
  status: string;
  keterangan_waktu?: string;
  input_oleh?: string;
}

export interface AppDatabase {
  pengaturan: Pengaturan;
  kelas: Kelas[];
  siswa: Siswa[];
  jadwal: JadwalHarian[];
  hariLibur: HariLibur[];
  lastSyncedAt: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
