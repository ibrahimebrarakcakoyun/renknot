import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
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
  HelpCircle,
  History,
  Info,
  Layers,
  Sparkles,
  LogOut,
  Maximize2,
  Mic,
  Monitor,
  Moon,
  Palette,
  Pin,
  Power,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Sun,
  Trash2,
  Type,
  Upload,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  AppSettings,
  BackupPayload,
  Diagram,
  DriveBackupFile,
  FontSizeOption,
  Note,
  NoteColorId,
  Project,
  QuickSaveMode,
} from '../types/note';
import {
  getLocaleForLanguage,
  getLocalizedCategoryName,
  getLocalizedColorName,
  getTranslations,
  LANGUAGE_OPTIONS,
  resolveCanonicalPresetCategory,
  resolveLanguage,
} from '../lib/i18n';
import { getSettingsLabels } from '../lib/settingsLabels';
import { getUiStrings } from '../lib/uiStrings';
import { getGuideUiStrings } from '../lib/appGuide';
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
  BACKUP_FOLDER_NAME,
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
import { ThemeSettingsSection } from './ThemeSettingsSection';

export type SettingsTab = 'general' | 'voice' | 'reminders' | 'sync' | 'updates' | 'about';

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsTab;
  settings: AppSettings;
  user: GoogleAccountUser | null;
  accessToken: string | null;
  notes: Note[];
  projects?: Project[];
  diagrams?: Diagram[];
  customWallpaperUrl?: string | null;
  onCustomWallpaperChange?: (url: string | null) => void;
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
  onRestoreNotes: (
    restoredNotes: Note[],
    mode: 'replace' | 'merge',
    restoredProjects?: Project[],
    restoredDiagrams?: Diagram[]
  ) => void;
  onCheckUpdates: (repoOverride?: string) => Promise<void>;
  onApplyWebUpdate: () => Promise<void>;
  onStartUpdate: (asset: GitHubReleaseAsset) => Promise<void>;
  onOpenFullScreenReleaseNotes?: (markdown: string) => void;
  guideAutoShowEnabled?: boolean;
  onToggleGuideAutoShow?: (enabled: boolean) => void;
  onStartAppGuide?: (mode: 'full' | 'whats-new') => void;
  onClose: () => void;
}

type PendingAction =
  | { type: 'create' }
  | { type: 'update'; file: DriveBackupFile }
  | { type: 'restore'; file: DriveBackupFile; mode: 'replace' | 'merge' }
  | { type: 'delete'; file: DriveBackupFile }
  | null;

/* ---------------- Compact, Reusable UI Primitives ---------------- */

const SettingCard: React.FC<{
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, description, icon, children, className = '' }) => (
  <section
    className={`rounded-2xl bg-white dark:bg-[#080808] border border-stone-200 dark:border-white/10 overflow-hidden ${className}`}
  >
    {(title || description) && (
      <div className="px-5 pt-4 pb-3 border-b border-stone-100 dark:border-white/5 flex items-start gap-3">
        {icon && (
          <div className="w-8 h-8 rounded-xl bg-amber-400/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          {title && (
            <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-100">
              {title}
            </h3>
          )}
          {description && (
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 leading-relaxed">
              {description}
            </p>
          )}
        </div>
      </div>
    )}
    <div className="p-5 space-y-4">{children}</div>
  </section>
);

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  accent?: 'amber' | 'emerald';
  ariaLabel: string;
}> = ({ checked, onChange, disabled, accent = 'amber', ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    disabled={disabled}
    onClick={onChange}
    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors disabled:opacity-50 ${
      checked
        ? accent === 'emerald'
          ? 'bg-emerald-500'
          : 'bg-amber-400'
        : 'bg-stone-300 dark:bg-stone-700'
    }`}
  >
    <span
      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
        checked ? 'translate-x-5' : 'translate-x-0.5'
      }`}
    />
  </button>
);

const SettingRow: React.FC<{
  title: string;
  description?: string;
  icon?: React.ReactNode;
  right: React.ReactNode;
}> = ({ title, description, icon, right }) => (
  <div className="flex items-center justify-between gap-4 py-1">
    <div className="flex items-start gap-3 min-w-0">
      {icon && <div className="mt-0.5 shrink-0 text-stone-500 dark:text-stone-400">{icon}</div>}
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-stone-900 dark:text-stone-100 leading-snug">
          {title}
        </p>
        {description && (
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 leading-relaxed">
            {description}
          </p>
        )}
      </div>
    </div>
    <div className="shrink-0">{right}</div>
  </div>
);

/* ---------------- Main Full-Screen Settings Component ---------------- */

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  initialTab = 'general',
  settings,
  user,
  accessToken,
  notes,
  projects = [],
  diagrams = [],
  customWallpaperUrl = null,
  onCustomWallpaperChange,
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
  guideAutoShowEnabled = true,
  onToggleGuideAutoShow,
  onStartAppGuide,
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
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const pwaInstall = usePWAInstall();
  const isDesktop = isDesktopApp() || installedVersionInfo?.platform === 'desktop';
  const currentLang = resolveLanguage(settings.language);
  const locale = getLocaleForLanguage(currentLang);
  const t = getTranslations(currentLang);
  const s = getSettingsLabels(currentLang);
  const u = getUiStrings(currentLang);
  const g = getGuideUiStrings(currentLang);

  const hasUpdateDot = Boolean(
    webUpdateInfo?.hasUpdate ||
      (installedVersionInfo?.platform !== 'web' &&
        Boolean(installedVersionInfo) &&
        availableUpdate?.hasUpdate)
  );

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setStatusMessage(null);
      setError(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingAction && !busy) {
          setPendingAction(null);
        } else if (!pendingAction) {
          onClose();
        }
      }
    };
    const onAndroidBack = (ev: Event) => {
      ev.preventDefault();
      if (pendingAction && !busy) {
        setPendingAction(null);
      } else if (!pendingAction) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('renknot:android-back', onAndroidBack);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('renknot:android-back', onAndroidBack);
    };
  }, [open, pendingAction, busy, onClose]);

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
      setError(err instanceof Error ? err.message : 'Google Drive error.');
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
  const currentVersion = installedVersionInfo?.versionName ?? '1.3.0';

  const buildPayload = (): BackupPayload => ({
    version: 1,
    app: 'RenkNot',
    exportedAt: Date.now(),
    accountEmail: user?.email ?? null,
    notes,
    projects,
    diagrams,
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
        setStatusMessage(`${s.createBackup}: ${created.name}`);
      } else if (pendingAction.type === 'update') {
        const updated = await updateDriveBackup(
          accessToken,
          pendingAction.file.id,
          buildPayload(),
          makeBackupFileName()
        );
        setBackups((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
        setStatusMessage(`${s.overwrite}: ${updated.name}`);
      } else if (pendingAction.type === 'restore') {
        const payload = await downloadDriveBackup(accessToken, pendingAction.file.id);
        onRestoreNotes(payload.notes, pendingAction.mode, payload.projects, payload.diagrams);
        setStatusMessage(`${payload.notes.length} · ${pendingAction.file.name}`);
      } else if (pendingAction.type === 'delete') {
        await deleteDriveBackup(accessToken, pendingAction.file.id);
        setBackups((prev) => prev.filter((f) => f.id !== pendingAction.file.id));
        setStatusMessage(`${t.deleteLabel}: ${pendingAction.file.name}`);
      }
      setPendingAction(null);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        setPendingAction(null);
        onReAuthNeeded();
        return;
      }
      setError(err instanceof Error ? err.message : 'Error');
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
    setStatusMessage(s.exportJson);
  };

  const handleLocalImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!parsed || !Array.isArray(parsed.notes)) {
        throw new Error('Invalid backup file.');
      }
      onRestoreNotes(parsed.notes, 'merge', parsed.projects, parsed.diagrams);
      setStatusMessage(`${parsed.notes.length} · ${s.importJson}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File read error.');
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
        title: `${s.createBackup}?`,
        description: `${user?.email ?? 'Google'} · ${notes.length} ${t.notes.toLowerCase()}`,
        confirmLabel: t.confirm,
        variant: 'primary' as const,
      };
    }
    if (pendingAction.type === 'update') {
      return {
        open: true,
        title: `${s.overwrite}?`,
        description: `"${pendingAction.file.name}" (${notes.length})`,
        confirmLabel: s.overwrite,
        variant: 'primary' as const,
      };
    }
    if (pendingAction.type === 'restore') {
      return {
        open: true,
        title: `${pendingAction.mode === 'replace' ? s.restore : s.merge}?`,
        description: `"${pendingAction.file.name}"`,
        confirmLabel: pendingAction.mode === 'replace' ? s.restore : s.merge,
        variant: pendingAction.mode === 'replace' ? ('danger' as const) : ('primary' as const),
      };
    }
    return {
      open: true,
      title: `${t.deleteLabel}?`,
      description: `"${pendingAction.file.name}"`,
      confirmLabel: t.deleteLabel,
      variant: 'danger' as const,
    };
  };

  const confirmProps = getConfirmProps();

  const lastSyncFormatted = settings.lastGoogleSyncAt
    ? new Date(settings.lastGoogleSyncAt).toLocaleString(locale, {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const navItems: {
    id: SettingsTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: 'emerald' | 'amber';
  }[] = [
    { id: 'general', label: s.navAppearance, icon: Palette },
    { id: 'voice', label: s.navVoice, icon: Mic },
    { id: 'reminders', label: s.navReminders, icon: Bell },
    {
      id: 'sync',
      label: s.navSync,
      icon: Cloud,
      badge: isConnected ? 'emerald' : undefined,
    },
    {
      id: 'updates',
      label: s.navUpdates,
      icon: ArrowUpCircle,
      badge: hasUpdateDot ? 'amber' : undefined,
    },
    {
      id: 'about',
      label: s.navAbout,
      icon: Info,
    },
  ];

  const activeNavLabel = navItems.find((item) => item.id === activeTab)?.label ?? t.settings;

  const mergedChangelog = availableUpdate
    ? mergeReleaseNotesWithHistory(availableUpdate.releaseNotes, releaseNotesText)
    : releaseNotesText;

  const developerCredit = (
    <p className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1.5 flex-wrap">
      <a
        href="https://wa.me/BeceriksizPiyade"
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => {
          e.preventDefault();
          openExternalUrl('https://wa.me/BeceriksizPiyade');
        }}
        title="WhatsApp (https://wa.me/BeceriksizPiyade)"
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/70 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 font-display font-bold transition-colors cursor-pointer"
      >
        <span>IbrahimE</span>
        <ExternalLink className="w-3 h-3 shrink-0" />
      </a>
      <span>{s.madeBy}</span>
    </p>
  );

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex flex-col bg-[#fafaf9] dark:bg-[#000000] text-stone-900 dark:text-stone-100"
        role="dialog"
        aria-modal="true"
        aria-label={t.settings}
      >
        {/* Full-Screen Top Header */}
        <header className="shrink-0 bg-white/95 dark:bg-[#060606]/95 backdrop-blur-sm border-b border-stone-200 dark:border-white/10 pt-[max(env(safe-area-inset-top),0px)]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label={t.close}
                className="w-10 h-10 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-[#0d0d0d] hover:bg-stone-100 dark:hover:bg-white/10 flex items-center justify-center text-stone-700 dark:text-stone-200 shrink-0 transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-display font-bold text-lg sm:text-xl leading-tight truncate">
                    {t.settings}
                  </h1>
                  <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-stone-100 dark:bg-white/10 text-[11px] font-mono font-semibold text-stone-600 dark:text-stone-300">
                    v{currentVersion}
                  </span>
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400 truncate md:hidden">
                  {activeNavLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="hidden sm:inline-flex min-h-[38px] px-4 py-1.5 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-display font-bold hover:opacity-90 transition-opacity"
              >
                {t.done}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.close}
                className="sm:hidden w-10 h-10 rounded-xl text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Mobile Prominent Zero-Truncation Navigation Buttons */}
          <div className="md:hidden px-4 pb-3 space-y-2">
            {/* Primary 3 Buttons: Genel · Google Yedekleme · Güncelleme */}
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'general', label: u.tabShortGeneral, icon: Palette },
                  {
                    id: 'sync',
                    label: u.tabShortGoogle,
                    icon: Cloud,
                    badge: isConnected ? 'emerald' : undefined,
                  },
                  {
                    id: 'updates',
                    label: u.tabShortUpdates,
                    icon: ArrowUpCircle,
                    badge: hasUpdateDot ? 'amber' : undefined,
                  },
                ] as Array<{
                  id: SettingsTab;
                  label: string;
                  icon: React.ComponentType<{ className?: string }>;
                  badge?: 'emerald' | 'amber';
                }>
              ).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`relative min-h-[60px] px-2 py-2.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 text-center transition-all ${
                      active
                        ? 'bg-amber-400 border-amber-400 text-stone-950 shadow-sm'
                        : 'bg-white dark:bg-[#101010] border-stone-300 dark:border-white/20 text-stone-800 dark:text-stone-100 hover:border-amber-400/70'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active
                          ? 'text-stone-950 stroke-[2.5]'
                          : item.badge === 'emerald'
                          ? 'text-emerald-500'
                          : item.badge === 'amber'
                          ? 'text-amber-500'
                          : 'text-stone-600 dark:text-stone-300'
                      }`}
                    />
                    <span className="font-display font-bold text-[11px] leading-tight">
                      {item.label}
                    </span>
                    {item.badge && !active && (
                      <span
                        className={`absolute top-2 right-2 w-2 h-2 rounded-full ${
                          item.badge === 'amber' ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Secondary 3 Buttons: Sesli Not · Hatırlatıcı · Hakkında */}
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'voice' as SettingsTab, label: u.tabShortVoice, icon: Mic },
                  { id: 'reminders' as SettingsTab, label: u.tabShortReminders, icon: Bell },
                  { id: 'about' as SettingsTab, label: u.tabShortAbout, icon: Info },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`min-h-[42px] px-2 py-2 rounded-xl border flex items-center justify-center gap-1.5 text-[11px] font-display font-bold transition-all ${
                      active
                        ? 'bg-stone-900 dark:bg-amber-400 border-transparent text-white dark:text-stone-950 shadow-xs'
                        : 'bg-stone-100 dark:bg-[#0e0e0e] border-stone-200 dark:border-white/15 text-stone-700 dark:text-stone-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        {/* Main Workspace: Desktop Left Sidebar + Spacious Right Content */}
        <div className="flex-1 min-h-0 flex max-w-6xl w-full mx-auto">
          {/* Desktop Sidebar Navigation */}
          <aside className="hidden md:flex w-64 shrink-0 flex-col justify-between border-r border-stone-200 dark:border-white/10 p-4 overflow-y-auto">
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-display font-semibold flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 shadow-sm'
                        : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && (
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          active
                            ? 'bg-white dark:bg-stone-950'
                            : item.badge === 'amber'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="pt-4 mt-4 border-t border-stone-200 dark:border-white/10 space-y-2 px-1">
              <div className="flex items-center gap-2">
                <img
                  src="/renknot-icon.png"
                  alt="RenkNot"
                  className="w-6 h-6 rounded-lg object-cover shrink-0"
                />
                <span className="text-xs font-display font-bold text-stone-700 dark:text-stone-200">
                  RenkNot v{currentVersion}
                </span>
              </div>
              {developerCredit}
            </div>
          </aside>

          {/* Scrollable Content Area */}
          <main
            ref={scrollAreaRef}
            className="flex-1 overflow-y-auto overflow-x-hidden px-4 sm:px-6 lg:px-10 py-6 pb-[max(env(safe-area-inset-bottom),2rem)]"
          >
            <div className="max-w-3xl mx-auto space-y-5">
              {/* Desktop Section Heading */}
              <div className="hidden md:block pb-1">
                <h2 className="font-display font-bold text-xl text-stone-950 dark:text-stone-50">
                  {activeNavLabel}
                </h2>
              </div>

              {/* ---------------- TAB 1: APPEARANCE & LANGUAGE ---------------- */}
              {activeTab === 'general' && (
                <>
                  <SettingCard
                    title={t.languageTitle}
                    description={t.languageDesc}
                    icon={<Globe className="w-4 h-4" />}
                  >
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                      {LANGUAGE_OPTIONS.map((opt) => {
                        const active = currentLang === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => onChange({ language: opt.code as AppLanguage })}
                            className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                              active
                                ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-transparent shadow-sm'
                                : 'bg-stone-50 dark:bg-[#0e0e0e] border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10'
                            }`}
                          >
                            <span aria-hidden="true" className="text-base leading-none">
                              {opt.flag}
                            </span>
                            <span className="truncate">{opt.nativeName}</span>
                          </button>
                        );
                      })}
                    </div>
                  </SettingCard>

                  <SettingCard
                    title={t.themeTitle}
                    description={t.pitchBlackNote}
                    icon={
                      settings.theme === 'dark' ? (
                        <Moon className="w-4 h-4" />
                      ) : (
                        <Sun className="w-4 h-4" />
                      )
                    }
                  >
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => onChange({ theme: 'light' })}
                        className={`min-h-[52px] px-4 py-3 rounded-xl border flex items-center justify-center gap-2.5 text-sm font-display font-semibold transition-all ${
                          settings.theme === 'light'
                            ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
                            : 'bg-stone-50 dark:bg-[#0e0e0e] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-white/10 hover:bg-stone-100 dark:hover:bg-white/10'
                        }`}
                      >
                        <Sun className="w-4 h-4" />
                        <span>{t.lightTheme}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChange({ theme: 'dark' })}
                        className={`min-h-[52px] px-4 py-3 rounded-xl border flex items-center justify-center gap-2.5 text-sm font-display font-semibold transition-all ${
                          settings.theme === 'dark'
                            ? 'bg-black text-amber-300 border-amber-400/70 shadow-sm'
                            : 'bg-stone-50 dark:bg-[#0e0e0e] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-white/10 hover:bg-stone-100 dark:hover:bg-white/10'
                        }`}
                      >
                        <Moon className="w-4 h-4" />
                        <span>{t.darkTheme}</span>
                      </button>
                    </div>
                  </SettingCard>

                  <ThemeSettingsSection
                    settings={settings}
                    customWallpaperUrl={customWallpaperUrl}
                    onChange={(next) => onChange(next)}
                    onCustomWallpaperChange={(url) => onCustomWallpaperChange?.(url)}
                  />

                  <SettingCard
                    title={s.editorTitle}
                    description={s.editorDesc}
                    icon={<Type className="w-4 h-4" />}
                  >
                    <div className="space-y-4 divide-y divide-stone-100 dark:divide-white/5">
                      <SettingRow
                        title={s.linedPaper}
                        description={s.linedPaperDesc}
                        right={
                          <ToggleSwitch
                            checked={settings.linedPaper}
                            ariaLabel={s.linedPaper}
                            onChange={() => onChange({ linedPaper: !settings.linedPaper })}
                          />
                        }
                      />

                      <div className="pt-4">
                        <SettingRow
                          title={s.moveChecked}
                          description={s.moveCheckedDesc}
                          right={
                            <ToggleSwitch
                              checked={settings.moveCheckedToBottom}
                              ariaLabel={s.moveChecked}
                              onChange={() =>
                                onChange({
                                  moveCheckedToBottom: !settings.moveCheckedToBottom,
                                })
                              }
                            />
                          }
                        />
                      </div>

                      <div className="pt-4">
                        <SettingRow
                          title={t.autoTitleTitle}
                          description={t.autoTitleDesc}
                          right={
                            <ToggleSwitch
                              checked={settings.autoTitleFromContent !== false}
                              ariaLabel={t.autoTitleTitle}
                              onChange={() =>
                                onChange({
                                  autoTitleFromContent: !(
                                    settings.autoTitleFromContent !== false
                                  ),
                                })
                              }
                            />
                          }
                        />
                      </div>

                      <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[13px] font-semibold text-stone-900 dark:text-stone-100">
                          {s.fontSize}
                        </span>
                        <div className="inline-flex p-1 rounded-xl bg-stone-100 dark:bg-[#111111] border border-stone-200 dark:border-white/10">
                          {(['sm', 'base', 'lg'] as FontSizeOption[]).map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => onChange({ fontSize: sz })}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                settings.fontSize === sz
                                  ? 'bg-white dark:bg-amber-400 text-stone-950 shadow-xs'
                                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                              }`}
                            >
                              {sz === 'sm'
                                ? s.fontSmall
                                : sz === 'base'
                                ? s.fontMedium
                                : s.fontLarge}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </SettingCard>
                </>
              )}

              {/* ---------------- TAB 2: QUICK VOICE & WIDGET ---------------- */}
              {activeTab === 'voice' && (
                <>
                  <SettingCard
                    title={s.voiceDefaultsTitle}
                    description={s.voiceDefaultsDesc}
                    icon={<Mic className="w-4 h-4" />}
                  >
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-stone-600 dark:text-stone-400 block">
                        {s.defaultSaveMode}
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {(
                          [
                            {
                              id: 'voice' as QuickSaveMode,
                              label: s.modeVoice,
                              desc: s.modeVoiceDesc,
                              icon: Mic,
                            },
                            {
                              id: 'text' as QuickSaveMode,
                              label: s.modeText,
                              desc: s.modeTextDesc,
                              icon: FileText,
                            },
                            {
                              id: 'both' as QuickSaveMode,
                              label: s.modeBoth,
                              desc: s.modeBothDesc,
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
                              className={`p-3.5 rounded-xl border text-left transition-all ${
                                active
                                  ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-transparent shadow-sm'
                                  : 'bg-stone-50 dark:bg-[#0e0e0e] text-stone-800 dark:text-stone-200 border-stone-200 dark:border-white/10 hover:bg-stone-100 dark:hover:bg-white/10'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <Icon className="w-4 h-4 shrink-0" />
                                <span className="font-display font-bold text-xs">
                                  {opt.label}
                                </span>
                              </div>
                              <span className="block text-[11px] opacity-80 mt-1">
                                {opt.desc}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-stone-100 dark:border-white/5 space-y-2">
                      <label className="text-xs font-semibold text-stone-600 dark:text-stone-400 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-500" />
                        <span>{s.decisionTimer}</span>
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {[0, 3, 5, 8, 10].map((sec) => {
                          const active = settings.quickDecisionSeconds === sec;
                          return (
                            <button
                              key={sec}
                              type="button"
                              onClick={() => onChange({ quickDecisionSeconds: sec })}
                              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold font-mono tabular-nums transition-colors ${
                                active
                                  ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
                                  : 'bg-stone-100 dark:bg-[#141414] text-stone-700 dark:text-stone-300 border border-stone-200/60 dark:border-white/10 hover:bg-stone-200 dark:hover:bg-white/15'
                              }`}
                            >
                              {sec === 0 ? s.instantSec : `${sec} ${s.secSuffix}`}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-stone-100 dark:border-white/5 grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div className="space-y-2">
                        <label
                          htmlFor="default-cat-input"
                          className="text-xs font-semibold text-stone-600 dark:text-stone-400 block"
                        >
                          {s.defaultCategory}
                        </label>
                        <input
                          id="default-cat-input"
                          type="text"
                          value={getLocalizedCategoryName(
                            settings.quickDefaultCategory,
                            settings.language
                          )}
                          onChange={(e) => {
                            const typed = e.target.value;
                            const canonical = resolveCanonicalPresetCategory(typed);
                            onChange({ quickDefaultCategory: canonical ?? typed });
                          }}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-[#0e0e0e] border border-stone-200 dark:border-white/15 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {PRESET_CATEGORIES.map((cat) => {
                            const activeCat =
                              resolveCanonicalPresetCategory(settings.quickDefaultCategory) === cat ||
                              settings.quickDefaultCategory === cat;
                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => onChange({ quickDefaultCategory: cat })}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                                  activeCat
                                    ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
                                    : 'bg-stone-100 dark:bg-[#141414] text-stone-600 dark:text-stone-300'
                                }`}
                              >
                                {getLocalizedCategoryName(cat, settings.language)}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-stone-600 dark:text-stone-400 block">
                          {s.defaultColor}
                        </label>
                        <div className="flex items-center gap-2.5 flex-wrap pt-1">
                          {NOTE_COLORS.map((c) => {
                            const active = settings.quickDefaultColor === c.id;
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() =>
                                  onChange({ quickDefaultColor: c.id as NoteColorId })
                                }
                                title={getLocalizedColorName(c.id as NoteColorId, currentLang)}
                                className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-transform ${
                                  active
                                    ? 'scale-110 border-stone-900 dark:border-white'
                                    : 'border-black/15 dark:border-white/20 hover:scale-105'
                                }`}
                                style={{ backgroundColor: c.swatch }}
                              >
                                {active && (
                                  <Check className="w-3.5 h-3.5 text-stone-950 stroke-[2.75]" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </SettingCard>

                  {isDesktop && (
                    <SettingCard
                      title={s.windowsTitle}
                      description={s.windowsDesc}
                      icon={<Monitor className="w-4 h-4" />}
                    >
                      <div className="space-y-4 divide-y divide-stone-100 dark:divide-white/5">
                        <SettingRow
                          icon={<Pin className="w-4 h-4 text-amber-500" />}
                          title={s.windowsWidget}
                          description={s.windowsWidgetDesc}
                          right={
                            <ToggleSwitch
                              checked={Boolean(settings.desktopWidgetEnabled)}
                              disabled={desktopBusy}
                              ariaLabel={s.windowsWidget}
                              onChange={async () => {
                                const next = !settings.desktopWidgetEnabled;
                                setDesktopBusy(true);
                                try {
                                  const updated = await setDesktopWidgetEnabled(next);
                                  onChange({
                                    desktopWidgetEnabled: updated
                                      ? updated.widgetEnabled
                                      : next,
                                  });
                                } finally {
                                  setDesktopBusy(false);
                                }
                              }}
                            />
                          }
                        />
                        <div className="pt-4">
                          <SettingRow
                            icon={<Power className="w-4 h-4 text-emerald-500" />}
                            title={s.windowsAutoStart}
                            description={s.windowsAutoStartDesc}
                            right={
                              <ToggleSwitch
                                checked={Boolean(settings.desktopAutoStart)}
                                disabled={desktopBusy}
                                accent="emerald"
                                ariaLabel={s.windowsAutoStart}
                                onChange={async () => {
                                  const next = !settings.desktopAutoStart;
                                  setDesktopBusy(true);
                                  try {
                                    const updated = await setDesktopAutoStart(next);
                                    onChange({
                                      desktopAutoStart: updated
                                        ? updated.autoStart
                                        : next,
                                    });
                                  } finally {
                                    setDesktopBusy(false);
                                  }
                                }}
                              />
                            }
                          />
                        </div>
                      </div>
                    </SettingCard>
                  )}

                  <SettingCard
                    title={s.androidGuideTitle}
                    icon={<Smartphone className="w-4 h-4" />}
                  >
                    <div className="space-y-2 text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                      <p>{s.androidGuideWidget}</p>
                      <p>{s.androidGuideLock}</p>
                    </div>
                  </SettingCard>
                </>
              )}

              {/* ---------------- TAB 3: REMINDERS & SOUND ---------------- */}
              {activeTab === 'reminders' && (
                <>
                  <SettingCard
                    title={s.timesTitle}
                    description={s.timesDesc}
                    icon={<Clock className="w-4 h-4" />}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="morning-time-input"
                          className="text-xs font-semibold text-stone-600 dark:text-stone-400 block"
                        >
                          {t.morningTime}
                        </label>
                        <input
                          id="morning-time-input"
                          type="time"
                          value={settings.morningTime}
                          onChange={(e) =>
                            onChange({ morningTime: e.target.value || '09:00' })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-[#0e0e0e] border border-stone-200 dark:border-white/15 text-base font-mono tabular-nums text-stone-900 dark:text-stone-100"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="evening-time-input"
                          className="text-xs font-semibold text-stone-600 dark:text-stone-400 block"
                        >
                          {t.eveningTime}
                        </label>
                        <input
                          id="evening-time-input"
                          type="time"
                          value={settings.eveningTime}
                          onChange={(e) =>
                            onChange({ eveningTime: e.target.value || '20:00' })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-[#0e0e0e] border border-stone-200 dark:border-white/15 text-base font-mono tabular-nums text-stone-900 dark:text-stone-100"
                        />
                      </div>
                    </div>
                  </SettingCard>

                  <SettingCard
                    title={t.reminderTitle}
                    icon={<Bell className="w-4 h-4" />}
                  >
                    <div className="space-y-4 divide-y divide-stone-100 dark:divide-white/5">
                      <SettingRow
                        title={s.quickPersistTitle}
                        description={s.quickPersistDesc}
                        right={
                          <ToggleSwitch
                            checked={settings.quickPersistAlarm}
                            ariaLabel={s.quickPersistTitle}
                            onChange={() =>
                              onChange({
                                quickPersistAlarm: !settings.quickPersistAlarm,
                              })
                            }
                          />
                        }
                      />

                      <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <Volume2 className="w-4 h-4 text-stone-500 dark:text-stone-400" />
                          <span className="text-[13px] font-semibold text-stone-900 dark:text-stone-100">
                            {s.alarmToneLabel}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={settings.alarmTone}
                            onChange={(e) =>
                              onChange({ alarmTone: e.target.value as AlarmTone })
                            }
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-stone-50 dark:bg-[#111111] border border-stone-200 dark:border-white/15 text-xs font-semibold text-stone-800 dark:text-stone-100"
                          >
                            <option value="chime">{s.toneChime}</option>
                            <option value="bell">{s.toneBell}</option>
                            <option value="pulse">{s.tonePulse}</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => playAlarmTone(settings.alarmTone)}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-semibold hover:opacity-90 transition-opacity"
                          >
                            {t.testAlarmSound}
                          </button>
                        </div>
                      </div>
                    </div>
                  </SettingCard>
                </>
              )}

              {/* ---------------- TAB 4: BACKUP & GOOGLE ---------------- */}
              {activeTab === 'sync' && (
                <>
                  {!isConnected ? (
                    <SettingCard
                      title={s.googleTitle}
                      description={s.googleDesc}
                      icon={<Cloud className="w-4 h-4" />}
                    >
                      {user?.email && (
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                          {s.savedAccountPending}: {user.email}
                        </p>
                      )}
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
                        <div className="gsi-material-button-state" />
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
                              />
                              <path
                                fill="#4285F4"
                                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                              />
                              <path
                                fill="#FBBC05"
                                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                              />
                              <path
                                fill="#34A853"
                                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                              />
                              <path fill="none" d="M0 0h48v48H0z" />
                            </svg>
                          </div>
                          <span className="gsi-material-button-contents">
                            {isSigningIn ? t.signingInLabel : 'Sign in with Google'}
                          </span>
                        </div>
                      </button>
                    </SettingCard>
                  ) : (
                    <>
                      <SettingCard>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                              <UserCheck className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                                {s.connectedAccount}
                              </p>
                              <p className="font-display font-semibold text-sm text-stone-900 dark:text-stone-100 truncate">
                                {user?.email || user?.displayName}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={onSwitchAccount}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-[#111111] text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 transition-colors"
                            >
                              {s.switchAccount}
                            </button>
                            <button
                              type="button"
                              onClick={onLogout}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              <span>{s.disconnect}</span>
                            </button>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-stone-100 dark:border-white/5 flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-stone-900 dark:text-stone-100">
                              {s.autoSyncTitle}
                            </p>
                            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                              {s.autoSyncDesc}
                              {lastSyncFormatted ? ` · ${s.lastSync}: ${lastSyncFormatted}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => void onSyncNow()}
                              disabled={isSyncing}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-[#111111] text-xs font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center gap-1.5 transition-colors"
                            >
                              <RefreshCw
                                className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                              />
                              <span>{isSyncing ? s.syncing : s.syncNow}</span>
                            </button>
                            <ToggleSwitch
                              checked={settings.autoGoogleSync}
                              accent="emerald"
                              ariaLabel={s.autoSyncTitle}
                              onChange={() =>
                                onChange({ autoGoogleSync: !settings.autoGoogleSync })
                              }
                            />
                          </div>
                        </div>
                      </SettingCard>

                      <SettingCard
                        title={s.driveBackupsTitle}
                        description={s.driveFolderDesc(BACKUP_FOLDER_NAME)}
                        icon={<CloudUpload className="w-4 h-4" />}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <button
                            type="button"
                            onClick={() => setPendingAction({ type: 'create' })}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-display font-bold flex items-center gap-2 hover:opacity-90 transition-opacity"
                          >
                            <CloudUpload className="w-4 h-4" />
                            <span>
                              {s.createBackup} ({notes.length})
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={fetchBackups}
                            disabled={loadingBackups}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-stone-200 dark:border-white/15 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center gap-1.5 transition-colors"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${loadingBackups ? 'animate-spin' : ''}`}
                            />
                            <span>{s.refreshList}</span>
                          </button>
                        </div>

                        {loadingBackups ? (
                          <div className="space-y-2">
                            {[1, 2].map((i) => (
                              <div
                                key={i}
                                className="h-14 rounded-xl bg-stone-100 dark:bg-white/5 animate-pulse"
                              />
                            ))}
                          </div>
                        ) : backups.length === 0 ? (
                          <div className="p-6 rounded-xl border border-dashed border-stone-300 dark:border-white/15 text-center text-xs text-stone-500 dark:text-stone-400">
                            {s.driveBackupsEmpty}
                          </div>
                        ) : (
                          <div className="divide-y divide-stone-100 dark:divide-white/5 rounded-xl border border-stone-200 dark:border-white/10 overflow-hidden">
                            {backups.map((file) => {
                              const modDate = new Date(file.modifiedTime).toLocaleString(
                                locale,
                                {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                }
                              );
                              const sizeKb = file.size
                                ? `${Math.max(1, Math.round(Number(file.size) / 1024))} KB`
                                : '';
                              return (
                                <div
                                  key={file.id}
                                  className="p-3.5 bg-stone-50/50 dark:bg-[#0d0d0d] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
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
                                        setPendingAction({
                                          type: 'restore',
                                          file,
                                          mode: 'merge',
                                        })
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/10 border border-stone-200 dark:border-white/10 text-xs font-semibold text-stone-800 dark:text-stone-200 flex items-center gap-1"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                      <span>{s.merge}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingAction({
                                          type: 'restore',
                                          file,
                                          mode: 'replace',
                                        })
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-xs font-semibold text-sky-700 dark:text-sky-300 flex items-center gap-1"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      <span>{s.restore}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingAction({ type: 'update', file })
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/10 border border-stone-200 dark:border-white/10 text-xs font-semibold text-stone-700 dark:text-stone-300"
                                    >
                                      {s.overwrite}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingAction({ type: 'delete', file })
                                      }
                                      className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                      aria-label={t.deleteLabel}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </SettingCard>
                    </>
                  )}

                  {syncError && (
                    <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200">
                      {syncError}
                    </div>
                  )}
                  {statusMessage && (
                    <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200">
                      {statusMessage}
                    </div>
                  )}
                  {error && (
                    <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200">
                      {error}
                    </div>
                  )}

                  <SettingCard
                    title={s.localBackupTitle}
                    description={s.localBackupDesc}
                    icon={<FileJson className="w-4 h-4" />}
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleLocalExport}
                        className="min-h-[40px] px-4 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-[#111111] text-xs font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center gap-2 transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        <span>{s.exportJson}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[40px] px-4 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-[#111111] text-xs font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center gap-2 transition-colors"
                      >
                        <Upload className="w-4 h-4" />
                        <span>{s.importJson}</span>
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="application/json"
                        onChange={handleLocalImport}
                        className="hidden"
                      />
                    </div>
                  </SettingCard>
                </>
              )}

              {/* ---------------- TAB 5: UPDATES & ABOUT ---------------- */}
              {activeTab === 'updates' && (
                <>
                  <SettingCard>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <img
                          src="/renknot-icon.png"
                          alt="RenkNot"
                          className="w-11 h-11 rounded-2xl object-cover shrink-0 border border-stone-200 dark:border-white/15"
                        />
                        <div>
                          <p className="text-[11px] uppercase tracking-wider font-semibold text-stone-500 dark:text-stone-400">
                            {s.currentInstall}
                          </p>
                          <p className="font-display font-bold text-base text-stone-900 dark:text-stone-100">
                            RenkNot v{currentVersion}{' '}
                            <span className="text-xs font-normal text-stone-500 dark:text-stone-400">
                              ·{' '}
                              {installedVersionInfo?.platform === 'android'
                                ? 'Android'
                                : installedVersionInfo?.platform === 'desktop'
                                ? installedVersionInfo.isPortable
                                  ? 'Windows Portable'
                                  : 'Windows'
                                : 'Web / PWA'}
                            </span>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onCheckUpdates()}
                        disabled={checkingUpdate}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-display font-bold flex items-center gap-2 hover:opacity-90 disabled:opacity-60 transition-opacity"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`}
                        />
                        <span>{checkingUpdate ? t.checkingUpdates : t.checkUpdates}</span>
                      </button>
                    </div>

                    <div className="pt-4 border-t border-stone-100 dark:border-white/5">
                      <SettingRow
                        title={s.autoCheckTitle}
                        description={s.autoCheckDesc}
                        right={
                          <ToggleSwitch
                            checked={settings.autoCheckUpdates !== false}
                            accent="emerald"
                            ariaLabel={s.autoCheckTitle}
                            onChange={() =>
                              onChange({
                                autoCheckUpdates: !(settings.autoCheckUpdates !== false),
                              })
                            }
                          />
                        }
                      />
                    </div>
                  </SettingCard>

                  {/* Web / PWA Update Card */}
                  {(installedVersionInfo?.platform === 'web' || !installedVersionInfo) && (
                    <SettingCard
                      className={
                        webUpdateInfo?.hasUpdate
                          ? 'border-amber-400/70 dark:border-amber-500/50 bg-amber-50/70 dark:bg-amber-950/20'
                          : ''
                      }
                    >
                      <div className="flex items-start gap-3">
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
                              ? `${s.webUpdateReady}: v${webUpdateInfo.latestVersion}`
                              : webUpdateChecked
                              ? s.webUpToDate
                              : s.webAutoUpdate}
                          </p>
                          <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5 leading-relaxed">
                            {webUpdateInfo?.hasUpdate ? s.webReadyDesc : s.webUpToDateDesc}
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
                              {isApplyingWebUpdate ? s.updating : s.updateAndReload}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onApplyWebUpdate()}
                          disabled={isApplyingWebUpdate}
                          className="min-h-[38px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-[#111111] hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-60 text-xs font-semibold text-stone-800 dark:text-stone-100 flex items-center gap-1.5 transition-colors"
                        >
                          <RotateCcw
                            className={`w-3.5 h-3.5 ${isApplyingWebUpdate ? 'animate-spin' : ''}`}
                          />
                          <span>{s.clearCacheReload}</span>
                        </button>
                        {pwaInstall.isInstallable && !pwaInstall.isInstalled && (
                          <button
                            type="button"
                            onClick={() => void pwaInstall.install()}
                            className="min-h-[38px] px-3.5 py-2 rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/30 text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{s.installWebApp}</span>
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        {s.safeCacheHint}
                      </p>
                    </SettingCard>
                  )}

                  {/* Progress / Errors */}
                  {updateProgress.status !== 'idle' && (
                    <div
                      className={`p-4 rounded-2xl border space-y-2.5 ${
                        updateProgress.status === 'error'
                          ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200'
                          : 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800/60 text-sky-900 dark:text-sky-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span>{updateProgress.message || t.processing}</span>
                        {updateProgress.totalBytes > 0 && (
                          <span className="font-mono tabular-nums">
                            {updateProgress.percent}% (
                            {formatFileSize(updateProgress.downloadedBytes)} /{' '}
                            {formatFileSize(updateProgress.totalBytes)})
                          </span>
                        )}
                      </div>
                      {(updateProgress.status === 'downloading' ||
                        updateProgress.status === 'installing') && (
                        <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-400 transition-all duration-200"
                            style={{
                              width: `${Math.min(100, Math.max(4, updateProgress.percent))}%`,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {updateError && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{updateError}</span>
                    </div>
                  )}

                  {/* Platform Downloads Card (when remote check returned results) */}
                  {availableUpdate && (
                    <SettingCard
                      title={
                        installedVersionInfo?.platform === 'web' || !installedVersionInfo
                          ? `${s.mobileDesktopPackages} (v${availableUpdate.latestVersion})`
                          : availableUpdate.hasUpdate
                          ? `${s.newVersionReady}: v${availableUpdate.latestVersion}`
                          : `${s.appUpToDate} (v${availableUpdate.latestVersion})`
                      }
                      description={[
                        availableUpdate.releaseName,
                        availableUpdate.publishedAt
                          ? new Date(availableUpdate.publishedAt).toLocaleDateString(locale)
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      icon={
                        availableUpdate.hasUpdate ? (
                          <ArrowUpCircle className="w-4 h-4" />
                        ) : (
                          <Smartphone className="w-4 h-4" />
                        )
                      }
                    >
                      {availableUpdate.recommendedAsset && (
                        <button
                          type="button"
                          onClick={() =>
                            void onStartUpdate(availableUpdate.recommendedAsset!)
                          }
                          disabled={
                            updateProgress.status === 'downloading' ||
                            updateProgress.status === 'installing'
                          }
                          className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-stone-950 font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
                        >
                          <Download className="w-4 h-4" />
                          <span>
                            {availableUpdate.platform === 'android'
                              ? s.downloadInstallApk
                              : s.downloadInstallExe}{' '}
                            ({formatFileSize(availableUpdate.recommendedAsset.size)})
                          </span>
                        </button>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        {availableUpdate.apkAsset && (
                          <button
                            type="button"
                            onClick={() => void onStartUpdate(availableUpdate.apkAsset!)}
                            className="px-3 py-1.5 rounded-xl bg-stone-50 dark:bg-[#111111] border border-stone-200 dark:border-white/15 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>
                              Android APK ({formatFileSize(availableUpdate.apkAsset.size)})
                            </span>
                          </button>
                        )}
                        {availableUpdate.exeSetupAsset && (
                          <button
                            type="button"
                            onClick={() =>
                              void onStartUpdate(availableUpdate.exeSetupAsset!)
                            }
                            className="px-3 py-1.5 rounded-xl bg-stone-50 dark:bg-[#111111] border border-stone-200 dark:border-white/15 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>
                              Windows EXE ({formatFileSize(availableUpdate.exeSetupAsset.size)})
                            </span>
                          </button>
                        )}
                        {availableUpdate.exePortableAsset && (
                          <button
                            type="button"
                            onClick={() =>
                              void onStartUpdate(availableUpdate.exePortableAsset!)
                            }
                            className="px-3 py-1.5 rounded-xl bg-stone-50 dark:bg-[#111111] border border-stone-200 dark:border-white/15 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>
                              Portable EXE (
                              {formatFileSize(availableUpdate.exePortableAsset.size)})
                            </span>
                          </button>
                        )}
                      </div>
                    </SettingCard>
                  )}

                  {/* Mobile Developer Credit */}
                  <div className="md:hidden pt-2 flex justify-center">{developerCredit}</div>
                </>
              )}

              {/* ---------------- TAB 6: ABOUT (CURRENT VERSION, GUIDE, CHANGELOG & FEATURES) ---------------- */}
              {activeTab === 'about' && (
                <>
                  {/* Current Version & Brand Card */}
                  <SettingCard>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src="/renknot-icon.png"
                          alt="RenkNot"
                          className="w-14 h-14 rounded-2xl object-cover shadow-md border border-stone-200 dark:border-white/10 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display font-extrabold text-lg text-stone-900 dark:text-stone-50">
                              RenkNot
                            </h3>
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-stone-950 font-mono text-xs font-extrabold">
                              v{currentVersion}
                            </span>
                          </div>
                          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 leading-relaxed max-w-xl">
                            {s.aboutTagline}
                          </p>
                        </div>
                      </div>
                    </div>
                  </SettingCard>

                  {/* Interactive App Guide Card */}
                  {onStartAppGuide && (
                    <SettingCard
                      title={g.settingsCardTitle}
                      description={g.settingsCardDesc}
                    >
                      <div className="space-y-4">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onStartAppGuide('full');
                            }}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-display font-bold flex items-center gap-1.5 hover:opacity-90 transition-opacity"
                          >
                            <HelpCircle className="w-4 h-4 shrink-0" />
                            <span>{g.btnStartFullTour}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onStartAppGuide('whats-new');
                            }}
                            className="min-h-[40px] px-4 py-2 rounded-xl border border-amber-400/80 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition-opacity"
                          >
                            <Sparkles className="w-4 h-4 shrink-0" />
                            <span>{g.btnStartNewTour(currentVersion)}</span>
                          </button>
                        </div>

                        {onToggleGuideAutoShow && (
                          <div className="pt-3 border-t border-stone-100 dark:border-white/10">
                            <SettingRow
                              title={g.autoShowToggleTitle}
                              description={g.autoShowToggleDesc}
                              right={
                                <ToggleSwitch
                                  checked={guideAutoShowEnabled}
                                  ariaLabel={g.autoShowToggleTitle}
                                  onChange={() => onToggleGuideAutoShow(!guideAutoShowEnabled)}
                                />
                              }
                            />
                          </div>
                        )}
                      </div>
                    </SettingCard>
                  )}

                  {/* Full Changelog + General Features Reader */}
                  <SettingCard>
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div
                        role="tablist"
                        className="inline-flex w-full sm:w-auto p-1 rounded-xl bg-stone-100 dark:bg-[#141414] border border-stone-200 dark:border-white/10"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={notesPanelTab === 'changelog'}
                          onClick={() => setNotesPanelTab('changelog')}
                          className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-display font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                            notesPanelTab === 'changelog'
                              ? 'bg-white dark:bg-amber-400 text-stone-950 shadow-xs'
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
                          className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-display font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                            notesPanelTab === 'features'
                              ? 'bg-white dark:bg-amber-400 text-stone-950 shadow-xs'
                              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                          }`}
                        >
                          <Layers className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.tabGeneralFeatures}</span>
                        </button>
                      </div>

                      {onOpenFullScreenReleaseNotes && (
                        <button
                          type="button"
                          onClick={() => onOpenFullScreenReleaseNotes(mergedChangelog)}
                          className="min-h-[34px] px-3 py-1.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-[#111111] hover:bg-stone-100 dark:hover:bg-white/10 text-xs font-semibold text-stone-700 dark:text-stone-200 flex items-center gap-1.5 transition-colors shrink-0"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                          <span>{t.fullScreen}</span>
                        </button>
                      )}
                    </div>

                    <div className="pt-1">
                      {notesPanelTab === 'changelog' ? (
                        <ReleaseNotesContent
                          markdown={mergedChangelog}
                          size="compact"
                          language={currentLang}
                        />
                      ) : (
                        <GeneralFeaturesContent language={currentLang} size="compact" />
                      )}
                    </div>
                  </SettingCard>

                  {/* Developer Credit */}
                  <div className="pt-2 flex justify-center">{developerCredit}</div>
                </>
              )}
            </div>
          </main>
        </div>
      </div>

      <ConfirmDialog
        open={confirmProps.open}
        title={confirmProps.title}
        description={confirmProps.description}
        confirmLabel={confirmProps.confirmLabel}
        language={currentLang}
        variant={confirmProps.variant}
        busy={busy}
        onConfirm={executePendingAction}
        onCancel={() => !busy && setPendingAction(null)}
      />
    </>
  );
};
