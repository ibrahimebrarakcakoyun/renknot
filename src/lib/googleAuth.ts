import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/calendar.events',
];

const SESSION_STORAGE_KEY = 'renknot_google_session_v1';
const TOKEN_SAFETY_BUFFER_MS = 90_000;

export interface GoogleAccountUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
}

interface StoredGoogleSession {
  user: GoogleAccountUser;
  accessToken: string | null;
  expiresAt: number;
}

interface DesktopBridge {
  isDesktop?: boolean;
  platform?: string;
  signInWithGoogle?: (
    scopes: string[],
    options?: { silent?: boolean; loginHint?: string }
  ) => Promise<{ accessToken?: string; expiresIn?: number }>;
  openExternal?: (url: string) => Promise<boolean>;
}

interface AndroidAuthBridge {
  startGoogleSignIn?: (
    authUrl: string,
    redirectPrefix: string,
    expectedState: string
  ) => void;
  trySilentGoogleSignIn?: (
    authUrl: string,
    redirectPrefix: string,
    expectedState: string
  ) => void;
}

interface AndroidSystemBridge {
  setTheme?: (isDark: boolean) => void;
  openExternalUrl?: (url: string) => void;
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

export function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

function getDesktopBridge(): DesktopBridge | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { renknotDesktop?: DesktopBridge }).renknotDesktop ?? null;
}

function getAndroidAuthBridge(): AndroidAuthBridge | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { RenkNotAndroidAuth?: AndroidAuthBridge }).RenkNotAndroidAuth ?? null;
}

function getAndroidSystemBridge(): AndroidSystemBridge | null {
  if (typeof window === 'undefined') return null;
  return (
    (window as unknown as { RenkNotAndroidSystem?: AndroidSystemBridge }).RenkNotAndroidSystem ??
    null
  );
}

export function openExternalUrl(url: string) {
  if (!url) return;
  const androidSys = getAndroidSystemBridge();
  if (androidSys?.openExternalUrl) {
    try {
      androidSys.openExternalUrl(url);
      return;
    } catch {
      // fallback below
    }
  }
  const desktop = getDesktopBridge();
  if (desktop?.openExternal) {
    void desktop.openExternal(url).catch(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
    });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

function readStoredSession(): StoredGoogleSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredGoogleSession;
    if (!parsed || !parsed.user || typeof parsed.user.uid !== 'string') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredSession(
  user: GoogleAccountUser,
  accessToken: string | null,
  expiresInSec = 3600
) {
  if (typeof window === 'undefined') return;
  try {
    const safeUser: GoogleAccountUser = {
      uid: user.uid,
      email: user.email ?? null,
      displayName: user.displayName ?? null,
      photoURL: user.photoURL ?? null,
    };
    const payload: StoredGoogleSession = {
      user: safeUser,
      accessToken,
      expiresAt: accessToken ? Date.now() + expiresInSec * 1000 : 0,
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

function clearStoredSession() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

const createGoogleProvider = () => {
  const provider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({
    prompt: 'select_account',
  });
  return provider;
};

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string; login_hint?: string }) => void;
}

interface GoogleIdentityGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        ux_mode?: 'popup' | 'redirect';
        prompt?: string;
        login_hint?: string;
        callback: (response: GisTokenResponse) => void;
        error_callback?: (error: { type?: string; message?: string }) => void;
      }) => GisTokenClient;
      revoke?: (token: string, done?: () => void) => void;
    };
  };
}

let gsiScriptPromise: Promise<boolean> | null = null;

function preloadGoogleIdentityScript(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false);
  }
  // Skip GIS preload inside Electron / Android / localhost since native in-app OAuth handlers are used there
  if (
    getDesktopBridge()?.signInWithGoogle ||
    getAndroidAuthBridge()?.startGoogleSignIn ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
  ) {
    return Promise.resolve(false);
  }

  const win = window as unknown as { google?: GoogleIdentityGlobal };
  if (win.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve(true);
  }
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(true), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

async function fetchGoogleUserInfo(accessToken: string): Promise<GoogleAccountUser> {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        sub?: string;
        email?: string;
        name?: string;
        picture?: string;
      };
      return {
        uid: data.sub || `google_${Date.now()}`,
        email: data.email || null,
        displayName: data.name || data.email || 'Google Hesabı',
        photoURL: data.picture || null,
      };
    }
  } catch {
    // fallback below
  }
  return {
    uid: `google_${Date.now()}`,
    email: null,
    displayName: 'Google Hesabı',
  };
}

function generateRandomState(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

async function signInViaDesktopApp(options?: {
  silent?: boolean;
  loginHint?: string;
}): Promise<{
  user: GoogleAccountUser;
  accessToken: string;
  expiresIn: number;
}> {
  const desktop = getDesktopBridge();
  if (!desktop?.signInWithGoogle) {
    throw new Error('Masaüstü Google oturum köprüsü bulunamadı.');
  }

  const result = await desktop.signInWithGoogle(
    ['openid', 'email', 'profile', ...SCOPES],
    options
  );
  const token = result?.accessToken;
  if (!token) {
    throw new Error('Google erişim anahtarı alınamadı.');
  }
  const expiresIn =
    typeof result?.expiresIn === 'number' && result.expiresIn > 0 ? result.expiresIn : 3600;

  cachedAccessToken = token;
  cachedExpiresAt = Date.now() + expiresIn * 1000;
  const userInfo = await fetchGoogleUserInfo(token);
  cachedOAuthUser = userInfo;
  writeStoredSession(userInfo, token, expiresIn);
  return { user: userInfo, accessToken: token, expiresIn };
}

function signInViaAndroidApp(options?: {
  silent?: boolean;
  loginHint?: string;
}): Promise<{
  user: GoogleAccountUser;
  accessToken: string;
  expiresIn: number;
}> {
  const androidBridge = getAndroidAuthBridge();
  const cfg = firebaseConfig as { oAuthClientId?: string; authDomain?: string };

  const silent = options?.silent === true;
  if (
    !cfg.oAuthClientId ||
    !cfg.authDomain ||
    (silent ? !androidBridge?.trySilentGoogleSignIn : !androidBridge?.startGoogleSignIn)
  ) {
    return Promise.reject(
      new Error('Android uygulama içi Google oturum köprüsü hazır değil.')
    );
  }

  const redirectUri = `https://${cfg.authDomain}/__/auth/handler`;
  const state = generateRandomState();
  const params = new URLSearchParams({
    client_id: cfg.oAuthClientId,
    redirect_uri: redirectUri,
    response_type: 'token',
    scope: ['openid', 'email', 'profile', ...SCOPES].join(' '),
    prompt: silent ? 'none' : 'select_account',
    include_granted_scopes: 'true',
    state,
  });
  if (options?.loginHint) {
    params.set('login_hint', options.loginHint);
  }
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

  return new Promise((resolve, reject) => {
    const win = window as unknown as {
      __renknotAndroidAuthCallback?: (rawJson: string) => void;
    };

    win.__renknotAndroidAuthCallback = async (rawJson: string) => {
      delete win.__renknotAndroidAuthCallback;
      try {
        const parsed = JSON.parse(rawJson) as {
          accessToken?: string;
          expiresIn?: number;
          error?: string;
        };
        if (parsed.error || !parsed.accessToken) {
          reject(new Error(parsed.error || 'Google oturumu tamamlanamadı.'));
          return;
        }
        const token = parsed.accessToken;
        const expiresIn =
          typeof parsed.expiresIn === 'number' && parsed.expiresIn > 0
            ? parsed.expiresIn
            : 3600;
        cachedAccessToken = token;
        cachedExpiresAt = Date.now() + expiresIn * 1000;
        const userInfo = await fetchGoogleUserInfo(token);
        cachedOAuthUser = userInfo;
        writeStoredSession(userInfo, token, expiresIn);
        resolve({ user: userInfo, accessToken: token, expiresIn });
      } catch {
        reject(new Error('Google oturum yanıtı okunamadı.'));
      }
    };

    try {
      if (silent) {
        androidBridge!.trySilentGoogleSignIn!(authUrl, redirectUri, state);
      } else {
        androidBridge!.startGoogleSignIn!(authUrl, redirectUri, state);
      }
    } catch {
      delete win.__renknotAndroidAuthCallback;
      reject(new Error('Android Google giriş penceresi başlatılamadı.'));
    }
  });
}

function signInViaGoogleIdentityPopup(options?: {
  silent?: boolean;
  loginHint?: string;
}): Promise<{
  user: GoogleAccountUser;
  accessToken: string;
  expiresIn: number;
}> {
  const clientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
  const win = window as unknown as { google?: GoogleIdentityGlobal };
  const initTokenClient = win.google?.accounts?.oauth2?.initTokenClient;

  if (!clientId || !initTokenClient) {
    return Promise.reject(
      new Error(
        'Google hesap seçme penceresi şu anda başlatılamıyor. Lütfen açılır pencerelere izin verin.'
      )
    );
  }

  const silent = options?.silent === true;

  return new Promise((resolve, reject) => {
    const client = initTokenClient({
      client_id: clientId,
      scope: [
        'openid',
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile',
        ...SCOPES,
      ].join(' '),
      ux_mode: 'popup',
      prompt: silent ? '' : 'select_account',
      login_hint: options?.loginHint,
      callback: async (response) => {
        if (response.error || !response.access_token) {
          reject(
            new Error(
              response.error_description ||
                response.error ||
                'Google oturumu tamamlanamadı.'
            )
          );
          return;
        }
        const token = response.access_token;
        const parsedExp = Number(response.expires_in);
        const expiresIn = Number.isFinite(parsedExp) && parsedExp > 0 ? parsedExp : 3600;
        cachedAccessToken = token;
        cachedExpiresAt = Date.now() + expiresIn * 1000;
        const userInfo = await fetchGoogleUserInfo(token);
        cachedOAuthUser = userInfo;
        writeStoredSession(userInfo, token, expiresIn);
        resolve({ user: userInfo, accessToken: token, expiresIn });
      },
      error_callback: (err) => {
        if (err?.type === 'popup_closed') {
          reject(new Error('Google hesap seçme penceresi kapatıldı.'));
        } else if (err?.type === 'popup_failed_to_open') {
          reject(
            new Error(
              'Açılır pencere engellendi. Lütfen tarayıcı ayarlarından açılır pencerelere izin verip tekrar deneyin.'
            )
          );
        } else {
          reject(new Error(err?.message || 'Google hesap penceresi açılamadı.'));
        }
      },
    });

    client.requestAccessToken({
      prompt: silent ? '' : 'select_account',
      ...(options?.loginHint ? { login_hint: options.loginHint } : {}),
    });
  });
}

let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedOAuthUser: GoogleAccountUser | null = null;
let cachedExpiresAt = 0;

export async function trySilentGoogleRefresh(
  loginHint?: string | null
): Promise<{ user: GoogleAccountUser; accessToken: string } | null> {
  if (isSigningIn) return null;
  const hint = (loginHint || cachedOAuthUser?.email || readStoredSession()?.user.email || '').trim();
  if (!hint) return null;

  try {
    if (getDesktopBridge()?.signInWithGoogle) {
      const res = await signInViaDesktopApp({ silent: true, loginHint: hint });
      return { user: res.user, accessToken: res.accessToken };
    }
    if (getAndroidAuthBridge()?.trySilentGoogleSignIn) {
      const res = await signInViaAndroidApp({ silent: true, loginHint: hint });
      return { user: res.user, accessToken: res.accessToken };
    }
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    const isLocalhostOrigin = host === 'localhost' || host === '127.0.0.1';
    if (!isLocalhostOrigin) {
      const ready = await preloadGoogleIdentityScript();
      if (ready) {
        const res = await signInViaGoogleIdentityPopup({ silent: true, loginHint: hint });
        return { user: res.user, accessToken: res.accessToken };
      }
    }
  } catch {
    // Silent refresh requires user interaction or device is offline; ignore gracefully
  }
  return null;
}

export const initAuth = (
  onAuthSuccess?: (user: GoogleAccountUser, token: string) => void,
  onAuthFailure?: (lastUser: GoogleAccountUser | null) => void
) => {
  void preloadGoogleIdentityScript();

  let cancelled = false;
  const stored = readStoredSession();

  if (stored?.user) {
    cachedOAuthUser = stored.user;
    if (stored.accessToken && stored.expiresAt > Date.now() + TOKEN_SAFETY_BUFFER_MS) {
      cachedAccessToken = stored.accessToken;
      cachedExpiresAt = stored.expiresAt;
      if (onAuthSuccess) {
        onAuthSuccess(stored.user, stored.accessToken);
      }
    } else if (stored.user.email) {
      // Stored token expired — try renewing silently using stored session cookies
      void (async () => {
        const refreshed = await trySilentGoogleRefresh(stored.user.email);
        if (cancelled) return;
        if (refreshed) {
          if (onAuthSuccess) {
            onAuthSuccess(refreshed.user, refreshed.accessToken);
          }
        } else {
          cachedAccessToken = null;
          cachedExpiresAt = 0;
          if (onAuthFailure) {
            onAuthFailure(stored.user);
          }
        }
      })();
    }
  }

  const unsubscribe = onAuthStateChanged(auth, async (user) => {
    if (cancelled) return;
    if (user) {
      if (cachedAccessToken && cachedExpiresAt > Date.now() + TOKEN_SAFETY_BUFFER_MS) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn && !cachedOAuthUser) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure(user);
      }
    } else if (
      cachedOAuthUser &&
      cachedAccessToken &&
      cachedExpiresAt > Date.now() + TOKEN_SAFETY_BUFFER_MS
    ) {
      if (onAuthSuccess) onAuthSuccess(cachedOAuthUser, cachedAccessToken);
    } else if (!cachedOAuthUser) {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure(null);
    }
  });

  return () => {
    cancelled = true;
    unsubscribe();
  };
};

export const googleSignIn = async (): Promise<{
  user: GoogleAccountUser;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;

    // 1. Electron Desktop App: native child BrowserWindow using Firebase authorized redirect_uri
    if (getDesktopBridge()?.signInWithGoogle) {
      const res = await signInViaDesktopApp();
      return { user: res.user, accessToken: res.accessToken };
    }

    // 2. Android APK: native in-app WebView dialog using Firebase authorized redirect_uri
    if (getAndroidAuthBridge()?.startGoogleSignIn) {
      const res = await signInViaAndroidApp();
      return { user: res.user, accessToken: res.accessToken };
    }

    // 3. Web Browser (AI Studio preview / production): Firebase popup directly
    const provider = createGoogleProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('Google erişim anahtarı alınamadı.');
      }
      const token = credential.accessToken;
      const simpleUser: GoogleAccountUser = {
        uid: result.user.uid,
        email: result.user.email,
        displayName: result.user.displayName,
        photoURL: result.user.photoURL,
      };
      cachedAccessToken = token;
      cachedExpiresAt = Date.now() + 3600 * 1000;
      cachedOAuthUser = simpleUser;
      writeStoredSession(simpleUser, token, 3600);
      return { user: simpleUser, accessToken: token };
    } catch (err) {
      const code =
        typeof err === 'object' && err && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        throw new Error('Google hesap seçimi iptal edildi.');
      }

      if (code === 'auth/popup-blocked') {
        throw new Error(
          'Açılır pencere tarayıcı tarafından engellendi. Lütfen açılır pencerelere izin verip tekrar deneyin.'
        );
      }

      // Only attempt GIS popup fallback on non-localhost web origins where origin is allowlisted
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      const isLocalhostOrigin = host === 'localhost' || host === '127.0.0.1';
      const win = window as unknown as { google?: GoogleIdentityGlobal };
      if (!isLocalhostOrigin && win.google?.accounts?.oauth2?.initTokenClient) {
        const res = await signInViaGoogleIdentityPopup();
        return { user: res.user, accessToken: res.accessToken };
      }

      if (code === 'auth/unauthorized-domain' && isLocalhostOrigin) {
        throw new Error(
          'Yerel tarayıcı adresinde Google OAuth alan adı yetkisi bulunmuyor. Masaüstü (.exe), Android APK veya yayınlanan web adresi üzerinden bağlanabilirsiniz.'
        );
      }

      throw err;
    }
  } finally {
    isSigningIn = false;
  }
};

export const switchGoogleAccount = async (): Promise<{
  user: GoogleAccountUser;
  accessToken: string;
}> => {
  cachedAccessToken = null;
  cachedExpiresAt = 0;
  cachedOAuthUser = null;
  clearStoredSession();
  return googleSignIn();
};

export const getAccessToken = async (): Promise<string | null> => {
  if (cachedAccessToken && cachedExpiresAt > Date.now() + TOKEN_SAFETY_BUFFER_MS) {
    return cachedAccessToken;
  }
  const refreshed = await trySilentGoogleRefresh();
  return refreshed ? refreshed.accessToken : cachedAccessToken;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
  cachedExpiresAt = 0;
  if (cachedOAuthUser) {
    writeStoredSession(cachedOAuthUser, null, 0);
  }
};

export const logout = async () => {
  const tokenToRevoke = cachedAccessToken;
  cachedAccessToken = null;
  cachedExpiresAt = 0;
  cachedOAuthUser = null;
  clearStoredSession();
  if (tokenToRevoke) {
    const win = window as unknown as { google?: GoogleIdentityGlobal };
    try {
      win.google?.accounts?.oauth2?.revoke?.(tokenToRevoke);
    } catch {
      // ignore revoke errors
    }
  }
  await auth.signOut();
};
