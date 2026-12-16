export type AlarmTone = 'chime' | 'bell' | 'pulse';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playAlarmTone(tone: AlarmTone = 'chime') {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const scheduleNote = (freq: number, startOffset: number, duration: number, type: OscillatorType, gainPeak: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (tone === 'chime') {
      scheduleNote(587.33, 0, 0.35, 'sine', 0.22); // D5
      scheduleNote(783.99, 0.14, 0.4, 'sine', 0.24); // G5
      scheduleNote(987.77, 0.28, 0.55, 'triangle', 0.2); // B5
    } else if (tone === 'bell') {
      scheduleNote(880, 0, 0.45, 'triangle', 0.25);
      scheduleNote(1318.51, 0.02, 0.38, 'sine', 0.14);
      scheduleNote(880, 0.38, 0.45, 'triangle', 0.22);
    } else {
      scheduleNote(523.25, 0, 0.18, 'square', 0.08);
      scheduleNote(659.25, 0.22, 0.18, 'square', 0.08);
      scheduleNote(783.99, 0.44, 0.28, 'square', 0.1);
    }
  } catch {
    // Ignore Web Audio errors when blocked before user gesture
  }
}
