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

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

export function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

const createGoogleProvider = () => {
  const provider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    provider.addScope(scope);
  }
  // Always prompt Google's own account chooser screen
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
        uid: data.sub || `gis_${Date.now()}`,
        email: data.email || null,
        displayName: data.name || data.email || 'Google Hesabı',
        photoURL: data.picture || null,
      };
    }
  } catch {
    // fallback below
  }
  return {
    uid: `gis_${Date.now()}`,
    email: null,
    displayName: 'Google Hesabı',
  };
}

function signInViaGoogleIdentityPopup(): Promise<{ user: GoogleAccountUser; accessToken: string }> {
  const clientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
  const win = window as unknown as { google?: GoogleIdentityGlobal };
  const initTokenClient = win.google?.accounts?.oauth2?.initTokenClient;

  if (!clientId || !initTokenClient) {
    return Promise.reject(
      new Error('Google hesap seçme penceresi şu anda başlatılamıyor. Lütfen açılır pencerelere izin verin.')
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
        cachedGisUser = userInfo;
        resolve({ user: userInfo, accessToken: token });
      },
      error_callback: (err) => {
        if (err?.type === 'popup_closed') {
          reject(new Error('Google giriş penceresi kapatıldı.'));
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
let cachedGisUser: GoogleAccountUser | null = null;

export const initAuth = (
  onAuthSuccess?: (user: GoogleAccountUser, token: string) => void,
  onAuthFailure?: (lastUser: GoogleAccountUser | null) => void
) => {
  // Preload GIS script silently in background so popup fallback is instant if needed
  void preloadGoogleIdentityScript();

  return onAuthStateChanged(auth, async (user) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn && !cachedGisUser) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure(user);
      }
    } else if (cachedGisUser && cachedAccessToken) {
      if (onAuthSuccess) onAuthSuccess(cachedGisUser, cachedAccessToken);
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
    const provider = createGoogleProvider();

    try {
      // Opens Google's own account chooser popup directly without navigating/redirecting away
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('Google erişim anahtarı alınamadı.');
      }
      cachedAccessToken = credential.accessToken;
      cachedGisUser = null;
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

      // If Firebase Auth popup cannot run on this origin/environment, try Google Identity Services popup directly (never redirect)
      const win = window as unknown as { google?: GoogleIdentityGlobal };
      if (win.google?.accounts?.oauth2?.initTokenClient) {
        return await signInViaGoogleIdentityPopup();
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
  // IMPORTANT: Do NOT await auth.signOut() before signInWithPopup, because awaiting
  // invalidates the browser click gesture and causes popup-blocked errors.
  // provider.setCustomParameters({ prompt: 'select_account' }) already shows Google's account picker.
  cachedAccessToken = null;
  cachedGisUser = null;
  return googleSignIn();
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
  cachedGisUser = null;
};

export const logout = async () => {
  const tokenToRevoke = cachedAccessToken;
  cachedAccessToken = null;
  cachedGisUser = null;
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
