import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Dedicated module-scope audio client for Gemini 3.5 Transcribe (requires v1beta)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '20mb' }));

  app.post('/api/transcribe', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY yapılandırılmamış. Lütfen Ayarlar > Secrets panelini kontrol edin.',
        });
      }

      const body = req.body as { audioBase64?: unknown; mimeType?: unknown };
      const rawAudio = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const rawMime = typeof body.mimeType === 'string' ? body.mimeType.trim() : 'audio/webm';

      if (!rawAudio) {
        return res.status(400).json({ error: 'Ses verisi bulunamadı.' });
      }

      // Strip codecs parameter (e.g. "audio/webm;codecs=opus" -> "audio/webm")
      const cleanMimeType = rawMime.split(';')[0].trim() || 'audio/webm';
      const base64Data = rawAudio.includes(',') ? rawAudio.split(',')[1] : rawAudio;

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: base64Data,
            mime_type: cleanMimeType,
          },
          {
            type: 'text',
            text: 'Bu ses kaydını konuşulan dilde (genellikle Türkçe) doğru noktalama işaretleriyle birebir metne dönüştür. Yalnızca deşifre edilen metni döndür, ekstra açıklama ekleme.',
          },
        ],
        store: false,
      });

      const transcript = (interaction.output_text ?? '').trim();
      return res.json({ text: transcript });
    } catch (err) {
      console.error('Audio transcription error:', err);
      const message =
        err instanceof Error ? err.message : 'Ses kaydı metne dönüştürülürken bir hata oluştu.';
      return res.status(500).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        port: PORT,
        hmr: !disableHmr,
        ws: disableHmr ? false : { server: httpServer },
      },
      ...(disableHmr
        ? {
            plugins: [
              {
                name: 'disable-vite-client-ws',
                transform(code, id) {
                  if (id.replace(/\\/g, '/').endsWith('/vite/dist/client/client.mjs')) {
                    return code.replace(
                      /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
                      `const transport = normalizeModuleRunnerTransport({
  connect() {},
  disconnect() {},
  send() {},
});`
                    );
                  }
                },
              },
            ],
          }
        : {}),
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`RenkNot server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
