import { UserSession } from '../types';

export function parseAssignedClasses(kelasBinaan?: string): string[] {
  if (!kelasBinaan) return [];
  const parts = kelasBinaan
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  const seen = new Set<string>();
  const result: string[] = [];
  parts.forEach((cls) => {
    const key = cls.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cls);
    }
  });
  return result;
}

export function stripKelasPrefix(cls: string): string {
  return cls.trim().replace(/^kelas\s+/i, '').trim();
}

export function formatKelasLabel(cls: string): string {
  const trimmed = cls.trim();
  if (!trimmed) return '';
  if (/^kelas\s+/i.test(trimmed)) {
    return `Kelas ${trimmed.replace(/^kelas\s+/i, '').trim()}`;
  }
  return `Kelas ${trimmed}`;
}

export function matchesClass(studentOrClass: string, targetClass: string): boolean {
  const a = studentOrClass.trim().toLowerCase();
  const b = targetClass.trim().toLowerCase();
  if (!a || !b) return false;
  if (a === b) return true;
  return stripKelasPrefix(a) === stripKelasPrefix(b);
}

export function matchesAnyClass(studentClass: string, targetClasses: string[]): boolean {
  if (targetClasses.length === 0) return true;
  return targetClasses.some((target) => matchesClass(studentClass, target));
}

export function getTeacherAssignedClasses(session: UserSession): string[] {
  if (session.role !== 'guru') return [];
  return parseAssignedClasses(session.kelas_binaan || session.wali_kelas_dari);
}

export function getTeacherIdentityLabel(session: UserSession): string {
  if (session.role === 'admin') return 'Administrator';
  if (session.role === 'siswa') return 'Murid';

  const assigned = getTeacherAssignedClasses(session);
  if (assigned.length === 1) {
    return `Wali ${formatKelasLabel(assigned[0])}`;
  }
  if (assigned.length > 1) {
    return `Guru Mapel (${assigned.map(formatKelasLabel).join(', ')})`;
  }
  return 'Guru (Semua Kelas)';
}
