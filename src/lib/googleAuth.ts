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

export interface GoogleAccountUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
}

interface DesktopBridge {
  isDesktop?: boolean;
  platform?: string;
  signInWithGoogle?: (scopes: string[]) => Promise<{ accessToken?: string }>;
}

interface AndroidAuthBridge {
  startGoogleSignIn?: (
    authUrl: string,
    redirectPrefix: string,
    expectedState: string
  ) => void;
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
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleIdentityGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        ux_mode?: 'popup' | 'redirect';
        prompt?: string;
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

async function signInViaDesktopApp(): Promise<{
  user: GoogleAccountUser;
  accessToken: string;
}> {
  const desktop = getDesktopBridge();
  if (!desktop?.signInWithGoogle) {
    throw new Error('Masaüstü Google oturum köprüsü bulunamadı.');
  }

  const result = await desktop.signInWithGoogle([
    'openid',
    'email',
    'profile',
    ...SCOPES,
  ]);
  const token = result?.accessToken;
  if (!token) {
    throw new Error('Google erişim anahtarı alınamadı.');
  }

  cachedAccessToken = token;
  const userInfo = await fetchGoogleUserInfo(token);
  cachedOAuthUser = userInfo;
  return { user: userInfo, accessToken: token };
}

function signInViaAndroidApp(): Promise<{
  user: GoogleAccountUser;
  accessToken: string;
}> {
  const androidBridge = getAndroidAuthBridge();
  const cfg = firebaseConfig as { oAuthClientId?: string; authDomain?: string };

  if (!androidBridge?.startGoogleSignIn || !cfg.oAuthClientId || !cfg.authDomain) {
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
    prompt: 'select_account',
    include_granted_scopes: 'true',
    state,
  });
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
          error?: string;
        };
        if (parsed.error || !parsed.accessToken) {
          reject(new Error(parsed.error || 'Google oturumu tamamlanamadı.'));
          return;
        }
        const token = parsed.accessToken;
        cachedAccessToken = token;
        const userInfo = await fetchGoogleUserInfo(token);
        cachedOAuthUser = userInfo;
        resolve({ user: userInfo, accessToken: token });
      } catch {
        reject(new Error('Google oturum yanıtı okunamadı.'));
      }
    };

    try {
      androidBridge.startGoogleSignIn!(authUrl, redirectUri, state);
    } catch {
      delete win.__renknotAndroidAuthCallback;
      reject(new Error('Android Google giriş penceresi başlatılamadı.'));
    }
  });
}

function signInViaGoogleIdentityPopup(): Promise<{
  user: GoogleAccountUser;
  accessToken: string;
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
      prompt: 'select_account',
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
        cachedAccessToken = token;
        const userInfo = await fetchGoogleUserInfo(token);
        cachedOAuthUser = userInfo;
        resolve({ user: userInfo, accessToken: token });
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

    client.requestAccessToken({ prompt: 'select_account' });
  });
}

let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedOAuthUser: GoogleAccountUser | null = null;

export const initAuth = (
  onAuthSuccess?: (user: GoogleAccountUser, token: string) => void,
  onAuthFailure?: (lastUser: GoogleAccountUser | null) => void
) => {
  void preloadGoogleIdentityScript();

  return onAuthStateChanged(auth, async (user) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn && !cachedOAuthUser) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure(user);
      }
    } else if (cachedOAuthUser && cachedAccessToken) {
      if (onAuthSuccess) onAuthSuccess(cachedOAuthUser, cachedAccessToken);
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure(null);
    }
  });
};

export const googleSignIn = async (): Promise<{
  user: GoogleAccountUser;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;

    // 1. Electron Desktop App: native child BrowserWindow using Firebase authorized redirect_uri
    if (getDesktopBridge()?.signInWithGoogle) {
      return await signInViaDesktopApp();
    }

    // 2. Android APK: native in-app WebView dialog using Firebase authorized redirect_uri
    if (getAndroidAuthBridge()?.startGoogleSignIn) {
      return await signInViaAndroidApp();
    }

    // 3. Web Browser (AI Studio preview / production): Firebase popup directly
    const provider = createGoogleProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('Google erişim anahtarı alınamadı.');
      }
      cachedAccessToken = credential.accessToken;
      cachedOAuthUser = null;
      return { user: result.user, accessToken: cachedAccessToken };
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
        return await signInViaGoogleIdentityPopup();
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
  cachedOAuthUser = null;
  return googleSignIn();
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
  cachedOAuthUser = null;
};

export const logout = async () => {
  const tokenToRevoke = cachedAccessToken;
  cachedAccessToken = null;
  cachedOAuthUser = null;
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
