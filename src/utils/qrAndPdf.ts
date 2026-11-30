import jsPDF from 'jspdf';
import QRCode from 'qrcode';
import { Pengaturan, Siswa } from '../types';

export async function generateQrDataUrl(text: string, size = 240): Promise<string> {
  if (!text) return '';
  return QRCode.toDataURL(text, {
    width: size,
    margin: 1,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
    errorCorrectionLevel: 'M',
  });
}

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:image/')) return url;
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Gagal membaca gambar'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadKartuSiswaPdfA4(
  siswaList: Siswa[],
  pengaturan: Pengaturan,
  accentHex = '#4f46e5'
): Promise<void> {
  if (siswaList.length === 0) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const marginX = 12;
  const marginY = 12;
  const colGap = 6;
  const rowGap = 6;
  const cardW = (pageWidth - marginX * 2 - colGap) / 2; // ~90mm
  const cardH = 62; // 4 rows * 62 + 3 * 6 = 266mm + 24mm = 290mm <= 297mm

  const logoDataUrl = await loadImageAsDataUrl(pengaturan.logo_url);
  const qrMap = new Map<string, string>();
  await Promise.all(
    siswaList.map(async (s) => {
      const qr = await generateQrDataUrl(s.nisn || s.id, 220);
      qrMap.set(s.id + s.nisn, qr);
    })
  );

  const hexToRgb = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return [79, 70, 229];
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  };
  const [r, g, b] = hexToRgb(accentHex);

  siswaList.forEach((siswa, idx) => {
    if (idx > 0 && idx % 8 === 0) {
      doc.addPage();
    }

    const posOnPage = idx % 8;
    const col = posOnPage % 2;
    const row = Math.floor(posOnPage / 2);

    const x = marginX + col * (cardW + colGap);
    const y = marginY + row * (cardH + rowGap);

    // Card Border & Background
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, cardW, cardH, 2.5, 2.5, 'FD');

    // Card Header Band
    doc.setFillColor(r, g, b);
    doc.roundedRect(x, y, cardW, 14, 2.5, 2.5, 'F');
    doc.rect(x, y + 10, cardW, 4, 'F');

    // School Logo in Header
    let textStartX = x + 4;
    if (logoDataUrl) {
      try {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(x + 3.5, y + 2.2, 9.6, 9.6, 1.5, 1.5, 'F');
        doc.addImage(logoDataUrl, 'PNG', x + 4, y + 2.7, 8.6, 8.6);
        textStartX = x + 15.5;
      } catch {
        textStartX = x + 4;
      }
    }

    // School Name & Label
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    const schoolLines = doc.splitTextToSize(pengaturan.nama_lembaga || 'SISTEM ABSENSI DIGITAL', cardW - (textStartX - x) - 3);
    doc.text(schoolLines[0] || '', textStartX, y + 6.3);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.text('KARTU PELAJAR ABSENSI DIGITAL', textStartX, y + 10.6);

    // QR Code on the right side
    const qrSize = 26;
    const qrX = x + cardW - qrSize - 4;
    const qrY = y + 18;
    const qrUrl = qrMap.get(siswa.id + siswa.nisn);
    if (qrUrl) {
      doc.setDrawColor(226, 232, 240);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(qrX - 1, qrY - 1, qrSize + 2, qrSize + 2, 1.5, 1.5, 'FD');
      doc.addImage(qrUrl, 'PNG', qrX, qrY, qrSize, qrSize);
    }

    // Student Identity Left Column
    const infoW = cardW - qrSize - 11;
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.text('NAMA SISWA', x + 4.5, y + 20);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    const namaLines = doc.splitTextToSize(siswa.nama || '-', infoW);
    doc.text(namaLines.slice(0, 2), x + 4.5, y + 24.5);

    const afterNameY = namaLines.length > 1 ? y + 32.5 : y + 30;
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.text('NISN', x + 4.5, afterNameY);

    doc.setTextColor(15, 23, 42);
    doc.setFont('courier', 'bold');
    doc.setFontSize(9);
    doc.text(siswa.nisn || '-', x + 4.5, afterNameY + 4);

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.text('KELAS', x + 4.5, afterNameY + 10);

    doc.setTextColor(r, g, b);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(`${siswa.kelas || '-'}  (${siswa.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki'})`, x + 4.5, afterNameY + 14);

    // Card Footer
    doc.setDrawColor(241, 245, 249);
    doc.line(x + 4, y + cardH - 7, x + cardW - 4, y + cardH - 7);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    const addr = doc.splitTextToSize(pengaturan.alamat_sekolah || `Tahun Ajaran ${pengaturan.tahun_ajaran}`, cardW - 8);
    doc.text(addr[0] || '', x + 4.5, y + cardH - 2.8);
  });

  const fileName =
    siswaList.length === 1
      ? `Kartu_Pelajar_${siswaList[0].nisn || siswaList[0].nama}.pdf`
      : `Kartu_Pelajar_QR_${siswaList.length}_Siswa.pdf`;
  doc.save(fileName.replace(/\s+/g, '_'));
}

export function compressImageFileToBase64(file: File, maxDimension = 180): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        // PNG preserves transparent school logos while staying small at <= 180px
        let dataUrl = canvas.toDataURL('image/png');
        if (dataUrl.length > 42000) {
          // Google Sheets single cell limit is 50,000 characters
          dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
