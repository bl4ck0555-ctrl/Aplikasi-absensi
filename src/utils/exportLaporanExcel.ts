import ExcelJS from 'exceljs';
import { HariLibur, JadwalHarian, Pengaturan, Siswa } from '../types';
import {
  BULAN_INDONESIA,
  formatIsoToDdMmYyyy,
  isDateHoliday,
  isFutureDate,
} from './attendance';

export type LaporanMode = 'harian' | 'mingguan' | 'bulanan';

export interface ExportLaporanParams {
  mode: LaporanMode;
  kelasLabel: string; // e.g. "1A" or "Semua Kelas"
  pengaturan: Pengaturan;
  dates: string[]; // YYYY-MM-DD array
  siswaList: Siswa[];
  statusLookup: Map<string, 'H' | 'S' | 'I' | 'A' | ''>; // key = `${nisn}::${dateIso}`
  jadwal: JadwalHarian[];
  hariLibur: HariLibur[];
  guruKelasNama: string;
  guruKelasNip: string;
  tempatTanggal: string;
  selectedBulan?: number;
  selectedTahun?: number;
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF334155' } },
  left: { style: 'thin', color: { argb: 'FF334155' } },
  bottom: { style: 'thin', color: { argb: 'FF334155' } },
  right: { style: 'thin', color: { argb: 'FF334155' } },
};

function getColumnLetter(colNum: number): string {
  let temp = colNum;
  let letter = '';
  while (temp > 0) {
    const mod = (temp - 1) % 26;
    letter = String.fromCharCode(65 + mod) + letter;
    temp = Math.floor((temp - mod) / 26);
  }
  return letter;
}

export async function exportLaporanExcelFormatted(params: ExportLaporanParams): Promise<void> {
  const {
    mode,
    kelasLabel,
    pengaturan,
    dates,
    siswaList,
    statusLookup,
    jadwal,
    hariLibur,
    guruKelasNama,
    guruKelasNip,
    tempatTanggal,
    selectedBulan,
    selectedTahun,
  } = params;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = pengaturan.nama_lembaga || 'Sistem Absensi Digital';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Daftar Hadir', {
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.35,
        right: 0.35,
        top: 0.4,
        bottom: 0.4,
        header: 0.2,
        footer: 0.2,
      },
    },
  });

  const dateCount = Math.max(1, dates.length);
  const firstDateCol = 3;
  const lastDateCol = firstDateCol + dateCount - 1;
  const sCol = lastDateCol + 1;
  const iCol = lastDateCol + 2;
  const aCol = lastDateCol + 3;
  const totalCols = aCol;
  const lastColLetter = getColumnLetter(totalCols);

  // Column widths
  sheet.getColumn(1).width = 5; // No.
  sheet.getColumn(2).width = 32; // Nama
  for (let c = firstDateCol; c <= lastDateCol; c++) {
    sheet.getColumn(c).width = mode === 'bulanan' ? 3.8 : mode === 'mingguan' ? 8.5 : 14;
  }
  sheet.getColumn(sCol).width = 5;
  sheet.getColumn(iCol).width = 5;
  sheet.getColumn(aCol).width = 5;

  // Title Header Rows 1..3
  const title1 = `Daftar Hadir Peserta Didik Kelas ${kelasLabel}`;
  const title2 = `Tahun Ajaran ${pengaturan.tahun_ajaran || '2026/2027'}`;
  let title3 = '';
  if (mode === 'harian') {
    title3 = `Tanggal : ${formatIsoToDdMmYyyy(dates[0] || '')}`;
  } else if (mode === 'mingguan') {
    title3 = `Periode Mingguan : ${formatIsoToDdMmYyyy(dates[0] || '')} s/d ${formatIsoToDdMmYyyy(dates[dates.length - 1] || '')}`;
  } else {
    const monthName = BULAN_INDONESIA[(selectedBulan || 1) - 1] || '';
    title3 = `Bulan : ${monthName} ${selectedTahun || new Date().getFullYear()}`;
  }

  [title1, title2, title3].forEach((text, idx) => {
    const rowNum = idx + 1;
    sheet.mergeCells(`A${rowNum}:${lastColLetter}${rowNum}`);
    const cell = sheet.getCell(`A${rowNum}`);
    cell.value = text;
    cell.font = {
      name: 'Calibri',
      size: idx === 0 ? 13 : 11,
      bold: true,
      color: { argb: 'FF0F172A' },
    };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(rowNum).height = idx === 0 ? 22 : 18;
  });

  sheet.getRow(4).height = 10;

  // Two-tier Table Header (Rows 5 & 6)
  sheet.mergeCells('A5:A6');
  const noHeader = sheet.getCell('A5');
  noHeader.value = 'No.';
  noHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCE6F1' } };
  noHeader.font = { name: 'Calibri', size: 10, bold: true };
  noHeader.alignment = { horizontal: 'center', vertical: 'middle' };

  sheet.mergeCells('B5:B6');
  const namaHeader = sheet.getCell('B5');
  namaHeader.value = 'Nama';
  namaHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCE6F1' } };
  namaHeader.font = { name: 'Calibri', size: 10, bold: true };
  namaHeader.alignment = { horizontal: 'center', vertical: 'middle' };

  const firstDateLetter = getColumnLetter(firstDateCol);
  const lastDateLetter = getColumnLetter(lastDateCol);
  if (dateCount > 1) {
    sheet.mergeCells(`${firstDateLetter}5:${lastDateLetter}5`);
  }
  const tglGroupHeader = sheet.getCell(`${firstDateLetter}5`);
  tglGroupHeader.value = 'Tanggal';
  tglGroupHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBDD7EE' } };
  tglGroupHeader.font = { name: 'Calibri', size: 10, bold: true };
  tglGroupHeader.alignment = { horizontal: 'center', vertical: 'middle' };

  dates.forEach((dIso, idx) => {
    const col = firstDateCol + idx;
    const cell = sheet.getCell(6, col);
    const dayNum = Number(dIso.split('-')[2] || idx + 1);
    cell.value = mode === 'harian' ? formatIsoToDdMmYyyy(dIso) : dayNum;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBDD7EE' } };
    cell.font = { name: 'Calibri', size: 10, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });

  const sColLetter = getColumnLetter(sCol);
  const aColLetter = getColumnLetter(aCol);
  sheet.mergeCells(`${sColLetter}5:${aColLetter}5`);
  const ketGroupHeader = sheet.getCell(`${sColLetter}5`);
  ketGroupHeader.value = 'Keterangan';
  ketGroupHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8CBAD' } };
  ketGroupHeader.font = { name: 'Calibri', size: 10, bold: true };
  ketGroupHeader.alignment = { horizontal: 'center', vertical: 'middle' };

  ['S', 'I', 'A'].forEach((lbl, idx) => {
    const cell = sheet.getCell(6, sCol + idx);
    cell.value = lbl;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8CBAD' } };
    cell.font = { name: 'Calibri', size: 10, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });

  // Apply borders to header rows 5..6
  for (let r = 5; r <= 6; r++) {
    sheet.getRow(r).height = 20;
    for (let c = 1; c <= totalCols; c++) {
      sheet.getCell(r, c).border = THIN_BORDER;
    }
  }

  // Data Rows starting Row 7
  let currentRow = 7;
  siswaList.forEach((siswa, idx) => {
    const row = sheet.getRow(currentRow);
    row.height = 19;

    const noCell = sheet.getCell(currentRow, 1);
    noCell.value = idx + 1;
    noCell.alignment = { horizontal: 'center', vertical: 'middle' };
    noCell.font = { name: 'Calibri', size: 10 };
    noCell.border = THIN_BORDER;

    const nameCell = sheet.getCell(currentRow, 2);
    nameCell.value = (siswa.nama || '').toUpperCase();
    nameCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    nameCell.font = { name: 'Calibri', size: 10, bold: true };
    nameCell.border = THIN_BORDER;

    let sTotal = 0;
    let iTotal = 0;
    let aTotal = 0;

    dates.forEach((dIso, dIdx) => {
      const cell = sheet.getCell(currentRow, firstDateCol + dIdx);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = THIN_BORDER;

      const hol = isDateHoliday(dIso, jadwal, hariLibur);
      if (hol.isHoliday) {
        cell.value = 'L';
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF1F2' } };
        cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FFBE123C' } };
        return;
      }

      if (isFutureDate(dIso)) {
        cell.value = '';
        cell.font = { name: 'Calibri', size: 10 };
        return;
      }

      const code = statusLookup.get(`${siswa.nisn}::${dIso}`) || 'A';
      if (code === 'H') {
        cell.value = 'H';
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF15803D' } };
      } else if (code === 'S') {
        sTotal += 1;
        cell.value = 'S';
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFECACA' } };
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF991B1B' } };
      } else if (code === 'I') {
        iTotal += 1;
        cell.value = 'I';
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF08A' } };
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF854D0E' } };
      } else {
        aTotal += 1;
        cell.value = 'A';
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBFDBFE' } };
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1E40AF' } };
      }
    });

    [sTotal, iTotal, aTotal].forEach((val, offset) => {
      const c = sheet.getCell(currentRow, sCol + offset);
      c.value = val;
      c.alignment = { horizontal: 'center', vertical: 'middle' };
      c.font = { name: 'Calibri', size: 10, bold: true };
      c.border = THIN_BORDER;
    });

    currentRow += 1;
  });

  // Footer Block (2 blank rows after last data row)
  const footerStart = currentRow + 2;

  // Left Legend (Col B)
  const legTitle = sheet.getCell(footerStart, 2);
  legTitle.value = 'Keterangan :';
  legTitle.font = { name: 'Calibri', size: 10, bold: true };

  const legendItems = [
    { label: 'H = Hadir', fill: 'FFDCFCE7', text: 'FF15803D' },
    { label: 'S = Sakit', fill: 'FFFECACA', text: 'FF991B1B' },
    { label: 'I = Izin', fill: 'FFFEF08A', text: 'FF854D0E' },
    { label: 'A = Alpa', fill: 'FFBFDBFE', text: 'FF1E40AF' },
  ];
  legendItems.forEach((item, idx) => {
    const cell = sheet.getCell(footerStart + 1 + idx, 2);
    cell.value = item.label;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: item.fill } };
    cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: item.text } };
    cell.border = THIN_BORDER;
  });

  // Middle & Right Signature Columns
  const midStartCol = totalCols >= 10 ? Math.floor(totalCols * 0.42) : Math.max(3, Math.floor(totalCols * 0.45));
  const midEndCol = Math.min(totalCols - 2, midStartCol + (totalCols >= 14 ? 5 : 1));
  const rightStartCol = Math.max(midEndCol + 2, totalCols - (totalCols >= 14 ? 6 : 2));
  const rightEndCol = totalCols;

  const mergeIfMulti = (r: number, c1: number, c2: number) => {
    if (c2 > c1) {
      sheet.mergeCells(`${getColumnLetter(c1)}${r}:${getColumnLetter(c2)}${r}`);
    }
    return sheet.getCell(r, c1);
  };

  // Middle: Kepala Sekolah
  const kepsek1 = mergeIfMulti(footerStart, midStartCol, midEndCol);
  kepsek1.value = 'Mengetahui,';
  kepsek1.font = { name: 'Calibri', size: 10 };
  kepsek1.alignment = { horizontal: 'center', vertical: 'middle' };

  const kepsek2 = mergeIfMulti(footerStart + 1, midStartCol, midEndCol);
  kepsek2.value = 'Kepala Sekolah';
  kepsek2.font = { name: 'Calibri', size: 10 };
  kepsek2.alignment = { horizontal: 'center', vertical: 'middle' };

  const kepsekName = mergeIfMulti(footerStart + 5, midStartCol, midEndCol);
  kepsekName.value = pengaturan.nama_kepsek || '...........................................';
  kepsekName.font = { name: 'Calibri', size: 10, bold: true, underline: true };
  kepsekName.alignment = { horizontal: 'center', vertical: 'middle' };

  const kepsekNip = mergeIfMulti(footerStart + 6, midStartCol, midEndCol);
  kepsekNip.value = `NIP. ${pengaturan.nip_kepsek || '-'}`;
  kepsekNip.font = { name: 'Calibri', size: 10 };
  kepsekNip.alignment = { horizontal: 'center', vertical: 'middle' };

  // Right: Guru Kelas
  const guru1 = mergeIfMulti(footerStart, rightStartCol, rightEndCol);
  guru1.value = tempatTanggal || `Kromengan, ............................ ${new Date().getFullYear()}.`;
  guru1.font = { name: 'Calibri', size: 10 };
  guru1.alignment = { horizontal: 'center', vertical: 'middle' };

  const guru2 = mergeIfMulti(footerStart + 1, rightStartCol, rightEndCol);
  guru2.value = `Guru Kelas ${kelasLabel === 'Semua Kelas' ? '' : kelasLabel}`.trim();
  guru2.font = { name: 'Calibri', size: 10 };
  guru2.alignment = { horizontal: 'center', vertical: 'middle' };

  const guruName = mergeIfMulti(footerStart + 5, rightStartCol, rightEndCol);
  guruName.value = guruKelasNama || '...........................................';
  guruName.font = { name: 'Calibri', size: 10, bold: true, underline: true };
  guruName.alignment = { horizontal: 'center', vertical: 'middle' };

  const guruNip = mergeIfMulti(footerStart + 6, rightStartCol, rightEndCol);
  guruNip.value = `NIP. ${guruKelasNip || '-'}`;
  guruNip.font = { name: 'Calibri', size: 10 };
  guruNip.alignment = { horizontal: 'center', vertical: 'middle' };

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Laporan_Absensi_${mode}_${kelasLabel.replace(/\s+/g, '_')}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
