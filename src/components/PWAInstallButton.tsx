import React, { useState } from 'react';
import { Download, Laptop, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  fullWidth?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ fullWidth = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/70 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-100 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
          fullWidth ? 'w-full justify-center min-h-[42px]' : ''
        }`}
        title="Bilgisayara veya Telefona Uygulama Olarak Kur"
      >
        <Download className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
        <span>Cihaza Kur</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Bilgisayar ve Telefon Kurulum Rehberi"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#171a21] border border-stone-200 dark:border-stone-800 shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-base text-stone-900 dark:text-stone-100">
                  Bilgisayar & Telefona Kurulum
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  RenkNot, masaüstü ve mobil uygulama (PWA) olarak kurulabilir.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 space-y-2 text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                <p className="font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-amber-500" />
                  <span>iPhone / iPad (Safari)</span>
                </p>
                <p>1. Safari alt menüsünden <strong>Paylaş</strong> simgesine dokunun.</p>
                <p>2. Aşağı kaydırıp <strong>Ana Ekrana Ekle</strong> seçeneğini seçin.</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 space-y-1.5 text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                  <p className="font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                    <Laptop className="w-4 h-4 text-sky-500" />
                    <span>Bilgisayar (Windows / macOS / Linux)</span>
                  </p>
                  <p>
                    Uygulamayı yayınladıktan sonra Chrome veya Edge ile açın. Adres çubuğunun sağındaki{' '}
                    <strong>Uygulamayı Yükle</strong> simgesine veya <strong>Menü → Uygulamayı Yükle</strong>{' '}
                    seçeneğine tıklayarak masaüstüne gerçek pencere uygulaması olarak kurabilirsiniz.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 space-y-1.5 text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                  <p className="font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-emerald-500" />
                    <span>Telefon (Android)</span>
                  </p>
                  <p>
                    Chrome menüsünden <strong>Uygulamayı Yükle / Ana Ekrana Ekle</strong> seçin veya
                    yayınladığınız bağlantıyı <strong>PWABuilder</strong> ile tek tıkla APK’ya dönüştürün.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[40px] rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-semibold"
            >
              Anladım
            </button>
          </div>
        </div>
      )}
    </>
  );
};
