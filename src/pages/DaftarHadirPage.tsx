import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCheck,
  CheckCircle2,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Minimize2,
  QrCode,
  RefreshCw,
  Send,
  SwitchCamera,
} from 'lucide-react';
import {
  ManualAbsensiEntry,
  getAbsensiApi,
  scanAbsensiApi,
  submitAbsensiManualApi,
} from '../services/gasApi';
import {
  AbsensiRecord,
  AttendanceMode,
  Kelas,
  Siswa,
  UserSession,
} from '../types';
import { getTodayIso, normalizeAttendanceStatus } from '../utils/attendance';
import { playErrorAudio, playSuccessAudio } from '../utils/audio';
import {
  formatKelasLabel,
  getTeacherAssignedClasses,
  matchesClass,
} from '../utils/teacherScope';

interface DaftarHadirPageProps {
  apiUrl: string;
  session: UserSession;
  kelasList: Kelas[];
  siswaList: Siswa[];
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

type ManualStatusChoice = 'Hadir' | 'Sakit' | 'Izin' | 'Alpa';

interface ScanBannerResult {
  id: number;
  success: boolean;
  nama: string;
  kelas: string;
  nisn: string;
  waktu: string;
  mode: AttendanceMode;
  message: string;
}

export const DaftarHadirPage: React.FC<DaftarHadirPageProps> = ({
  apiUrl,
  session,
  kelasList,
  siswaList,
  onNotify,
}) => {
  const assignedClasses = useMemo(() => getTeacherAssignedClasses(session), [session]);
  const isSingleLockedGuru = session.role === 'guru' && assignedClasses.length === 1;
  const isMultiAssignedGuru = session.role === 'guru' && assignedClasses.length > 1;
  const lockedTeacherClass = isSingleLockedGuru ? assignedClasses[0] : '';

  const [mode, setMode] = useState<AttendanceMode>('DATANG');
  const [tanggal, setTanggal] = useState<string>(() => getTodayIso());
  const [selectedKelas, setSelectedKelas] = useState<string>(() => {
    if (isSingleLockedGuru || isMultiAssignedGuru) return assignedClasses[0];
    return kelasList[0]?.nama_kelas || 'ALL';
  });

  const [absensiList, setAbsensiList] = useState<AbsensiRecord[]>([]);
  const [loadingAbsensi, setLoadingAbsensi] = useState(false);

  // Draft selections for unlocked rows
  const [draftStatus, setDraftStatus] = useState<Record<string, ManualStatusChoice>>({});
  const [draftPulang, setDraftPulang] = useState<Record<string, boolean>>({});
  const [submittingManual, setSubmittingManual] = useState(false);

  // Manual NISN quick entry
  const [manualNisn, setManualNisn] = useState('');
  const [scanningManual, setScanningManual] = useState(false);
  const [recentScans, setRecentScans] = useState<ScanBannerResult[]>([]);

  // Fullscreen Camera QR Scanner state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [lastScanResult, setLastScanResult] = useState<ScanBannerResult | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScannedCodeRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const processingScanRef = useRef<boolean>(false);

  useEffect(() => {
    if (isSingleLockedGuru) {
      setSelectedKelas(assignedClasses[0]);
    } else if (isMultiAssignedGuru) {
      setSelectedKelas((prev) =>
        assignedClasses.some((c) => matchesClass(c, prev)) ? prev : assignedClasses[0]
      );
    }
  }, [isSingleLockedGuru, isMultiAssignedGuru, assignedClasses]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    kelasList.forEach((k) => k.nama_kelas && set.add(k.nama_kelas));
    siswaList.forEach((s) => s.kelas && set.add(s.kelas));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [kelasList, siswaList]);

  const selectableClasses = useMemo(() => {
    if (isMultiAssignedGuru) return assignedClasses;
    return availableClasses;
  }, [isMultiAssignedGuru, assignedClasses, availableClasses]);

  const loadAbsensi = useCallback(async () => {
    if (!apiUrl || !tanggal) return;
    setLoadingAbsensi(true);
    try {
      const rows = await getAbsensiApi(apiUrl, tanggal, tanggal);
      setAbsensiList(rows);
      setDraftStatus({});
      setDraftPulang({});
    } catch (err) {
      onNotify(
        'error',
        'Gagal memuat daftar hadir',
        err instanceof Error ? err.message : 'Periksa koneksi Google Sheets.'
      );
    } finally {
      setLoadingAbsensi(false);
    }
  }, [apiUrl, tanggal, onNotify]);

  useEffect(() => {
    void loadAbsensi();
  }, [loadAbsensi]);

  const filteredSiswa = useMemo(() => {
    const effectiveKelas = lockedTeacherClass || selectedKelas;
    if (!effectiveKelas || effectiveKelas === 'ALL') return siswaList;
    return siswaList.filter((s) => matchesClass(s.kelas, effectiveKelas));
  }, [siswaList, selectedKelas, lockedTeacherClass]);

  const absensiByNisn = useMemo(() => {
    const map = new Map<string, AbsensiRecord>();
    absensiList.forEach((rec) => {
      if (rec.nisn) map.set(rec.nisn.trim(), rec);
    });
    return map;
  }, [absensiList]);

  const isRowLockedDatang = useCallback(
    (nisn: string): boolean => {
      const rec = absensiByNisn.get(nisn.trim());
      if (!rec) return false;
      const norm = normalizeAttendanceStatus(rec.status);
      return norm !== 'Belum Absen';
    },
    [absensiByNisn]
  );

  const isRowLockedPulang = useCallback(
    (nisn: string): boolean => {
      const rec = absensiByNisn.get(nisn.trim());
      return Boolean(rec && rec.jam_pulang && rec.jam_pulang !== '-');
    },
    [absensiByNisn]
  );

  const handleMarkAll = () => {
    if (mode === 'DATANG') {
      const next: Record<string, ManualStatusChoice> = { ...draftStatus };
      filteredSiswa.forEach((s) => {
        if (!isRowLockedDatang(s.nisn)) {
          next[s.nisn] = 'Hadir';
        }
      });
      setDraftStatus(next);
    } else {
      const next: Record<string, boolean> = { ...draftPulang };
      filteredSiswa.forEach((s) => {
        if (!isRowLockedPulang(s.nisn)) {
          next[s.nisn] = true;
        }
      });
      setDraftPulang(next);
    }
  };

  const pendingManualCount = useMemo(() => {
    if (mode === 'DATANG') {
      return filteredSiswa.filter(
        (s) => !isRowLockedDatang(s.nisn) && Boolean(draftStatus[s.nisn])
      ).length;
    }
    return filteredSiswa.filter(
      (s) => !isRowLockedPulang(s.nisn) && Boolean(draftPulang[s.nisn])
    ).length;
  }, [mode, filteredSiswa, draftStatus, draftPulang, isRowLockedDatang, isRowLockedPulang]);

  const handleSubmitManual = async () => {
    const records: ManualAbsensiEntry[] = [];
    if (mode === 'DATANG') {
      filteredSiswa.forEach((s) => {
        if (!isRowLockedDatang(s.nisn) && draftStatus[s.nisn]) {
          records.push({
            nisn: s.nisn,
            nama: s.nama,
            kelas: s.kelas,
            status: draftStatus[s.nisn],
          });
        }
      });
    } else {
      filteredSiswa.forEach((s) => {
        if (!isRowLockedPulang(s.nisn) && draftPulang[s.nisn]) {
          const existing = absensiByNisn.get(s.nisn.trim());
          records.push({
            nisn: s.nisn,
            nama: s.nama,
            kelas: s.kelas,
            status: existing?.status || 'Hadir',
            pulang: true,
          });
        }
      });
    }

    if (records.length === 0) {
      onNotify(
        'info',
        'Belum ada perubahan dipilih',
        mode === 'DATANG'
          ? 'Pilih status Hadir/Sakit/Izin/Alpa atau klik "Tandai Semua".'
          : 'Centang siswa yang akan dicatat pulang atau klik "Tandai Semua".'
      );
      return;
    }

    setSubmittingManual(true);
    try {
      const apiMode = mode === 'PULANG' ? 'pulang' : 'masuk';
      await submitAbsensiManualApi(apiUrl, {
        records,
        tanggal,
        mode: apiMode,
        input_oleh: session.nama,
      });
      onNotify(
        'success',
        'Absensi berhasil dikirim',
        `${records.length} data absensi (${apiMode}) tersimpan ke Google Sheets.`
      );
      await loadAbsensi();
    } catch (err) {
      onNotify(
        'error',
        'Gagal mengirim absensi',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan absensi.'
      );
    } finally {
      setSubmittingManual(false);
    }
  };

  // Core Scan Processor (used by both Camera QR and Manual NISN input)
  const processScanCode = useCallback(
    async (rawNisn: string) => {
      const nisn = rawNisn.trim();
      if (!nisn || processingScanRef.current) return;

      processingScanRef.current = true;
      const effectiveFilterKelas = lockedTeacherClass || selectedKelas;
      const apiMode = mode === 'PULANG' ? 'pulang' : 'masuk';

      try {
        const res = await scanAbsensiApi(apiUrl, {
          nisn,
          mode: apiMode,
          tanggal,
          filter_kelas: effectiveFilterKelas,
          input_oleh: session.nama,
        });

        const payloadData = (res.data ?? res.siswa ?? res.user ?? res) as Record<string, unknown>;
        const localSiswa = siswaList.find((s) => s.nisn.trim() === nisn);

        const resolvedName = String(
          payloadData.nama ?? payloadData.nama_lengkap ?? localSiswa?.nama ?? 'Siswa'
        );
        const resolvedClass = String(
          payloadData.kelas ?? payloadData.nama_kelas ?? localSiswa?.kelas ?? '-'
        );
        const nowTime = new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        const resolvedTime = String(
          (mode === 'PULANG' ? payloadData.jam_pulang : payloadData.jam_datang) || nowTime
        );

        const result: ScanBannerResult = {
          id: Date.now(),
          success: true,
          nama: resolvedName,
          kelas: resolvedClass,
          nisn,
          waktu: resolvedTime,
          mode,
          message:
            (typeof res.message === 'string' && res.message) ||
            `Berhasil absen ${mode === 'PULANG' ? 'pulang' : 'masuk'}`,
        };

        setLastScanResult(result);
        setRecentScans((prev) => [result, ...prev].slice(0, 6));
        playSuccessAudio(resolvedName, mode);
        void loadAbsensi();
      } catch (err) {
        const localSiswa = siswaList.find((s) => s.nisn.trim() === nisn);
        const msg =
          err instanceof Error ? err.message : 'Gagal mencatat scan absensi.';
        const errResult: ScanBannerResult = {
          id: Date.now(),
          success: false,
          nama: localSiswa?.nama || `NISN ${nisn}`,
          kelas: localSiswa?.kelas || '-',
          nisn,
          waktu: new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          mode,
          message: msg,
        };
        setLastScanResult(errResult);
        setRecentScans((prev) => [errResult, ...prev].slice(0, 6));
        playErrorAudio(msg);
      } finally {
        window.setTimeout(() => {
          processingScanRef.current = false;
        }, 2500);
      }
    },
    [apiUrl, mode, tanggal, lockedTeacherClass, selectedKelas, session.nama, siswaList, loadAbsensi]
  );

  const handleManualScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualNisn.trim()) return;
    setScanningManual(true);
    const code = manualNisn.trim();
    setManualNisn('');
    await processScanCode(code);
    setScanningManual(false);
  };

  // Stop Camera Stream Helper
  const stopCameraStream = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  // Open Fullscreen Camera Scanner
  const openFullscreenScanner = async () => {
    setCameraError('');
    setLastScanResult(null);
    setCameraOpen(true);
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fallback CSS fixed inset-0 z-50 handles environments blocking Fullscreen API
    }
  };

  const closeFullscreenScanner = useCallback(() => {
    stopCameraStream();
    setCameraOpen(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      }
    } catch {
      // Ignore
    }
  }, [stopCameraStream]);

  // Manage camera stream & jsQR loop while cameraOpen is true
  useEffect(() => {
    if (!cameraOpen) return;

    let cancelled = false;

    const startCamera = async () => {
      stopCameraStream();
      setCameraError('');
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Browser tidak mendukung akses kamera.');
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraReady(true);
        }

        const scanFrame = () => {
          if (cancelled) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;

          if (video && canvas && video.readyState >= 2) {
            const w = video.videoWidth;
            const h = video.videoHeight;
            if (w > 0 && h > 0) {
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, w, h);
                const imgData = ctx.getImageData(0, 0, w, h);
                const qr = jsQR(imgData.data, w, h, {
                  inversionAttempts: 'dontInvert',
                });

                if (qr && qr.data) {
                  const code = qr.data.trim();
                  const now = Date.now();
                  const isSameWithinCooldown =
                    lastScannedCodeRef.current.code === code &&
                    now - lastScannedCodeRef.current.time < 2500;

                  if (!isSameWithinCooldown && !processingScanRef.current) {
                    lastScannedCodeRef.current = { code, time: now };
                    void processScanCode(code);
                  }
                }
              }
            }
          }

          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (err) {
        if (!cancelled) {
          setCameraError(
            err instanceof Error
              ? err.message
              : 'Tidak dapat membuka kamera. Pastikan izin kamera telah diberikan.'
          );
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [cameraOpen, facingMode, processScanCode, stopCameraStream]);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  const effectiveKelasDisplay = lockedTeacherClass
    ? formatKelasLabel(lockedTeacherClass)
    : selectedKelas === 'ALL'
      ? 'Semua Kelas'
      : formatKelasLabel(selectedKelas);

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5 w-full">
      {/* Top Controls: Mode Switch + Class & Date Grid */}
      <div className="bg-white rounded-2xl shadow-sm border border-blue-100/80 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        {/* Toggle Switch Mode: DATANG vs PULANG */}
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-full lg:w-auto">
          <button
            type="button"
            onClick={() => setMode('DATANG')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-all whitespace-nowrap ${
              mode === 'DATANG'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>Absen Masuk</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('PULANG')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-all whitespace-nowrap ${
              mode === 'PULANG'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Absen Pulang</span>
          </button>
        </div>

        {/* Class Filter & Date (2-column grid on mobile) */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full lg:w-auto">
          <div className="min-w-0">
            {isSingleLockedGuru ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold bg-blue-50 border border-blue-100 rounded-xl text-blue-800 w-full justify-center">
                <Lock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="truncate">{formatKelasLabel(lockedTeacherClass)}</span>
              </div>
            ) : (
              <select
                id="dh-kelas"
                aria-label="Pilih Kelas"
                value={selectedKelas}
                onChange={(e) => setSelectedKelas(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-blue-600"
              >
                {!isMultiAssignedGuru && <option value="ALL">Semua Kelas</option>}
                {selectableClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {formatKelasLabel(cls)}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <input
              id="dh-tanggal"
              type="date"
              aria-label="Tanggal Absensi"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="flex-1 min-w-0 px-2.5 sm:px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl font-mono-tabular bg-white focus:outline-none focus:border-blue-600"
            />
            <button
              type="button"
              onClick={() => void loadAbsensi()}
              disabled={loadingAbsensi}
              className="p-2 text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-100 rounded-xl transition-colors shrink-0"
              title="Muat ulang daftar hadir"
              aria-label="Muat ulang daftar hadir"
            >
              <RefreshCw className={`w-4 h-4 ${loadingAbsensi ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Layout: Mobile places Scanner QR at TOP (order-first), Student List below (order-last); Desktop 8/4 split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT on Desktop (order-last on mobile): Tabel Daftar Siswa */}
        <div className="order-last lg:order-first lg:col-span-8 bg-white rounded-2xl shadow-sm border border-blue-100/80 overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Daftar Siswa · {effectiveKelasDisplay}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {filteredSiswa.length} siswa · Mode{' '}
                <strong className={mode === 'DATANG' ? 'text-emerald-700' : 'text-amber-700'}>
                  {mode}
                </strong>
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={handleMarkAll}
                disabled={filteredSiswa.length === 0}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Tandai Semua
              </button>

              <button
                type="button"
                onClick={handleSubmitManual}
                disabled={submittingManual || pendingManualCount === 0}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-theme-primary rounded-xl shadow-xs transition-all whitespace-nowrap disabled:opacity-50"
              >
                {submittingManual ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Kirim {pendingManualCount > 0 ? `(${pendingManualCount})` : 'Absensi'}
              </button>
            </div>
          </div>

          {loadingAbsensi && absensiList.length === 0 ? (
            <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Memuat status kehadiran tanggal {tanggal}...
            </div>
          ) : filteredSiswa.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              Tidak ada siswa ditemukan pada kelas terpilih.
            </div>
          ) : (
            <>
              {/* Mobile Student Cards (< md) */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredSiswa.map((s) => {
                  const rec = absensiByNisn.get(s.nisn.trim());
                  const locked =
                    mode === 'DATANG'
                      ? isRowLockedDatang(s.nisn)
                      : isRowLockedPulang(s.nisn);
                  const currentRecordedStatus = rec
                    ? normalizeAttendanceStatus(rec.status)
                    : 'Belum Absen';
                  const draftChoice = draftStatus[s.nisn];

                  return (
                    <div
                      key={`${s.id}-${s.nisn}-mob`}
                      className={`p-3.5 flex items-center justify-between gap-3 ${
                        locked ? 'bg-slate-50/70' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 truncate">{s.nama}</p>
                        <p className="text-[11px] font-mono-tabular text-slate-500 mt-0.5 truncate">
                          {s.nisn} · {s.kelas} ·{' '}
                          {mode === 'DATANG'
                            ? rec?.jam_datang || '--:--'
                            : rec?.jam_pulang || '--:--'}
                        </p>
                      </div>

                      <div className="shrink-0">
                        {mode === 'DATANG' ? (
                          locked ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                              <Lock className="w-3 h-3 text-slate-500" />
                              {currentRecordedStatus}
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {(
                                [
                                  { key: 'Hadir', short: 'H', active: 'bg-emerald-600 text-white border-emerald-600' },
                                  { key: 'Sakit', short: 'S', active: 'bg-rose-600 text-white border-rose-600' },
                                  { key: 'Izin', short: 'I', active: 'bg-amber-500 text-white border-amber-500' },
                                  { key: 'Alpa', short: 'A', active: 'bg-indigo-600 text-white border-indigo-600' },
                                ] as const
                              ).map((btn) => {
                                const isSelected = draftChoice === btn.key;
                                return (
                                  <button
                                    key={btn.key}
                                    type="button"
                                    title={btn.key}
                                    onClick={() =>
                                      setDraftStatus((prev) => ({
                                        ...prev,
                                        [s.nisn]: btn.key,
                                      }))
                                    }
                                    className={`w-9 h-9 rounded-xl text-xs font-bold border transition-colors ${
                                      isSelected
                                        ? btn.active
                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                    }`}
                                  >
                                    {btn.short}
                                  </button>
                                );
                              })}
                            </div>
                          )
                        ) : locked ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Check className="w-3.5 h-3.5" />
                            Pulang
                          </span>
                        ) : (
                          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(draftPulang[s.nisn])}
                              onChange={(e) =>
                                setDraftPulang((prev) => ({
                                  ...prev,
                                  [s.nisn]: e.target.checked,
                                }))
                              }
                              className="w-4 h-4 rounded border-slate-300"
                            />
                            Pulang
                          </label>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4 w-10">No</th>
                      <th className="py-2.5 px-3">Siswa</th>
                      <th className="py-2.5 px-3">Waktu</th>
                      <th className="py-2.5 px-4 text-right">
                        {mode === 'DATANG' ? 'Status Kehadiran' : 'Absen Pulang'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSiswa.map((s, idx) => {
                      const rec = absensiByNisn.get(s.nisn.trim());
                      const locked =
                        mode === 'DATANG'
                          ? isRowLockedDatang(s.nisn)
                          : isRowLockedPulang(s.nisn);

                      const currentRecordedStatus = rec
                        ? normalizeAttendanceStatus(rec.status)
                        : 'Belum Absen';
                      const draftChoice = draftStatus[s.nisn];

                      return (
                        <tr
                          key={`${s.id}-${s.nisn}`}
                          className={locked ? 'bg-slate-50/70' : 'hover:bg-slate-50/50'}
                        >
                          <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">{idx + 1}</td>
                          <td className="py-3 px-3">
                            <p className="font-semibold text-slate-900 leading-snug">{s.nama}</p>
                            <p className="text-[11px] font-mono-tabular text-slate-500">
                              {s.nisn} · {s.kelas}
                            </p>
                          </td>
                          <td className="py-3 px-3 font-mono-tabular text-xs text-slate-600">
                            {mode === 'DATANG'
                              ? rec?.jam_datang || '--:--'
                              : rec?.jam_pulang || '--:--'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {mode === 'DATANG' ? (
                              locked ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                  <Lock className="w-3 h-3 text-slate-500" />
                                  {currentRecordedStatus}
                                </span>
                              ) : (
                                <div className="inline-flex items-center gap-1">
                                  {(
                                    [
                                      { key: 'Hadir', short: 'H', active: 'bg-emerald-600 text-white border-emerald-600' },
                                      { key: 'Sakit', short: 'S', active: 'bg-rose-600 text-white border-rose-600' },
                                      { key: 'Izin', short: 'I', active: 'bg-amber-500 text-white border-amber-500' },
                                      { key: 'Alpa', short: 'A', active: 'bg-indigo-600 text-white border-indigo-600' },
                                    ] as const
                                  ).map((btn) => {
                                    const isSelected = draftChoice === btn.key;
                                    return (
                                      <button
                                        key={btn.key}
                                        type="button"
                                        title={btn.key}
                                        onClick={() =>
                                          setDraftStatus((prev) => ({
                                            ...prev,
                                            [s.nisn]: btn.key,
                                          }))
                                        }
                                        className={`w-8 h-8 rounded-lg text-xs font-bold border transition-colors ${
                                          isSelected
                                            ? btn.active
                                            : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                                        }`}
                                      >
                                        {btn.short}
                                      </button>
                                    );
                                  })}
                                </div>
                              )
                            ) : locked ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <Check className="w-3.5 h-3.5" />
                                Pulang ({rec?.jam_pulang})
                              </span>
                            ) : (
                              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(draftPulang[s.nisn])}
                                  onChange={(e) =>
                                    setDraftPulang((prev) => ({
                                      ...prev,
                                      [s.nisn]: e.target.checked,
                                    }))
                                  }
                                  className="w-4 h-4 rounded border-slate-300"
                                />
                                Catat Pulang
                              </label>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* RIGHT on Desktop (order-first on mobile TOP): Scanner QR Live & Input Manual */}
        <div className="order-first lg:order-last lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl shadow-sm border border-blue-100/80 p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-700 to-sky-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Scanner QR Kartu Pelajar</h2>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Gunakan kamera layar penuh dengan suara beep dan panggilan nama siswa otomatis saat antre absen.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void openFullscreenScanner()}
              className="w-full py-3.5 px-5 text-sm font-bold text-white bg-gradient-to-r from-blue-900 via-blue-700 to-sky-600 hover:brightness-95 rounded-xl shadow-sm inline-flex items-center justify-center gap-2.5 transition-all active:scale-[0.98]"
            >
              <Camera className="w-5 h-5" />
              Mulai Scan QR (Layar Penuh)
            </button>

            <form onSubmit={handleManualScanSubmit} className="pt-3 border-t border-slate-100 space-y-2">
              <label htmlFor="manual-nisn" className="block text-xs font-semibold text-slate-700">
                Atau Input NISN Manual / Scanner Barcode USB
              </label>
              <div className="flex gap-2">
                <input
                  id="manual-nisn"
                  type="text"
                  value={manualNisn}
                  onChange={(e) => setManualNisn(e.target.value)}
                  placeholder="Ketik atau scan NISN..."
                  disabled={scanningManual}
                  className="flex-1 min-w-0 px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl font-mono-tabular focus:outline-none focus:border-blue-600"
                />
                <button
                  type="submit"
                  disabled={scanningManual || !manualNisn.trim()}
                  className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {scanningManual ? 'Proses...' : 'Catat'}
                </button>
              </div>
            </form>
          </div>

          {recentScans.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-blue-100/80 p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Riwayat Scan Sesi Ini</h3>
              <div className="space-y-2">
                {recentScans.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                      item.success
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-rose-50/70 border-rose-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{item.nama}</p>
                      <p className="text-slate-600 mt-0.5 truncate">
                        {item.kelas} · {item.message}
                      </p>
                    </div>
                    <span className="font-mono-tabular text-slate-500 shrink-0">{item.waktu}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* AUTO-FULLSCREEN CAMERA QR SCANNER OVERLAY */}
      {cameraOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col justify-between p-4 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Pemindai QR Layar Penuh"
        >
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 max-w-6xl w-full mx-auto">
            <div className="flex items-center gap-3">
              <span
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold tracking-wide ${
                  mode === 'DATANG' ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                }`}
              >
                MODE: {mode === 'DATANG' ? 'ABSEN MASUK (DATANG)' : 'ABSEN PULANG (PULANG)'}
              </span>
              <span className="text-xs text-slate-300 hidden sm:inline">
                {effectiveKelasDisplay} · {tanggal}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                }
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 rounded-xl transition-colors"
              >
                <SwitchCamera className="w-4 h-4" />
                Ganti Kamera ({facingMode === 'environment' ? 'Belakang' : 'Depan'})
              </button>

              <button
                type="button"
                onClick={closeFullscreenScanner}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl transition-colors"
              >
                <Minimize2 className="w-4 h-4" />
                Keluar Layar Penuh
              </button>
            </div>
          </div>

          {/* Center Camera Viewport */}
          <div className="flex-1 flex flex-col lg:flex-row items-center justify-center gap-6 max-w-6xl w-full mx-auto py-4">
            <div className="relative w-full max-w-xl aspect-[4/3] bg-slate-900 rounded-3xl overflow-hidden border-2 border-slate-700 shadow-2xl flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
              />
              <canvas ref={canvasRef} className="hidden" />

              {cameraReady && !cameraError && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-56 h-56 sm:w-64 sm:h-64 border-2 border-white/80 rounded-3xl shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] flex items-end justify-center pb-3">
                    <span className="text-[11px] font-semibold bg-slate-950/75 px-3 py-1 rounded-lg text-white">
                      Arahkan QR Kartu Pelajar ke Kotak
                    </span>
                  </div>
                </div>
              )}

              {!cameraReady && !cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-300">
                  <Loader2 className="w-8 h-8 animate-spin" />
                  <p className="text-sm font-medium">Menyiapkan kamera...</p>
                </div>
              )}

              {cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-slate-900">
                  <AlertCircle className="w-10 h-10 text-rose-400" />
                  <p className="text-sm font-semibold text-white">Kamera Tidak Dapat Diakses</p>
                  <p className="text-xs text-slate-300 max-w-sm">{cameraError}</p>
                </div>
              )}
            </div>

            <div className="w-full max-w-md">
              {lastScanResult ? (
                <div
                  className={`rounded-3xl p-7 border-2 shadow-2xl space-y-4 ${
                    lastScanResult.success
                      ? 'bg-emerald-950/90 border-emerald-400 text-white'
                      : 'bg-rose-950/90 border-rose-400 text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {lastScanResult.success ? (
                      <CheckCircle2 className="w-9 h-9 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle className="w-9 h-9 text-rose-400 shrink-0" />
                    )}
                    <span className="text-sm font-bold tracking-wide uppercase">
                      {lastScanResult.success
                        ? `Berhasil Absen ${lastScanResult.mode === 'PULANG' ? 'Pulang' : 'Masuk'}`
                        : 'Scan Gagal / Duplikat'}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <p className="text-2xl sm:text-3xl font-bold leading-tight">
                      {lastScanResult.nama}
                    </p>
                    <p className="text-lg font-semibold text-white/85">
                      Kelas {lastScanResult.kelas}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/20 flex items-center justify-between text-sm">
                    <span className="font-mono-tabular text-white/80">NISN: {lastScanResult.nisn}</span>
                    <span className="font-mono-tabular font-bold">{lastScanResult.waktu}</span>
                  </div>

                  {!lastScanResult.success && (
                    <p className="text-sm text-rose-200">{lastScanResult.message}</p>
                  )}
                </div>
              ) : (
                <div className="rounded-3xl p-7 border border-slate-800 bg-slate-900/90 text-center space-y-3">
                  <QrCode className="w-12 h-12 text-slate-400 mx-auto" />
                  <p className="text-lg font-bold text-white">Siap Memindai Kartu</p>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Tempelkan kartu pelajar QR Code di depan kamera. Nama siswa akan muncul besar di sini dan dipanggil oleh suara sistem.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="text-center text-xs text-slate-400">
            Jeda anti-scan ganda aktif (2,5 detik) · Pastikan volume perangkat aktif
          </div>
        </div>
      )}
    </div>
  );
};
