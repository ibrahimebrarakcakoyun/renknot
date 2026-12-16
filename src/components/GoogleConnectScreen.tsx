import React from 'react';
import { BellRing, Cloud, Moon, Palette, Sun } from 'lucide-react';

interface GoogleConnectScreenProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
  lastEmail?: string | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const GoogleConnectScreen: React.FC<GoogleConnectScreenProps> = ({
  onSignIn,
  isSigningIn,
  notice,
  lastEmail,
  theme,
  onToggleTheme,
}) => {
  return (
    <div className="min-h-screen flex flex-col justify-between bg-stone-50 dark:bg-[#0f1115] text-stone-900 dark:text-stone-100 transition-colors">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <span className="w-7 h-7 rounded-lg bg-amber-400 dark:bg-amber-500 flex items-center justify-center text-amber-950 font-display font-bold text-sm shadow-xs">
            R
          </span>
          <span className="font-display font-bold text-lg tracking-tight">RenkNot</span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Açık temaya geç' : 'Karanlık temaya geç'}
          className="min-h-[40px] px-3.5 py-2 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#171a21] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center gap-2 text-xs font-medium whitespace-nowrap shrink-0"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-stone-600" />}
          <span>{theme === 'dark' ? 'Açık Tema' : 'Karanlık Tema'}</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left editorial intro */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400 tracking-wide">
                Akıllı Renkli Not & Hatırlatıcı Defteri
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-stone-900 dark:text-stone-50 [text-wrap:balance]">
                Yedekleme için Google e-posta adresinizi seçerek başlayın
              </h1>
              <p className="text-base text-stone-600 dark:text-stone-400 leading-relaxed max-w-xl">
                RenkNot, tüm renkli notlarınızı, kontrol listelerinizi ve kalıcı hatırlatıcılarınızı
                seçtiğiniz Google hesabının <strong>Google Drive</strong> alanına yedekleyebilmeniz ve{' '}
                <strong>Google Takvim</strong> etkinliklerinizle eşitleyebilmeniz için oturum açmanızı ister.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-amber-50/90 dark:bg-[#241f12] border border-amber-200/80 dark:border-amber-500/25">
                <Palette className="w-5 h-5 text-amber-600 dark:text-amber-400 mb-2.5" />
                <h2 className="font-display font-semibold text-sm text-stone-900 dark:text-stone-100">
                  İç Renklerle Ayırma
                </h2>
                <p className="text-xs text-stone-600 dark:text-stone-400 mt-1 leading-relaxed">
                  9 farklı canlı renk ile notları gruplayın ve filtreleyin.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-sky-50/90 dark:bg-[#121e2d] border border-sky-200/80 dark:border-sky-500/25">
                <BellRing className="w-5 h-5 text-sky-600 dark:text-sky-400 mb-2.5" />
                <h2 className="font-display font-semibold text-sm text-stone-900 dark:text-stone-100">
                  Kalıcı Hatırlatıcı
                </h2>
                <p className="text-xs text-stone-600 dark:text-stone-400 mt-1 leading-relaxed">
                  Belirlediğiniz saat ve günlerde siz iptal edene kadar uyarır.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50/90 dark:bg-[#11241a] border border-emerald-200/80 dark:border-emerald-500/25">
                <Cloud className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mb-2.5" />
                <h2 className="font-display font-semibold text-sm text-stone-900 dark:text-stone-100">
                  Google Drive Yedek
                </h2>
                <p className="text-xs text-stone-600 dark:text-stone-400 mt-1 leading-relaxed">
                  Notlarınızı seçtiğiniz Google hesabına tek tıkla yedekleyin.
                </p>
              </div>
            </div>
          </div>

          {/* Right sign-in card */}
          <div className="lg:col-span-5 flex">
            <div className="w-full rounded-2xl bg-white dark:bg-[#171a21] border border-stone-200 dark:border-stone-800 p-7 flex flex-col justify-between shadow-sm">
              <div className="space-y-4">
                <div className="h-2.5 -mx-7 -mt-7 mb-5 rounded-t-2xl bg-gradient-to-r from-amber-400 via-emerald-400 to-sky-400" />
                <h2 className="font-display text-xl font-bold text-stone-900 dark:text-stone-50">
                  Google Hesabı Seçin
                </h2>
                <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                  Yedekleme ve geri yükleme işlemleri için yalnızca bu uygulamanın oluşturduğu yedek
                  dosyalarına erişen güvenli <strong>Google Drive</strong> bağlantısı kullanılır.
                </p>

                {lastEmail && (
                  <div className="p-3 rounded-xl bg-stone-100 dark:bg-stone-800/70 border border-stone-200 dark:border-stone-700 text-xs text-stone-700 dark:text-stone-300">
                    Son seçilen hesap: <strong className="font-medium">{lastEmail}</strong>
                    <br />
                    <span className="text-stone-500 dark:text-stone-400">
                      Aşağıdaki düğmeyle bu hesabı onaylayabilir veya farklı bir e-posta seçebilirsiniz.
                    </span>
                  </div>
                )}

                {notice && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200"
                  >
                    {notice}
                  </div>
                )}
              </div>

              <div className="pt-6 space-y-3">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="gsi-material-button w-full!"
                >
                  <div className="gsi-material-button-state"></div>
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        ></path>
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        ></path>
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        ></path>
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        ></path>
                        <path fill="none" d="M0 0h48v48H0z"></path>
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      {isSigningIn ? 'Google Hesabı Açılıyor...' : 'Sign in with Google'}
                    </span>
                    <span style={{ display: 'none' }}>Sign in with Google</span>
                  </div>
                </button>

                <p className="text-[11px] text-center text-stone-500 dark:text-stone-400">
                  Açılan pencerede yedekleme için kullanmak istediğiniz e-posta adresini seçebilirsiniz.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-4 text-xs text-stone-500 dark:text-stone-500 flex items-center justify-between">
        <span>RenkNot · Renkli Notlar ve Kalıcı Hatırlatıcılar</span>
        <span>Google Drive Yedekleme Destekli</span>
      </footer>
    </div>
  );
};
