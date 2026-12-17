import { transcribeWithLocalWhisper } from './localWhisper';

export class TranscribeBackendUnavailableError extends Error {
  constructor(message = 'Ses deşifre sunucusuna şu anda ulaşılamıyor.') {
    super(message);
    this.name = 'TranscribeBackendUnavailableError';
  }
}

export class SilentAudioError extends Error {
  constructor(
    message = 'Mikrofondan ses alınamadı (kayıt tamamen sessiz). Lütfen mikrofon iznini ve ses düzeyini kontrol edin.'
  ) {
    super(message);
    this.name = 'SilentAudioError';
  }
}

export function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Ses dosyası okunamadı.'));
      }
    };
    reader.onerror = () => reject(new Error('Ses dosyası okunurken hata oluştu.'));
    reader.readAsDataURL(blob);
  });
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function encodeMonoWav(samples: Float32Array, sampleRate: number): Uint8Array {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }

  return new Uint8Array(buffer);
}

function dataUrlToArrayBuffer(dataUrl: string): ArrayBuffer {
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function resampleLinearMono(
  input: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate === toRate) return input;
  const ratio = fromRate / toRate;
  const outLen = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const srcIdx = i * ratio;
    const idx0 = Math.floor(srcIdx);
    const idx1 = Math.min(input.length - 1, idx0 + 1);
    const frac = srcIdx - idx0;
    out[i] = input[idx0] * (1 - frac) + input[idx1] * frac;
  }
  return out;
}

export async function convertAudioDataUrlToWav(dataUrl: string): Promise<{
  wavDataUrl: string;
  monoSamples16k: Float32Array;
  rms: number;
  peak: number;
}> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx) {
    throw new Error('AudioContext unsupported');
  }

  const arrayBuffer = dataUrlToArrayBuffer(dataUrl);
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const targetSampleRate = 16000;
    const targetLength = Math.max(1, Math.ceil(decoded.duration * targetSampleRate));

    let monoSamples16k: Float32Array;
    if (typeof OfflineAudioContext !== 'undefined') {
      const offline = new OfflineAudioContext(1, targetLength, targetSampleRate);
      const source = offline.createBufferSource();
      source.buffer = decoded;
      source.connect(offline.destination);
      source.start(0);
      const rendered = await offline.startRendering();
      monoSamples16k = rendered.getChannelData(0);
    } else {
      const len = decoded.length;
      const mixed = new Float32Array(len);
      for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
        const chData = decoded.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          mixed[i] += chData[i] / decoded.numberOfChannels;
        }
      }
      monoSamples16k = resampleLinearMono(mixed, decoded.sampleRate, targetSampleRate);
    }

    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < monoSamples16k.length; i++) {
      const v = Math.abs(monoSamples16k[i]);
      if (v > peak) peak = v;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, monoSamples16k.length));

    const wavBytes = encodeMonoWav(monoSamples16k, targetSampleRate);
    return {
      wavDataUrl: `data:audio/wav;base64,${uint8ArrayToBase64(wavBytes)}`,
      monoSamples16k,
      rms,
      peak,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

async function tryServerTranscribe(
  payloadAudio: string,
  payloadMime: string
): Promise<string> {
  let res: Response;
  try {
    res = await fetch('/api/transcribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        audioBase64: payloadAudio,
        mimeType: payloadMime,
      }),
    });
  } catch {
    throw new TranscribeBackendUnavailableError(
      'Deşifre servisine bağlanılamadı.'
    );
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new TranscribeBackendUnavailableError(
      'Bu ortamda sunucu tabanlı ses deşifre servisi yok.'
    );
  }

  const data = (await res.json().catch(() => ({}))) as {
    text?: string;
    error?: string;
  };

  if (!res.ok) {
    if (res.status === 404 || res.status === 405 || res.status === 503) {
      throw new TranscribeBackendUnavailableError(
        data.error || 'Ses deşifre servisi bu ortamda kullanılamıyor.'
      );
    }
    throw new Error(data.error || `Deşifre hatası (${res.status})`);
  }

  return (data.text || '').trim();
}

export async function transcribeAudioClip(
  dataUrl: string,
  mimeType: string,
  onProgress?: (status: string) => void
): Promise<string> {
  let payloadAudio = dataUrl;
  let payloadMime = mimeType || 'audio/webm';
  let monoSamples16k: Float32Array | null = null;

  try {
    const converted = await convertAudioDataUrlToWav(dataUrl);
    if (converted.peak < 0.0008 && converted.rms < 0.00015) {
      throw new SilentAudioError();
    }
    monoSamples16k = converted.monoSamples16k;
    if (converted.wavDataUrl.length < 14 * 1024 * 1024) {
      payloadAudio = converted.wavDataUrl;
      payloadMime = 'audio/wav';
    }
  } catch (err) {
    if (err instanceof SilentAudioError) {
      throw err;
    }
  }

  try {
    onProgress?.('Ses kaydı metne dönüştürülüyor...');
    const serverText = await tryServerTranscribe(payloadAudio, payloadMime);
    if (serverText) {
      return serverText;
    }
  } catch (err) {
    if (!(err instanceof TranscribeBackendUnavailableError)) {
      throw err;
    }
  }

  // Fallback for Desktop (.exe), Android (.apk), and offline PWA:
  // Run on-device Whisper speech-to-text directly on 16kHz mono PCM audio!
  if (monoSamples16k) {
    return await transcribeWithLocalWhisper(monoSamples16k, onProgress);
  }

  throw new TranscribeBackendUnavailableError(
    'Ses dosyası yerel deşifre için çözümlenemedi.'
  );
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

export function createTurkishSpeechRecognizer(): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) return null;

  try {
    const rec = new Ctor();
    rec.lang = 'tr-TR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    return rec;
  } catch {
    return null;
  }
}

export function canUseAndroidNativeDictation(): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = (
    window as unknown as { RenkNotAndroidSpeech?: { startDictation?: () => void } }
  ).RenkNotAndroidSpeech;
  return Boolean(bridge?.startDictation);
}

export function startAndroidNativeDictation(): Promise<string> {
  const bridge = (
    window as unknown as { RenkNotAndroidSpeech?: { startDictation?: () => void } }
  ).RenkNotAndroidSpeech;

  if (!bridge?.startDictation) {
    return Promise.reject(new Error('Android konuşma tanıma desteği bulunamadı.'));
  }

  return new Promise((resolve, reject) => {
    const win = window as unknown as {
      __renknotAndroidSpeechCallback?: (rawJson: string) => void;
    };
    win.__renknotAndroidSpeechCallback = (rawJson: string) => {
      delete win.__renknotAndroidSpeechCallback;
      try {
        const parsed = JSON.parse(rawJson) as { text?: string; error?: string };
        if (parsed.error) {
          reject(new Error(parsed.error));
          return;
        }
        resolve((parsed.text || '').trim());
      } catch {
        reject(new Error('Konuşma sonucu okunamadı.'));
      }
    };

    try {
      bridge.startDictation!();
    } catch {
      delete win.__renknotAndroidSpeechCallback;
      reject(new Error('Android sesle yazdırma başlatılamadı.'));
    }
  });
}
