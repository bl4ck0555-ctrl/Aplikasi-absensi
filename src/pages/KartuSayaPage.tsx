import React, { useEffect, useMemo, useState } from 'react';
import { CalendarOff, Download, Loader2, Printer, QrCode } from 'lucide-react';
import { SchoolLogo } from '../components/SchoolLogo';
import { THEME_PALETTES } from '../constants/themes';
import { getAbsensiApi } from '../services/gasApi';
import {
  AbsensiRecord,
  HariLibur,
  JadwalHarian,
  Pengaturan,
  Siswa,
  UserSession,
} from '../types';
import {
  formatIsoToIndonesian,
  getTodayIso,
  isDateHoliday,
  normalizeAttendanceStatus,
} from '../utils/attendance';
import { downloadKartuSiswaPdfA4, generateQrDataUrl } from '../utils/qrAndPdf';

interface KartuSayaPageProps {
  apiUrl: string;
  session: UserSession;
  pengaturan: Pengaturan;
  siswaList: Siswa[];
  jadwal: JadwalHarian[];
  hariLibur: HariLibur[];
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export const KartuSayaPage: React.FC<KartuSayaPageProps> = ({
  apiUrl,
  session,
  pengaturan,
  siswaList,
  jadwal,
  hariLibur,
  onNotify,
}) => {
  const [qrUrl, setQrUrl] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [todayRecord, setTodayRecord] = useState<AbsensiRecord | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const todayIso = getTodayIso();
  const holidayInfo = useMemo(
    () => isDateHoliday(todayIso, jadwal, hariLibur),
    [todayIso, jadwal, hariLibur]
  );

  const studentRecord: Siswa = siswaList.find(
    (s) => s.nisn === session.nisn || s.id === session.id
  ) || {
    id: session.id,
    nisn: session.nisn || session.id,
    nama: session.nama,
    kelas: session.kelas || '-',
    jenis_kelamin: session.jenis_kelamin || 'L',
  };

  useEffect(() => {
    let active = true;
    void generateQrDataUrl(studentRecord.nisn || studentRecord.id, 280).then((url) => {
      if (active) setQrUrl(url);
    });
    return () => {
      active = false;
    };
  }, [studentRecord.nisn, studentRecord.id]);

  useEffect(() => {
    if (!apiUrl) return;
    let active = true;
    setLoadingStatus(true);
    void getAbsensiApi(apiUrl, todayIso, todayIso)
      .then((records) => {
        if (!active) return;
        const myNisn = (studentRecord.nisn || studentRecord.id).trim();
        const found = records.find((r) => r.nisn.trim() === myNisn) || null;
        setTodayRecord(found);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, [apiUrl, todayIso, studentRecord.nisn, studentRecord.id]);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const palette = THEME_PALETTES[pengaturan.tema_warna] || THEME_PALETTES.indigo;
      await downloadKartuSiswaPdfA4([studentRecord], pengaturan, palette.primary);
      onNotify('success', 'Kartu pelajar diunduh', 'File PDF kartu pelajar QR Code telah tersimpan.');
    } catch {
      onNotify('error', 'Gagal mengunduh kartu PDF');
    } finally {
      setDownloading(false);
    }
  };

  const statusText = todayRecord ? normalizeAttendanceStatus(todayRecord.status) : 'Belum Absen';

  return (
    <div className="max-w-3xl mx-auto space-y-5 sm:space-y-6">
      {/* Today Attendance Status or Holiday Banner */}
      {holidayInfo.isHoliday ? (
        <div className="bg-rose-600 text-white rounded-2xl shadow-sm p-5 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <CalendarOff className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold">HARI LIBUR</p>
              <p className="text-xs text-white/90 mt-0.5">
                {holidayInfo.reason} · {formatIsoToIndonesian(todayIso)}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-blue-100/80 rounded-2xl shadow-sm p-4 sm:p-5 space-y-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Absensi Saya Hari Ini</h2>
              <p className="text-xs text-slate-500">{formatIsoToIndonesian(todayIso)}</p>
            </div>
            {loadingStatus ? (
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            ) : (
              <span
                className={`px-3 py-1 rounded-xl text-xs font-bold ${
                  statusText === 'Hadir'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : statusText === 'Sakit'
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : statusText === 'Izin'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : statusText === 'Alpa'
                          ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                }`}
              >
                {statusText}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-100">
              <p className="text-xs text-blue-700 font-medium">Jam Datang</p>
              <p className="text-lg font-bold font-mono-tabular text-slate-900 mt-0.5">
                {todayRecord?.jam_datang || '--:--'}
              </p>
              {todayRecord?.keterangan_waktu && (
                <p className="text-[11px] text-slate-600 mt-0.5">{todayRecord.keterangan_waktu}</p>
              )}
            </div>
            <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-100">
              <p className="text-xs text-indigo-700 font-medium">Jam Pulang</p>
              <p className="text-lg font-bold font-mono-tabular text-slate-900 mt-0.5">
                {todayRecord?.jam_pulang || '--:--'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {todayRecord?.jam_pulang ? 'Sudah absen pulang' : 'Belum tercatat'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Printable Digital ID Card */}
      <div className="bg-white border border-blue-100/80 rounded-2xl shadow-sm p-4 sm:p-6 space-y-5 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 no-print">
          <div>
            <h2 className="text-base font-bold text-slate-900">Kartu Pelajar Digital</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tunjukkan QR Code di bawah ini pada kamera absensi sekolah
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 text-xs sm:text-sm font-semibold text-white bg-theme-primary rounded-xl shadow-xs transition-all disabled:opacity-60"
            >
              {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Unduh PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 sm:py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
            >
              <Printer className="w-4 h-4" />
              Cetak
            </button>
          </div>
        </div>

        {/* Visual Student ID Card (also print target) */}
        <div id="print-kartu-area">
          <div className="max-w-md mx-auto border border-slate-200 rounded-2xl overflow-hidden shadow-sm bg-white">
            <div className="px-5 py-4 text-white flex items-center gap-3 bg-gradient-to-r from-blue-900 via-blue-700 to-sky-600">
              <SchoolLogo
                logoUrl={pengaturan.logo_url}
                schoolName={pengaturan.nama_lembaga}
                size="md"
                className="bg-white border-white/30"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{pengaturan.nama_lembaga}</p>
                <p className="text-[11px] text-white/85">KARTU PELAJAR ABSENSI DIGITAL</p>
              </div>
            </div>

            <div className="p-5 flex flex-col sm:flex-row items-center gap-5">
              <div className="flex-1 w-full space-y-3">
                <div>
                  <p className="text-[11px] text-slate-400 font-medium">NAMA LENGKAP</p>
                  <p className="text-base font-bold text-slate-900 leading-snug">{studentRecord.nama}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400 font-medium">NISN</p>
                  <p className="text-sm font-semibold font-mono-tabular text-slate-900">
                    {studentRecord.nisn || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400 font-medium">KELAS</p>
                  <p className="text-sm font-bold text-theme-primary">
                    {studentRecord.kelas || '-'} ({studentRecord.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki'})
                  </p>
                </div>
              </div>

              <div className="shrink-0 p-2 bg-white border border-slate-200 rounded-xl">
                {qrUrl ? (
                  <img src={qrUrl} alt={`QR NISN ${studentRecord.nisn}`} className="w-36 h-36 block" />
                ) : (
                  <div className="w-36 h-36 bg-slate-100 rounded-lg flex items-center justify-center text-slate-400">
                    <QrCode className="w-8 h-8" />
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-100 text-xs text-slate-500">
              {pengaturan.alamat_sekolah || `Tahun Ajaran ${pengaturan.tahun_ajaran}`}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
