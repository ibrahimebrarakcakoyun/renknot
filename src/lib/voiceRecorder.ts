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
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // 16-bit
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

export async function convertAudioDataUrlToWav(dataUrl: string): Promise<{
  wavDataUrl: string;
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

    let monoSamples: Float32Array;
    if (typeof OfflineAudioContext !== 'undefined') {
      const offline = new OfflineAudioContext(1, targetLength, targetSampleRate);
      const source = offline.createBufferSource();
      source.buffer = decoded;
      source.connect(offline.destination);
      source.start(0);
      const rendered = await offline.startRendering();
      monoSamples = rendered.getChannelData(0);
    } else {
      // Fallback: mix down channels directly at original sample rate
      const len = decoded.length;
      monoSamples = new Float32Array(len);
      for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
        const chData = decoded.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          monoSamples[i] += chData[i] / decoded.numberOfChannels;
        }
      }
      const wavBytesFallback = encodeMonoWav(monoSamples, decoded.sampleRate);
      let sumSq = 0;
      let peak = 0;
      for (let i = 0; i < monoSamples.length; i++) {
        const v = Math.abs(monoSamples[i]);
        if (v > peak) peak = v;
        sumSq += v * v;
      }
      return {
        wavDataUrl: `data:audio/wav;base64,${uint8ArrayToBase64(wavBytesFallback)}`,
        rms: Math.sqrt(sumSq / Math.max(1, monoSamples.length)),
        peak,
      };
    }

    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < monoSamples.length; i++) {
      const v = Math.abs(monoSamples[i]);
      if (v > peak) peak = v;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, monoSamples.length));

    const wavBytes = encodeMonoWav(monoSamples, targetSampleRate);
    return {
      wavDataUrl: `data:audio/wav;base64,${uint8ArrayToBase64(wavBytes)}`,
      rms,
      peak,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

export async function transcribeAudioClip(
  dataUrl: string,
  mimeType: string
): Promise<string> {
  let payloadAudio = dataUrl;
  let payloadMime = mimeType || 'audio/webm';

  // Normalize browser recordings (webm/opus/mp4/ogg) into crisp 16kHz mono PCM WAV
  // so transcription never breaks on fragmented WebM/MP4 headers.
  try {
    const converted = await convertAudioDataUrlToWav(dataUrl);
    if (converted.peak < 0.0008 && converted.rms < 0.00015) {
      throw new SilentAudioError();
    }
    // Only replace if WAV stays comfortably under Express/JSON body limits (~14 MB base64)
    if (converted.wavDataUrl.length < 14 * 1024 * 1024) {
      payloadAudio = converted.wavDataUrl;
      payloadMime = 'audio/wav';
    }
  } catch (err) {
    if (err instanceof SilentAudioError) {
      throw err;
    }
    // If browser cannot decodeAudioData (e.g. exotic format), send original container as fallback
  }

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
      'Deşifre servisine bağlanılamadı. İnternet veya sunucu bağlantısını kontrol edin.'
    );
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new TranscribeBackendUnavailableError(
      'Bu ortamda (çevrimdışı / APK) sunucu tabanlı ses deşifre servisi yok.'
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
