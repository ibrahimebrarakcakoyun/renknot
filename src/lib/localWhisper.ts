type WhisperPipelineFn = (
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{ text?: string } | Array<{ text?: string }>>;

let cachedTranscriberPromise: Promise<WhisperPipelineFn> | null = null;

async function getWhisperTranscriber(
  onProgress?: (message: string) => void
): Promise<WhisperPipelineFn> {
  if (cachedTranscriberPromise) {
    return cachedTranscriberPromise;
  }

  cachedTranscriberPromise = (async () => {
    onProgress?.('Yerel ses tanıma motoru başlatılıyor...');
    const { pipeline, env } = await import('@huggingface/transformers');

    env.allowLocalModels = false;
    env.useBrowserCache = true;

    let lastPercent = -1;
    const transcriber = await pipeline(
      'automatic-speech-recognition',
      'Xenova/whisper-base',
      {
        dtype: 'q8',
        progress_callback: (info: {
          status?: string;
          progress?: number;
          file?: string;
        }) => {
          if (info.status === 'progress' && typeof info.progress === 'number') {
            const pct = Math.min(99, Math.max(0, Math.round(info.progress)));
            if (pct !== lastPercent) {
              lastPercent = pct;
              onProgress?.(
                `İlk kullanım için Türkçe ses modeli indiriliyor (%${pct})...`
              );
            }
          } else if (info.status === 'ready') {
            onProgress?.('Ses kaydı metne dönüştürülüyor...');
          }
        },
      }
    );

    return transcriber as unknown as WhisperPipelineFn;
  })().catch((err) => {
    cachedTranscriberPromise = null;
    throw err;
  });

  return cachedTranscriberPromise;
}

export async function transcribeWithLocalWhisper(
  monoSamples16k: Float32Array,
  onProgress?: (message: string) => void
): Promise<string> {
  const transcriber = await getWhisperTranscriber(onProgress);
  onProgress?.('Ses kaydı analiz ediliyor...');

  const result = await transcriber(monoSamples16k, {
    language: 'turkish',
    task: 'transcribe',
    chunk_length_s: 30,
    stride_length_s: 5,
  });

  if (Array.isArray(result)) {
    return result
      .map((item) => item?.text ?? '')
      .join(' ')
      .trim();
  }
  return (result?.text ?? '').trim();
}
