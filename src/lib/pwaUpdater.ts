import { registerSW } from 'virtual:pwa-register';

export interface WebUpdateInfo {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  currentBuildId: string;
  latestBuildId: string;
  waitingSw: boolean;
  reason: 'sw' | 'version_json' | 'none';
}

const RELOAD_GUARD_KEY = 'renknot_sw_reload_ts';
const POLL_INTERVAL_MS = 60_000;

export function isWebPwaRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    RenkNotAndroidUpdater?: unknown;
    RenkNotAndroidSystem?: unknown;
    renknotDesktop?: { isDesktop?: boolean };
  };
  if (win.RenkNotAndroidUpdater || win.RenkNotAndroidSystem) return false;
  if (win.renknotDesktop?.isDesktop) return false;
  return true;
}

export function getCurrentWebBuildId(): string {
  try {
    return typeof __RENKNOT_BUILD_ID__ === 'string' ? __RENKNOT_BUILD_ID__ : 'dev';
  } catch {
    return 'dev';
  }
}

export function getCurrentWebVersion(): string {
  try {
    if (typeof __RENKNOT_APP_VERSION__ === 'string' && __RENKNOT_APP_VERSION__) {
      return __RENKNOT_APP_VERSION__;
    }
  } catch {
    // ignore
  }
  return import.meta.env.VITE_APP_VERSION || '1.1.0';
}

function shouldReloadNow(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    const now = Date.now();
    if (now - last < 10_000) return false;
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
    return true;
  } catch {
    return true;
  }
}

let pendingSwUpdateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let initialized = false;

async function fetchRemoteVersionManifest(): Promise<{
  version: string;
  buildId: string;
  builtAt?: string;
} | null> {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      version?: string;
      buildId?: string;
      builtAt?: string;
    };
    if (!data || !data.buildId) return null;
    return {
      version: data.version || getCurrentWebVersion(),
      buildId: data.buildId,
      builtAt: data.builtAt,
    };
  } catch {
    return null;
  }
}

export async function checkWebPwaUpdateNow(): Promise<WebUpdateInfo> {
  const currentVersion = getCurrentWebVersion();
  const currentBuildId = getCurrentWebBuildId();

  if (!isWebPwaRuntime()) {
    return {
      hasUpdate: false,
      currentVersion,
      latestVersion: currentVersion,
      currentBuildId,
      latestBuildId: currentBuildId,
      waitingSw: false,
      reason: 'none',
    };
  }

  let waitingSw = false;

  if ('serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map(async (reg) => {
          try {
            await reg.update();
          } catch {
            // offline or blocked
          }
          if (reg.waiting) {
            waitingSw = true;
          }
        })
      );
    } catch {
      // ignore
    }
  }

  const remote = await fetchRemoteVersionManifest();
  const versionChanged = Boolean(
    remote &&
      remote.buildId &&
      remote.buildId !== 'dev' &&
      currentBuildId !== 'dev' &&
      remote.buildId !== currentBuildId
  );

  return {
    hasUpdate: waitingSw || versionChanged,
    currentVersion,
    latestVersion: remote?.version || currentVersion,
    currentBuildId,
    latestBuildId: remote?.buildId || currentBuildId,
    waitingSw,
    reason: waitingSw ? 'sw' : versionChanged ? 'version_json' : 'none',
  };
}

export async function applyWebPwaUpdateNow(): Promise<void> {
  // Never touch localStorage or IndexedDB so user notes & 200 MB attachments remain intact.
  try {
    if (pendingSwUpdateFn) {
      await pendingSwUpdateFn(false);
    }
  } catch {
    // continue with manual cache purge
  }

  if ('serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map(async (reg) => {
          try {
            if (reg.waiting) {
              reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
            await reg.update();
          } catch {
            // ignore
          }
        })
      );
    } catch {
      // ignore
    }
  }

  if ('caches' in window) {
    try {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    } catch {
      // ignore
    }
  }

  // Reload with a cache-busting query param that main.tsx strips cleanly after load.
  const url = new URL(window.location.href);
  url.searchParams.set('_u', String(Date.now()));
  window.location.replace(url.toString());
}

export function initWebPwaUpdater(
  onUpdateAvailable: (info: WebUpdateInfo) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  // On native Android APK / Electron Desktop, never let a stale Service Worker shadow bundled assets.
  if (!isWebPwaRuntime()) {
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.getRegistrations().then((regs) => {
        for (const reg of regs) {
          void reg.unregister();
        }
      });
    }
    return () => {};
  }

  // In development preview mode, drop any leftover dev-sw.js so live edits are always shown immediately.
  if (import.meta.env.DEV) {
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.getRegistrations().then((regs) => {
        for (const reg of regs) {
          void reg.unregister();
        }
      });
    }
    if ('caches' in window) {
      void window.caches.keys().then((keys) => {
        for (const key of keys) {
          if (key.startsWith('workbox-') || key.includes('precache')) {
            void window.caches.delete(key);
          }
        }
      });
    }
    return () => {};
  }

  if (initialized) return () => {};
  initialized = true;

  let active = true;
  let lastCheckAt = 0;

  const runCheck = async (force = false) => {
    if (!active || !navigator.onLine) return;
    const now = Date.now();
    if (!force && now - lastCheckAt < 10_000) return;
    lastCheckAt = now;

    const info = await checkWebPwaUpdateNow();
    if (active && info.hasUpdate) {
      onUpdateAvailable(info);
    }
  };

  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);

    const onControllerChange = () => {
      // Auto-reload only when replacing an existing controller with a genuinely newer SW.
      if (hadController && shouldReloadNow()) {
        window.location.reload();
      }
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        pendingSwUpdateFn = updateSW;
        onUpdateAvailable({
          hasUpdate: true,
          currentVersion: getCurrentWebVersion(),
          latestVersion: getCurrentWebVersion(),
          currentBuildId: getCurrentWebBuildId(),
          latestBuildId: 'new-sw',
          waitingSw: true,
          reason: 'sw',
        });
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        // Immediately ask browser to check for a newer SW script on startup.
        void registration.update().catch(() => {});
      },
    });
    pendingSwUpdateFn = updateSW;

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runCheck(false);
      }
    }, POLL_INTERVAL_MS);

    const onFocus = () => void runCheck(false);
    const onOnline = () => void runCheck(true);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runCheck(false);
      }
    };

    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);

    // Delayed first check after initial mount
    const startupTimer = window.setTimeout(() => void runCheck(true), 2000);

    return () => {
      active = false;
      initialized = false;
      window.clearInterval(interval);
      window.clearTimeout(startupTimer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }

  // Fallback for browsers without ServiceWorker support: poll version.json only
  const startupTimer = window.setTimeout(() => void runCheck(true), 2000);
  const interval = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void runCheck(false);
    }
  }, POLL_INTERVAL_MS);

  return () => {
    active = false;
    initialized = false;
    window.clearTimeout(startupTimer);
    window.clearInterval(interval);
  };
}
