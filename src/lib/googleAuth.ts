import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/calendar.events',
];

export const WEB_APP_URL =
  'https://ais-pre-xzngxrmr4q2hsosnapl2kr-785858124286.europe-west2.run.app';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

export function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

function isMobileWebBrowser(): boolean {
  if (typeof navigator === 'undefined' || isCapacitorNative()) return false;
  return /Android|iPhone|iPad|iPod|Opera Mini|OPR\//i.test(navigator.userAgent);
}

const createGoogleProvider = () => {
  const provider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    provider.addScope(scope);
  }
  // Always prompt the user to select their Google email account for backup
  provider.setCustomParameters({
    prompt: 'select_account',
  });
  return provider;
};

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (lastUser: User | null) => void,
  onAuthError?: (message: string) => void
) => {
  // Handle redirect-based Google sign-in result (used on mobile browsers)
  if (!isCapacitorNative()) {
    void getRedirectResult(auth)
      .then((result) => {
        if (result) {
          const credential = GoogleAuthProvider.credentialFromResult(result);
          if (credential?.accessToken) {
            cachedAccessToken = credential.accessToken;
            if (onAuthSuccess) onAuthSuccess(result.user, cachedAccessToken);
          }
        }
      })
      .catch((err) => {
        const msg =
          err instanceof Error
            ? err.message
            : 'Google yönlendirme oturumu tamamlanamadı.';
        if (onAuthError) onAuthError(msg);
      });
  }

  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure(user);
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure(null);
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string }> => {
  if (isCapacitorNative()) {
    throw new Error(
      `Android APK içinden tarayıcı açılır penceresiyle Google oturumu açılamıyor. Tüm notlarınızı, sesli notlarınızı ve hatırlatıcılarınızı Google hesabı bağlamadan bu uygulamada kullanabilir, JSON yedeği alabilirsiniz. Google Drive ve Takvim eşitlemesi için tarayıcıdan (${WEB_APP_URL}) giriş yapabilirsiniz.`
    );
  }

  try {
    isSigningIn = true;
    const provider = createGoogleProvider();

    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('Google erişim anahtarı alınamadı.');
      }
      cachedAccessToken = credential.accessToken;
      return { user: result.user, accessToken: cachedAccessToken };
    } catch (err) {
      const code =
        typeof err === 'object' && err && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const shouldTryRedirect =
        isMobileWebBrowser() &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          code === 'auth/cancelled-popup-request');

      if (shouldTryRedirect) {
        await signInWithRedirect(auth, provider);
        // Browser will navigate away; return a pending promise to avoid error flicker
        return await new Promise(() => {});
      }
      throw err;
    }
  } finally {
    isSigningIn = false;
  }
};

export const switchGoogleAccount = async (): Promise<{ user: User; accessToken: string }> => {
  cachedAccessToken = null;
  await auth.signOut();
  return googleSignIn();
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const logout = async () => {
  cachedAccessToken = null;
  await auth.signOut();
};
