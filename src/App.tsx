import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpCircle,
  Bell,
  BellRing,
  Calendar,
  CheckSquare,
  Download,
  FileText,
  FolderKanban,
  GitBranch,
  HelpCircle,
  LayoutGrid,
  Menu,
  Mic,
  Moon,
  Palette,
  Plus,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import {
  Diagram,
  FolderFilter,
  Note,
  NoteAttachment,
  NoteColorId,
  NoteType,
  Project,
  QuickReminderPreset,
  ViewMode,
} from './types/note';
import { NOTE_COLORS, getNoteColorTheme } from './lib/colors';
import {
  clearAccessToken,
  GoogleAccountUser,
  googleSignIn,
  initAuth,
  logout,
  switchGoogleAccount,
  trySilentGoogleRefresh,
} from './lib/googleAuth';
import {
  DriveAuthExpiredError,
  pushAutoSyncToDrive,
  syncNotesWithDrive,
} from './lib/driveBackup';
import {
  createDefaultReminder,
  sendBrowserNotification,
  shouldReminderFireNow,
} from './lib/reminderEngine';
import {
  consumeNativeLaunchPayload,
  consumePendingBackgroundVoices,
  requestAndroidNotificationPermissionIfNeeded,
  syncAndroidNativeAlarms,
} from './lib/quickVoice';
import { transcribeAudioClip } from './lib/voiceRecorder';
import {
  applyAutoTitleIfNeeded,
  extractFirstSentenceTitle,
} from './lib/noteTitle';
import {
  getDesktopPreferences,
  notifyDesktopNotesUpdated,
  subscribeDesktopNotesUpdated,
  subscribeDesktopPrefsChanged,
  subscribeDesktopWidgetAction,
} from './lib/desktopControls';
import { deleteAttachmentBlobs } from './lib/attachmentStore';
import { fileToNoteAttachment, formatFileSize } from './lib/attachments';
import { generateDiagramFromProject } from './lib/diagramAuto';
import { getFeatureStrings } from './lib/featureStrings';
import {
  applyThemeVariables,
  getWallpaperCssStyle,
  loadCustomWallpaperUrl,
  resolveBackgroundTint,
} from './lib/themeEngine';
import {
  checkForGitHubUpdate,
  getInstalledAppInfo,
  GitHubReleaseAsset,
  normalizeGitHubRepo,
  startUpdateDownloadAndInstall,
  subscribeUpdateProgress,
  UpdateCheckResult,
  UpdateProgressState,
} from './lib/appUpdater';
import {
  applyWebPwaUpdateNow,
  checkWebPwaUpdateNow,
  initWebPwaUpdater,
  isWebPwaRuntime,
  WebUpdateInfo,
} from './lib/pwaUpdater';
import { playAlarmTone } from './lib/sound';
import {
  loadDeletedNoteIds,
  loadDiagrams,
  loadNotes,
  loadProjects,
  loadSettings,
  PRESET_CATEGORIES,
  saveDeletedNoteIds,
  saveDiagrams,
  saveNotes,
  saveProjects,
  saveSettings,
} from './lib/storage';
import { NoteCard } from './components/NoteCard';
import { NoteEditorModal } from './components/NoteEditorModal';
import { CalendarView } from './components/CalendarView';
import { RemindersView } from './components/RemindersView';
import { ProjectsView } from './components/ProjectsView';
import { DiagramsView } from './components/DiagramsView';
import { PersistentAlarmModal } from './components/PersistentAlarmModal';
import { QuickVoiceModal } from './components/QuickVoiceModal';
import { SettingsModal, SettingsTab } from './components/SettingsModal';
import {
  computeReleaseNotesSignature,
  hasSeenReleaseNotes,
  markReleaseNotesSeen,
  ReleaseNotesModal,
} from './components/ReleaseNotesModal';
import {
  getLocaleForLanguage,
  getLocalizedCategoryName,
  getTranslations,
  resolveLanguage,
} from './lib/i18n';
import { getUiStrings } from './lib/uiStrings';
import releaseNotesText from '../RELEASE_NOTES.md?raw';
import { ConfirmDialog } from './components/ConfirmDialog';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { FilterControls } from './components/FilterControls';
import { AppGuideTour } from './components/AppGuideTour';
import {
  evaluateAutoGuideLaunch,
  getGuideUiStrings,
  getStepIdsForVersion,
  GuideActionType,
  GuideState,
  loadGuideState,
  saveGuideState,
} from './lib/appGuide';

export default function App() {
  const [settings, setSettings] = useState(loadSettings);
  const [user, setUser] = useState<GoogleAccountUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [notes, setNotes] = useState<Note[]>(() => loadNotes());
  const [projects, setProjects] = useState<Project[]>(() => loadProjects());
  const [diagrams, setDiagrams] = useState<Diagram[]>(() => loadDiagrams());
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeDiagramId, setActiveDiagramId] = useState<string | null>(null);
  const [diagramFilterProjectId, setDiagramFilterProjectId] = useState<string | null>(null);
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedColorFilter, setSelectedColorFilter] = useState<NoteColorId | 'all'>('all');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [folderFilter, setFolderFilter] = useState<FolderFilter>('notes');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingOpenVoice, setEditingOpenVoice] = useState(false);
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('general');
  const [showReleaseNotesModal, setShowReleaseNotesModal] = useState(false);
  const [releaseNotesModalMarkdown, setReleaseNotesModalMarkdown] =
    useState<string>(releaseNotesText);
  const releaseNotesSignatureRef = useRef<string | null>(null);
  const [guideState, setGuideState] = useState<GuideState>(() => loadGuideState());
  const [showAppGuide, setShowAppGuide] = useState(false);
  const [appGuideMode, setAppGuideMode] = useState<'full' | 'whats-new'>('full');
  const [appGuideNewIds, setAppGuideNewIds] = useState<string[]>([]);
  const pendingGuideAfterReleaseRef = useRef<{
    mode: 'full' | 'whats-new';
    newStepIds: string[];
  } | null>(null);
  const [showQuickVoiceModal, setShowQuickVoiceModal] = useState(false);
  const [quickVoicePreset, setQuickVoicePreset] = useState<QuickReminderPreset>('none');
  const [quickNotice, setQuickNotice] = useState<string | null>(null);
  const [alarmMinimized, setAlarmMinimized] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmPermanentDeleteId, setConfirmPermanentDeleteId] = useState<string | null>(null);
  const [confirmEmptyTrash, setConfirmEmptyTrash] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [deletedNoteIds, setDeletedNoteIds] = useState<Record<string, number>>(loadDeletedNoteIds);

  const [installedVersionInfo, setInstalledVersionInfo] = useState<{
    versionName: string;
    platform: 'android' | 'desktop' | 'web';
    isPortable: boolean;
  } | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<UpdateCheckResult | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [updateProgress, setUpdateProgress] = useState<UpdateProgressState>({
    status: 'idle',
    percent: 0,
    downloadedBytes: 0,
    totalBytes: 0,
  });
  const [dismissedUpdateTag, setDismissedUpdateTag] = useState<string | null>(null);
  const [webUpdateInfo, setWebUpdateInfo] = useState<WebUpdateInfo | null>(null);
  const [webUpdateChecked, setWebUpdateChecked] = useState(false);
  const [isApplyingWebUpdate, setIsApplyingWebUpdate] = useState(false);

  const notesRef = useRef(notes);
  notesRef.current = notes;
  const projectsRef = useRef(projects);
  projectsRef.current = projects;
  const diagramsRef = useRef(diagrams);
  diagramsRef.current = diagrams;
  const deletedNoteIdsRef = useRef(deletedNoteIds);
  deletedNoteIdsRef.current = deletedNoteIds;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const userRef = useRef(user);
  userRef.current = user;
  const accessTokenRef = useRef(accessToken);
  accessTokenRef.current = accessToken;

  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveDiagrams(diagrams);
  }, [diagrams]);

  useEffect(() => {
    applyThemeVariables(settings);
  }, [settings]);

  useEffect(() => {
    let active = true;
    let loadedUrl: string | null = null;
    void loadCustomWallpaperUrl().then((url) => {
      if (!active) {
        if (url) URL.revokeObjectURL(url);
        return;
      }
      loadedUrl = url;
      setCustomWallpaperUrl(url);
    });
    return () => {
      active = false;
      if (loadedUrl) URL.revokeObjectURL(loadedUrl);
    };
  }, []);

  const hasInitialSyncedRef = useRef(false);
  const syncInFlightRef = useRef(false);
  const primarySyncFileIdRef = useRef<string | null>(null);
  const lastRemoteModifiedTimeRef = useRef<string | null>(null);
  const lastSyncCheckAtRef = useRef(0);
  const hasPendingLocalPushRef = useRef(false);
  const localEditVersionRef = useRef(0);
  const isNotesMountEffectRef = useRef(true);
  const skipNextAutoPushRef = useRef(false);

  const openSettings = useCallback((tab: SettingsTab = 'general') => {
    setSettingsTab(tab);
    setShowSettingsModal(true);
  }, []);

  // Sync dark mode class on <html> and Android status/navigation bars
  useEffect(() => {
    const isDark = settings.theme === 'dark';
    const root = document.documentElement;
    root.lang = resolveLanguage(settings.language);
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const sysBridge = (
      window as unknown as { RenkNotAndroidSystem?: { setTheme?: (dark: boolean) => void } }
    ).RenkNotAndroidSystem;
    try {
      sysBridge?.setTheme?.(isDark);
    } catch {
      // ignore on web/desktop
    }
    saveSettings(settings);
  }, [settings]);

  // Auth listener (persistent Google session + optional silent token renewal)
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setAuthNotice(null);
        setSyncError(null);
        skipNextAutoPushRef.current = true;
        setNotes(loadNotes(signedInUser.email));
      },
      (lastUser) => {
        setUser(lastUser);
        setAccessToken(null);
      }
    );
    return unsubscribe;
  }, []);

  // Persist notes & deleted IDs locally + sync Android native alarms + desktop widget
  useEffect(() => {
    saveNotes(user?.email, notes);
    syncAndroidNativeAlarms(notes);
    notifyDesktopNotesUpdated();
  }, [notes, user]);

  useEffect(() => {
    saveDeletedNoteIds(deletedNoteIds);
  }, [deletedNoteIds]);

  // Handle launches from Android home-screen widget or reminder notification
  useEffect(() => {
    const applyLaunch = () => {
      const payload = consumeNativeLaunchPayload();
      if (!payload) return;
      if (payload.quickVoice) {
        setEditingNoteId(null);
        setQuickVoicePreset(payload.preset ?? 'none');
        setShowQuickVoiceModal(true);
      } else if (payload.openNoteId) {
        setEditingOpenVoice(false);
        setEditingNoteId(payload.openNoteId);
      }
    };

    applyLaunch();
    const onNativeLaunch = () => applyLaunch();
    window.addEventListener('renknot:native-launch', onNativeLaunch);
    return () => window.removeEventListener('renknot:native-launch', onNativeLaunch);
  }, []);

  // Automatically ingest & transcribe Android background voice recordings (lock-screen/widget/tile)
  const bgVoiceIngestBusyRef = useRef(false);
  useEffect(() => {
    const ingestPendingBgVoices = async () => {
      if (bgVoiceIngestBusyRef.current) return;
      const pending = consumePendingBackgroundVoices();
      if (pending.length === 0) return;

      bgVoiceIngestBusyRef.current = true;
      const curLang = settingsRef.current.language;
      const curU = getUiStrings(curLang);
      const curLocale = getLocaleForLanguage(curLang);
      setQuickNotice(
        pending.length === 1
          ? curU.bgVoiceProcessingOne
          : curU.bgVoiceProcessingMany(pending.length)
      );

      let savedCount = 0;
      let transcribedCount = 0;

      for (const item of pending) {
        let transcript = '';
        try {
          const decoded = await transcribeAudioClip(item.dataUrl, item.mimeType);
          transcript = decoded.trim();
          if (transcript) transcribedCount += 1;
        } catch {
          // Keep audio safely even if offline or transcription fails
          transcript = '';
        }

        const createdAt = item.createdAt || Date.now();
        const dateObj = new Date(createdAt);
        const dateLabel = dateObj.toLocaleDateString(curLocale, {
          day: '2-digit',
          month: 'short',
        });
        const timeLabel = dateObj.toLocaleTimeString(curLocale, {
          hour: '2-digit',
          minute: '2-digit',
        });

        const title =
          extractFirstSentenceTitle(transcript) ||
          `${curU.bgVoiceTitlePrefix} · ${dateLabel} ${timeLabel}`;

        const newNote: Note = {
          id: `note_bg_${createdAt}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'text',
          title,
          content: transcript || curU.bgVoiceSavedContent,
          items: [],
          voiceClips: [
            {
              id: item.id,
              dataUrl: item.dataUrl,
              mimeType: item.mimeType || 'audio/mp4',
              durationSec: Math.max(1, item.durationSec || 1),
              createdAt,
              transcript: transcript || undefined,
            },
          ],
          category: settings.quickDefaultCategory || curU.qvDefaultCategory,
          color: settings.quickDefaultColor || 'purple',
          pinned: false,
          archived: false,
          trashed: false,
          trashedAt: null,
          createdAt,
          updatedAt: createdAt,
          reminder: null,
        };

        setNotes((prev) => [newNote, ...prev]);
        savedCount += 1;
      }

      if (savedCount > 0) {
        setFolderFilter('notes');
        setQuickNotice(
          transcribedCount > 0
            ? curU.bgVoiceSavedTranscribed(savedCount)
            : curU.bgVoiceSavedAudioOnly(savedCount)
        );
      }

      bgVoiceIngestBusyRef.current = false;
    };

    void ingestPendingBgVoices();
    const onResume = () => {
      void ingestPendingBgVoices();
    };
    window.addEventListener('renknot:app-resume', onResume);
    window.addEventListener('renknot:bg-voice-queued', onResume);
    return () => {
      window.removeEventListener('renknot:app-resume', onResume);
      window.removeEventListener('renknot:bg-voice-queued', onResume);
    };
  }, [settings.quickDefaultCategory, settings.quickDefaultColor]);

  // Desktop (Electron) widget/autostart preference sync & live widget action bridge
  useEffect(() => {
    void getDesktopPreferences().then((prefs) => {
      if (!prefs) return;
      setSettings((prev) =>
        prev.desktopAutoStart === prefs.autoStart &&
        prev.desktopWidgetEnabled === prefs.widgetEnabled
          ? prev
          : {
              ...prev,
              desktopAutoStart: prefs.autoStart,
              desktopWidgetEnabled: prefs.widgetEnabled,
            }
      );
    });

    const unsubPrefs = subscribeDesktopPrefsChanged((prefs) => {
      setSettings((prev) => ({
        ...prev,
        desktopAutoStart: prefs.autoStart,
        desktopWidgetEnabled: prefs.widgetEnabled,
      }));
    });

    const unsubWidgetAction = subscribeDesktopWidgetAction((payload) => {
      if (payload.action === 'new-note') {
        setShowSettingsModal(false);
        setShowQuickVoiceModal(false);
        setEditingOpenVoice(false);
        const now = Date.now();
        const newNote: Note = {
          id: `note_${now}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'text',
          title: '',
          content: '',
          items: [],
          voiceClips: [],
          color: 'yellow',
          pinned: false,
          archived: false,
          trashed: false,
          trashedAt: null,
          createdAt: now,
          updatedAt: now,
          reminder: null,
        };
        setNotes((prev) => [newNote, ...prev]);
        setFolderFilter('notes');
        setEditingNoteId(newNote.id);
      } else if (payload.action === 'quick-voice') {
        setEditingNoteId(null);
        setQuickVoicePreset('none');
        setShowQuickVoiceModal(true);
      } else if (payload.action === 'open-note' && payload.noteId) {
        setEditingOpenVoice(false);
        setEditingNoteId(payload.noteId);
      }
    });

    const reloadFromStorage = () => {
      setNotes(loadNotes(user?.email));
    };
    const unsubNotes = subscribeDesktopNotesUpdated(reloadFromStorage);
    const onStorage = (ev: StorageEvent) => {
      if (ev.key && ev.key.includes('renknot_notes')) {
        reloadFromStorage();
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      unsubPrefs();
      unsubWidgetAction();
      unsubNotes();
      window.removeEventListener('storage', onStorage);
    };
  }, [user?.email]);

  useEffect(() => {
    if (!quickNotice) return;
    const t = window.setTimeout(() => setQuickNotice(null), 5000);
    return () => window.clearTimeout(t);
  }, [quickNotice]);

  // App version info + native/desktop update progress listener + one-time What's New modal
  useEffect(() => {
    void getInstalledAppInfo().then((info) => {
      setInstalledVersionInfo({
        versionName: info.versionName,
        platform: info.platform,
        isPortable: info.isPortable,
      });

      const sig = computeReleaseNotesSignature(info.versionName, releaseNotesText);
      releaseNotesSignatureRef.current = sig;

      let skipAutoPopup = false;
      try {
        const params = new URLSearchParams(window.location.search);
        skipAutoPopup =
          params.get('quickVoice') === '1' ||
          params.get('quickVoice') === 'true' ||
          params.get('desktopWidget') === '1';
      } catch {
        skipAutoPopup = false;
      }

      const currentGuideState = loadGuideState();
      const autoGuide = evaluateAutoGuideLaunch(info.versionName, currentGuideState);

      if (!skipAutoPopup && !hasSeenReleaseNotes(sig)) {
        if (autoGuide.shouldOpen) {
          pendingGuideAfterReleaseRef.current = {
            mode: autoGuide.mode,
            newStepIds: autoGuide.newStepIds,
          };
        }
        setReleaseNotesModalMarkdown(releaseNotesText);
        setShowReleaseNotesModal(true);
      } else if (!skipAutoPopup && autoGuide.shouldOpen) {
        setAppGuideMode(autoGuide.mode);
        setAppGuideNewIds(autoGuide.newStepIds);
        window.setTimeout(() => setShowAppGuide(true), 350);
      }
    });

    const unsub = subscribeUpdateProgress((progress) => {
      setUpdateProgress(progress);
      if (progress.status === 'error' && progress.message) {
        setUpdateError(progress.message);
      }
    });
    return unsub;
  }, []);

  // Web / PWA Service Worker updater (auto-check, auto-reload on new SW, manual force-refresh)
  useEffect(() => {
    return initWebPwaUpdater((info) => {
      setWebUpdateInfo(info);
      setWebUpdateChecked(true);
    });
  }, []);

  const handleCheckUpdates = useCallback(async (repoOverride?: string) => {
    setCheckingUpdate(true);
    setUpdateError(null);
    try {
      if (isWebPwaRuntime()) {
        const webResult = await checkWebPwaUpdateNow();
        setWebUpdateInfo(webResult);
        setWebUpdateChecked(true);
        // Also softly check release downloads (APK/EXE) without failing Web/PWA check on error
        try {
          const releaseResult = await checkForGitHubUpdate(
            repoOverride ?? settingsRef.current.githubRepo
          );
          setAvailableUpdate(releaseResult);
        } catch {
          // Keep Web/PWA update check result cleanly without surfacing release network errors
        }
      } else {
        const result = await checkForGitHubUpdate(repoOverride ?? settingsRef.current.githubRepo);
        setAvailableUpdate(result);
      }
    } catch (err) {
      setUpdateError(
        err instanceof Error ? err.message : getUiStrings(settingsRef.current.language).updateCheckFailed
      );
    } finally {
      setCheckingUpdate(false);
    }
  }, []);

  const handleApplyWebUpdate = useCallback(async () => {
    setIsApplyingWebUpdate(true);
    setUpdateError(null);
    try {
      await applyWebPwaUpdateNow();
    } catch (err) {
      setIsApplyingWebUpdate(false);
      setUpdateError(
        err instanceof Error
          ? err.message
          : getUiStrings(settingsRef.current.language).webUpdateApplyFailed
      );
    }
  }, []);

  const handleStartUpdate = useCallback(async (asset: GitHubReleaseAsset) => {
    setUpdateError(null);
    try {
      await startUpdateDownloadAndInstall(asset);
    } catch (err) {
      setUpdateError(
        err instanceof Error
          ? err.message
          : getUiStrings(settingsRef.current.language).updateDownloadFailed
      );
    }
  }, []);

  // Silent startup update check when GitHub repo is configured
  useEffect(() => {
    if (settings.autoCheckUpdates === false) return;
    const repo = normalizeGitHubRepo(settings.githubRepo);
    if (!repo) return;
    const timer = window.setTimeout(() => {
      if (!navigator.onLine) return;
      void checkForGitHubUpdate(repo)
        .then((res) => {
          setAvailableUpdate(res);
        })
        .catch(() => {
          // Silent background startup check should not pop intrusive errors
        });
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [settings.autoCheckUpdates, settings.githubRepo]);

  // Persistent reminder scheduler tick (every 1s)
  useEffect(() => {
    const interval = setInterval(() => {
      const currentNow = Date.now();
      setNowMs(currentNow);

      setNotes((prev) => {
        let changed = false;
        let triggeredAny = false;
        let playSoundForAny = false;

        const next = prev.map((note) => {
          if (note.trashed || !note.reminder || !note.reminder.enabled) {
            return note;
          }
          if (shouldReminderFireNow(note.reminder, currentNow)) {
            changed = true;
            triggeredAny = true;
            if (note.reminder.soundEnabled) {
              playSoundForAny = true;
            }
            sendBrowserNotification(note);
            return {
              ...note,
              reminder: {
                ...note.reminder,
                isRinging: true,
                ringCount: (note.reminder.ringCount || 0) + 1,
                lastTriggeredAt: currentNow,
                snoozedUntil: null,
              },
            };
          }
          return note;
        });

        if (triggeredAny) {
          setAlarmMinimized(false);
          if (playSoundForAny) {
            playAlarmTone(settings.alarmTone);
          }
        }
        return changed ? next : prev;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [settings.alarmTone]);

  const handleReAuthNeeded = useCallback(() => {
    clearAccessToken();
    setAccessToken(null);
    setAuthNotice(getUiStrings(settingsRef.current.language).driveSessionExpired);
  }, []);

  const runTwoWaySync = useCallback(
    async (notifySuccess = false, forceDownload = false) => {
      const currentToken = accessTokenRef.current;
      const currentUser = userRef.current;
      if (!currentToken || !currentUser || syncInFlightRef.current) return;

      syncInFlightRef.current = true;
      lastSyncCheckAtRef.current = Date.now();
      const startVersion = localEditVersionRef.current;
      setIsSyncing(true);
      setSyncError(null);

      const attempt = async (tokenToUse: string) => {
        const result = await syncNotesWithDrive(
          tokenToUse,
          notesRef.current,
          settingsRef.current,
          currentUser.email,
          {
            knownRemoteModifiedTime: lastRemoteModifiedTimeRef.current,
            hasPendingLocalChanges: hasPendingLocalPushRef.current,
            forceDownload,
            localDeletedIds: deletedNoteIdsRef.current,
            localProjects: projectsRef.current,
            localDiagrams: diagramsRef.current,
          }
        );
        primarySyncFileIdRef.current = result.syncFile.id;
        lastRemoteModifiedTimeRef.current = result.syncFile.modifiedTime;
        hasPendingLocalPushRef.current = localEditVersionRef.current !== startVersion;

        if (!result.skippedDownload) {
          setDeletedNoteIds(result.mergedDeletedIds);
          if (result.localChanged && localEditVersionRef.current === startVersion) {
            skipNextAutoPushRef.current = true;
            setNotes(result.mergedNotes);
            if (result.mergedProjects) setProjects(result.mergedProjects);
            if (result.mergedDiagrams) setDiagrams(result.mergedDiagrams);
          }
        }
        setSettings((s) => ({ ...s, lastGoogleSyncAt: result.syncedAt }));
        if (notifySuccess) {
          setQuickNotice(getUiStrings(settingsRef.current.language).syncDoneNotice);
        }
      };

      try {
        await attempt(currentToken);
      } catch (err) {
        if (err instanceof DriveAuthExpiredError) {
          const refreshed = await trySilentGoogleRefresh(currentUser.email);
          if (refreshed) {
            setUser(refreshed.user);
            setAccessToken(refreshed.accessToken);
            try {
              await attempt(refreshed.accessToken);
              return;
            } catch (retryErr) {
              setSyncError(
                retryErr instanceof Error
                  ? retryErr.message
                  : getUiStrings(settingsRef.current.language).syncFailed
              );
              return;
            }
          }
          handleReAuthNeeded();
          return;
        }
        setSyncError(
          err instanceof Error
            ? err.message
            : getUiStrings(settingsRef.current.language).syncFailed
        );
      } finally {
        syncInFlightRef.current = false;
        setIsSyncing(false);
      }
    },
    [handleReAuthNeeded]
  );

  const flushLocalPushToDrive = useCallback(async () => {
    const token = accessTokenRef.current;
    const currentUser = userRef.current;
    if (syncInFlightRef.current || !token || !currentUser || !hasPendingLocalPushRef.current) {
      return;
    }

    syncInFlightRef.current = true;
    const startVersion = localEditVersionRef.current;
    setIsSyncing(true);
    setSyncError(null);

    const attemptPush = async (tokenToUse: string) => {
      const res = await pushAutoSyncToDrive(
        tokenToUse,
        notesRef.current,
        settingsRef.current,
        currentUser.email,
        primarySyncFileIdRef.current,
        deletedNoteIdsRef.current,
        projectsRef.current,
        diagramsRef.current
      );
      primarySyncFileIdRef.current = res.syncFile.id;
      lastRemoteModifiedTimeRef.current = res.syncFile.modifiedTime;
      hasPendingLocalPushRef.current = localEditVersionRef.current !== startVersion;
      setSettings((s) => ({ ...s, lastGoogleSyncAt: res.syncedAt }));
    };

    try {
      await attemptPush(token);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        const refreshed = await trySilentGoogleRefresh(currentUser.email);
        if (refreshed) {
          setUser(refreshed.user);
          setAccessToken(refreshed.accessToken);
          try {
            await attemptPush(refreshed.accessToken);
            return;
          } catch {
            // fall through below
          }
        }
        handleReAuthNeeded();
        return;
      }
      setSyncError(
        err instanceof Error
          ? err.message
          : getUiStrings(settingsRef.current.language).autoSyncError
      );
    } finally {
      syncInFlightRef.current = false;
      setIsSyncing(false);
      if (hasPendingLocalPushRef.current && accessTokenRef.current && settingsRef.current.autoGoogleSync) {
        window.setTimeout(() => {
          void flushLocalPushToDrive();
        }, 400);
      }
    }
  }, [handleReAuthNeeded]);

  // Automatic startup sync once Google session is active
  useEffect(() => {
    if (user && accessToken && settings.autoGoogleSync && !hasInitialSyncedRef.current) {
      hasInitialSyncedRef.current = true;
      void runTwoWaySync(false, true);
    }
  }, [user, accessToken, settings.autoGoogleSync, runTwoWaySync]);

  // Fast 1s debounced background push whenever local notes or deletions change
  useEffect(() => {
    if (isNotesMountEffectRef.current) {
      isNotesMountEffectRef.current = false;
      return;
    }
    if (skipNextAutoPushRef.current) {
      skipNextAutoPushRef.current = false;
      return;
    }

    localEditVersionRef.current += 1;
    hasPendingLocalPushRef.current = true;

    if (!user || !accessToken || !settings.autoGoogleSync || !hasInitialSyncedRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      void flushLocalPushToDrive();
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [notes, deletedNoteIds, user, accessToken, settings.autoGoogleSync, flushLocalPushToDrive]);

  // Real-time live cross-device sync: poll every 8s while visible & sync immediately on resume/focus/online
  useEffect(() => {
    if (!user || !accessToken || !settings.autoGoogleSync) return;

    const triggerCheck = () => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - lastSyncCheckAtRef.current < 1500) return;
      void runTwoWaySync(false, false);
    };

    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runTwoWaySync(false, false);
      }
    }, 8000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerCheck();
      } else if (hasPendingLocalPushRef.current) {
        void flushLocalPushToDrive();
      }
    };

    const onPageHide = () => {
      if (hasPendingLocalPushRef.current) {
        void flushLocalPushToDrive();
      }
    };

    window.addEventListener('focus', triggerCheck);
    window.addEventListener('online', triggerCheck);
    window.addEventListener('renknot:app-resume', triggerCheck);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      window.clearInterval(pollInterval);
      window.removeEventListener('focus', triggerCheck);
      window.removeEventListener('online', triggerCheck);
      window.removeEventListener('renknot:app-resume', triggerCheck);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [user, accessToken, settings.autoGoogleSync, runTwoWaySync, flushLocalPushToDrive]);

  // Android hardware/gesture Back button handler: closes open overlays/pages before exiting
  useEffect(() => {
    const win = window as unknown as { __renknotHandleAndroidBack?: () => boolean };
    win.__renknotHandleAndroidBack = () => {
      const backEvent = new CustomEvent('renknot:android-back', { cancelable: true });
      const notPrevented = window.dispatchEvent(backEvent);
      if (!notPrevented) {
        return true;
      }
      if (confirmPermanentDeleteId !== null) {
        setConfirmPermanentDeleteId(null);
        return true;
      }
      if (confirmEmptyTrash) {
        setConfirmEmptyTrash(false);
        return true;
      }
      if (showQuickVoiceModal) {
        setShowQuickVoiceModal(false);
        return true;
      }
      if (editingNoteId !== null) {
        setEditingNoteId(null);
        setEditingOpenVoice(false);
        return true;
      }
      if (showSettingsModal) {
        setShowSettingsModal(false);
        return true;
      }
      if (notesRef.current.some((n) => !n.trashed && n.reminder?.enabled && n.reminder?.isRinging) && !alarmMinimized) {
        setAlarmMinimized(true);
        return true;
      }
      if (showNewMenu) {
        setShowNewMenu(false);
        return true;
      }
      if (showFilterMenu) {
        setShowFilterMenu(false);
        return true;
      }
      if (showMobileMenu) {
        setShowMobileMenu(false);
        return true;
      }
      if (folderFilter !== 'notes') {
        setFolderFilter('notes');
        return true;
      }
      if (settings.viewMode !== 'grid') {
        setSettings((s) => ({ ...s, viewMode: 'grid' }));
        return true;
      }
      if (
        searchQuery.trim() !== '' ||
        selectedColorFilter !== 'all' ||
        selectedCategoryFilter !== 'all'
      ) {
        setSearchQuery('');
        setSelectedColorFilter('all');
        setSelectedCategoryFilter('all');
        return true;
      }
      return false;
    };

    return () => {
      delete win.__renknotHandleAndroidBack;
    };
  }, [
    confirmPermanentDeleteId,
    confirmEmptyTrash,
    showQuickVoiceModal,
    editingNoteId,
    showSettingsModal,
    alarmMinimized,
    showNewMenu,
    showFilterMenu,
    showMobileMenu,
    folderFilter,
    settings.viewMode,
    searchQuery,
    selectedColorFilter,
    selectedCategoryFilter,
  ]);

  const handleLogin = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      hasInitialSyncedRef.current = false;
      primarySyncFileIdRef.current = null;
      lastRemoteModifiedTimeRef.current = null;
      setUser(result.user);
      setAccessToken(result.accessToken);
      skipNextAutoPushRef.current = true;
      setNotes(loadNotes(result.user.email));
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : '';
      const lower = rawMessage.toLowerCase();
      const curU = getUiStrings(settingsRef.current.language);
      const message =
        lower.includes('access_denied') || lower.includes('403')
          ? curU.googleAccessDeniedNotice
          : rawMessage.includes('popup') || rawMessage.includes('Açılır pencere')
          ? curU.popupBlockedNotice
          : rawMessage || curU.googleConnectFailed;
      setAuthNotice(message);
      openSettings('sync');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSwitchAccount = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await switchGoogleAccount();
      hasInitialSyncedRef.current = false;
      primarySyncFileIdRef.current = null;
      lastRemoteModifiedTimeRef.current = null;
      setUser(result.user);
      setAccessToken(result.accessToken);
      skipNextAutoPushRef.current = true;
      setNotes(loadNotes(result.user.email));
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : '';
      const lower = rawMessage.toLowerCase();
      const curU = getUiStrings(settingsRef.current.language);
      setAuthNotice(
        lower.includes('access_denied') || lower.includes('403')
          ? curU.googleAccessDeniedNotice
          : rawMessage || curU.accountSwitchCanceled
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    hasInitialSyncedRef.current = false;
    primarySyncFileIdRef.current = null;
    lastRemoteModifiedTimeRef.current = null;
    hasPendingLocalPushRef.current = false;
    setUser(null);
    setAccessToken(null);
    setAuthNotice(null);
    setSyncError(null);
  };

  const toggleTheme = () => {
    setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }));
  };

  const setViewMode = (viewMode: ViewMode) => {
    setSettings((s) => ({ ...s, viewMode }));
  };

  const createNote = (
    type: NoteType,
    prefillDate?: string,
    openVoice = false,
    projectId?: string | null
  ) => {
    const now = Date.now();
    const defaultColor: NoteColorId =
      selectedColorFilter !== 'all'
        ? selectedColorFilter
        : openVoice
        ? 'purple'
        : type === 'checklist'
        ? 'green'
        : 'yellow';

    const reminder = prefillDate
      ? {
          ...createDefaultReminder(),
          scheduleType: 'once' as const,
          date: prefillDate,
        }
      : null;

    const newNote: Note = {
      id: `note_${now}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      title: '',
      content: '',
      items: [],
      voiceClips: [],
      color: defaultColor,
      pinned: false,
      archived: false,
      trashed: false,
      trashedAt: null,
      createdAt: now,
      updatedAt: now,
      reminder,
      projectId: projectId ?? null,
    };

    setNotes((prev) => [newNote, ...prev]);
    setFolderFilter('notes');
    setEditingOpenVoice(openVoice);
    setEditingNoteId(newNote.id);
    setShowNewMenu(false);
  };

  const handleCreateQuickNoteOnDate = (
    title: string,
    color: NoteColorId,
    dateStr: string
  ) => {
    const now = Date.now();
    const newNote: Note = {
      id: `note_${now}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'text',
      title,
      content: '',
      items: [],
      voiceClips: [],
      color,
      pinned: false,
      archived: false,
      trashed: false,
      trashedAt: null,
      createdAt: now,
      updatedAt: now,
      reminder: {
        ...createDefaultReminder(),
        scheduleType: 'once',
        date: dateStr,
        enabled: true,
      },
    };
    setNotes((prev) => [newNote, ...prev]);
    setQuickNotice(getFeatureStrings(settings.language).quickCalCreatedToast(dateStr.split('-').reverse().join('.')));
  };

  const handleMoveNoteToDate = (noteId: string, dateStr: string) => {
    const now = Date.now();
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId) return n;
        const baseRem = n.reminder ?? createDefaultReminder();
        return {
          ...n,
          updatedAt: now,
          reminder: {
            ...baseRem,
            enabled: true,
            scheduleType: baseRem.scheduleType === 'interval' ? 'once' : baseRem.scheduleType,
            date: dateStr,
          },
        };
      })
    );
  };

  const handleDropFilesOnCard = async (noteId: string, fileList: FileList) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    const added: NoteAttachment[] = [];
    for (const file of files) {
      try {
        added.push(await fileToNoteAttachment(file));
      } catch {
        // ignore individual attachment errors
      }
    }
    if (added.length === 0) return;
    const now = Date.now();
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? {
              ...n,
              attachments: [...(n.attachments ?? []), ...added],
              updatedAt: now,
            }
          : n
      )
    );
    setQuickNotice(getFeatureStrings(settings.language).filesAttachedToast(added.length));
  };

  const handleSaveProject = (project: Project) => {
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === project.id);
      return exists ? prev.map((p) => (p.id === project.id ? project : p)) : [project, ...prev];
    });
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    setNotes((prev) =>
      prev.map((n) => (n.projectId === projectId ? { ...n, projectId: null, updatedAt: Date.now() } : n))
    );
    setDiagrams((prev) =>
      prev.map((d) => (d.projectId === projectId ? { ...d, projectId: null, updatedAt: Date.now() } : d))
    );
  };

  const handleAssignNoteToProject = (noteId: string, projectId: string | null) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === noteId ? { ...n, projectId, updatedAt: Date.now() } : n))
    );
  };

  const handleSaveDiagram = (diagram: Diagram) => {
    setDiagrams((prev) => {
      const exists = prev.some((d) => d.id === diagram.id);
      return exists ? prev.map((d) => (d.id === diagram.id ? diagram : d)) : [diagram, ...prev];
    });
  };

  const handleDeleteDiagram = (diagramId: string) => {
    setDiagrams((prev) => prev.filter((d) => d.id !== diagramId));
  };

  const handleCreateDiagramInProject = (projectId: string) => {
    const now = Date.now();
    const proj = projects.find((p) => p.id === projectId);
    const next: Diagram = {
      id: `diag_${now}_${Math.random().toString(36).slice(2, 6)}`,
      title: proj ? `${proj.name} — Diyagram` : 'Yeni Diyagram',
      projectId,
      layout: 'flow',
      nodes: [
        {
          id: `node_${now}_1`,
          label: proj?.name || getFeatureStrings(settings.language).diagramNodeDefault,
          x: 340,
          y: 100,
          width: 190,
          height: 58,
          shape: 'ellipse',
          color: proj?.color || 'blue',
        },
      ],
      edges: [],
      createdAt: now,
      updatedAt: now,
    };
    handleSaveDiagram(next);
    setDiagramFilterProjectId(projectId);
    setActiveDiagramId(next.id);
    setViewMode('diagrams');
  };

  const handleAutoGenerateProjectDiagram = (project: Project) => {
    const pNotes = notes.filter((n) => !n.trashed && n.projectId === project.id);
    const generated = generateDiagramFromProject(project, pNotes, 'mindmap');
    handleSaveDiagram(generated);
    setDiagramFilterProjectId(project.id);
    setActiveDiagramId(generated.id);
    setViewMode('diagrams');
  };

  const handleQuickVoiceSave = (newNote: Note, noticeMessage: string) => {
    const titledNote = applyAutoTitleIfNeeded(
      newNote,
      settings.autoTitleFromContent !== false
    );
    setNotes((prev) => [titledNote, ...prev]);
    setFolderFilter('notes');
    setQuickNotice(noticeMessage);
    if (titledNote.reminder?.enabled) {
      requestAndroidNotificationPermissionIfNeeded();
    }
  };

  const handleSaveNote = (updated: Note) => {
    setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
  };

  const handleTogglePin = (noteId: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId ? { ...n, pinned: !n.pinned, updatedAt: Date.now() } : n
      )
    );
  };

  const handleToggleChecklistItem = (noteId: string, itemId: string) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId) return n;
        let items = n.items.map((item) =>
          item.id === itemId ? { ...item, checked: !item.checked } : item
        );
        if (settings.moveCheckedToBottom) {
          items = [...items.filter((i) => !i.checked), ...items.filter((i) => i.checked)];
        }
        return { ...n, items, updatedAt: Date.now() };
      })
    );
  };

  const handleArchiveNote = (noteId: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? { ...n, archived: !n.archived, pinned: false, updatedAt: Date.now() }
          : n
      )
    );
  };

  const handleTrashNote = (noteId: string) => {
    const now = Date.now();
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? {
              ...n,
              trashed: true,
              trashedAt: now,
              updatedAt: now,
              pinned: false,
              reminder: n.reminder
                ? { ...n.reminder, enabled: false, isRinging: false }
                : null,
            }
          : n
      )
    );
  };

  const handleRestoreFromTrash = (noteId: string) => {
    setDeletedNoteIds((prev) => {
      if (!(noteId in prev)) return prev;
      const next = { ...prev };
      delete next[noteId];
      return next;
    });
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? { ...n, trashed: false, trashedAt: null, updatedAt: Date.now() }
          : n
      )
    );
  };

  const handlePermanentDelete = (noteId: string) => {
    const target = notesRef.current.find((n) => n.id === noteId);
    const attIds = (target?.attachments ?? []).map((a) => a.id);
    if (attIds.length > 0) {
      void deleteAttachmentBlobs(attIds);
    }
    const now = Date.now();
    setDeletedNoteIds((prev) => ({ ...prev, [noteId]: now }));
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
    setConfirmPermanentDeleteId(null);
  };

  const handleEmptyTrash = () => {
    const now = Date.now();
    const trashedNotes = notesRef.current.filter((n) => n.trashed);
    const trashedIds = trashedNotes.map((n) => n.id);
    const attIds = trashedNotes.flatMap((n) => (n.attachments ?? []).map((a) => a.id));
    if (attIds.length > 0) {
      void deleteAttachmentBlobs(attIds);
    }
    if (trashedIds.length > 0) {
      setDeletedNoteIds((prev) => {
        const next = { ...prev };
        for (const id of trashedIds) {
          next[id] = now;
        }
        return next;
      });
    }
    setNotes((prev) => prev.filter((n) => !n.trashed));
    setConfirmEmptyTrash(false);
  };

  const handleCancelAlarm = (noteId: string) => {
    const currentNow = Date.now();
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId || !n.reminder) return n;
        const isOneTime = n.reminder.scheduleType === 'once';
        return {
          ...n,
          updatedAt: currentNow,
          reminder: {
            ...n.reminder,
            enabled: isOneTime ? false : n.reminder.enabled,
            isRinging: false,
            ringCount: 0,
            snoozedUntil: null,
            canceledAt: currentNow,
          },
        };
      })
    );
  };

  const handleSnoozeAlarm = (noteId: string, minutes: number) => {
    const now = Date.now();
    const snoozeTarget = now + minutes * 60_000;
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId || !n.reminder) return n;
        return {
          ...n,
          updatedAt: now,
          reminder: {
            ...n.reminder,
            isRinging: false,
            snoozedUntil: snoozeTarget,
          },
        };
      })
    );
  };

  const handleToggleReminderEnabled = (noteId: string) => {
    const now = Date.now();
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId || !n.reminder) return n;
        const nextEnabled = !n.reminder.enabled;
        return {
          ...n,
          updatedAt: now,
          reminder: {
            ...n.reminder,
            enabled: nextEnabled,
            isRinging: false,
            snoozedUntil: null,
            canceledAt: nextEnabled ? null : now,
          },
        };
      })
    );
  };

  const handleRestoreFromBackup = (
    restoredNotes: Note[],
    mode: 'replace' | 'merge',
    restoredProjects?: Project[],
    restoredDiagrams?: Diagram[]
  ) => {
    if (mode === 'replace') {
      setNotes(restoredNotes);
      if (Array.isArray(restoredProjects)) setProjects(restoredProjects);
      if (Array.isArray(restoredDiagrams)) setDiagrams(restoredDiagrams);
      return;
    }
    setNotes((prev) => {
      const map = new Map<string, Note>();
      for (const existing of prev) {
        map.set(existing.id, existing);
      }
      for (const incoming of restoredNotes) {
        const existing = map.get(incoming.id);
        if (!existing || incoming.updatedAt > existing.updatedAt) {
          map.set(incoming.id, incoming);
        }
      }
      return Array.from(map.values());
    });
    if (Array.isArray(restoredProjects) && restoredProjects.length > 0) {
      setProjects((prev) => {
        const map = new Map(prev.map((p) => [p.id, p]));
        for (const p of restoredProjects) {
          const prevP = map.get(p.id);
          if (!prevP || p.updatedAt > prevP.updatedAt) map.set(p.id, p);
        }
        return Array.from(map.values());
      });
    }
    if (Array.isArray(restoredDiagrams) && restoredDiagrams.length > 0) {
      setDiagrams((prev) => {
        const map = new Map(prev.map((d) => [d.id, d]));
        for (const d of restoredDiagrams) {
          const prevD = map.get(d.id);
          if (!prevD || d.updatedAt > prevD.updatedAt) map.set(d.id, d);
        }
        return Array.from(map.values());
      });
    }
  };

  // Filtered & sorted notes for board views
  const folderCounts = useMemo<Record<FolderFilter, number>>(() => {
    let active = 0;
    let archived = 0;
    let trashed = 0;
    for (const n of notes) {
      if (n.trashed) trashed += 1;
      else if (n.archived) archived += 1;
      else active += 1;
    }
    return { notes: active, archive: archived, trash: trashed };
  }, [notes]);

  const folderNotes = useMemo(() => {
    return notes.filter((n) => {
      if (folderFilter === 'trash') return n.trashed;
      if (folderFilter === 'archive') return !n.trashed && n.archived;
      return !n.trashed && !n.archived;
    });
  }, [notes, folderFilter]);

  const colorCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of NOTE_COLORS) counts[c.id] = 0;
    for (const n of folderNotes) {
      counts[n.color] = (counts[n.color] || 0) + 1;
    }
    return counts;
  }, [folderNotes]);

  const activeFilterCount =
    (folderFilter !== 'notes' ? 1 : 0) +
    (selectedColorFilter !== 'all' ? 1 : 0) +
    (selectedCategoryFilter !== 'all' ? 1 : 0);

  const resetAllFilters = useCallback(() => {
    setFolderFilter('notes');
    setSelectedColorFilter('all');
    setSelectedCategoryFilter('all');
  }, []);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(PRESET_CATEGORIES);
    for (const c of settings.customCategories ?? []) {
      if (c.trim()) set.add(c.trim());
    }
    for (const n of notes) {
      if (n.category?.trim()) {
        set.add(n.category.trim());
      }
    }
    return Array.from(set);
  }, [notes, settings.customCategories]);

  const handleAddCustomCategory = useCallback((cat: string) => {
    const trimmed = cat.trim();
    if (!trimmed) return;
    setSettings((s) => {
      const existing = s.customCategories ?? [];
      if (existing.includes(trimmed) || PRESET_CATEGORIES.includes(trimmed)) {
        return s;
      }
      return {
        ...s,
        customCategories: [...existing, trimmed],
      };
    });
  }, []);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const colorOrder = NOTE_COLORS.map((c) => c.id);

    return folderNotes
      .filter((n) => {
        if (selectedColorFilter !== 'all' && n.color !== selectedColorFilter) {
          return false;
        }
        if (
          selectedCategoryFilter !== 'all' &&
          (n.category || '').trim() !== selectedCategoryFilter
        ) {
          return false;
        }
        if (!q) return true;
        const inTitle = n.title.toLowerCase().includes(q);
        const inBody = n.content.toLowerCase().includes(q);
        const inItems = n.items.some((i) => i.text.toLowerCase().includes(q));
        const inVoice = (n.voiceClips ?? []).some((v) =>
          (v.transcript ?? '').toLowerCase().includes(q)
        );
        const inAtt = (n.attachments ?? []).some((a) =>
          a.name.toLowerCase().includes(q)
        );
        const inCat =
          (n.category ?? '').toLowerCase().includes(q) ||
          getLocalizedCategoryName(n.category, settings.language)
            .toLowerCase()
            .includes(q);
        const inColor = getNoteColorTheme(n.color).name.toLowerCase().includes(q);
        return inTitle || inBody || inItems || inVoice || inAtt || inCat || inColor;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        switch (settings.sortBy) {
          case 'created':
            return b.createdAt - a.createdAt;
          case 'title':
            return (a.title || t.untitledNote).localeCompare(
              b.title || t.untitledNote,
              getLocaleForLanguage(settings.language)
            );
          case 'color':
            return colorOrder.indexOf(a.color) - colorOrder.indexOf(b.color);
          case 'reminder': {
            const aRem = a.reminder?.enabled ? 0 : 1;
            const bRem = b.reminder?.enabled ? 0 : 1;
            if (aRem !== bRem) return aRem - bRem;
            return b.updatedAt - a.updatedAt;
          }
          case 'updated':
          default:
            return b.updatedAt - a.updatedAt;
        }
      });
  }, [folderNotes, searchQuery, selectedColorFilter, selectedCategoryFilter, settings.sortBy]);

  const groupedByColor = useMemo(() => {
    return NOTE_COLORS.map((colorTheme) => ({
      colorTheme,
      items: filteredNotes.filter((n) => n.color === colorTheme.id),
    })).filter((group) => group.items.length > 0);
  }, [filteredNotes]);

  const ringingNotes = useMemo(
    () => notes.filter((n) => !n.trashed && n.reminder?.enabled && n.reminder?.isRinging),
    [notes]
  );

  const activeReminderCount = useMemo(
    () => notes.filter((n) => !n.trashed && n.reminder?.enabled).length,
    [notes]
  );

  const editingNote = useMemo(
    () => notes.find((n) => n.id === editingNoteId) ?? null,
    [notes, editingNoteId]
  );

  const isBoardView =
    settings.viewMode === 'grid' ||
    settings.viewMode === 'list' ||
    settings.viewMode === 'color-groups';

  const activeColorMeta =
    selectedColorFilter !== 'all'
      ? NOTE_COLORS.find((c) => c.id === selectedColorFilter) ?? null
      : null;

  const _tNav = getTranslations(settings.language);
  const _uNav = getUiStrings(settings.language);
  const folderLabel =
    folderFilter === 'archive'
      ? _tNav.folderArchiveShort
      : folderFilter === 'trash'
      ? _tNav.folderTrashShort
      : _uNav.activeFolder;

  const navItems: Array<{
    id: ViewMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    isActive: boolean;
    count?: number;
  }> = [
    {
      id: settings.viewMode === 'list' ? 'list' : 'grid',
      label: _tNav.notes,
      icon: LayoutGrid,
      isActive: settings.viewMode === 'grid' || settings.viewMode === 'list',
    },
    {
      id: 'color-groups',
      label: _uNav.colorGroups,
      icon: Palette,
      isActive: settings.viewMode === 'color-groups',
    },
    {
      id: 'projects',
      label: getFeatureStrings(settings.language).navProjects,
      icon: FolderKanban,
      isActive: settings.viewMode === 'projects',
    },
    {
      id: 'diagrams',
      label: getFeatureStrings(settings.language).navDiagrams,
      icon: GitBranch,
      isActive: settings.viewMode === 'diagrams',
    },
    {
      id: 'calendar',
      label: getTranslations(settings.language).calendar,
      icon: Calendar,
      isActive: settings.viewMode === 'calendar',
    },
    {
      id: 'reminders',
      label: getTranslations(settings.language).reminders,
      icon: Bell,
      isActive: settings.viewMode === 'reminders',
      count: activeReminderCount,
    },
  ];
  const t = getTranslations(settings.language);
  const isDarkTheme = settings.theme === 'dark';
  const resolvedBgTint = resolveBackgroundTint(settings);
  const hasWallpaper = (settings.wallpaperPreset ?? 'none') !== 'none';
  const wallpaperStyle = hasWallpaper
    ? getWallpaperCssStyle(settings.wallpaperPreset, isDarkTheme, customWallpaperUrl)
    : undefined;
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  return (
    <div
      className="relative min-h-screen flex flex-col text-stone-900 dark:text-stone-100 transition-colors"
      style={{ backgroundColor: resolvedBgTint }}
    >
      {/* Global Theme Wallpaper Layer */}
      {hasWallpaper && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-300"
          style={{
            ...wallpaperStyle,
            opacity: (settings.wallpaperOpacity ?? 35) / 100,
            filter: settings.wallpaperBlur ? `blur(${settings.wallpaperBlur}px)` : undefined,
          }}
        />
      )}
      {/* Clean Single-Row Top Bar */}
      <header className="sticky top-0 z-30 bg-white/85 dark:bg-black/85 backdrop-blur-md border-b border-stone-200 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Mobile Hamburger + Brand */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-tour="mobile-menu"
              onClick={() => setShowMobileMenu(true)}
              aria-label={t.menu}
              className="md:hidden min-h-[40px] min-w-[40px] -ml-1.5 rounded-xl text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center justify-center transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setViewMode('grid');
                setFolderFilter('notes');
              }}
              className="font-display font-extrabold text-lg sm:text-xl tracking-tight text-stone-900 dark:text-stone-50 whitespace-nowrap shrink-0 flex items-center gap-2"
            >
              <img
                src="/renknot-icon.png"
                alt="RenkNot"
                className="w-7 h-7 rounded-lg shrink-0 object-cover"
              />
              <span>RenkNot</span>
            </button>
          </div>

          {/* Zone 2: Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                data-tour={`nav-${item.id}`}
                onClick={() => setViewMode(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  item.isActive
                    ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-50 font-semibold'
                    : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                {item.count !== undefined ? `${item.label} (${item.count})` : item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Compact Utility Icons */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              data-tour="guide-btn"
              onClick={() => {
                const ver = installedVersionInfo?.versionName ?? '1.3.0';
                setAppGuideNewIds(getStepIdsForVersion(ver));
                setAppGuideMode('full');
                setShowAppGuide(true);
              }}
              aria-label={getGuideUiStrings(settings.language).headerHelpTooltip}
              title={getGuideUiStrings(settings.language).headerHelpTooltip}
              className="min-h-[40px] min-w-[40px] rounded-xl text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 hover:text-amber-600 dark:hover:text-amber-400 flex items-center justify-center transition-colors shrink-0"
            >
              <HelpCircle className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              data-tour="settings-btn"
              onClick={() => openSettings('general')}
              aria-label={t.settings}
              title={t.settingsTitle}
              className="relative min-h-[40px] min-w-[40px] sm:px-3 rounded-xl text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              {isSyncing ? (
                <RefreshCw className="w-[18px] h-[18px] text-emerald-600 dark:text-emerald-400 animate-spin" />
              ) : (
                <Settings className="w-[18px] h-[18px]" />
              )}
              <span className="hidden sm:inline">{t.settings}</span>
              {(!isWebPwaRuntime() && availableUpdate?.hasUpdate) || webUpdateInfo?.hasUpdate ? (
                <span
                  className="w-2 h-2 rounded-full bg-amber-500 shrink-0 sm:static absolute top-2 right-2"
                />
              ) : user && accessToken ? (
                <span
                  className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 sm:static absolute top-2 right-2"
                />
              ) : null}
            </button>

            <button
              type="button"
              data-tour="theme-toggle"
              onClick={toggleTheme}
              aria-label={settings.theme === 'dark' ? t.lightTheme : t.darkTheme}
              title={settings.theme === 'dark' ? t.lightTheme : t.darkTheme}
              className="min-h-[40px] min-w-[40px] rounded-xl text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center justify-center transition-colors shrink-0"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-[18px] h-[18px] text-amber-400" />
              ) : (
                <Moon className="w-[18px] h-[18px]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Hamburger Drawer */}
      {showMobileMenu && (
        <div className="fixed inset-0 z-50 md:hidden flex" role="dialog" aria-modal="true" aria-label={t.menu}>
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setShowMobileMenu(false)}
          />
          <aside className="relative w-[300px] max-w-[85vw] h-full bg-white dark:bg-[#050505] border-r border-stone-200 dark:border-white/10 shadow-2xl flex flex-col">
            <div className="px-5 h-14 border-b border-stone-200 dark:border-white/10 flex items-center justify-between shrink-0">
              <div className="font-display font-extrabold text-lg tracking-tight text-stone-900 dark:text-stone-50 flex items-center gap-2">
                <img
                  src="/renknot-icon.png"
                  alt="RenkNot"
                  className="w-7 h-7 rounded-lg shrink-0 object-cover"
                />
                <span>RenkNot</span>
              </div>
              <button
                type="button"
                onClick={() => setShowMobileMenu(false)}
                aria-label={t.close}
                className="min-h-[40px] min-w-[40px] rounded-xl text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {/* Navigation Views */}
              <div className="space-y-1">
                <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 px-2 pb-1">
                  Sayfalar
                </p>
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setViewMode(item.id);
                        setShowMobileMenu(false);
                      }}
                      className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-sm font-medium flex items-center justify-between transition-colors ${
                        item.isActive
                          ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 font-semibold'
                          : 'text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.count !== undefined && item.count > 0 && (
                        <span className="font-mono tabular-nums text-xs opacity-75">
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-stone-200 dark:border-white/10 pt-5">
                <FilterControls
                  folderFilter={folderFilter}
                  folderCounts={folderCounts}
                  selectedColorFilter={selectedColorFilter}
                  colorCounts={colorCounts}
                  selectedCategoryFilter={selectedCategoryFilter}
                  availableCategories={availableCategories}
                  sortBy={settings.sortBy}
                  viewMode={settings.viewMode}
                  language={settings.language}
                  compact
                  onFolderChange={(folder) => {
                    setFolderFilter(folder);
                    if (!isBoardView) setViewMode('grid');
                    setShowMobileMenu(false);
                  }}
                  onColorChange={(color) => {
                    setSelectedColorFilter(color);
                    if (!isBoardView) setViewMode('grid');
                  }}
                  onCategoryChange={(cat) => {
                    setSelectedCategoryFilter(cat);
                    if (!isBoardView) setViewMode('grid');
                  }}
                  onSortChange={(sortBy) => setSettings((s) => ({ ...s, sortBy }))}
                  onViewModeChange={(mode) => {
                    setViewMode(mode);
                    setShowMobileMenu(false);
                  }}
                  onResetAll={() => {
                    resetAllFilters();
                    setShowMobileMenu(false);
                  }}
                />
              </div>
            </div>

            <div className="p-4 border-t border-stone-200 dark:border-white/10 space-y-2 shrink-0 bg-stone-50/70 dark:bg-black">
              <PWAInstallButton
                fullWidth
                language={settings.language}
                label={t.downloadsLabel}
                onOpenDownloads={() => {
                  setShowMobileMenu(false);
                  openSettings('updates');
                }}
              />
              <button
                type="button"
                onClick={() => {
                  const ver = installedVersionInfo?.versionName ?? '1.3.0';
                  setShowMobileMenu(false);
                  setAppGuideNewIds(getStepIdsForVersion(ver));
                  setAppGuideMode('full');
                  setShowAppGuide(true);
                }}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/30 text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center justify-center gap-1.5"
              >
                <HelpCircle className="w-4 h-4 shrink-0" />
                <span>{getGuideUiStrings(settings.language).drawerHelpLabel}</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    openSettings('general');
                  }}
                  className="relative min-h-[42px] px-3 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-white dark:bg-[#090909] text-xs font-semibold text-stone-800 dark:text-stone-100 flex items-center justify-center gap-1.5"
                >
                  <Settings className="w-4 h-4" />
                  <span>{t.settings}</span>
                  {((!isWebPwaRuntime() && availableUpdate?.hasUpdate) || webUpdateInfo?.hasUpdate) && (
                    <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-800 dark:text-stone-100 flex items-center justify-center gap-1.5"
                >
                  {settings.theme === 'dark' ? (
                    <>
                      <Sun className="w-4 h-4 text-amber-400" />
                      <span>{t.lightTheme}</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-4 h-4" />
                      <span>{t.darkTheme}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 pb-28 space-y-5">
        {/* Update Available / Progress Banner */}
        {((webUpdateInfo?.hasUpdate &&
          dismissedUpdateTag !== `web:${webUpdateInfo.latestBuildId}`) ||
          (!isWebPwaRuntime() &&
            availableUpdate?.hasUpdate &&
            dismissedUpdateTag !== availableUpdate.latestVersion) ||
          updateProgress.status === 'downloading' ||
          updateProgress.status === 'installing' ||
          updateProgress.status === 'permission_required') && (
          <section className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-700/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-400 text-stone-950 flex items-center justify-center shrink-0">
                <ArrowUpCircle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100">
                  {updateProgress.status === 'downloading'
                    ? _uNav.updateDownloading(updateProgress.percent)
                    : updateProgress.status === 'installing'
                    ? _uNav.updateInstalling
                    : updateProgress.status === 'permission_required'
                    ? _uNav.updatePermWaiting
                    : webUpdateInfo?.hasUpdate
                    ? _uNav.newWebVersionReady(webUpdateInfo.latestVersion)
                    : _uNav.newAppVersionReady(availableUpdate?.latestVersion ?? '')}
                </p>
                <p className="text-[11px] sm:text-xs text-stone-700 dark:text-stone-300 truncate">
                  {updateProgress.status !== 'idle' && updateProgress.message
                    ? updateProgress.message
                    : webUpdateInfo?.hasUpdate
                    ? _uNav.safeRefreshHint
                    : availableUpdate?.recommendedAsset
                    ? `${availableUpdate.recommendedAsset.name} · ${formatFileSize(
                        availableUpdate.recommendedAsset.size
                      )}`
                    : `v${availableUpdate?.currentVersion ?? '1.2.2'}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {webUpdateInfo?.hasUpdate ? (
                <button
                  type="button"
                  disabled={isApplyingWebUpdate}
                  onClick={() => void handleApplyWebUpdate()}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-stone-950 text-xs font-display font-bold flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isApplyingWebUpdate ? 'animate-spin' : ''}`} />
                  <span>{isApplyingWebUpdate ? _uNav.updatingShort : _uNav.updateAndReloadShort}</span>
                </button>
              ) : (
                availableUpdate?.recommendedAsset &&
                updateProgress.status !== 'downloading' &&
                updateProgress.status !== 'installing' && (
                  <button
                    type="button"
                    onClick={() => void handleStartUpdate(availableUpdate.recommendedAsset!)}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-display font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{_uNav.updateNow}</span>
                  </button>
                )
              )}
              <button
                type="button"
                onClick={() => openSettings('updates')}
                className="min-h-[36px] px-3 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-white/80 dark:bg-stone-900/70 text-xs font-semibold text-stone-800 dark:text-stone-100 hover:bg-white dark:hover:bg-stone-800 transition-colors"
              >
                {t.tabUpdates}
              </button>
              {(webUpdateInfo?.hasUpdate || (!isWebPwaRuntime() && availableUpdate?.hasUpdate)) && (
                <button
                  type="button"
                  onClick={() =>
                    setDismissedUpdateTag(
                      webUpdateInfo?.hasUpdate
                        ? `web:${webUpdateInfo.latestBuildId}`
                        : availableUpdate?.latestVersion ?? null
                    )
                  }
                  aria-label={_uNav.closeNotice}
                  className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </section>
        )}

        {/* Minimal Single-Row Search & Filter Bar */}
        <section className="flex items-center gap-2.5">
          <div className="relative flex-1" data-tour="search-bar">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full min-h-[42px] pl-10 pr-9 py-2 rounded-xl bg-white dark:bg-[#090909] border border-stone-200 dark:border-white/15 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                aria-label={_uNav.clearSearch}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {ringingNotes.length > 0 && (
            <button
              type="button"
              onClick={() => setAlarmMinimized(false)}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <BellRing className="w-4 h-4" />
              <span className="hidden sm:inline">{ringingNotes.length} · {t.activeAlarmLabel}</span>
              <span className="sm:hidden font-mono tabular-nums">{ringingNotes.length}</span>
            </button>
          )}

          {isBoardView && (
            <div className="relative shrink-0">
              <button
                type="button"
                data-tour="filters-btn"
                onClick={() => setShowFilterMenu((v) => !v)}
                aria-expanded={showFilterMenu}
                aria-label={t.filters}
                className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-colors ${
                  activeFilterCount > 0 || showFilterMenu
                    ? 'border-stone-900 dark:border-amber-400 bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
                    : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-[#090909] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">{t.filters}</span>
                {activeFilterCount > 0 && (
                  <span className="font-mono tabular-nums text-[11px] opacity-90">
                    ({activeFilterCount})
                  </span>
                )}
              </button>

              {/* Desktop Dropdown Popover */}
              {showFilterMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40 hidden sm:block"
                    onClick={() => setShowFilterMenu(false)}
                  />
                  <div className="hidden sm:block absolute right-0 mt-2 w-[360px] rounded-2xl bg-white dark:bg-[#090909] border border-stone-200 dark:border-stone-800 shadow-2xl p-5 z-50">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-100">
                        {t.filters} & {t.viewLabel}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowFilterMenu(false)}
                        aria-label={t.close}
                        className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <FilterControls
                      folderFilter={folderFilter}
                      folderCounts={folderCounts}
                      selectedColorFilter={selectedColorFilter}
                      colorCounts={colorCounts}
                      selectedCategoryFilter={selectedCategoryFilter}
                      availableCategories={availableCategories}
                      sortBy={settings.sortBy}
                      viewMode={settings.viewMode}
                      language={settings.language}
                      onFolderChange={(folder) => setFolderFilter(folder)}
                      onColorChange={(color) => setSelectedColorFilter(color)}
                      onCategoryChange={(cat) => setSelectedCategoryFilter(cat)}
                      onSortChange={(sortBy) => setSettings((s) => ({ ...s, sortBy }))}
                      onViewModeChange={(mode) => setViewMode(mode)}
                      onResetAll={() => {
                        resetAllFilters();
                        setShowFilterMenu(false);
                      }}
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* Mobile Filter Bottom Sheet */}
        {isBoardView && showFilterMenu && (
          <div className="fixed inset-0 z-50 sm:hidden flex items-end" role="dialog" aria-modal="true" aria-label={t.filters}>
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setShowFilterMenu(false)}
            />
            <div className="relative w-full max-h-[85vh] rounded-t-3xl bg-white dark:bg-[#090909] border-t border-stone-200 dark:border-white/15 shadow-2xl flex flex-col">
              <div className="w-10 h-1 rounded-full bg-stone-300 dark:bg-stone-700 mx-auto mt-3 mb-1 shrink-0" />
              <div className="px-5 py-3 border-b border-stone-200 dark:border-white/10 flex items-center justify-between shrink-0">
                <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-100">
                  {t.filters} & {t.viewLabel}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowFilterMenu(false)}
                  aria-label={t.close}
                  className="min-h-[38px] min-w-[38px] rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="overflow-y-auto p-5">
                <FilterControls
                  folderFilter={folderFilter}
                  folderCounts={folderCounts}
                  selectedColorFilter={selectedColorFilter}
                  colorCounts={colorCounts}
                  selectedCategoryFilter={selectedCategoryFilter}
                  availableCategories={availableCategories}
                  sortBy={settings.sortBy}
                  viewMode={settings.viewMode}
                  language={settings.language}
                  onFolderChange={(folder) => setFolderFilter(folder)}
                  onColorChange={(color) => setSelectedColorFilter(color)}
                  onCategoryChange={(cat) => setSelectedCategoryFilter(cat)}
                  onSortChange={(sortBy) => setSettings((s) => ({ ...s, sortBy }))}
                  onViewModeChange={(mode) => setViewMode(mode)}
                  onResetAll={() => {
                    resetAllFilters();
                    setShowFilterMenu(false);
                  }}
                />
              </div>
              <div className="p-4 border-t border-stone-200 dark:border-white/10 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowFilterMenu(false)}
                  className="w-full min-h-[44px] rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-sm font-semibold"
                >
                  {t.done} ({filteredNotes.length})
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quiet Active Filter Context Line (only shown when non-default filter is active) */}
        {isBoardView && activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-200 dark:border-stone-800">
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
              {folderFilter !== 'notes' && (
                <span className="font-semibold text-stone-900 dark:text-stone-100">
                  {folderLabel}
                </span>
              )}
              {folderFilter !== 'notes' && (activeColorMeta || selectedCategoryFilter !== 'all') && (
                <span aria-hidden="true">·</span>
              )}
              {activeColorMeta && (
                <span className="inline-flex items-center gap-1.5 font-medium text-stone-800 dark:text-stone-200">
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/15"
                    style={{ backgroundColor: activeColorMeta.swatch }}
                  />
                  <span>{activeColorMeta.name}</span>
                </span>
              )}
              {activeColorMeta && selectedCategoryFilter !== 'all' && (
                <span aria-hidden="true">·</span>
              )}
              {selectedCategoryFilter !== 'all' && (
                <span className="font-medium text-stone-800 dark:text-stone-200">
                  {selectedCategoryFilter}
                </span>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{filteredNotes.length} not</span>
            </div>

            <div className="flex items-center gap-3">
              {folderFilter === 'trash' && folderNotes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmEmptyTrash(true)}
                  className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap"
                >
                  {t.emptyTrash}
                </button>
              )}
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-xs font-semibold text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white hover:underline whitespace-nowrap"
              >
                {t.clearFilters}
              </button>
            </div>
          </div>
        )}

        {/* Active View Content */}
        {settings.viewMode === 'projects' ? (
          <ProjectsView
            projects={projects}
            notes={notes}
            diagrams={diagrams}
            language={settings.language}
            activeProjectId={activeProjectId}
            onSelectProject={setActiveProjectId}
            onSaveProject={handleSaveProject}
            onDeleteProject={handleDeleteProject}
            onCreateNoteInProject={(projectId) => createNote('text', undefined, false, projectId)}
            onAssignNoteToProject={handleAssignNoteToProject}
            onCreateDiagramInProject={handleCreateDiagramInProject}
            onAutoGenerateProjectDiagram={handleAutoGenerateProjectDiagram}
            onOpenDiagram={(diagramId, projectId) => {
              setDiagramFilterProjectId(projectId);
              setActiveDiagramId(diagramId);
              setViewMode('diagrams');
            }}
            onOpenNote={(n) => setEditingNoteId(n.id)}
            onTogglePin={handleTogglePin}
            onToggleChecklistItem={handleToggleChecklistItem}
            onArchive={handleArchiveNote}
            onTrash={handleTrashNote}
            onRestore={handleRestoreFromTrash}
            onPermanentDelete={(id) => setConfirmPermanentDeleteId(id)}
            onDropFilesOnCard={(noteId, files) => void handleDropFilesOnCard(noteId, files)}
          />
        ) : settings.viewMode === 'diagrams' ? (
          <DiagramsView
            diagrams={diagrams}
            projects={projects}
            notes={notes}
            isDark={isDarkTheme}
            language={settings.language}
            activeDiagramId={activeDiagramId}
            filterProjectId={diagramFilterProjectId}
            onSelectDiagram={setActiveDiagramId}
            onSaveDiagram={handleSaveDiagram}
            onDeleteDiagram={handleDeleteDiagram}
            onOpenLinkedNote={(noteId) => setEditingNoteId(noteId)}
          />
        ) : settings.viewMode === 'calendar' ? (
          <CalendarView
            notes={notes}
            accessToken={accessToken}
            language={settings.language}
            onOpenNote={(n) => setEditingNoteId(n.id)}
            onCreateNoteForDate={(dateStr) => createNote('text', dateStr)}
            onCreateQuickNoteOnDate={handleCreateQuickNoteOnDate}
            onMoveNoteToDate={handleMoveNoteToDate}
            onRefreshPermissions={handleLogin}
          />
        ) : settings.viewMode === 'reminders' ? (
          <RemindersView
            notes={notes}
            nowMs={nowMs}
            language={settings.language}
            onOpenNote={(n) => setEditingNoteId(n.id)}
            onCancelAlarm={handleCancelAlarm}
            onSnoozeAlarm={handleSnoozeAlarm}
            onToggleReminderEnabled={handleToggleReminderEnabled}
            onTestSound={() => playAlarmTone(settings.alarmTone)}
          />
        ) : filteredNotes.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#090909] border border-stone-200 dark:border-white/10 p-12 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <FileText className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-bold text-lg text-stone-900 dark:text-stone-100">
                {t.noNotesTitle}
              </h3>
              <p className="text-sm text-stone-500 dark:text-stone-400 max-w-md mx-auto">
                {t.noNotesSubtitle}
              </p>
            </div>
            {folderFilter === 'notes' && !searchQuery && selectedColorFilter === 'all' && (
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => createNote('text')}
                  className="px-4 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-semibold"
                >
                  {t.textNote}
                </button>
                <button
                  type="button"
                  onClick={() => createNote('checklist')}
                  className="px-4 py-2 rounded-xl border border-stone-200 dark:border-white/15 text-xs font-semibold text-stone-700 dark:text-stone-200"
                >
                  {t.checklistNote}
                </button>
              </div>
            )}
          </div>
        ) : settings.viewMode === 'color-groups' ? (
          /* Separated by Inner Colors View */
          <div className="space-y-8">
            {groupedByColor.map(({ colorTheme, items }) => (
              <section key={colorTheme.id} className="space-y-3">
                <div className="flex items-center justify-between gap-3 pb-2 border-b border-stone-200 dark:border-white/10">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-4 h-4 rounded-full border border-black/15"
                      style={{ backgroundColor: colorTheme.swatch }}
                    />
                    <h2 className="font-display font-bold text-base text-stone-900 dark:text-stone-100">
                      {t.colors[colorTheme.id]?.name || colorTheme.name}
                    </h2>
                    <span className="text-xs text-stone-500 dark:text-stone-400 font-mono tabular-nums">
                      · {items.length}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {items.map((note) => {
                    const proj = note.projectId ? projectMap.get(note.projectId) : undefined;
                    return (
                      <NoteCard
                        key={note.id}
                        note={note}
                        layout="grid"
                        language={settings.language}
                        projectName={proj?.name}
                        projectColor={proj?.color}
                        onOpen={(n) => setEditingNoteId(n.id)}
                        onTogglePin={handleTogglePin}
                        onToggleChecklistItem={handleToggleChecklistItem}
                        onArchive={handleArchiveNote}
                        onTrash={handleTrashNote}
                        onRestore={handleRestoreFromTrash}
                        onPermanentDelete={(id) => setConfirmPermanentDeleteId(id)}
                        onDropFiles={(noteId, files) => void handleDropFilesOnCard(noteId, files)}
                      />
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : (
          /* Standard Grid or List View */
          <div
            className={
              settings.viewMode === 'list'
                ? 'space-y-3'
                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4'
            }
          >
            {filteredNotes.map((note) => {
              const proj = note.projectId ? projectMap.get(note.projectId) : undefined;
              return (
                <NoteCard
                  key={note.id}
                  note={note}
                  layout={settings.viewMode === 'list' ? 'list' : 'grid'}
                  language={settings.language}
                  projectName={proj?.name}
                  projectColor={proj?.color}
                  onOpen={(n) => setEditingNoteId(n.id)}
                  onTogglePin={handleTogglePin}
                  onToggleChecklistItem={handleToggleChecklistItem}
                  onArchive={handleArchiveNote}
                  onTrash={handleTrashNote}
                  onRestore={handleRestoreFromTrash}
                  onPermanentDelete={(id) => setConfirmPermanentDeleteId(id)}
                  onDropFiles={(noteId, files) => void handleDropFilesOnCard(noteId, files)}
                />
              );
            })}
          </div>
        )}
      </main>

      {/* Floating Bottom-Right "Yeni Not" FAB & Upward Menu (Desktop & Mobile) */}
      <div className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 z-30 flex flex-col items-end gap-2.5">
        {showNewMenu && (
          <>
            <div
              className="fixed inset-0 z-20"
              onClick={() => setShowNewMenu(false)}
            />
            <div className="relative z-30 w-56 rounded-2xl bg-white dark:bg-[#090909] border border-stone-200 dark:border-white/15 shadow-2xl py-1.5 overflow-hidden">
              <button
                type="button"
                onClick={() => createNote('text')}
                className="w-full min-h-[44px] px-4 py-2.5 text-left text-sm font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center gap-3 transition-colors"
              >
                <FileText className="w-4 h-4 text-amber-500 shrink-0" />
                <span>{t.textNote}</span>
              </button>
              <button
                type="button"
                onClick={() => createNote('checklist')}
                className="w-full min-h-[44px] px-4 py-2.5 text-left text-sm font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-3 transition-colors"
              >
                <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>{t.checklistNote}</span>
              </button>
              <button
                type="button"
                onClick={() => createNote('text', undefined, true)}
                className="w-full min-h-[44px] px-4 py-2.5 text-left text-sm font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center gap-3 transition-colors"
              >
                <Mic className="w-4 h-4 text-violet-500 shrink-0" />
                <span>{t.voiceNote}</span>
              </button>
              <div className="my-1 border-t border-stone-200 dark:border-white/10" />
              <button
                type="button"
                onClick={() => {
                  setShowNewMenu(false);
                  setQuickVoicePreset('none');
                  setShowQuickVoiceModal(true);
                }}
                className="w-full min-h-[44px] px-4 py-2.5 text-left text-sm font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 flex items-center gap-3 transition-colors"
              >
                <Mic className="w-4 h-4 shrink-0" />
                <span>{t.quickVoice}</span>
              </button>
            </div>
          </>
        )}

        <button
          type="button"
          data-tour="new-note-fab"
          onClick={() => setShowNewMenu((v) => !v)}
          aria-expanded={showNewMenu}
          title={t.newNote}
          className="relative z-30 min-h-[52px] px-5 py-3 rounded-2xl bg-stone-900 hover:bg-stone-800 dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-stone-950 font-display font-bold text-sm shadow-xl flex items-center gap-2 transition-transform active:scale-95 whitespace-nowrap"
        >
          {showNewMenu ? <X className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
          <span>{showNewMenu ? t.close : t.newNote}</span>
        </button>
      </div>

      {/* Quick Save Confirmation Notice */}
      {quickNotice && (
        <div
          role="status"
          className="fixed bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+4.5rem))] left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-40 p-3.5 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-medium shadow-xl flex items-center justify-between gap-3"
        >
          <span>{quickNotice}</span>
          <button
            type="button"
            onClick={() => setQuickNotice(null)}
            aria-label="Bildirimi kapat"
            className="opacity-70 hover:opacity-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Modals */}
      <QuickVoiceModal
        open={showQuickVoiceModal}
        settings={settings}
        availableCategories={availableCategories}
        initialPreset={quickVoicePreset}
        autoStartRecording={true}
        onSaveNewNote={handleQuickVoiceSave}
        onAddCustomCategory={handleAddCustomCategory}
        onOpenSettings={() => openSettings('general')}
        onClose={() => setShowQuickVoiceModal(false)}
      />

      <SettingsModal
        open={showSettingsModal}
        initialTab={settingsTab}
        settings={settings}
        user={user}
        accessToken={accessToken}
        notes={notes}
        projects={projects}
        diagrams={diagrams}
        customWallpaperUrl={customWallpaperUrl}
        onCustomWallpaperChange={setCustomWallpaperUrl}
        isSigningIn={isSigningIn}
        isSyncing={isSyncing}
        syncError={syncError}
        authNotice={authNotice}
        installedVersionInfo={installedVersionInfo}
        availableUpdate={availableUpdate}
        checkingUpdate={checkingUpdate}
        updateError={updateError}
        updateProgress={updateProgress}
        webUpdateInfo={webUpdateInfo}
        webUpdateChecked={webUpdateChecked}
        isApplyingWebUpdate={isApplyingWebUpdate}
        onChange={(patch) => setSettings((s) => ({ ...s, ...patch }))}
        onSignIn={handleLogin}
        onSwitchAccount={handleSwitchAccount}
        onLogout={handleLogout}
        onReAuthNeeded={handleReAuthNeeded}
        onSyncNow={() => runTwoWaySync(true, true)}
        onRestoreNotes={handleRestoreFromBackup}
        onCheckUpdates={handleCheckUpdates}
        onApplyWebUpdate={handleApplyWebUpdate}
        onStartUpdate={handleStartUpdate}
        onOpenFullScreenReleaseNotes={(md) => {
          setReleaseNotesModalMarkdown(md);
          setShowReleaseNotesModal(true);
        }}
        guideAutoShowEnabled={!guideState.dontShowAgain}
        onToggleGuideAutoShow={(enabled) => {
          const next: GuideState = { ...guideState, dontShowAgain: !enabled };
          setGuideState(next);
          saveGuideState(next);
        }}
        onStartAppGuide={(mode) => {
          const ver = installedVersionInfo?.versionName ?? '1.3.0';
          setAppGuideNewIds(getStepIdsForVersion(ver));
          setAppGuideMode(mode);
          window.setTimeout(() => setShowAppGuide(true), 120);
        }}
        onClose={() => setShowSettingsModal(false)}
      />

      <ReleaseNotesModal
        open={showReleaseNotesModal}
        versionName={installedVersionInfo?.versionName ?? '1.3.0'}
        language={settings.language}
        markdown={releaseNotesModalMarkdown}
        onClose={() => {
          if (releaseNotesSignatureRef.current) {
            markReleaseNotesSeen(releaseNotesSignatureRef.current);
          }
          setShowReleaseNotesModal(false);
          if (pendingGuideAfterReleaseRef.current) {
            const pending = pendingGuideAfterReleaseRef.current;
            pendingGuideAfterReleaseRef.current = null;
            setAppGuideMode(pending.mode);
            setAppGuideNewIds(pending.newStepIds);
            window.setTimeout(() => setShowAppGuide(true), 220);
          }
        }}
        onOpenSettings={() => {
          if (releaseNotesSignatureRef.current) {
            markReleaseNotesSeen(releaseNotesSignatureRef.current);
          }
          pendingGuideAfterReleaseRef.current = null;
          setShowReleaseNotesModal(false);
          openSettings('updates');
        }}
      />

      <NoteEditorModal
        note={editingNote}
        initialOpenVoice={editingOpenVoice}
        accessToken={accessToken}
        settings={settings}
        availableCategories={availableCategories}
        projects={projects}
        linedPaper={settings.linedPaper}
        fontSize={settings.fontSize}
        alarmTone={settings.alarmTone}
        moveCheckedToBottom={settings.moveCheckedToBottom}
        onToggleLinedPaper={() =>
          setSettings((s) => ({ ...s, linedPaper: !s.linedPaper }))
        }
        onChangeFontSize={(fontSize) => setSettings((s) => ({ ...s, fontSize }))}
        onAddCustomCategory={handleAddCustomCategory}
        onSave={handleSaveNote}
        onClose={() => {
          setEditingNoteId(null);
          setEditingOpenVoice(false);
        }}
        onDeleteToTrash={handleTrashNote}
        onRefreshPermissions={handleLogin}
      />

      <PersistentAlarmModal
        ringingNotes={ringingNotes}
        minimized={alarmMinimized}
        language={settings.language}
        onMinimize={() => setAlarmMinimized(true)}
        onExpand={() => setAlarmMinimized(false)}
        onCancelAlarm={handleCancelAlarm}
        onSnoozeAlarm={handleSnoozeAlarm}
        onOpenNote={(n) => setEditingNoteId(n.id)}
        onPlaySound={() => playAlarmTone(settings.alarmTone)}
      />

      <ConfirmDialog
        open={confirmPermanentDeleteId !== null}
        language={settings.language}
        title={t.deletePermanently}
        description={t.moveToTrash}
        confirmLabel={t.deletePermanently}
        variant="danger"
        onConfirm={() =>
          confirmPermanentDeleteId && handlePermanentDelete(confirmPermanentDeleteId)
        }
        onCancel={() => setConfirmPermanentDeleteId(null)}
      />

      <ConfirmDialog
        open={confirmEmptyTrash}
        language={settings.language}
        title={t.emptyTrash}
        description={t.deletePermanently}
        confirmLabel={t.emptyTrash}
        variant="danger"
        onConfirm={handleEmptyTrash}
        onCancel={() => setConfirmEmptyTrash(false)}
      />

      <AppGuideTour
        open={showAppGuide}
        mode={appGuideMode}
        versionName={installedVersionInfo?.versionName ?? '1.3.0'}
        language={settings.language}
        newStepIds={appGuideNewIds}
        dontShowAgain={guideState.dontShowAgain}
        onDontShowAgainChange={(checked) => {
          const next: GuideState = { ...guideState, dontShowAgain: checked };
          setGuideState(next);
          saveGuideState(next);
        }}
        onSwitchViewMode={(mode) => setViewMode(mode)}
        onSwitchMode={(mode) => setAppGuideMode(mode)}
        onRunAction={(action: GuideActionType) => {
          switch (action) {
            case 'open-settings-general':
              openSettings('general');
              break;
            case 'open-settings-sync':
              openSettings('sync');
              break;
            case 'open-new-menu':
              setShowNewMenu(true);
              break;
            case 'switch-projects':
              setViewMode('projects');
              break;
            case 'switch-diagrams':
              setViewMode('diagrams');
              break;
            case 'switch-calendar':
              setViewMode('calendar');
              break;
            case 'switch-reminders':
              setViewMode('reminders');
              break;
            case 'switch-grid':
            default:
              setViewMode('grid');
              break;
          }
        }}
        onComplete={(seenIds, dontShow) => {
          const ver = installedVersionInfo?.versionName ?? '1.3.0';
          const mergedSeen = Array.from(new Set([...guideState.seenStepIds, ...seenIds]));
          const next: GuideState = {
            dontShowAgain: dontShow,
            lastSeenVersion: ver,
            seenStepIds: mergedSeen,
          };
          setGuideState(next);
          saveGuideState(next);
          setShowAppGuide(false);
        }}
        onClose={(seenIds, dontShow) => {
          const ver = installedVersionInfo?.versionName ?? '1.3.0';
          const mergedSeen = Array.from(new Set([...guideState.seenStepIds, ...seenIds]));
          const next: GuideState = {
            dontShowAgain: dontShow,
            lastSeenVersion: ver,
            seenStepIds: mergedSeen,
          };
          setGuideState(next);
          saveGuideState(next);
          setShowAppGuide(false);
        }}
      />

      <OfflineIndicator language={settings.language} />
    </div>
  );
}
