import { HariLibur, JadwalHarian } from '../types';

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatIsoToDdMmYyyy(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatIsoToIndonesian(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function getDayNameId(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return '';
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return '';
  return DAY_NAMES_ID[d.getDay()] || '';
}

export function isDateHoliday(
  iso: string,
  jadwal: JadwalHarian[],
  hariLibur: HariLibur[]
): { isHoliday: boolean; reason: string } {
  const matchedRange = hariLibur.find((lib) => {
    if (!lib.tanggal_mulai) return false;
    const end = lib.tanggal_selesai || lib.tanggal_mulai;
    return iso >= lib.tanggal_mulai && iso <= end;
  });
  if (matchedRange) {
    return { isHoliday: true, reason: matchedRange.keterangan || 'Hari Libur' };
  }

  const dayName = getDayNameId(iso);
  if (dayName) {
    const daySchedule = jadwal.find((j) => j.hari.toLowerCase() === dayName.toLowerCase());
    if (daySchedule && !daySchedule.aktif) {
      return { isHoliday: true, reason: `Libur Rutin (${daySchedule.hari})` };
    }
  }

  return { isHoliday: false, reason: '' };
}

export function isFutureDate(iso: string): boolean {
  return iso > getTodayIso();
}

export function normalizeAttendanceStatus(raw?: string): 'Hadir' | 'Sakit' | 'Izin' | 'Alpa' | 'Belum Absen' {
  const val = (raw || '').trim().toLowerCase();
  if (!val || val === '-' || val === 'belum' || val === 'belum absen') return 'Belum Absen';
  if (val === 'h' || val === 'hadir' || val.includes('hadir') || val.includes('tepat') || val.includes('terlambat')) {
    return 'Hadir';
  }
  if (val === 's' || val === 'sakit' || val.includes('sakit')) return 'Sakit';
  if (val === 'i' || val === 'izin' || val.includes('izin')) return 'Izin';
  if (val === 'a' || val === 'alpa' || val === 'alpha' || val.includes('alpa') || val.includes('alpha')) {
    return 'Alpa';
  }
  return 'Belum Absen';
}

export function getMondayOfWeekIso(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return iso;
  const day = d.getDay(); // 0=Sun, 1=Mon..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMon);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export function getWeekDatesIso(selectedStartIso: string): string[] {
  const mondayIso = getMondayOfWeekIso(selectedStartIso);
  const parts = mondayIso.split('-');
  const base = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const result: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    result.push(`${y}-${m}-${dd}`);
  }
  return result;
}

export function getMonthDatesIso(year: number, month1To12: number): string[] {
  const daysInMonth = new Date(year, month1To12, 0).getDate();
  const mm = String(month1To12).padStart(2, '0');
  const list: string[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    list.push(`${year}-${mm}-${String(day).padStart(2, '0')}`);
  }
  return list;
}

export const BULAN_INDONESIA = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
