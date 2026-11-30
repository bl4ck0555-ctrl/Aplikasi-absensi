import * as XLSX from 'xlsx';
import { Siswa } from '../types';

export function downloadTemplateSiswaXlsx(kelasContoh = '1A'): void {
  const rows = [
    {
      NISN: '0123456789',
      'Nama Lengkap': 'Budi Santoso',
      Kelas: kelasContoh,
      'Jenis Kelamin (L/P)': 'L',
      'Nama Orang Tua': 'Ahmad Santoso',
      'No HP Orang Tua': '081234567890',
    },
    {
      NISN: '0123456790',
      'Nama Lengkap': 'Siti Aminah',
      Kelas: kelasContoh,
      'Jenis Kelamin (L/P)': 'P',
      'Nama Orang Tua': 'Rina Wati',
      'No HP Orang Tua': '081298765432',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 16 },
    { wch: 28 },
    { wch: 12 },
    { wch: 20 },
    { wch: 24 },
    { wch: 18 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Template Siswa');
  XLSX.writeFile(workbook, 'Template_Import_Siswa.xlsx');
}

export interface ParsedExcelRow {
  rowNumber: number;
  siswa: Siswa;
  valid: boolean;
  error?: string;
}

export async function parseSiswaExcelFile(file: File): Promise<ParsedExcelRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel tidak memiliki lembar kerja (sheet).');
  }

  const worksheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' });

  if (rawRows.length === 0) {
    throw new Error('File Excel kosong. Silakan isi data siswa sesuai template.');
  }

  return rawRows.map((row, index) => {
    const normalizedKeys: Record<string, string> = {};
    Object.entries(row).forEach(([k, v]) => {
      normalizedKeys[k.trim().toLowerCase()] = String(v ?? '').trim();
    });

    const nisn =
      normalizedKeys['nisn'] ||
      normalizedKeys['no induk'] ||
      normalizedKeys['nis'] ||
      '';
    const nama =
      normalizedKeys['nama lengkap'] ||
      normalizedKeys['nama'] ||
      normalizedKeys['nama siswa'] ||
      '';
    const kelas =
      normalizedKeys['kelas'] ||
      normalizedKeys['nama kelas'] ||
      normalizedKeys['rombel'] ||
      '';
    const jkRaw = (
      normalizedKeys['jenis kelamin (l/p)'] ||
      normalizedKeys['jenis kelamin'] ||
      normalizedKeys['jk'] ||
      'L'
    ).toUpperCase();
    const jk = jkRaw.startsWith('P') ? 'P' : 'L';
    const nama_ortu =
      normalizedKeys['nama orang tua'] ||
      normalizedKeys['nama ortu'] ||
      normalizedKeys['orang tua'] ||
      normalizedKeys['wali'] ||
      '';
    const no_hp_ortu =
      normalizedKeys['no hp orang tua'] ||
      normalizedKeys['no hp'] ||
      normalizedKeys['hp'] ||
      normalizedKeys['telepon'] ||
      '';

    const errors: string[] = [];
    if (!nisn) errors.push('NISN kosong');
    if (!nama) errors.push('Nama kosong');
    if (!kelas) errors.push('Kelas kosong');

    return {
      rowNumber: index + 2,
      siswa: {
        id: nisn || `import-${Date.now()}-${index}`,
        nisn,
        nama,
        kelas,
        jenis_kelamin: jk,
        nama_ortu,
        no_hp_ortu,
        status: 'Aktif',
      },
      valid: errors.length === 0,
      error: errors.length > 0 ? errors.join(', ') : undefined,
    };
  });
}
