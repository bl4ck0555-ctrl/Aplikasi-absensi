import { DEFAULT_JADWAL, DEFAULT_PENGATURAN, normalizeThemeKey } from '../constants/themes';
import {
  AbsensiRecord,
  AppDatabase,
  AttendanceMode,
  GasAttendanceMode,
  HariLibur,
  JadwalHarian,
  Kelas,
  Pengaturan,
  Siswa,
  StaffAccount,
  UserRole,
  UserSession,
} from '../types';

export const GAS_API_URL_KEY = 'gas_api_url';
export const USER_SESSION_KEY = 'absensi_user_session';
export const CACHED_DB_KEY = 'absensi_cached_db';

export function getStoredApiUrl(): string {
  try {
    return localStorage.getItem(GAS_API_URL_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredApiUrl(url: string): void {
  try {
    localStorage.setItem(GAS_API_URL_KEY, url.trim());
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredApiUrl(): void {
  try {
    localStorage.removeItem(GAS_API_URL_KEY);
  } catch {
    // Ignore
  }
}

export function getStoredSession(): UserSession | null {
  try {
    const raw = localStorage.getItem(USER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserSession & { role?: string };
    return {
      ...parsed,
      role: normalizeRole(parsed.role),
    };
  } catch {
    return null;
  }
}

export function setStoredSession(session: UserSession | null): void {
  try {
    if (session) {
      localStorage.setItem(USER_SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(USER_SESSION_KEY);
    }
  } catch {
    // Ignore
  }
}

export function getCachedDatabase(): AppDatabase | null {
  try {
    const raw = localStorage.getItem(CACHED_DB_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AppDatabase;
  } catch {
    return null;
  }
}

export function setCachedDatabase(db: AppDatabase): void {
  try {
    localStorage.setItem(CACHED_DB_KEY, JSON.stringify(db));
  } catch {
    // Ignore
  }
}

function buildGetUrl(baseUrl: string, action: string, extraParams?: Record<string, string>): string {
  const url = new URL(baseUrl.trim());
  url.searchParams.set('action', action);
  url.searchParams.set('_t', String(Date.now()));
  if (extraParams) {
    Object.entries(extraParams).forEach(([k, v]) => {
      url.searchParams.set(k, v);
    });
  }
  return url.toString();
}

async function parseGasResponse(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Gagal menghubungi server Google Apps Script.`);
  }
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    return parsed;
  } catch {
    if (text.trim().startsWith('<!DOCTYPE') || text.includes('<html')) {
      throw new Error(
        'Respons server berupa halaman HTML, bukan JSON. Pastikan Web App Google Apps Script sudah di-deploy dengan akses "Siapa saja (Anyone)".'
      );
    }
    throw new Error('Format respons dari Google Apps Script tidak valid (bukan JSON).');
  }
}

function assertGasSuccess(data: Record<string, unknown>, fallbackMsg: string): void {
  if (
    data.status === 'error' ||
    data.ok === false ||
    data.success === false ||
    (typeof data.error === 'string' && data.error.length > 0)
  ) {
    const msg =
      (typeof data.message === 'string' && data.message) ||
      (typeof data.error === 'string' && data.error) ||
      fallbackMsg;
    throw new Error(msg);
  }
}

function toBool(val: unknown, fallback: boolean): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const low = val.trim().toLowerCase();
    if (low === 'true' || low === '1' || low === 'ya' || low === 'aktif') return true;
    if (low === 'false' || low === '0' || low === 'tidak' || low === 'nonaktif') return false;
  }
  return fallback;
}

function toStr(val: unknown, fallback = ''): string {
  if (val === null || val === undefined) return fallback;
  return String(val);
}

function normalizeDateInput(val: unknown): string {
  const s = toStr(val).trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  return s;
}

function normalizeTimeInput(val: unknown, fallback: string): string {
  const s = toStr(val).trim();
  if (!s) return fallback;
  if (/^\d{2}:\d{2}$/.test(s)) return s;
  if (/^\d{1,2}:\d{2}:\d{2}$/.test(s)) {
    const [hh, mm] = s.split(':');
    return `${hh.padStart(2, '0')}:${mm}`;
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  }
  return s.slice(0, 5);
}

export function normalizePengaturan(raw: unknown): Pengaturan {
  let obj: Record<string, unknown> = {};

  if (Array.isArray(raw)) {
    raw.forEach((row) => {
      if (row && typeof row === 'object') {
        const r = row as Record<string, unknown>;
        const k = toStr(r.key ?? r.kunci ?? r.parameter ?? r.nama_pengaturan).trim();
        const v = r.value ?? r.nilai ?? r.isi;
        if (k) obj[k] = v;
      }
    });
  } else if (raw && typeof raw === 'object') {
    obj = raw as Record<string, unknown>;
  }

  return {
    nama_lembaga: toStr(obj.nama_lembaga ?? obj.nama_sekolah, DEFAULT_PENGATURAN.nama_lembaga) || DEFAULT_PENGATURAN.nama_lembaga,
    alamat_sekolah: toStr(obj.alamat_sekolah ?? obj.alamat, DEFAULT_PENGATURAN.alamat_sekolah),
    tahun_ajaran: toStr(obj.tahun_ajaran, DEFAULT_PENGATURAN.tahun_ajaran) || DEFAULT_PENGATURAN.tahun_ajaran,
    nama_kepsek: toStr(obj.nama_kepsek ?? obj.nama_kepala_sekolah ?? obj.kepala_sekolah, ''),
    nip_kepsek: toStr(obj.nip_kepsek ?? obj.nip_kepala_sekolah ?? obj.nip, ''),
    logo_url: toStr(obj.logo_url ?? obj.logo, ''),
    tema_warna: normalizeThemeKey(toStr(obj.tema_warna ?? obj.tema, DEFAULT_PENGATURAN.tema_warna)),
    teks_sambutan: toStr(
      obj.teks_sambutan ?? obj.sambutan_dashboard ?? obj.sambutan,
      DEFAULT_PENGATURAN.teks_sambutan
    ),
    tampilkan_statistik: toBool(
      obj.tampilkan_statistik ?? obj.tampil_statistik ?? obj.show_statistik,
      DEFAULT_PENGATURAN.tampilkan_statistik
    ),
    tampilkan_grafik: toBool(
      obj.tampilkan_grafik ?? obj.tampil_grafik ?? obj.show_grafik,
      DEFAULT_PENGATURAN.tampilkan_grafik
    ),
  };
}

export function normalizeKelasList(raw: unknown): Kelas[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx) => {
      if (typeof item === 'string') {
        return {
          id: `kls-${idx + 1}`,
          nama_kelas: item.trim(),
          wali_kelas: '',
        };
      }
      if (!item || typeof item !== 'object') return null;
      const r = item as Record<string, unknown>;
      const nama = toStr(r.nama_kelas ?? r.kelas ?? r.nama).trim();
      if (!nama) return null;
      return {
        id: toStr(r.id ?? r.id_kelas, `kls-${idx + 1}`),
        nama_kelas: nama,
        wali_kelas: toStr(r.wali_kelas ?? r.walikelas ?? r.nama_wali, '').trim(),
        tingkat: toStr(r.tingkat, '').trim(),
      };
    })
    .filter((x): x is Kelas => x !== null);
}

export function normalizeSiswaList(raw: unknown): Siswa[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx): Siswa | null => {
      if (!item || typeof item !== 'object') return null;
      const r = item as Record<string, unknown>;
      const nisn = toStr(r.nisn ?? r.NISN).trim();
      const nama = toStr(r.nama ?? r.nama_lengkap ?? r.nama_siswa ?? r.Nama).trim();
      if (!nisn && !nama) return null;
      const jkRaw = toStr(r.jenis_kelamin ?? r.jk ?? r.gender, 'L').trim().toUpperCase();
      const jk = jkRaw.startsWith('P') ? 'P' : 'L';
      return {
        id: toStr(r.id ?? r.id_siswa, nisn || `sis-${idx + 1}`),
        nisn,
        nama,
        kelas: toStr(r.kelas ?? r.nama_kelas ?? r.Kelas, '').trim(),
        jenis_kelamin: jk,
        nama_ortu: toStr(r.nama_ortu ?? r.orang_tua ?? r.wali, '').trim(),
        no_hp_ortu: toStr(r.no_hp_ortu ?? r.no_hp ?? r.hp_ortu ?? r.telepon, '').trim(),
        status: toStr(r.status, 'Aktif').trim() || 'Aktif',
      };
    })
    .filter((x): x is Siswa => x !== null);
}

export function normalizeJadwalList(raw: unknown): JadwalHarian[] {
  const byDay = new Map<string, Record<string, unknown>>();
  if (Array.isArray(raw)) {
    raw.forEach((item) => {
      if (item && typeof item === 'object') {
        const r = item as Record<string, unknown>;
        const hari = toStr(r.hari ?? r.day).trim().toLowerCase();
        if (hari) byDay.set(hari, r);
      }
    });
  }

  return DEFAULT_JADWAL.map((def) => {
    const match = byDay.get(def.hari.toLowerCase());
    if (!match) return { ...def };
    return {
      hari: def.hari,
      aktif: toBool(match.aktif ?? match.status ?? match.is_active, def.aktif),
      jam_masuk: normalizeTimeInput(match.jam_masuk ?? match.masuk, def.jam_masuk),
      batas_terlambat: normalizeTimeInput(match.batas_terlambat ?? match.terlambat, def.batas_terlambat),
      jam_pulang: normalizeTimeInput(match.jam_pulang ?? match.pulang, def.jam_pulang),
    };
  });
}

export function normalizeHariLiburList(raw: unknown): HariLibur[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const r = item as Record<string, unknown>;
      const tglMulai = normalizeDateInput(r.tanggal_mulai ?? r.tgl_mulai ?? r.mulai ?? r.tanggal);
      const tglSelesai = normalizeDateInput(r.tanggal_selesai ?? r.tgl_selesai ?? r.selesai ?? tglMulai);
      const ket = toStr(r.keterangan ?? r.nama_libur ?? r.deskripsi, '').trim();
      if (!tglMulai && !ket) return null;
      return {
        id: toStr(r.id ?? r.id_libur, `libur-${idx + 1}`),
        tanggal_mulai: tglMulai,
        tanggal_selesai: tglSelesai || tglMulai,
        keterangan: ket || 'Hari Libur',
      };
    })
    .filter((x): x is HariLibur => x !== null);
}

export function normalizeRole(raw?: unknown): UserRole {
  const val = toStr(raw, 'guru').trim().toLowerCase();
  if (val.includes('admin')) return 'admin';
  if (val.includes('siswa') || val.includes('murid') || val.includes('student')) return 'siswa';
  return 'guru';
}

export async function pingApi(apiUrl: string): Promise<Record<string, unknown>> {
  const url = buildGetUrl(apiUrl, 'ping');
  const res = await fetch(url, { method: 'GET', redirect: 'follow' });
  const json = await parseGasResponse(res);
  assertGasSuccess(json, 'Koneksi ping ke Google Apps Script gagal.');
  return json;
}

export async function getInitialData(apiUrl: string): Promise<AppDatabase> {
  const url = buildGetUrl(apiUrl, 'getInitialData');
  const res = await fetch(url, { method: 'GET', redirect: 'follow' });
  const json = await parseGasResponse(res);
  assertGasSuccess(json, 'Gagal mengambil data awal dari Google Sheets.');

  const root = (json.data && typeof json.data === 'object' && !Array.isArray(json.data)
    ? json.data
    : json) as Record<string, unknown>;

  const db: AppDatabase = {
    pengaturan: normalizePengaturan(root.pengaturan ?? root.settings ?? root.config),
    kelas: normalizeKelasList(root.kelas ?? root.classes),
    siswa: normalizeSiswaList(root.siswa ?? root.students),
    jadwal: normalizeJadwalList(root.jadwal ?? root.schedules ?? root.jam_absen),
    hariLibur: normalizeHariLiburList(root.hari_libur ?? root.hariLibur ?? root.libur ?? root.holidays),
    lastSyncedAt: new Date().toISOString(),
  };

  setCachedDatabase(db);
  return db;
}

export async function postGas<T = Record<string, unknown>>(
  apiUrl: string,
  payload: Record<string, unknown>
): Promise<T> {
  const res = await fetch(apiUrl.trim(), {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });
  const json = await parseGasResponse(res);
  assertGasSuccess(json, 'Operasi ke Google Sheets gagal diproses.');
  return json as T;
}

export async function loginSiswa(apiUrl: string, nisn: string): Promise<UserSession> {
  const json = await postGas<Record<string, unknown>>(apiUrl, {
    action: 'login',
    type: 'siswa',
    nisn: nisn.trim(),
  });

  const userObj = (json.user ?? json.data ?? json) as Record<string, unknown>;
  return {
    id: toStr(userObj.id ?? userObj.nisn, nisn.trim()),
    nama: toStr(userObj.nama ?? userObj.nama_lengkap, 'Siswa'),
    role: 'siswa',
    nisn: toStr(userObj.nisn, nisn.trim()),
    kelas: toStr(userObj.kelas ?? userObj.nama_kelas, ''),
    jenis_kelamin: toStr(userObj.jenis_kelamin, 'L'),
  };
}

export async function loginStaff(
  apiUrl: string,
  username: string,
  password: string,
  type: 'guru' | 'admin' = 'guru'
): Promise<UserSession> {
  const json = await postGas<Record<string, unknown>>(apiUrl, {
    action: 'login',
    type,
    username: username.trim(),
    password,
  });

  const userObj = (json.user ?? json.data ?? json) as Record<string, unknown>;
  const kelasBinaan = toStr(
    userObj.kelas_binaan ?? userObj.wali_kelas_dari ?? userObj.kelas,
    ''
  ).trim();
  const resolvedRole = normalizeRole(userObj.role ?? userObj.jabatan ?? type);
  return {
    id: toStr(userObj.id ?? userObj.username, username.trim()),
    nama: toStr(userObj.nama ?? userObj.nama_lengkap ?? userObj.username, username.trim()),
    role: resolvedRole === 'siswa' ? type : resolvedRole,
    username: toStr(userObj.username, username.trim()),
    wali_kelas_dari: kelasBinaan,
    kelas_binaan: kelasBinaan,
  };
}

export async function getStaffApi(apiUrl: string): Promise<StaffAccount[]> {
  const url = buildGetUrl(apiUrl, 'getStaff');
  const res = await fetch(url, { method: 'GET', redirect: 'follow' });
  const json = await parseGasResponse(res);
  assertGasSuccess(json, 'Gagal mengambil daftar akun guru & admin dari Google Sheets.');

  const rawList = Array.isArray(json.data)
    ? json.data
    : Array.isArray(json.staff)
      ? json.staff
      : Array.isArray(json.users)
        ? json.users
        : [];

  return rawList
    .map((item, idx): StaffAccount | null => {
      if (!item || typeof item !== 'object') return null;
      const r = item as Record<string, unknown>;
      const username = toStr(r.username ?? r.user).trim();
      const nama = toStr(r.nama ?? r.nama_lengkap ?? r.name ?? username).trim();
      if (!username && !nama) return null;
      const roleNormalized = normalizeRole(r.role ?? r.jabatan ?? r.peran);
      return {
        id: toStr(r.id, username || `staff-${idx + 1}`),
        nama: nama || username,
        username,
        password: toStr(r.password ?? r.pass ?? r.sandi, ''),
        role: roleNormalized === 'admin' ? 'admin' : 'guru',
        kelas_binaan: toStr(r.kelas_binaan ?? r.wali_kelas_dari ?? r.kelas, '').trim(),
      };
    })
    .filter((x): x is StaffAccount => x !== null);
}

export async function saveStaffApi(
  apiUrl: string,
  data: StaffAccount,
  oldUsername?: string
): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'saveStaff',
    data: {
      nama: data.nama.trim(),
      username: data.username.trim(),
      password: data.password,
      role: data.role,
      kelas_binaan: data.role === 'admin' ? '' : data.kelas_binaan.trim(),
    },
    old_username: (oldUsername || '').trim(),
  });
}

export async function deleteStaffApi(
  apiUrl: string,
  username: string
): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'deleteStaff',
    username: username.trim(),
  });
}

export async function savePengaturanApi(apiUrl: string, data: Pengaturan): Promise<void> {
  await postGas(apiUrl, {
    action: 'savePengaturan',
    data: {
      ...data,
      sambutan_dashboard: data.teks_sambutan,
      tampil_statistik: data.tampilkan_statistik,
      tampil_grafik: data.tampilkan_grafik,
    },
  });
}

export async function addKelasApi(
  apiUrl: string,
  kelas: { nama_kelas: string; wali_kelas: string }
): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'addKelas',
    nama_kelas: kelas.nama_kelas,
    wali_kelas: kelas.wali_kelas,
    data: kelas,
  });
}

export async function updateKelasApi(
  apiUrl: string,
  payload: { id: string; nama_lama: string; nama_baru: string; wali_kelas: string }
): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'updateKelas',
    id: payload.id,
    nama_lama: payload.nama_lama,
    nama_baru: payload.nama_baru,
    nama_kelas: payload.nama_baru,
    wali_kelas: payload.wali_kelas,
    data: {
      id: payload.id,
      nama_lama: payload.nama_lama,
      nama_baru: payload.nama_baru,
      nama_kelas: payload.nama_baru,
      wali_kelas: payload.wali_kelas,
    },
  });
}

export async function deleteKelasApi(
  apiUrl: string,
  payload: { id: string; nama_kelas: string }
): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'deleteKelas',
    id: payload.id,
    nama_kelas: payload.nama_kelas,
  });
}

export async function saveSiswaApi(apiUrl: string, siswa: Siswa): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'saveSiswa',
    data: siswa,
    ...siswa,
  });
}

export async function deleteSiswaApi(
  apiUrl: string,
  payload: { id: string; nisn: string }
): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'deleteSiswa',
    id: payload.id,
    nisn: payload.nisn,
  });
}

export async function importSiswaApi(apiUrl: string, siswaList: Siswa[]): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'importSiswa',
    data: siswaList,
    students: siswaList,
  });
}

export async function saveJadwalApi(apiUrl: string, jadwal: JadwalHarian[]): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'saveJadwal',
    data: jadwal,
    jadwal,
  });
}

export async function addHariLiburApi(
  apiUrl: string,
  libur: Omit<HariLibur, 'id'>
): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'addHariLibur',
    data: libur,
    ...libur,
  });
}

export async function deleteHariLiburApi(apiUrl: string, id: string): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'deleteHariLibur',
    id,
  });
}

export async function archiveAndResetApi(apiUrl: string, tahunAjaran?: string): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'archiveAndReset',
    tahun_ajaran: tahunAjaran || '',
  });
}

function normalizeTimeCell(val: unknown): string {
  const s = toStr(val).trim();
  if (!s || s === '-') return '';
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(s)) return s.slice(0, 5);
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  }
  return s;
}

export function normalizeAbsensiList(raw: unknown): AbsensiRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx): AbsensiRecord | null => {
      if (!item || typeof item !== 'object') return null;
      const r = item as Record<string, unknown>;
      const tanggal = normalizeDateInput(r.tanggal ?? r.tgl ?? r.date);
      const nisn = toStr(r.nisn ?? r.NISN).trim();
      const nama = toStr(r.nama ?? r.nama_siswa ?? r.nama_lengkap).trim();
      if (!nisn && !nama) return null;
      return {
        id: toStr(r.id, `${tanggal}-${nisn || idx}`),
        tanggal,
        nisn,
        nama,
        kelas: toStr(r.kelas ?? r.nama_kelas).trim(),
        jam_datang: normalizeTimeCell(r.jam_datang ?? r.jam_masuk ?? r.waktu_masuk ?? r.datang),
        jam_pulang: normalizeTimeCell(r.jam_pulang ?? r.jam_keluar ?? r.waktu_pulang ?? r.pulang),
        status: toStr(r.status ?? r.keterangan_status, 'Hadir').trim() || 'Hadir',
        keterangan_waktu: toStr(r.keterangan_waktu ?? r.keterangan ?? r.ket_waktu).trim(),
        input_oleh: toStr(r.input_oleh ?? r.petugas).trim(),
      };
    })
    .filter((x): x is AbsensiRecord => x !== null);
}

export async function getAbsensiApi(
  apiUrl: string,
  start: string,
  end: string
): Promise<AbsensiRecord[]> {
  const url = buildGetUrl(apiUrl, 'getAbsensi', { start, end });
  const res = await fetch(url, { method: 'GET', redirect: 'follow' });
  const json = await parseGasResponse(res);
  assertGasSuccess(json, 'Gagal mengambil data absensi dari Google Sheets.');

  const rawList = Array.isArray(json.data)
    ? json.data
    : Array.isArray(json.absensi)
      ? json.absensi
      : Array.isArray(json.records)
        ? json.records
        : [];
  return normalizeAbsensiList(rawList);
}

export interface ManualAbsensiEntry {
  nisn: string;
  nama: string;
  kelas: string;
  status: string;
  pulang?: boolean;
}

function toGasAttendanceMode(
  mode: AttendanceMode | GasAttendanceMode
): GasAttendanceMode {
  return mode === 'PULANG' || mode === 'pulang' ? 'pulang' : 'masuk';
}

export async function submitAbsensiManualApi(
  apiUrl: string,
  payload: {
    records: ManualAbsensiEntry[];
    tanggal: string;
    mode: AttendanceMode | GasAttendanceMode;
    input_oleh: string;
  }
): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'submitAbsensiManual',
    records: payload.records,
    tanggal: payload.tanggal,
    mode: toGasAttendanceMode(payload.mode),
    input_oleh: payload.input_oleh,
  });
}

export async function scanAbsensiApi(
  apiUrl: string,
  payload: {
    nisn: string;
    mode: AttendanceMode | GasAttendanceMode;
    tanggal: string;
    filter_kelas: string;
    input_oleh: string;
  }
): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'scanAbsensi',
    nisn: payload.nisn.trim(),
    mode: toGasAttendanceMode(payload.mode),
    tanggal: payload.tanggal,
    filter_kelas: payload.filter_kelas,
    input_oleh: payload.input_oleh,
  });
}

export async function updateStatusAbsensiApi(
  apiUrl: string,
  payload: {
    tanggal: string;
    nisn: string;
    nama: string;
    kelas: string;
    status: string;
    input_oleh: string;
  }
): Promise<Record<string, unknown>> {
  return postGas(apiUrl, {
    action: 'updateStatusAbsensi',
    tanggal: payload.tanggal,
    nisn: payload.nisn,
    nama: payload.nama,
    kelas: payload.kelas,
    status: payload.status,
    input_oleh: payload.input_oleh,
  });
}
