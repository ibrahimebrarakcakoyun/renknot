import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpCircle,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  CloudUpload,
  Download,
  ExternalLink,
  FileJson,
  FileText,
  Globe,
  History,
  Layers,
  LogOut,
  Maximize2,
  Mic,
  Monitor,
  Moon,
  Pin,
  Power,
  RefreshCw,
  RotateCcw,
  Sliders,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  AppSettings,
  BackupPayload,
  DriveBackupFile,
  FontSizeOption,
  Note,
  NoteColorId,
  QuickSaveMode,
} from '../types/note';
import { getTranslations, LANGUAGE_OPTIONS, resolveLanguage } from '../lib/i18n';
import { NOTE_COLORS } from '../lib/colors';
import { PRESET_CATEGORIES } from '../lib/storage';
import { AlarmTone, playAlarmTone } from '../lib/sound';
import { formatFileSize } from '../lib/attachments';
import {
  GitHubReleaseAsset,
  UpdateCheckResult,
  UpdateProgressState,
} from '../lib/appUpdater';
import { WebUpdateInfo } from '../lib/pwaUpdater';
import releaseNotesText from '../../RELEASE_NOTES.md?raw';
import { GoogleAccountUser, openExternalUrl } from '../lib/googleAuth';
import {
  createDriveBackup,
  deleteDriveBackup,
  downloadDriveBackup,
  DriveAuthExpiredError,
  listDriveBackups,
  updateDriveBackup,
} from '../lib/driveBackup';
import { ConfirmDialog } from './ConfirmDialog';
import {
  GeneralFeaturesContent,
  mergeReleaseNotesWithHistory,
  ReleaseNotesContent,
  ReleaseNotesTab,
} from './ReleaseNotesModal';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  isDesktopApp,
  setDesktopAutoStart,
  setDesktopWidgetEnabled,
} from '../lib/desktopControls';

export type SettingsTab = 'general' | 'sync' | 'updates';

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsTab;
  settings: AppSettings;
  user: GoogleAccountUser | null;
  accessToken: string | null;
  notes: Note[];
  isSigningIn: boolean;
  isSyncing: boolean;
  syncError: string | null;
  authNotice: string | null;
  installedVersionInfo: {
    versionName: string;
    platform: 'android' | 'desktop' | 'web';
    isPortable: boolean;
  } | null;
  availableUpdate: UpdateCheckResult | null;
  checkingUpdate: boolean;
  updateError: string | null;
  updateProgress: UpdateProgressState;
  webUpdateInfo: WebUpdateInfo | null;
  webUpdateChecked: boolean;
  isApplyingWebUpdate: boolean;
  onChange: (patch: Partial<AppSettings>) => void;
  onSignIn: () => Promise<void>;
  onSwitchAccount: () => Promise<void>;
  onLogout: () => Promise<void>;
  onReAuthNeeded: () => void;
  onSyncNow: () => Promise<void>;
  onRestoreNotes: (restoredNotes: Note[], mode: 'replace' | 'merge') => void;
  onCheckUpdates: (repoOverride?: string) => Promise<void>;
  onApplyWebUpdate: () => Promise<void>;
  onStartUpdate: (asset: GitHubReleaseAsset) => Promise<void>;
  onOpenFullScreenReleaseNotes?: (markdown: string) => void;
  onClose: () => void;
}

type PendingAction =
  | { type: 'create' }
  | { type: 'update'; file: DriveBackupFile }
  | { type: 'restore'; file: DriveBackupFile; mode: 'replace' | 'merge' }
  | { type: 'delete'; file: DriveBackupFile }
  | null;

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  initialTab = 'general',
  settings,
  user,
  accessToken,
  notes,
  isSigningIn,
  isSyncing,
  syncError,
  authNotice,
  installedVersionInfo,
  availableUpdate,
  checkingUpdate,
  updateError,
  updateProgress,
  webUpdateInfo,
  webUpdateChecked,
  isApplyingWebUpdate,
  onChange,
  onSignIn,
  onSwitchAccount,
  onLogout,
  onReAuthNeeded,
  onSyncNow,
  onRestoreNotes,
  onCheckUpdates,
  onApplyWebUpdate,
  onStartUpdate,
  onOpenFullScreenReleaseNotes,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [backups, setBackups] = useState<DriveBackupFile[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [desktopBusy, setDesktopBusy] = useState(false);
  const [notesPanelTab, setNotesPanelTab] = useState<ReleaseNotesTab>('changelog');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pwaInstall = usePWAInstall();
  const isDesktop = isDesktopApp() || installedVersionInfo?.platform === 'desktop';
  const currentLang = resolveLanguage(settings.language);
  const t = getTranslations(currentLang);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setStatusMessage(null);
      setError(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onAndroidBack = (ev: Event) => {
      if (pendingAction && !busy) {
        ev.preventDefault();
        setPendingAction(null);
      }
    };
    window.addEventListener('renknot:android-back', onAndroidBack);
    return () => window.removeEventListener('renknot:android-back', onAndroidBack);
  }, [open, pendingAction, busy]);

  const fetchBackups = useCallback(async () => {
    if (!accessToken) {
      setBackups([]);
      return;
    }
    setLoadingBackups(true);
    setError(null);
    try {
      const files = await listDriveBackups(accessToken);
      setBackups(files);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        onReAuthNeeded();
        return;
      }
      setError(err instanceof Error ? err.message : 'Google Drive yedekleri alınamadı.');
    } finally {
      setLoadingBackups(false);
    }
  }, [accessToken, onReAuthNeeded]);

  useEffect(() => {
    if (open && activeTab === 'sync') {
      if (accessToken) {
        void fetchBackups();
      } else {
        setBackups([]);
      }
    }
  }, [open, activeTab, accessToken, fetchBackups]);

  if (!open) return null;

  const isConnected = Boolean(user && accessToken);

  const buildPayload = (): BackupPayload => ({
    version: 1,
    app: 'RenkNot',
    exportedAt: Date.now(),
    accountEmail: user?.email ?? null,
    notes,
    settings,
  });

  const makeBackupFileName = () => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `RenkNot_Yedek_${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(
      d.getHours()
    )}-${pad(d.getMinutes())}.json`;
  };

  const executePendingAction = async () => {
    if (!pendingAction || !accessToken) return;
    setBusy(true);
    setError(null);
    setStatusMessage(null);

    try {
      if (pendingAction.type === 'create') {
        const created = await createDriveBackup(
          accessToken,
          buildPayload(),
          makeBackupFileName()
        );
        setBackups((prev) => [created, ...prev]);
        setStatusMessage(`Yeni yedek Google Drive’a kaydedildi: ${created.name}`);
      } else if (pendingAction.type === 'update') {
        const updated = await updateDriveBackup(
          accessToken,
          pendingAction.file.id,
          buildPayload(),
          makeBackupFileName()
        );
        setBackups((prev) =>
          prev.map((f) => (f.id === updated.id ? updated : f))
        );
        setStatusMessage(`Yedek güncellendi: ${updated.name}`);
      } else if (pendingAction.type === 'restore') {
        const payload = await downloadDriveBackup(accessToken, pendingAction.file.id);
        onRestoreNotes(payload.notes, pendingAction.mode);
        setStatusMessage(
          `${payload.notes.length} not "${pendingAction.file.name}" yedeğinden ${
            pendingAction.mode === 'replace' ? 'geri yüklendi' : 'mevcut notlarla birleştirildi'
          }.`
        );
      } else if (pendingAction.type === 'delete') {
        await deleteDriveBackup(accessToken, pendingAction.file.id);
        setBackups((prev) => prev.filter((f) => f.id !== pendingAction.file.id));
        setStatusMessage(`"${pendingAction.file.name}" Google Drive’dan silindi.`);
      }
      setPendingAction(null);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        setPendingAction(null);
        onReAuthNeeded();
        return;
      }
      setError(err instanceof Error ? err.message : 'İşlem başarısız oldu.');
    } finally {
      setBusy(false);
    }
  };

  const handleLocalExport = () => {
    const blob = new Blob([JSON.stringify(buildPayload(), null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = makeBackupFileName();
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Yerel JSON yedek dosyası indirildi.');
  };

  const handleLocalImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!parsed || !Array.isArray(parsed.notes)) {
        throw new Error('Geçersiz yedek dosyası.');
      }
      onRestoreNotes(parsed.notes, 'merge');
      setStatusMessage(`${parsed.notes.length} not yerel dosyadan içe aktarıldı.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dosya okunamadı.');
    } finally {
      e.target.value = '';
    }
  };

  const getConfirmProps = () => {
    if (!pendingAction) {
      return {
        open: false,
        title: '',
        description: '',
        confirmLabel: '',
        variant: 'primary' as const,
      };
    }
    if (pendingAction.type === 'create') {
      return {
        open: true,
        title: 'Google Drive’a Yeni Yedek Kaydedilsin mi?',
        description: `Seçili hesabınıza (${user?.email ?? 'Google'}) ait Google Drive alanına toplam ${notes.length} not ve hatırlatıcı ayarınız yeni bir yedek dosyası olarak kaydedilecektir.`,
        confirmLabel: 'Drive’a Yedekle',
        variant: 'primary' as const,
      };
    }
    if (pendingAction.type === 'update') {
      return {
        open: true,
        title: 'Mevcut Drive Yedeği Güncellensin mi?',
        description: `"${pendingAction.file.name}" dosyasının içeriği güncel ${notes.length} notunuz ile değiştirilecektir. Bu işlem önceki yedek verisinin üzerine yazar.`,
        confirmLabel: 'Üzerine Yaz',
        variant: 'primary' as const,
      };
    }
    if (pendingAction.type === 'restore') {
      return {
        open: true,
        title:
          pendingAction.mode === 'replace'
            ? 'Tüm Notlar Yedekten Geri Yüklensin mi?'
            : 'Yedekteki Notlar Mevcutlarla Birleştirilsin mi?',
        description:
          pendingAction.mode === 'replace'
            ? `"${pendingAction.file.name}" yedeği indirilecek ve cihazdaki mevcut notlarınızın tamamı bu yedekle değiştirilecektir.`
            : `"${pendingAction.file.name}" yedeğindeki notlar indirilecek ve mevcut notlarınıza eklenecektir (aynı ID’ye sahip notlarda daha yeni olan korunur).`,
        confirmLabel: pendingAction.mode === 'replace' ? 'Değiştir ve Yükle' : 'Birleştir',
        variant: pendingAction.mode === 'replace' ? ('danger' as const) : ('primary' as const),
      };
    }
    return {
      open: true,
      title: 'Google Drive Yedeği Silinsin mi?',
      description: `"${pendingAction.file.name}" dosyası Google Drive hesabınızdan kalıcı olarak silinecektir.`,
      confirmLabel: 'Drive’dan Sil',
      variant: 'danger' as const,
    };
  };

  const confirmProps = getConfirmProps();

  const lastSyncFormatted = settings.lastGoogleSyncAt
    ? new Date(settings.lastGoogleSyncAt).toLocaleString('tr-TR', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="RenkNot Ayarları"
      >
        <div className="w-full max-w-2xl max-h-[92vh] rounded-2xl bg-white dark:bg-[#090909] border border-stone-200 dark:border-stone-800 shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-base text-stone-900 dark:text-stone-100">
                {t.settings}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {t.settingsTitle}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] rounded-xl text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center justify-center"
              aria-label={t.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Modal Navigation Tabs */}
          <div className="px-6 pt-3 pb-2 border-b border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-[#050505] flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('general')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'general'
                  ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 shadow-xs'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>{t.tabGeneral}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sync')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'sync'
                  ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 shadow-xs'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800'
              }`}
            >
              <Cloud
                className={`w-3.5 h-3.5 ${
                  activeTab !== 'sync' && isConnected
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : ''
                }`}
              />
              <span>{t.tabSync}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('updates')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'updates'
                  ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 shadow-xs'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800'
              }`}
            >
              <ArrowUpCircle
                className={`w-3.5 h-3.5 ${
                  activeTab !== 'updates' &&
                  (webUpdateInfo?.hasUpdate ||
                    (installedVersionInfo?.platform !== 'web' &&
                      Boolean(installedVersionInfo) &&
                      availableUpdate?.hasUpdate))
                    ? 'text-amber-500'
                    : ''
                }`}
              />
              <span>{t.tabUpdates}</span>
              {(webUpdateInfo?.hasUpdate ||
                (installedVersionInfo?.platform !== 'web' &&
                  Boolean(installedVersionInfo) &&
                  availableUpdate?.hasUpdate)) && (
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
              )}
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {activeTab === 'general' ? (
              <>
                {/* Language & Pitch-Black Theme */}
                <section className="space-y-4 pb-5 border-b border-stone-200 dark:border-white/10">
                  <div className="space-y-2">
                    <div>
                      <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                        <Globe className="w-4 h-4 text-amber-500" />
                        <span>{t.languageTitle}</span>
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        {t.languageDesc}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                      {LANGUAGE_OPTIONS.map((opt) => {
                        const active = currentLang === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => onChange({ language: opt.code as AppLanguage })}
                            className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                              active
                                ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-transparent'
                                : 'bg-stone-50 dark:bg-[#050505] border-stone-200 dark:border-white/15 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10'
                            }`}
                          >
                            <span aria-hidden="true">{opt.flag}</span>
                            <span className="truncate">{opt.nativeName}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-stone-50 dark:bg-[#050505] border border-stone-200 dark:border-white/15">
                    <div>
                      <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        {t.themeTitle}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        {t.pitchBlackNote}
                      </p>
                    </div>
                    <div className="flex items-center rounded-lg border border-stone-200 dark:border-white/15 overflow-hidden text-xs">
                      <button
                        type="button"
                        onClick={() => onChange({ theme: 'light' })}
                        className={`px-3 py-1.5 font-semibold flex items-center gap-1.5 transition-colors ${
                          settings.theme === 'light'
                            ? 'bg-stone-900 text-white'
                            : 'text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5" />
                        <span>{t.lightTheme}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChange({ theme: 'dark' })}
                        className={`px-3 py-1.5 font-semibold flex items-center gap-1.5 transition-colors ${
                          settings.theme === 'dark'
                            ? 'bg-black text-amber-300'
                            : 'text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        <Moon className="w-3.5 h-3.5" />
                        <span>{t.darkTheme}</span>
                      </button>
                    </div>
                  </div>
                </section>

                {/* Quick Voice Defaults */}
                <section className="space-y-4">
                  <div>
                    <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-100">
                      Hızlı Sesli Not ve Widget Davranışı
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      Konuştuktan sonra seçim yapmazsanız sayaç bittiğinde aşağıdaki varsayılanlarla kaydedilir.
                    </p>
                  </div>

                  {/* Default Save Mode */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block">
                      Varsayılan Kayıt Şekli
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(
                        [
                          {
                            id: 'voice' as QuickSaveMode,
                            label: 'Ses Notu',
                            desc: 'Sesi doğrudan saklar',
                            icon: Mic,
                          },
                          {
                            id: 'text' as QuickSaveMode,
                            label: 'Yazılı Not',
                            desc: 'Konuşmayı metne çevirir',
                            icon: FileText,
                          },
                          {
                            id: 'both' as QuickSaveMode,
                            label: 'Ses + Metin',
                            desc: 'İkisini birlikte saklar',
                            icon: Layers,
                          },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const active = settings.quickSaveMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onChange({ quickSaveMode: opt.id })}
                            className={`p-3 rounded-xl border text-left transition-colors ${
                              active
                                ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-stone-900 dark:border-amber-400'
                                : 'bg-stone-50 dark:bg-stone-900/60 text-stone-800 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <Icon className="w-4 h-4 shrink-0" />
                              <span className="font-display font-bold text-xs">{opt.label}</span>
                            </div>
                            <span className="block text-[11px] opacity-80 mt-1">{opt.desc}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Countdown Duration & Default Category */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-500" />
                        <span>Karar Sayacı Süresi</span>
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {[0, 3, 5, 8, 10].map((sec) => {
                          const active = settings.quickDecisionSeconds === sec;
                          return (
                            <button
                              key={sec}
                              type="button"
                              onClick={() => onChange({ quickDecisionSeconds: sec })}
                              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold font-mono tabular-nums transition-colors ${
                                active
                                  ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
                                  : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                              }`}
                            >
                              {sec === 0 ? 'Anında (0sn)' : `${sec} sn`}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="default-cat-input"
                        className="text-xs font-semibold text-stone-700 dark:text-stone-300 block"
                      >
                        Varsayılan Kategori
                      </label>
                      <input
                        id="default-cat-input"
                        type="text"
                        value={settings.quickDefaultCategory}
                        onChange={(e) => onChange({ quickDefaultCategory: e.target.value })}
                        placeholder="Örn: Hızlı Ses"
                        className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100"
                      />
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {PRESET_CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => onChange({ quickDefaultCategory: cat })}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                              settings.quickDefaultCategory === cat
                                ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
                                : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Default Color */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block">
                      Varsayılan Hızlı Not Rengi
                    </label>
                    <div className="flex items-center gap-2 flex-wrap">
                      {NOTE_COLORS.map((c) => {
                        const active = settings.quickDefaultColor === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => onChange({ quickDefaultColor: c.id as NoteColorId })}
                            title={c.name}
                            className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-transform ${
                              active
                                ? 'scale-110 border-stone-900 dark:border-white'
                                : 'border-black/15 dark:border-white/20'
                            }`}
                            style={{ backgroundColor: c.swatch }}
                          >
                            {active && <Check className="w-3.5 h-3.5 text-stone-950 stroke-[2.75]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* Morning & Evening Times + Alarm Sound */}
                <section className="pt-5 border-t border-stone-200 dark:border-stone-800 space-y-4">
                  <div>
                    <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-amber-500" />
                      <span>Sabah / Akşam Saatleri ve Hatırlatıcı</span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      Widget üzerinden "Sabah" veya "Akşam" seçtiğinizde kullanılacak saatleri belirleyin.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="morning-time-input"
                        className="text-xs font-semibold text-stone-700 dark:text-stone-300 block mb-1"
                      >
                        Sabah Saati
                      </label>
                      <input
                        id="morning-time-input"
                        type="time"
                        value={settings.morningTime}
                        onChange={(e) => onChange({ morningTime: e.target.value || '09:00' })}
                        className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-sm font-mono tabular-nums text-stone-900 dark:text-stone-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="evening-time-input"
                        className="text-xs font-semibold text-stone-700 dark:text-stone-300 block mb-1"
                      >
                        Akşam Saati
                      </label>
                      <input
                        id="evening-time-input"
                        type="time"
                        value={settings.eveningTime}
                        onChange={(e) => onChange({ eveningTime: e.target.value || '20:00' })}
                        className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-sm font-mono tabular-nums text-stone-900 dark:text-stone-100"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800">
                    <div>
                      <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        Hızlı Hatırlatıcılarda Kalıcı Alarm
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        Bildirim geldiğinde siz iptal edene kadar hatırlatmaya devam eder
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onChange({ quickPersistAlarm: !settings.quickPersistAlarm })}
                      className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        settings.quickPersistAlarm
                          ? 'bg-amber-400 text-stone-950'
                          : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200'
                      }`}
                    >
                      {settings.quickPersistAlarm ? 'Açık' : 'Kapalı'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-stone-500" />
                      <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                        Alarm Sesi:
                      </span>
                      <select
                        value={settings.alarmTone}
                        onChange={(e) => onChange({ alarmTone: e.target.value as AlarmTone })}
                        className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 text-xs font-medium text-stone-800 dark:text-stone-100"
                      >
                        <option value="chime">Yumuşak Çan</option>
                        <option value="bell">Klasik Zil</option>
                        <option value="pulse">Dikkat Çekici</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => playAlarmTone(settings.alarmTone)}
                      className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      Sesi Test Et
                    </button>
                  </div>
                </section>

                {/* Note & Display Preferences */}
                <section className="pt-5 border-t border-stone-200 dark:border-stone-800 space-y-3">
                  <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-100">
                    Görünüm ve Düzenleyici
                  </h3>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onChange({ linedPaper: !settings.linedPaper })}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                        settings.linedPaper
                          ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-transparent'
                          : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      Çizgili Kağıt: {settings.linedPaper ? 'Açık' : 'Kapalı'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onChange({ moveCheckedToBottom: !settings.moveCheckedToBottom })
                      }
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                        settings.moveCheckedToBottom
                          ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-transparent'
                          : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      Tamamlanan Maddeleri Alta Taşı
                    </button>

                    <div className="flex items-center rounded-lg border border-stone-200 dark:border-stone-700 overflow-hidden text-xs">
                      {(['sm', 'base', 'lg'] as FontSizeOption[]).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => onChange({ fontSize: sz })}
                          className={`px-2.5 py-1.5 font-semibold ${
                            settings.fontSize === sz
                              ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
                              : 'text-stone-600 dark:text-stone-300'
                          }`}
                        >
                          {sz === 'sm' ? 'Küçük' : sz === 'base' ? 'Orta' : 'Büyük'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Auto-title from first sentence */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800">
                    <div>
                      <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        İlk Cümleyi Otomatik Başlık Yap
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        Not başlığı boş bırakıldığında ilk cümleyi veya ilk liste maddesini başlık olarak kullanır
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          autoTitleFromContent: !(settings.autoTitleFromContent !== false),
                        })
                      }
                      className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        settings.autoTitleFromContent !== false
                          ? 'bg-amber-400 text-stone-950'
                          : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200'
                      }`}
                    >
                      {settings.autoTitleFromContent !== false ? 'Açık' : 'Kapalı'}
                    </button>
                  </div>
                </section>

                {/* Windows Desktop Widget & Autostart Controls */}
                {isDesktop && (
                  <section className="pt-5 border-t border-stone-200 dark:border-stone-800 space-y-3">
                    <div>
                      <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                        <Monitor className="w-4 h-4 text-amber-500" />
                        <span>Windows Masaüstü Widget ve Otomatik Başlama</span>
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        Masaüstünde her zaman üstte kalan küçük not penceresini ve bilgisayar açılışında otomatik başlamayı yönetin.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800">
                      <div className="flex items-start gap-2.5">
                        <Pin className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                            Her Zaman Üstte Widget
                          </p>
                          <p className="text-[11px] text-stone-500 dark:text-stone-400">
                            Tüm pencerelerin üzerinde kalır; siz kapatana veya buradan kapatana kadar açık durur
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={desktopBusy}
                        onClick={async () => {
                          const next = !settings.desktopWidgetEnabled;
                          setDesktopBusy(true);
                          try {
                            const updated = await setDesktopWidgetEnabled(next);
                            onChange({
                              desktopWidgetEnabled: updated ? updated.widgetEnabled : next,
                            });
                          } finally {
                            setDesktopBusy(false);
                          }
                        }}
                        className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-60 ${
                          settings.desktopWidgetEnabled
                            ? 'bg-amber-400 text-stone-950'
                            : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200'
                        }`}
                      >
                        {settings.desktopWidgetEnabled ? 'Açık' : 'Kapalı'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800">
                      <div className="flex items-start gap-2.5">
                        <Power className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                            Windows Açılışında Otomatik Başlat
                          </p>
                          <p className="text-[11px] text-stone-500 dark:text-stone-400">
                            Bilgisayarınız açıldığında RenkNot (ve açıksa masaüstü widget’ı) arka planda hazır olur
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={desktopBusy}
                        onClick={async () => {
                          const next = !settings.desktopAutoStart;
                          setDesktopBusy(true);
                          try {
                            const updated = await setDesktopAutoStart(next);
                            onChange({
                              desktopAutoStart: updated ? updated.autoStart : next,
                            });
                          } finally {
                            setDesktopBusy(false);
                          }
                        }}
                        className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-60 ${
                          settings.desktopAutoStart
                            ? 'bg-emerald-600 text-white'
                            : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200'
                        }`}
                      >
                        {settings.desktopAutoStart ? 'Açık' : 'Kapalı'}
                      </button>
                    </div>
                  </section>
                )}

                {/* Android Home Screen Widget & Background Lock-Screen Recording Guide */}
                <section className="pt-5 border-t border-stone-200 dark:border-stone-800">
                  <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-display font-bold text-xs text-stone-900 dark:text-stone-100">
                        Android Widget, Kilit Ekranı ve Arka Planda Ses Kaydı
                      </p>
                      <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                        <strong>Ana Ekran Widget’ı:</strong> Boş alana basılı tutup{' '}
                        <strong>Widget’lar → RenkNot Hızlı Ses</strong> ekleyin.{' '}
                        <strong>Arka Plan Kaydı</strong> düğmesi uygulamayı açmadan sesi kaydeder.
                      </p>
                      <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                        <strong>Kilit Ekranı / Hızlı Ayarlar:</strong> Bildirim panelini düzenleyip{' '}
                        <strong>RenkNot · Ses Kaydet</strong> kutucuğunu ekleyin veya uygulama simgesine
                        uzun basarak <strong>Arka Plan Ses</strong> kısayolunu kullanın. Kayıtlar uygulama
                        açıldığında otomatik olarak yazıya çevrilip başlıkla kaydedilir.
                      </p>
                    </div>
                  </div>
                </section>
              </>
            ) : activeTab === 'sync' ? (
              /* Google Sync & Backups Tab */
              <div className="space-y-6">
                {!isConnected ? (
                  <div className="p-5 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 space-y-4">
                    <div className="space-y-1.5">
                      <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-100">
                        Google Hesabı ve Otomatik Senkronizasyon
                      </h3>
                      <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                        Google hesabınızı bir kez bağladığınızda, uygulama her açıldığında notlarınız
                        otomatik olarak Google Drive ile eşitlenir ve yaptığınız değişiklikler buluta
                        kaydedilir.
                      </p>
                      {user?.email && (
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                          Kayıtlı hesap: {user.email} (yeniden doğrulama bekleniyor)
                        </p>
                      )}
                    </div>

                    {authNotice && (
                      <div
                        role="alert"
                        className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200 leading-relaxed break-words"
                      >
                        {authNotice}
                      </div>
                    )}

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
                  </div>
                ) : (
                  <>
                    {/* Connected Account */}
                    <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                            <UserCheck className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs text-stone-500 dark:text-stone-400">
                              Bağlı Google Hesabı
                            </p>
                            <p className="font-display font-semibold text-sm text-stone-900 dark:text-stone-100 truncate">
                              {user?.email || user?.displayName || 'Google Hesabı'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={onSwitchAccount}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
                          >
                            E-posta Değiştir
                          </button>
                          <button
                            type="button"
                            onClick={onLogout}
                            title="Google Bağlantısını Kes"
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold flex items-center gap-1 transition-colors"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Bağlantıyı Kes</span>
                          </button>
                        </div>
                      </div>

                      {/* Auto-Sync Toggle & Sync Now */}
                      <div className="pt-3 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                            Otomatik Google Senkronizasyonu
                          </p>
                          <p className="text-[11px] text-stone-500 dark:text-stone-400">
                            Uygulama açılışında ve not değişikliklerinde otomatik eşitler
                            {lastSyncFormatted ? ` · Son: ${lastSyncFormatted}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void onSyncNow()}
                            disabled={isSyncing}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-700 flex items-center gap-1.5 transition-colors"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                            />
                            <span>{isSyncing ? 'Eşitleniyor...' : 'Şimdi Eşitle'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onChange({ autoGoogleSync: !settings.autoGoogleSync })
                            }
                            className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                              settings.autoGoogleSync
                                ? 'bg-emerald-600 text-white'
                                : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200'
                            }`}
                          >
                            {settings.autoGoogleSync ? 'Açık' : 'Kapalı'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Manual Drive Snapshot Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setPendingAction({ type: 'create' })}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs sm:text-sm font-semibold flex items-center gap-2 hover:opacity-90 transition-opacity"
                      >
                        <CloudUpload className="w-4 h-4" />
                        <span>Yeni Drive Yedeği Oluştur ({notes.length} not)</span>
                      </button>

                      <button
                        type="button"
                        onClick={fetchBackups}
                        disabled={loadingBackups}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-1.5 transition-colors"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${loadingBackups ? 'animate-spin' : ''}`}
                        />
                        <span>Listeyi Yenile</span>
                      </button>
                    </div>
                  </>
                )}

                {syncError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-xs text-rose-800 dark:text-rose-200">
                    Otomatik eşitleme uyarısı: {syncError}
                  </div>
                )}

                {statusMessage && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-xs text-emerald-800 dark:text-emerald-200">
                    {statusMessage}
                  </div>
                )}

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-xs text-rose-800 dark:text-rose-200">
                    {error}
                  </div>
                )}

                {/* Drive Backups List */}
                {isConnected && (
                  <div className="space-y-2.5">
                    <h3 className="font-display font-semibold text-sm text-stone-800 dark:text-stone-200">
                      Google Drive’daki Yedekleriniz
                    </h3>

                    {loadingBackups ? (
                      <div className="space-y-2">
                        {[1, 2].map((i) => (
                          <div
                            key={i}
                            className="h-16 rounded-xl bg-stone-100 dark:bg-stone-800/60 animate-pulse"
                          />
                        ))}
                      </div>
                    ) : backups.length === 0 ? (
                      <div className="p-6 rounded-xl border border-dashed border-stone-300 dark:border-stone-700 text-center text-sm text-stone-500 dark:text-stone-400">
                        Bu Google hesabında henüz oluşturulmuş bir RenkNot yedeği bulunamadı.
                      </div>
                    ) : (
                      <div className="divide-y divide-stone-200 dark:divide-stone-800 rounded-xl border border-stone-200 dark:border-stone-800 overflow-hidden">
                        {backups.map((file) => {
                          const modDate = new Date(file.modifiedTime).toLocaleString('tr-TR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          });
                          const sizeKb = file.size
                            ? `${Math.max(1, Math.round(Number(file.size) / 1024))} KB`
                            : '';
                          return (
                            <div
                              key={file.id}
                              className="p-3.5 bg-white dark:bg-[#090909] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="font-display font-semibold text-sm text-stone-900 dark:text-stone-100 truncate">
                                  {file.name}
                                </p>
                                <p className="text-xs text-stone-500 dark:text-stone-400 font-mono tabular-nums mt-0.5">
                                  {modDate}
                                  {sizeKb ? ` · ${sizeKb}` : ''}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingAction({ type: 'restore', file, mode: 'merge' })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-xs font-semibold text-stone-800 dark:text-stone-200 flex items-center gap-1"
                                  title="Mevcut notlara ekle"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Birleştir</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingAction({ type: 'restore', file, mode: 'replace' })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-xs font-semibold text-sky-700 dark:text-sky-300 flex items-center gap-1"
                                  title="Cihazdaki tüm notları bu yedekle değiştir"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Geri Yükle</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setPendingAction({ type: 'update', file })}
                                  className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-300"
                                  title="Bu yedek dosyasını güncel notlarla güncelle"
                                >
                                  Güncelle
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setPendingAction({ type: 'delete', file })}
                                  className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                  title="Drive’dan Sil"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Local JSON Export / Import */}
                <div className="pt-4 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                    <FileJson className="w-4 h-4" />
                    <span>Cihaz İçi Dosya Yedeği (İnternetsiz Çalışır)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLocalExport}
                      className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>JSON İndir</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>JSON Yükle</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json"
                      onChange={handleLocalImport}
                      className="hidden"
                    />
                  </div>
                </div>
              </div>
            ) : (
              /* GitHub Auto-Update Tab */
              <div className="space-y-5">
                {/* Current App Version & Platform */}
                <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider font-semibold text-stone-500 dark:text-stone-400">
                      Mevcut Kurulum
                    </p>
                    <p className="font-display font-bold text-sm text-stone-900 dark:text-stone-100 mt-0.5">
                      RenkNot v{installedVersionInfo?.versionName ?? '1.2.0'} ·{' '}
                      {installedVersionInfo?.platform === 'android'
                        ? 'Android (.apk)'
                        : installedVersionInfo?.platform === 'desktop'
                        ? installedVersionInfo.isPortable
                          ? 'Windows Masaüstü (Taşınabilir .exe)'
                          : 'Windows Masaüstü (Kurulum .exe)'
                        : 'Web / PWA'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onCheckUpdates()}
                    disabled={checkingUpdate}
                    className="min-h-[38px] px-4 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-semibold flex items-center gap-2 hover:opacity-90 disabled:opacity-60 transition-opacity"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {checkingUpdate ? 'Kontrol Ediliyor...' : 'Güncellemeleri Denetle'}
                    </span>
                  </button>
                </div>

                {/* Web / PWA Direct Update & Safe Cache Refresh */}
                {(installedVersionInfo?.platform === 'web' || !installedVersionInfo) && (
                  <div
                    className={`p-4 rounded-xl border space-y-3 ${
                      webUpdateInfo?.hasUpdate
                        ? 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-300 dark:border-amber-700/60'
                        : 'bg-stone-50 dark:bg-stone-900/60 border-stone-200 dark:border-stone-800'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {webUpdateInfo?.hasUpdate ? (
                        <ArrowUpCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2
                          className={`w-5 h-5 shrink-0 mt-0.5 ${
                            webUpdateChecked
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-stone-400 dark:text-stone-500'
                          }`}
                        />
                      )}
                      <div>
                        <p className="font-display font-bold text-sm text-stone-900 dark:text-stone-100">
                          {webUpdateInfo?.hasUpdate
                            ? `Web / PWA Yeni Sürüm Hazır: v${webUpdateInfo.latestVersion}`
                            : webUpdateChecked
                            ? 'Web / PWA Sürümü Güncel'
                            : 'Web / PWA Otomatik Güncelleme'}
                        </p>
                        <p className="text-[11px] text-stone-600 dark:text-stone-400 mt-0.5">
                          {webUpdateInfo?.hasUpdate
                            ? 'Yeni arayüz ve özellikler hazır. Uygulamak için aşağıdaki butona dokunun.'
                            : 'Yeni bir sürüm yayınlandığında arka planda algılanır ve yenilenir. Eski önbellekte kalırsa buradan güvenle yenileyebilirsiniz.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {webUpdateInfo?.hasUpdate && (
                        <button
                          type="button"
                          onClick={() => void onApplyWebUpdate()}
                          disabled={isApplyingWebUpdate}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-stone-950 font-display font-bold text-xs flex items-center gap-2 transition-colors"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${isApplyingWebUpdate ? 'animate-spin' : ''}`}
                          />
                          <span>
                            {isApplyingWebUpdate
                              ? 'Güncelleniyor...'
                              : 'Şimdi Güncelle ve Yenile'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void onApplyWebUpdate()}
                        disabled={isApplyingWebUpdate}
                        className="min-h-[38px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-60 text-xs font-semibold text-stone-800 dark:text-stone-100 flex items-center gap-1.5 transition-colors"
                      >
                        <RotateCcw
                          className={`w-3.5 h-3.5 ${isApplyingWebUpdate ? 'animate-spin' : ''}`}
                        />
                        <span>Önbelleği Temizle ve Yeniden Yükle</span>
                      </button>
                      {pwaInstall.isInstallable && !pwaInstall.isInstalled && (
                        <button
                          type="button"
                          onClick={() => void pwaInstall.install()}
                          className="min-h-[38px] px-3.5 py-2 rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5 transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Web Uygulamasını Kur</span>
                        </button>
                      )}
                    </div>

                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      Notlarınız, hatırlatıcılarınız ve eklediğiniz dosyalar (200 MB’a kadar) silinmez; yalnızca uygulama dosyaları yenilenir.
                    </p>
                  </div>
                )}

                {/* Auto-Check Toggle */}
                <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                      Açılışta Otomatik Güncelleme Denetle
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      Yeni sürüm yayınlandığında üst kısımda bildirim gösterir
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        autoCheckUpdates: !(settings.autoCheckUpdates !== false),
                      })
                    }
                    className={`min-h-[34px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      settings.autoCheckUpdates !== false
                        ? 'bg-emerald-600 text-white'
                        : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200'
                    }`}
                  >
                    {settings.autoCheckUpdates !== false ? 'Açık' : 'Kapalı'}
                  </button>
                </div>

                {/* Live Download & Install Progress */}
                {updateProgress.status !== 'idle' && (
                  <div
                    className={`p-4 rounded-xl border space-y-2.5 ${
                      updateProgress.status === 'error'
                        ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200'
                        : updateProgress.status === 'permission_required'
                        ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
                        : 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800/60 text-sky-900 dark:text-sky-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span>
                        {updateProgress.message ||
                          (updateProgress.status === 'downloading'
                            ? 'Güncelleme indiriliyor...'
                            : updateProgress.status === 'installing'
                            ? 'Kurulum başlatılıyor...'
                            : 'İşlem durumu')}
                      </span>
                      {updateProgress.totalBytes > 0 && (
                        <span className="font-mono tabular-nums">
                          {updateProgress.percent}% ({formatFileSize(updateProgress.downloadedBytes)} /{' '}
                          {formatFileSize(updateProgress.totalBytes)})
                        </span>
                      )}
                    </div>
                    {(updateProgress.status === 'downloading' ||
                      updateProgress.status === 'installing') && (
                      <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-600 dark:bg-amber-400 transition-all duration-200"
                          style={{
                            width: `${Math.min(100, Math.max(4, updateProgress.percent))}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}

                {updateError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{updateError}</span>
                  </div>
                )}

                {/* Update Check Result / Platform Downloads */}
                {availableUpdate && (() => {
                  const isWebMode =
                    installedVersionInfo?.platform === 'web' || !installedVersionInfo;
                  const showAmberAlert = !isWebMode && availableUpdate.hasUpdate;
                  return (
                  <div
                    className={`p-4 rounded-xl border space-y-3 ${
                      showAmberAlert
                        ? 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-300 dark:border-amber-700/60'
                        : isWebMode
                        ? 'bg-stone-50 dark:bg-stone-900/60 border-stone-200 dark:border-stone-800'
                        : 'bg-emerald-50/80 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        {showAmberAlert ? (
                          <ArrowUpCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        ) : isWebMode ? (
                          <Smartphone className="w-5 h-5 text-stone-600 dark:text-stone-400 shrink-0 mt-0.5" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <p className="font-display font-bold text-sm text-stone-900 dark:text-stone-100">
                            {isWebMode
                              ? `Mobil ve Masaüstü Paketleri (Son Sürüm: v${availableUpdate.latestVersion})`
                              : availableUpdate.hasUpdate
                              ? `Yeni Sürüm Hazır: v${availableUpdate.latestVersion}`
                              : `Uygulamanız Güncel (v${availableUpdate.latestVersion})`}
                          </p>
                          <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">
                            {availableUpdate.releaseName}
                            {availableUpdate.publishedAt
                              ? ` · ${new Date(availableUpdate.publishedAt).toLocaleDateString(
                                  'tr-TR'
                                )}`
                              : ''}
                          </p>
                        </div>
                      </div>
                    </div>

                    {availableUpdate.recommendedAsset && (
                      <button
                        type="button"
                        onClick={() => void onStartUpdate(availableUpdate.recommendedAsset!)}
                        disabled={
                          updateProgress.status === 'downloading' ||
                          updateProgress.status === 'installing'
                        }
                        className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-stone-950 font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        <span>
                          {availableUpdate.platform === 'android'
                            ? `APK İndir ve Kur (${formatFileSize(
                                availableUpdate.recommendedAsset.size
                              )})`
                            : `Windows EXE İndir ve Kur (${formatFileSize(
                                availableUpdate.recommendedAsset.size
                              )})`}
                        </span>
                      </button>
                    )}

                    {/* Direct Assets List for manual choice */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {availableUpdate.apkAsset && (
                        <button
                          type="button"
                          onClick={() => void onStartUpdate(availableUpdate.apkAsset!)}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Android APK ({formatFileSize(availableUpdate.apkAsset.size)})</span>
                        </button>
                      )}
                      {availableUpdate.exeSetupAsset && (
                        <button
                          type="button"
                          onClick={() => void onStartUpdate(availableUpdate.exeSetupAsset!)}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>
                            Windows Kurulum EXE ({formatFileSize(availableUpdate.exeSetupAsset.size)})
                          </span>
                        </button>
                      )}
                      {availableUpdate.exePortableAsset && (
                        <button
                          type="button"
                          onClick={() => void onStartUpdate(availableUpdate.exePortableAsset!)}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>
                            Taşınabilir EXE ({formatFileSize(availableUpdate.exePortableAsset.size)})
                          </span>
                        </button>
                      )}
                    </div>

                    {(() => {
                      const notesToShow = mergeReleaseNotesWithHistory(
                        availableUpdate.releaseNotes,
                        releaseNotesText
                      );
                      return (
                        <div className="pt-3 border-t border-black/10 dark:border-white/10 min-w-0 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-display font-bold text-stone-900 dark:text-stone-100">
                              {t.releaseNotesTitle}
                            </p>
                            {onOpenFullScreenReleaseNotes && (
                              <button
                                type="button"
                                onClick={() => onOpenFullScreenReleaseNotes(notesToShow)}
                                className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-[11px] font-semibold text-stone-700 dark:text-stone-200 flex items-center gap-1.5 transition-colors shrink-0"
                              >
                                <Maximize2 className="w-3 h-3" />
                                <span>{t.fullScreen}</span>
                              </button>
                            )}
                          </div>

                          <div
                            role="tablist"
                            className="inline-flex w-full sm:w-auto p-1 rounded-xl bg-white/80 dark:bg-black/60 border border-stone-200 dark:border-white/10"
                          >
                            <button
                              type="button"
                              role="tab"
                              aria-selected={notesPanelTab === 'changelog'}
                              onClick={() => setNotesPanelTab('changelog')}
                              className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                                notesPanelTab === 'changelog'
                                  ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
                                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                              }`}
                            >
                              <History className="w-3.5 h-3.5 shrink-0" />
                              <span>{t.tabChangelog}</span>
                            </button>
                            <button
                              type="button"
                              role="tab"
                              aria-selected={notesPanelTab === 'features'}
                              onClick={() => setNotesPanelTab('features')}
                              className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                                notesPanelTab === 'features'
                                  ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
                                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                              }`}
                            >
                              <Layers className="w-3.5 h-3.5 shrink-0" />
                              <span>{t.tabGeneralFeatures}</span>
                            </button>
                          </div>

                          <div className="max-h-[62vh] min-h-[320px] overflow-y-auto overflow-x-hidden pr-2 rounded-lg">
                            {notesPanelTab === 'changelog' ? (
                              <ReleaseNotesContent
                                markdown={notesToShow}
                                size="compact"
                                language={currentLang}
                              />
                            ) : (
                              <GeneralFeaturesContent language={currentLang} size="compact" />
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                  );
                })()}

                {!availableUpdate && (
                  <div className="p-4 sm:p-5 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 min-w-0 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-display font-bold text-stone-900 dark:text-stone-100">
                        {t.releaseNotesTitle} (v
                        {installedVersionInfo?.versionName ?? '1.2.2'})
                      </p>
                      {onOpenFullScreenReleaseNotes && (
                        <button
                          type="button"
                          onClick={() => onOpenFullScreenReleaseNotes(releaseNotesText)}
                          className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-[11px] font-semibold text-stone-700 dark:text-stone-200 flex items-center gap-1.5 transition-colors shrink-0"
                        >
                          <Maximize2 className="w-3 h-3" />
                          <span>{t.fullScreen}</span>
                        </button>
                      )}
                    </div>

                    <div
                      role="tablist"
                      className="inline-flex w-full sm:w-auto p-1 rounded-xl bg-stone-200/70 dark:bg-black/60 border border-stone-200 dark:border-white/10"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={notesPanelTab === 'changelog'}
                        onClick={() => setNotesPanelTab('changelog')}
                        className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          notesPanelTab === 'changelog'
                            ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
                            : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                        }`}
                      >
                        <History className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.tabChangelog}</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={notesPanelTab === 'features'}
                        onClick={() => setNotesPanelTab('features')}
                        className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          notesPanelTab === 'features'
                            ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
                            : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.tabGeneralFeatures}</span>
                      </button>
                    </div>

                    <div className="max-h-[62vh] min-h-[340px] overflow-y-auto overflow-x-hidden pr-2">
                      {notesPanelTab === 'changelog' ? (
                        <ReleaseNotesContent
                          markdown={releaseNotesText}
                          size="compact"
                          language={currentLang}
                        />
                      ) : (
                        <GeneralFeaturesContent language={currentLang} size="compact" />
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer: Primary Close + Developer Credit at the Very Bottom */}
          <div className="border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-[#090909]">
            <div className="px-6 py-3 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-sm font-semibold hover:opacity-90 transition-opacity"
              >
                Tamam
              </button>
            </div>

            <div className="px-6 py-3 bg-stone-50 dark:bg-[#050505] border-t border-stone-200/80 dark:border-stone-800/80 flex items-center justify-center">
              <p className="text-xs text-stone-600 dark:text-stone-400 flex items-center gap-1.5 flex-wrap justify-center">
                <a
                  href="https://wa.me/BeceriksizPiyade"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.preventDefault();
                    openExternalUrl('https://wa.me/BeceriksizPiyade');
                  }}
                  title="WhatsApp üzerinden iletişime geç (https://wa.me/BeceriksizPiyade)"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/70 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 font-display font-bold underline decoration-2 decoration-emerald-500/80 underline-offset-2 transition-colors cursor-pointer"
                >
                  <span>IbrahimE</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
                <span>tarafından yapılmıştır.</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmProps.open}
        title={confirmProps.title}
        description={confirmProps.description}
        confirmLabel={confirmProps.confirmLabel}
        variant={confirmProps.variant}
        busy={busy}
        onConfirm={executePendingAction}
        onCancel={() => !busy && setPendingAction(null)}
      />
    </>
  );
};
