import { AttendanceMode } from '../types';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak = 0.22
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

function speakIndonesian(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'id-ID';
    utterance.rate = 1.05;
    utterance.pitch = 1.05;

    const voices = window.speechSynthesis.getVoices();
    const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
    if (idVoice) {
      utterance.voice = idVoice;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis restrictions
  }
}

export function playSuccessAudio(namaSiswa: string, mode: AttendanceMode): void {
  const ctx = getAudioContext();
  if (ctx) {
    // 2 cheerful ascending tones: 880Hz then 1174Hz
    playTone(ctx, 880, 0, 0.12, 0.22);
    playTone(ctx, 1174, 0.13, 0.18, 0.24);
  }

  const cleanName = (namaSiswa || 'Siswa').trim();
  const modeText = mode === 'PULANG' ? 'pulang' : 'masuk';
  const phrase = `${cleanName}, berhasil absen ${modeText}`;

  window.setTimeout(() => {
    speakIndonesian(phrase);
  }, 240);
}

export function playErrorAudio(pesanSingkat: string): void {
  const ctx = getAudioContext();
  if (ctx) {
    // 1 low tone: 220Hz
    playTone(ctx, 220, 0, 0.28, 0.22);
  }

  if (pesanSingkat) {
    window.setTimeout(() => {
      speakIndonesian(pesanSingkat);
    }, 220);
  }
}
