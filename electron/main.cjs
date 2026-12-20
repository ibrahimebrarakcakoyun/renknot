const { app, BrowserWindow, Menu, ipcMain, screen, session, shell } = require('electron');
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const https = require('https');
const path = require('path');

const APP_ID = 'com.renknot.desktop';
const PREFERRED_PORT = 41735;
const MAX_BODY_BYTES = 20 * 1024 * 1024; // 20 MB

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

let mainWindow = null;
let widgetWindow = null;
let staticServer = null;
let appOrigin = null;
let baseAppUrl = null;
let isAppQuitting = false;

app.setAppUserModelId(APP_ID);

function resolveWindowIcon() {
  const candidates = [
    path.join(__dirname, '..', 'public', 'icon.ico'),
    path.join(__dirname, '..', 'public', 'renknot-icon.png'),
    path.join(__dirname, '..', 'build', 'icon.ico'),
    path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

function getDesktopPrefsPath() {
  return path.join(app.getPath('userData'), 'renknot-desktop-prefs.json');
}

function readDesktopPrefs() {
  const defaults = {
    autoStart: false,
    widgetEnabled: false,
    widgetBounds: null,
  };
  try {
    const filePath = getDesktopPrefsPath();
    if (!fs.existsSync(filePath)) return defaults;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      autoStart: Boolean(parsed.autoStart),
      widgetEnabled: Boolean(parsed.widgetEnabled),
      widgetBounds:
        parsed.widgetBounds &&
        typeof parsed.widgetBounds.width === 'number' &&
        typeof parsed.widgetBounds.height === 'number'
          ? parsed.widgetBounds
          : null,
    };
  } catch {
    return defaults;
  }
}

function writeDesktopPrefs(next) {
  try {
    const filePath = getDesktopPrefsPath();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // ignore preference write failure
  }
}

function applyAutoStartSetting(enabled) {
  try {
    if (process.platform === 'win32' || process.platform === 'darwin') {
      app.setLoginItemSettings({
        openAtLogin: Boolean(enabled),
        path: process.execPath,
        args: ['--autostart'],
      });
    }
  } catch {
    // ignore login item failure in dev/unbundled environments
  }
}

function broadcastDesktopPrefs(prefs) {
  const payload = {
    autoStart: Boolean(prefs.autoStart),
    widgetEnabled: Boolean(prefs.widgetEnabled),
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('renknot:desktop-prefs-changed', payload);
  }
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.webContents.send('renknot:desktop-prefs-changed', payload);
  }
}

function saveWidgetBounds() {
  if (!widgetWindow || widgetWindow.isDestroyed()) return;
  try {
    const bounds = widgetWindow.getBounds();
    const prefs = readDesktopPrefs();
    writeDesktopPrefs({ ...prefs, widgetBounds: bounds });
  } catch {
    // ignore bounds read failure
  }
}

function createWidgetWindow() {
  if (!baseAppUrl) return null;
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.setAlwaysOnTop(true, 'floating');
    widgetWindow.show();
    widgetWindow.focus();
    return widgetWindow;
  }

  const prefs = readDesktopPrefs();
  const display = screen.getPrimaryDisplay().workArea;
  const width = prefs.widgetBounds?.width || 310;
  const height = prefs.widgetBounds?.height || 420;
  const defaultX = Math.max(display.x + 12, display.x + display.width - width - 24);
  const defaultY = Math.max(display.y + 12, display.y + display.height - height - 24);
  const x = typeof prefs.widgetBounds?.x === 'number' ? prefs.widgetBounds.x : defaultX;
  const y = typeof prefs.widgetBounds?.y === 'number' ? prefs.widgetBounds.y : defaultY;

  const iconPath = resolveWindowIcon();

  widgetWindow = new BrowserWindow({
    width,
    height,
    x,
    y,
    minWidth: 260,
    minHeight: 280,
    frame: false,
    transparent: false,
    alwaysOnTop: true,
    resizable: true,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: false,
    title: 'RenkNot Widget',
    icon: iconPath,
    backgroundColor: '#000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  widgetWindow.setAlwaysOnTop(true, 'floating');
  widgetWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  widgetWindow.on('moved', saveWidgetBounds);
  widgetWindow.on('resized', saveWidgetBounds);

  widgetWindow.on('closed', () => {
    widgetWindow = null;
  });

  const widgetUrl = new URL(baseAppUrl);
  widgetUrl.searchParams.set('desktopWidget', '1');
  void widgetWindow.loadURL(widgetUrl.toString());
  return widgetWindow;
}

function closeWidgetWindow() {
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    saveWidgetBounds();
    widgetWindow.close();
    widgetWindow = null;
  }
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.focus();
    }
  });
}

function isAllowedPopupOrigin(targetUrl) {
  try {
    const parsed = new URL(targetUrl);
    if (appOrigin && parsed.origin === appOrigin) return true;
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'accounts.google.com' ||
      host.endsWith('.firebaseapp.com') ||
      host.endsWith('.web.app') ||
      host.endsWith('.google.com')
    );
  } catch {
    return false;
  }
}

function isSafeExternalUrl(targetUrl) {
  try {
    const parsed = new URL(targetUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isAllowedGitHubDownloadUrl(targetUrl) {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'github.com' ||
      host.endsWith('.github.com') ||
      host.endsWith('.githubusercontent.com')
    );
  } catch {
    return false;
  }
}

function downloadFileWithProgress(url, destPath, onProgress, hopsLeft = 6) {
  return new Promise((resolve, reject) => {
    if (!isAllowedGitHubDownloadUrl(url)) {
      reject(new Error('Geçersiz GitHub indirme bağlantısı.'));
      return;
    }

    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': 'RenkNot-Desktop-Updater',
        },
      },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          if (hopsLeft <= 0) {
            reject(new Error('Çok fazla yönlendirme hatası.'));
            return;
          }
          const nextUrl = new URL(res.headers.location, url).toString();
          downloadFileWithProgress(nextUrl, destPath, onProgress, hopsLeft - 1).then(
            resolve,
            reject
          );
          return;
        }

        if (status < 200 || status >= 300) {
          res.resume();
          reject(new Error(`İndirme hatası (HTTP ${status})`));
          return;
        }

        const totalBytes = Number.parseInt(res.headers['content-length'] || '0', 10) || 0;
        let downloadedBytes = 0;
        let lastSentAt = 0;

        const outStream = fs.createWriteStream(destPath);
        res.on('data', (chunk) => {
          downloadedBytes += chunk.length;
          const now = Date.now();
          if (now - lastSentAt > 200) {
            lastSentAt = now;
            const percent =
              totalBytes > 0 ? Math.min(99, Math.round((downloadedBytes * 100) / totalBytes)) : 0;
            onProgress({
              status: 'downloading',
              percent,
              downloadedBytes,
              totalBytes,
              message: 'Güncelleme indiriliyor...',
            });
          }
        });

        outStream.on('finish', () => {
          outStream.close(() => resolve({ downloadedBytes, totalBytes }));
        });
        outStream.on('error', (err) => {
          fs.unlink(destPath, () => {});
          reject(err);
        });
        res.on('error', (err) => {
          outStream.destroy();
          fs.unlink(destPath, () => {});
          reject(err);
        });

        res.pipe(outStream);
      }
    );

    req.on('error', (err) => {
      reject(err);
    });
  });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', reject);
  });
}

async function handleTranscribeRequest(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (!process.env.GEMINI_API_KEY) {
    res.writeHead(503);
    res.end(
      JSON.stringify({
        error:
          'Masaüstü uygulamasında sesli notu metne dönüştürmek için GEMINI_API_KEY ortam değişkeni tanımlı olmalıdır. Ses kaydınız yine de notunuzda saklanır.',
      })
    );
    return;
  }

  try {
    const body = await readJsonBody(req);
    const rawAudio = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawMime = typeof body.mimeType === 'string' ? body.mimeType.trim() : 'audio/webm';

    if (!rawAudio) {
      res.writeHead(400);
      res.end(JSON.stringify({ error: 'Ses verisi bulunamadı.' }));
      return;
    }

    const baseMime = (rawMime.split(';')[0].trim() || 'audio/wav').toLowerCase();
    const mimeAliases = {
      'audio/x-wav': 'audio/wav',
      'audio/wave': 'audio/wav',
      'audio/vnd.wave': 'audio/wav',
      'audio/mpeg': 'audio/mp3',
      'audio/x-mpeg': 'audio/mp3',
      'audio/m4a': 'audio/mp4',
      'audio/x-m4a': 'audio/mp4',
      'video/webm': 'audio/webm',
    };
    const cleanMimeType = mimeAliases[baseMime] || baseMime;
    const base64Data = rawAudio.includes(',') ? rawAudio.split(',')[1] : rawAudio;

    const { GoogleGenAI } = await import('@google/genai');
    const audioAi = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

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
          text: 'Transcribe the spoken words in this audio verbatim in the spoken language (Turkish if spoken in Turkish) with proper punctuation. Output only the transcribed text.',
        },
      ],
      store: false,
    });

    let transcript = (interaction.output_text ?? '').trim();
    if (!transcript && Array.isArray(interaction.steps)) {
      transcript = interaction.steps
        .flatMap((step) =>
          step.type === 'model_output' && Array.isArray(step.content)
            ? step.content
                .filter((c) => c.type === 'text' && typeof c.text === 'string')
                .map((c) => c.text)
            : []
        )
        .join(' ')
        .trim();
    }
    res.writeHead(200);
    res.end(JSON.stringify({ text: transcript }));
  } catch (err) {
    if (err && err.message === 'PAYLOAD_TOO_LARGE') {
      res.writeHead(413);
      res.end(JSON.stringify({ error: 'Ses dosyası boyutu sınırı aşıyor (en fazla 20 MB).' }));
      return;
    }
    res.writeHead(500);
    res.end(
      JSON.stringify({
        error:
          err instanceof Error
            ? err.message
            : 'Ses kaydı metne dönüştürülürken bir hata oluştu.',
      })
    );
  }
}

function createDistServer(distDir) {
  const resolvedDistDir = path.resolve(distDir);
  const distPrefix = resolvedDistDir + path.sep;

  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');

    if (req.method === 'POST' && reqUrl.pathname === '/api/transcribe') {
      void handleTranscribeRequest(req, res);
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      res.end('Method Not Allowed');
      return;
    }

    let relativePath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
    if (!relativePath) {
      relativePath = 'index.html';
    }

    let filePath = path.resolve(resolvedDistDir, relativePath);
    if (!filePath.startsWith(distPrefix) && filePath !== resolvedDistDir) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    const serveFile = (targetPath, fallbackToIndex) => {
      fs.stat(targetPath, (statErr, stats) => {
        if (!statErr && stats.isFile()) {
          const ext = path.extname(targetPath).toLowerCase();
          res.writeHead(200, {
            'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
            'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000',
          });
          if (req.method === 'HEAD') {
            res.end();
            return;
          }
          fs.createReadStream(targetPath).pipe(res);
          return;
        }

        if (fallbackToIndex) {
          const indexHtml = path.join(resolvedDistDir, 'index.html');
          serveFile(indexHtml, false);
          return;
        }

        res.writeHead(404);
        res.end('Not Found');
      });
    };

    const hasExtension = Boolean(path.extname(relativePath));
    serveFile(filePath, !hasExtension);
  });

  return new Promise((resolve, reject) => {
    const listenOnPort = (port) => {
      server.once('error', (err) => {
        if (err && err.code === 'EADDRINUSE' && port === PREFERRED_PORT) {
          listenOnPort(0);
          return;
        }
        reject(err);
      });
      server.listen(port, '127.0.0.1', () => {
        const address = server.address();
        const boundPort = typeof address === 'object' && address ? address.port : port;
        resolve({ server, url: `http://localhost:${boundPort}` });
      });
    };

    listenOnPort(PREFERRED_PORT);
  });
}

function loadFirebaseOAuthConfig() {
  const configPath = path.join(__dirname, '..', 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  const parsed = JSON.parse(raw);
  if (!parsed.oAuthClientId || !parsed.authDomain) {
    throw new Error('Google OAuth yapılandırması bulunamadı.');
  }
  return {
    clientId: String(parsed.oAuthClientId),
    authDomain: String(parsed.authDomain),
  };
}

function sanitizeGoogleScopes(rawScopes) {
  const baseScopes = [
    'openid',
    'email',
    'profile',
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/calendar.events',
  ];
  if (!Array.isArray(rawScopes)) return baseScopes;
  const filtered = rawScopes.filter(
    (s) =>
      typeof s === 'string' &&
      (s === 'openid' ||
        s === 'email' ||
        s === 'profile' ||
        s.startsWith('https://www.googleapis.com/auth/'))
  );
  const merged = new Set([...baseScopes, ...filtered]);
  return Array.from(merged);
}

function registerIpcHandlers() {
  ipcMain.handle('renknot:get-app-info', async (event) => {
    const senderUrl = event.senderFrame?.url || '';
    if (!appOrigin || !senderUrl.startsWith(appOrigin)) {
      throw new Error('Yetkisiz istek.');
    }
    return {
      version: app.getVersion(),
      isPortable: Boolean(process.env.PORTABLE_EXECUTABLE_FILE),
      platform: process.platform,
    };
  });

  ipcMain.handle('renknot:get-desktop-prefs', async (event) => {
    const senderUrl = event.senderFrame?.url || '';
    if (!appOrigin || !senderUrl.startsWith(appOrigin)) {
      throw new Error('Yetkisiz istek.');
    }
    const prefs = readDesktopPrefs();
    return {
      autoStart: Boolean(prefs.autoStart),
      widgetEnabled: Boolean(widgetWindow && !widgetWindow.isDestroyed()),
    };
  });

  ipcMain.handle('renknot:set-desktop-autostart', async (event, payload) => {
    const senderUrl = event.senderFrame?.url || '';
    if (!appOrigin || !senderUrl.startsWith(appOrigin)) {
      throw new Error('Yetkisiz istek.');
    }
    const enabled = Boolean(payload?.enabled);
    const prefs = readDesktopPrefs();
    const next = { ...prefs, autoStart: enabled };
    writeDesktopPrefs(next);
    applyAutoStartSetting(enabled);
    broadcastDesktopPrefs(next);
    return {
      autoStart: next.autoStart,
      widgetEnabled: Boolean(widgetWindow && !widgetWindow.isDestroyed()),
    };
  });

  ipcMain.handle('renknot:set-desktop-widget', async (event, payload) => {
    const senderUrl = event.senderFrame?.url || '';
    if (!appOrigin || !senderUrl.startsWith(appOrigin)) {
      throw new Error('Yetkisiz istek.');
    }
    const enabled = Boolean(payload?.enabled);
    const prefs = readDesktopPrefs();
    const next = { ...prefs, widgetEnabled: enabled };
    writeDesktopPrefs(next);
    if (enabled) {
      createWidgetWindow();
    } else {
      closeWidgetWindow();
    }
    broadcastDesktopPrefs(next);
    return {
      autoStart: next.autoStart,
      widgetEnabled: enabled,
    };
  });

  ipcMain.handle('renknot:widget-action', async (event, payload) => {
    const senderUrl = event.senderFrame?.url || '';
    if (!appOrigin || !senderUrl.startsWith(appOrigin)) {
      throw new Error('Yetkisiz istek.');
    }
    if (!mainWindow || mainWindow.isDestroyed()) {
      await createMainWindow();
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      mainWindow.webContents.send('renknot:widget-action', payload || { action: 'open-main' });
    }
    return true;
  });

  ipcMain.handle('renknot:notify-notes-updated', async (event) => {
    const senderUrl = event.senderFrame?.url || '';
    if (!appOrigin || !senderUrl.startsWith(appOrigin)) {
      throw new Error('Yetkisiz istek.');
    }
    if (widgetWindow && !widgetWindow.isDestroyed()) {
      widgetWindow.webContents.send('renknot:notes-updated');
    }
    if (mainWindow && !mainWindow.isDestroyed() && event.sender !== mainWindow.webContents) {
      mainWindow.webContents.send('renknot:notes-updated');
    }
    return true;
  });

  ipcMain.handle('renknot:download-and-install-update', async (event, payload) => {
    const senderUrl = event.senderFrame?.url || '';
    if (!appOrigin || !senderUrl.startsWith(appOrigin)) {
      throw new Error('Yetkisiz istek.');
    }
    const targetUrl = typeof payload?.url === 'string' ? payload.url : '';
    const rawName = typeof payload?.fileName === 'string' ? payload.fileName : 'RenkNot-Guncelleme.exe';
    const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'RenkNot-Guncelleme.exe';

    if (!isAllowedGitHubDownloadUrl(targetUrl)) {
      throw new Error('Geçersiz GitHub indirme adresi.');
    }

    const sendProgress = (progressPayload) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('renknot:update-progress', progressPayload);
      }
    };

    const updateDir = path.join(app.getPath('temp'), 'renknot-updates');
    fs.mkdirSync(updateDir, { recursive: true });
    const destPath = path.join(updateDir, safeName);

    sendProgress({
      status: 'downloading',
      percent: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      message: 'Kurulum paketi indiriliyor...',
    });

    try {
      const result = await downloadFileWithProgress(targetUrl, destPath, sendProgress);
      sendProgress({
        status: 'installing',
        percent: 100,
        downloadedBytes: result.downloadedBytes,
        totalBytes: result.totalBytes || result.downloadedBytes,
        message: 'Kurulum başlatılıyor, uygulama güncellenmek üzere kapanıyor...',
      });

      const child = spawn(destPath, [], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();

      setTimeout(() => {
        app.quit();
      }, 700);

      return true;
    } catch (err) {
      sendProgress({
        status: 'error',
        percent: 0,
        downloadedBytes: 0,
        totalBytes: 0,
        message: err instanceof Error ? err.message : 'Güncelleme indirilemedi.',
      });
      throw err;
    }
  });

  ipcMain.handle('renknot:open-external', async (event, payload) => {
    const senderUrl = event.senderFrame?.url || '';
    if (!appOrigin || !senderUrl.startsWith(appOrigin)) {
      throw new Error('Yetkisiz istek.');
    }
    const targetUrl = typeof payload?.url === 'string' ? payload.url : '';
    if (!isSafeExternalUrl(targetUrl)) {
      throw new Error('Geçersiz bağlantı.');
    }
    await shell.openExternal(targetUrl);
    return true;
  });

  ipcMain.handle('renknot:google-signin', async (event, payload) => {
    const senderUrl = event.senderFrame?.url || '';
    if (!appOrigin || !senderUrl.startsWith(appOrigin)) {
      throw new Error('Yetkisiz oturum isteği.');
    }

    const { clientId, authDomain } = loadFirebaseOAuthConfig();
    const redirectUri = `https://${authDomain}/__/auth/handler`;
    const scopes = sanitizeGoogleScopes(payload?.scopes);
    const expectedState = crypto.randomBytes(16).toString('hex');
    const silent = payload?.silent === true;
    const loginHint = typeof payload?.loginHint === 'string' ? payload.loginHint.trim() : '';

    const authParams = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'token',
      scope: scopes.join(' '),
      prompt: silent ? 'none' : 'select_account',
      include_granted_scopes: 'true',
      state: expectedState,
    });
    if (loginHint) {
      authParams.set('login_hint', loginHint);
    }
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${authParams.toString()}`;

    const iconPath = path.join(__dirname, '..', 'public', 'pwa-512x512.png');

    return await new Promise((resolve, reject) => {
      let settled = false;
      let silentTimer = null;

      const clearSilentTimer = () => {
        if (silentTimer) {
          clearTimeout(silentTimer);
          silentTimer = null;
        }
      };

      const finishSuccess = (accessToken, expiresIn) => {
        if (settled) return;
        settled = true;
        clearSilentTimer();
        resolve({ accessToken, expiresIn });
        if (!authWindow.isDestroyed()) {
          authWindow.close();
        }
      };
      const finishError = (message) => {
        if (settled) return;
        settled = true;
        clearSilentTimer();
        reject(new Error(message));
        if (!authWindow.isDestroyed()) {
          authWindow.close();
        }
      };

      const authWindow = new BrowserWindow({
        width: 500,
        height: 680,
        show: !silent,
        parent: mainWindow || undefined,
        title: 'Google ile Oturum Aç — RenkNot',
        icon: fs.existsSync(iconPath) ? iconPath : undefined,
        autoHideMenuBar: true,
        backgroundColor: '#ffffff',
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
        },
      });

      authWindow.setMenuBarVisibility(false);

      if (silent) {
        silentTimer = setTimeout(() => {
          finishError('Sessiz oturum yenileme zaman aşımına uğradı.');
        }, 10000);
      }

      const inspectRedirectUrl = (targetUrl, navEvent) => {
        if (settled || !targetUrl || !targetUrl.startsWith(redirectUri)) {
          return false;
        }
        if (navEvent && typeof navEvent.preventDefault === 'function') {
          navEvent.preventDefault();
        }

        try {
          const parsed = new URL(targetUrl);
          const fragment = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : '';
          const params = new URLSearchParams(fragment || parsed.search);
          const returnedState = params.get('state');
          const accessToken = params.get('access_token');
          const expiresInRaw = Number.parseInt(params.get('expires_in') || '', 10);
          const expiresIn = Number.isFinite(expiresInRaw) && expiresInRaw > 0 ? expiresInRaw : 3600;
          const oauthError = params.get('error');

          if (returnedState !== expectedState) {
            finishError('Güvenlik doğrulaması başarısız oldu. Lütfen tekrar deneyin.');
            return true;
          }
          if (oauthError) {
            finishError(
              oauthError === 'access_denied'
                ? 'Google hesap izni verilmedi.'
                : `Google oturum hatası: ${oauthError}`
            );
            return true;
          }
          if (!accessToken) {
            finishError('Google erişim anahtarı alınamadı.');
            return true;
          }
          finishSuccess(accessToken, expiresIn);
          return true;
        } catch {
          finishError('Google oturum yanıtı çözümlenemedi.');
          return true;
        }
      };

      authWindow.webContents.on('will-redirect', (navEvent, url) => {
        inspectRedirectUrl(url, navEvent);
      });
      authWindow.webContents.on('will-navigate', (navEvent, url) => {
        inspectRedirectUrl(url, navEvent);
      });
      authWindow.webContents.on('did-navigate', (_navEvent, url) => {
        inspectRedirectUrl(url, null);
      });
      authWindow.webContents.on('did-navigate-in-page', (_navEvent, url) => {
        inspectRedirectUrl(url, null);
      });

      authWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (isSafeExternalUrl(url)) {
          void shell.openExternal(url);
        }
        return { action: 'deny' };
      });

      authWindow.on('closed', () => {
        if (!settled) {
          settled = true;
          clearSilentTimer();
          reject(new Error('Google giriş penceresi kapatıldı.'));
        }
      });

      void authWindow.loadURL(authUrl);
    });
  });
}

function configurePermissions() {
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const requestingUrl = webContents.getURL();
    const isAppOrigin = Boolean(appOrigin && requestingUrl.startsWith(appOrigin));
    const allowedPermissions = new Set([
      'media',
      'audioCapture',
      'notifications',
      'clipboard-read',
      'clipboard-sanitized-write',
    ]);
    callback(isAppOrigin && allowedPermissions.has(permission));
  });
}

async function createMainWindow() {
  const startUrlEnv = process.env.ELECTRON_START_URL;
  let targetUrl = startUrlEnv;

  if (!targetUrl) {
    const distDir = path.join(__dirname, '..', 'dist');
    const started = await createDistServer(distDir);
    staticServer = started.server;
    targetUrl = started.url;
  }

  baseAppUrl = targetUrl;
  appOrigin = new URL(targetUrl).origin;
  configurePermissions();

  Menu.setApplicationMenu(null);

  const iconPath = resolveWindowIcon();

  mainWindow = new BrowserWindow({
    width: 1220,
    height: 820,
    minWidth: 380,
    minHeight: 600,
    title: 'RenkNot',
    icon: iconPath,
    autoHideMenuBar: true,
    backgroundColor: '#fafaf9',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url === 'about:blank' || isAllowedPopupOrigin(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          parent: mainWindow || undefined,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }

    if (isSafeExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (appOrigin && url.startsWith(appOrigin)) {
      return;
    }
    if (isAllowedPopupOrigin(url)) {
      return;
    }
    event.preventDefault();
    if (isSafeExternalUrl(url)) {
      void shell.openExternal(url);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(targetUrl);
}

app.on('before-quit', () => {
  isAppQuitting = true;
});

app.whenReady().then(async () => {
  if (!gotSingleInstanceLock) return;
  registerIpcHandlers();
  const prefs = readDesktopPrefs();
  applyAutoStartSetting(prefs.autoStart);
  const launchedAtLogin = process.argv.includes('--autostart');

  await createMainWindow();
  if (prefs.widgetEnabled) {
    createWidgetWindow();
    if (launchedAtLogin && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.minimize();
    }
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (isAppQuitting || process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
});
