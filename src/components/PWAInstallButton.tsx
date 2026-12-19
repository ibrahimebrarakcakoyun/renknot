import React from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  fullWidth?: boolean;
  onOpenDownloads?: () => void;
  label?: string;
}

/**
 * Routes installation/download intent straight to Ayarlar → Güncelleme
 * where Web/PWA install and APK/EXE setup files live together.
 */
export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  fullWidth = false,
  onOpenDownloads,
  label = 'Kurulum ve İndirmeler',
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const handleClick = async () => {
    if (onOpenDownloads) {
      onOpenDownloads();
      return;
    }
    if (isInstallable) {
      await install();
    }
  };

  if (!onOpenDownloads && (isInstalled || !isInstallable)) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/70 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-100 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
        fullWidth ? 'w-full justify-center min-h-[42px]' : ''
      }`}
      title="Kurulum dosyaları ve uygulama indirme ekranını aç"
    >
      <Download className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
      <span>{label}</span>
    </button>
  );
};
