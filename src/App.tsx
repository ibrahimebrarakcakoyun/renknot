import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BellRing,
  CheckSquare,
  Cloud,
  FileText,
  FolderOpen,
  LayoutGrid,
  List,
  Mic,
  Moon,
  Palette,
  Plus,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  FolderFilter,
  Note,
  NoteColorId,
  NoteType,
  SortOption,
  ViewMode,
} from './types/note';
import { NOTE_COLORS, getNoteColorTheme } from './lib/colors';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
  switchGoogleAccount,
} from './lib/googleAuth';
import {
  createDefaultReminder,
  sendBrowserNotification,
  shouldReminderFireNow,
} from './lib/reminderEngine';
import { playAlarmTone } from './lib/sound';
import {
  loadNotes,
  loadSettings,
  saveNotes,
  saveSettings,
} from './lib/storage';
import { GoogleConnectScreen } from './components/GoogleConnectScreen';
import { NoteCard } from './components/NoteCard';
import { NoteEditorModal } from './components/NoteEditorModal';
import { CalendarView } from './components/CalendarView';
import { RemindersView } from './components/RemindersView';
import { DriveBackupModal } from './components/DriveBackupModal';
import { PersistentAlarmModal } from './components/PersistentAlarmModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

export default function App() {
  const [settings, setSettings] = useState(loadSettings);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [lastEmail, setLastEmail] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [notes, setNotes] = useState<Note[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedColorFilter, setSelectedColorFilter] = useState<NoteColorId | 'all'>('all');
  const [folderFilter, setFolderFilter] = useState<FolderFilter>('notes');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingOpenVoice, setEditingOpenVoice] = useState(false);
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [alarmMinimized, setAlarmMinimized] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmPermanentDeleteId, setConfirmPermanentDeleteId] = useState<string | null>(null);
  const [confirmEmptyTrash, setConfirmEmptyTrash] = useState(false);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveSettings(settings);
  }, [settings]);

  // Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setLastEmail(signedInUser.email);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      (lastUser) => {
        setUser(null);
        setAccessToken(null);
        setLastEmail(lastUser?.email ?? null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  // Load account-scoped notes whenever authenticated user changes
  useEffect(() => {
    if (!needsAuth && user) {
      setNotes(loadNotes(user.email));
    }
  }, [needsAuth, user]);

  // Persist notes to localStorage when changed
  useEffect(() => {
    if (!needsAuth && user) {
      saveNotes(user.email, notes);
    }
  }, [notes, needsAuth, user]);

  // Persistent reminder scheduler tick (every 1s)
  useEffect(() => {
    if (needsAuth) return;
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
  }, [needsAuth, settings.alarmTone]);

  const handleLogin = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setAccessToken(result.accessToken);
      setLastEmail(result.user.email);
      setNeedsAuth(false);
    } catch (err) {
      const message =
        err instanceof Error && err.message.includes('popup')
          ? 'Açılır pencere engellendi veya kapatıldı. Lütfen izin verip tekrar deneyin.'
          : 'Google hesabı seçimi tamamlanamadı. Lütfen tekrar deneyin.';
      setAuthNotice(message);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSwitchAccount = async () => {
    try {
      const result = await switchGoogleAccount();
      setUser(result.user);
      setAccessToken(result.accessToken);
      setLastEmail(result.user.email);
      setShowBackupModal(false);
    } catch {
      setAuthNotice('Hesap değiştirme işlemi iptal edildi.');
    }
  };

  const handleLogout = async () => {
    await logout();
    setShowBackupModal(false);
    setUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
  };

  const handleReAuthNeeded = useCallback(() => {
    clearAccessToken();
    setAccessToken(null);
    setNeedsAuth(true);
    setShowBackupModal(false);
    setAuthNotice('Google Drive oturumunuzun süresi doldu. Lütfen tekrar hesabınızı seçin.');
  }, []);

  const toggleTheme = () => {
    setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }));
  };

  const setViewMode = (viewMode: ViewMode) => {
    setSettings((s) => ({ ...s, viewMode }));
  };

  const createNote = (type: NoteType, prefillDate?: string, openVoice = false) => {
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
    };

    setNotes((prev) => [newNote, ...prev]);
    setFolderFilter('notes');
    setEditingOpenVoice(openVoice);
    setEditingNoteId(newNote.id);
    setShowNewMenu(false);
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
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? {
              ...n,
              trashed: true,
              trashedAt: Date.now(),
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
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? { ...n, trashed: false, trashedAt: null, updatedAt: Date.now() }
          : n
      )
    );
  };

  const handlePermanentDelete = (noteId: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
    setConfirmPermanentDeleteId(null);
  };

  const handleEmptyTrash = () => {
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
    const snoozeTarget = Date.now() + minutes * 60_000;
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId || !n.reminder) return n;
        return {
          ...n,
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
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId || !n.reminder) return n;
        const nextEnabled = !n.reminder.enabled;
        return {
          ...n,
          reminder: {
            ...n.reminder,
            enabled: nextEnabled,
            isRinging: false,
            snoozedUntil: null,
            canceledAt: nextEnabled ? null : Date.now(),
          },
        };
      })
    );
  };

  const handleRestoreFromBackup = (restoredNotes: Note[], mode: 'replace' | 'merge') => {
    if (mode === 'replace') {
      setNotes(restoredNotes);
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
  };

  // Filtered & sorted notes for board views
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

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const colorOrder = NOTE_COLORS.map((c) => c.id);

    return folderNotes
      .filter((n) => {
        if (selectedColorFilter !== 'all' && n.color !== selectedColorFilter) {
          return false;
        }
        if (!q) return true;
        const inTitle = n.title.toLowerCase().includes(q);
        const inBody = n.content.toLowerCase().includes(q);
        const inItems = n.items.some((i) => i.text.toLowerCase().includes(q));
        const inVoice = (n.voiceClips ?? []).some((v) =>
          (v.transcript ?? '').toLowerCase().includes(q)
        );
        const inColor = getNoteColorTheme(n.color).name.toLowerCase().includes(q);
        return inTitle || inBody || inItems || inVoice || inColor;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        switch (settings.sortBy) {
          case 'created':
            return b.createdAt - a.createdAt;
          case 'title':
            return (a.title || 'Başlıksız').localeCompare(b.title || 'Başlıksız', 'tr');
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
  }, [folderNotes, searchQuery, selectedColorFilter, settings.sortBy]);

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

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 dark:bg-[#0f1115] text-stone-700 dark:text-stone-300">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-400 animate-pulse" />
          <p className="text-sm font-medium">RenkNot hazırlanıyor...</p>
        </div>
      </div>
    );
  }

  if (needsAuth || !user || !accessToken) {
    return (
      <GoogleConnectScreen
        onSignIn={handleLogin}
        isSigningIn={isSigningIn}
        notice={authNotice}
        lastEmail={lastEmail}
        theme={settings.theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  const isBoardView =
    settings.viewMode === 'grid' ||
    settings.viewMode === 'list' ||
    settings.viewMode === 'color-groups';

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 dark:bg-[#0f1115] text-stone-900 dark:text-stone-100 transition-colors">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#14171d]/90 backdrop-blur-md border-b border-stone-200 dark:border-stone-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => {
              setViewMode('grid');
              setFolderFilter('notes');
            }}
            className="font-display font-extrabold text-xl tracking-tight text-stone-900 dark:text-stone-50 whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <span className="w-6 h-6 rounded-md bg-amber-400 dark:bg-amber-500 text-amber-950 text-xs font-bold flex items-center justify-center">
              R
            </span>
            <span>RenkNot</span>
          </button>

          {/* Zone 2: 4 Single-line Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setViewMode(settings.viewMode === 'list' ? 'list' : 'grid')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                settings.viewMode === 'grid' || settings.viewMode === 'list'
                  ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-50 font-semibold'
                  : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              Notlar
            </button>
            <button
              type="button"
              onClick={() => setViewMode('color-groups')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                settings.viewMode === 'color-groups'
                  ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-50 font-semibold'
                  : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              Renk Grupları
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                settings.viewMode === 'calendar'
                  ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-50 font-semibold'
                  : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              Takvim
            </button>
            <button
              type="button"
              onClick={() => setViewMode('reminders')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                settings.viewMode === 'reminders'
                  ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-50 font-semibold'
                  : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              Hatırlatıcılar ({activeReminderCount})
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setShowNewMenu((v) => !v)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs sm:text-sm font-semibold flex items-center gap-1.5 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Yeni Not</span>
            </button>

            {showNewMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowNewMenu(false)}
                />
                <div className="absolute right-0 mt-2 w-52 rounded-xl bg-white dark:bg-[#1b1f27] border border-stone-200 dark:border-stone-700 shadow-xl py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => createNote('text')}
                    className="w-full px-4 py-2.5 text-left text-sm font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-2.5"
                  >
                    <FileText className="w-4 h-4 text-amber-500" />
                    <span>Metin Notu</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => createNote('checklist')}
                    className="w-full px-4 py-2.5 text-left text-sm font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-2.5"
                  >
                    <CheckSquare className="w-4 h-4 text-emerald-500" />
                    <span>Kontrol Listesi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => createNote('text', undefined, true)}
                    className="w-full px-4 py-2.5 text-left text-sm font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-2.5"
                  >
                    <Mic className="w-4 h-4 text-violet-500" />
                    <span>Sesli Not</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Mobile Nav Tabs */}
        <div className="flex md:hidden items-center gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800/80 overflow-x-auto">
          {(
            [
              { id: 'grid', label: 'Notlar' },
              { id: 'color-groups', label: 'Renk Grupları' },
              { id: 'calendar', label: 'Takvim' },
              { id: 'reminders', label: `Hatırlatıcı (${activeReminderCount})` },
            ] as { id: ViewMode; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`flex-1 min-w-fit px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                settings.viewMode === tab.id ||
                (tab.id === 'grid' && settings.viewMode === 'list')
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Workspace Toolbar: Search, Backup, Theme, Folder, Color Filter */}
        <section className="rounded-2xl bg-white dark:bg-[#171a21] border border-stone-200 dark:border-stone-800 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Notlarda, listelerde veya renklerde ara..."
                className="w-full pl-10 pr-8 py-2 rounded-xl bg-stone-50 dark:bg-[#0f1115] border border-stone-200 dark:border-stone-800 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                  aria-label="Aramayı temizle"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Utility Controls: Google Drive Backup, Alarm Ringing shortcut, Dark Theme */}
            <div className="flex flex-wrap items-center gap-2">
              {ringingNotes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAlarmMinimized(false)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span>{ringingNotes.length} Aktif Alarm</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowBackupModal(true)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/70 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-100 flex items-center gap-2 transition-colors max-w-[240px]"
                title={`Google Drive Yedekleme (${user.email})`}
              >
                <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">{user.email || 'Google Drive Yedek'}</span>
              </button>

              <PWAInstallButton />

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={settings.theme === 'dark' ? 'Açık temaya geç' : 'Karanlık temaya geç'}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/70 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-100 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                {settings.theme === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4 text-amber-400" />
                    <span>Açık</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-stone-600" />
                    <span>Karanlık</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Second Row: Folder Tabs, Inner Color Filter Bar & Layout/Sort */}
          {isBoardView && (
            <div className="pt-3 border-t border-stone-100 dark:border-stone-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Inner Color Filter Buttons */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                <button
                  type="button"
                  onClick={() => setSelectedColorFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    selectedColorFilter === 'all'
                      ? 'bg-stone-900 text-white dark:bg-amber-400 dark:text-stone-950'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                  }`}
                >
                  Tüm Renkler ({folderNotes.length})
                </button>

                {NOTE_COLORS.map((c) => {
                  const count = colorCounts[c.id] || 0;
                  const active = selectedColorFilter === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedColorFilter(active ? 'all' : c.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors border ${
                        active
                          ? 'border-stone-900 dark:border-white bg-stone-100 dark:bg-stone-800 font-semibold text-stone-900 dark:text-stone-50'
                          : 'border-transparent bg-stone-100/70 dark:bg-stone-800/60 text-stone-700 dark:text-stone-300 hover:bg-stone-200/80 dark:hover:bg-stone-700'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: c.swatch }}
                      />
                      <span>{c.shortName}</span>
                      {count > 0 && (
                        <span className="font-mono tabular-nums text-[11px] opacity-70">
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Folder, Sort, View Layout */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="flex items-center p-0.5 rounded-lg bg-stone-100 dark:bg-stone-800 text-xs">
                  {(
                    [
                      { id: 'notes', label: 'Aktif', icon: FolderOpen },
                      { id: 'archive', label: 'Arşiv', icon: Archive },
                      { id: 'trash', label: 'Çöp', icon: Trash2 },
                    ] as const
                  ).map((f) => {
                    const Icon = f.icon;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFolderFilter(f.id)}
                        className={`px-2.5 py-1.5 rounded-md font-medium flex items-center gap-1 whitespace-nowrap transition-colors ${
                          folderFilter === f.id
                            ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                            : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{f.label}</span>
                      </button>
                    );
                  })}
                </div>

                <select
                  value={settings.sortBy}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, sortBy: e.target.value as SortOption }))
                  }
                  aria-label="Sıralama ölçütü"
                  className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 text-xs font-medium text-stone-700 dark:text-stone-200 border border-transparent focus:outline-none"
                >
                  <option value="updated">Son Düzenleme</option>
                  <option value="created">Oluşturma Tarihi</option>
                  <option value="color">İç Renge Göre</option>
                  <option value="title">Başlık (A-Z)</option>
                  <option value="reminder">Hatırlatıcı Öncelikli</option>
                </select>

                <div className="flex items-center p-0.5 rounded-lg bg-stone-100 dark:bg-stone-800">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    title="Izgara Görünümü"
                    className={`p-1.5 rounded-md transition-colors ${
                      settings.viewMode === 'grid'
                        ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                        : 'text-stone-500 dark:text-stone-400'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    title="Liste Görünümü"
                    className={`p-1.5 rounded-md transition-colors ${
                      settings.viewMode === 'list'
                        ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                        : 'text-stone-500 dark:text-stone-400'
                    }`}
                  >
                    <List className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('color-groups')}
                    title="İç Renklere Göre Grupla"
                    className={`p-1.5 rounded-md transition-colors ${
                      settings.viewMode === 'color-groups'
                        ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                        : 'text-stone-500 dark:text-stone-400'
                    }`}
                  >
                    <Palette className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Trash Empty Bar */}
        {isBoardView && folderFilter === 'trash' && folderNotes.length > 0 && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 px-4 py-3 flex items-center justify-between gap-3">
            <p className="text-xs text-rose-800 dark:text-rose-200">
              Çöp kutusunda {folderNotes.length} not var. İsterseniz geri yükleyebilir veya tamamen
              temizleyebilirsiniz.
            </p>
            <button
              type="button"
              onClick={() => setConfirmEmptyTrash(true)}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Çöpü Boşalt
            </button>
          </div>
        )}

        {/* Active View Content */}
        {settings.viewMode === 'calendar' ? (
          <CalendarView
            notes={notes}
            accessToken={accessToken}
            onOpenNote={(n) => setEditingNoteId(n.id)}
            onCreateNoteForDate={(dateStr) => createNote('text', dateStr)}
            onRefreshPermissions={handleLogin}
          />
        ) : settings.viewMode === 'reminders' ? (
          <RemindersView
            notes={notes}
            nowMs={nowMs}
            onOpenNote={(n) => setEditingNoteId(n.id)}
            onCancelAlarm={handleCancelAlarm}
            onSnoozeAlarm={handleSnoozeAlarm}
            onToggleReminderEnabled={handleToggleReminderEnabled}
            onTestSound={() => playAlarmTone(settings.alarmTone)}
          />
        ) : filteredNotes.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#171a21] border border-stone-200 dark:border-stone-800 p-12 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <FileText className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-bold text-lg text-stone-900 dark:text-stone-100">
                {searchQuery || selectedColorFilter !== 'all'
                  ? 'Eşleşen not bulunamadı'
                  : folderFilter === 'trash'
                  ? 'Çöp kutusu boş'
                  : folderFilter === 'archive'
                  ? 'Arşivde not yok'
                  : 'Henüz notunuz yok'}
              </h3>
              <p className="text-sm text-stone-500 dark:text-stone-400 max-w-md mx-auto">
                {searchQuery || selectedColorFilter !== 'all'
                  ? 'Farklı bir arama kelimesi veya renk filtresi deneyebilirsiniz.'
                  : 'Renkli bir metin notu veya kontrol listesi oluşturarak başlayın.'}
              </p>
            </div>
            {folderFilter === 'notes' && !searchQuery && selectedColorFilter === 'all' && (
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => createNote('text')}
                  className="px-4 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-semibold"
                >
                  Metin Notu Oluştur
                </button>
                <button
                  type="button"
                  onClick={() => createNote('checklist')}
                  className="px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200"
                >
                  Kontrol Listesi Oluştur
                </button>
              </div>
            )}
          </div>
        ) : settings.viewMode === 'color-groups' ? (
          /* Separated by Inner Colors View */
          <div className="space-y-8">
            {groupedByColor.map(({ colorTheme, items }) => (
              <section key={colorTheme.id} className="space-y-3">
                <div className="flex items-center justify-between gap-3 pb-2 border-b border-stone-200 dark:border-stone-800">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-4 h-4 rounded-full border border-black/15"
                      style={{ backgroundColor: colorTheme.swatch }}
                    />
                    <h2 className="font-display font-bold text-base text-stone-900 dark:text-stone-100">
                      {colorTheme.name}
                    </h2>
                    <span className="text-xs text-stone-500 dark:text-stone-400 font-mono tabular-nums">
                      · {items.length} not
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {items.map((note) => (
                    <NoteCard
                      key={note.id}
                      note={note}
                      layout="grid"
                      onOpen={(n) => setEditingNoteId(n.id)}
                      onTogglePin={handleTogglePin}
                      onToggleChecklistItem={handleToggleChecklistItem}
                      onArchive={handleArchiveNote}
                      onTrash={handleTrashNote}
                      onRestore={handleRestoreFromTrash}
                      onPermanentDelete={(id) => setConfirmPermanentDeleteId(id)}
                    />
                  ))}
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
            {filteredNotes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                layout={settings.viewMode === 'list' ? 'list' : 'grid'}
                onOpen={(n) => setEditingNoteId(n.id)}
                onTogglePin={handleTogglePin}
                onToggleChecklistItem={handleToggleChecklistItem}
                onArchive={handleArchiveNote}
                onTrash={handleTrashNote}
                onRestore={handleRestoreFromTrash}
                onPermanentDelete={(id) => setConfirmPermanentDeleteId(id)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Modals */}
      <NoteEditorModal
        note={editingNote}
        initialOpenVoice={editingOpenVoice}
        accessToken={accessToken}
        linedPaper={settings.linedPaper}
        fontSize={settings.fontSize}
        alarmTone={settings.alarmTone}
        moveCheckedToBottom={settings.moveCheckedToBottom}
        onToggleLinedPaper={() =>
          setSettings((s) => ({ ...s, linedPaper: !s.linedPaper }))
        }
        onChangeFontSize={(fontSize) => setSettings((s) => ({ ...s, fontSize }))}
        onSave={handleSaveNote}
        onClose={() => {
          setEditingNoteId(null);
          setEditingOpenVoice(false);
        }}
        onDeleteToTrash={handleTrashNote}
        onRefreshPermissions={handleLogin}
      />

      <DriveBackupModal
        open={showBackupModal}
        user={user}
        accessToken={accessToken}
        notes={notes}
        settings={settings}
        onClose={() => setShowBackupModal(false)}
        onSwitchAccount={handleSwitchAccount}
        onLogout={handleLogout}
        onReAuthNeeded={handleReAuthNeeded}
        onRestoreNotes={handleRestoreFromBackup}
      />

      <PersistentAlarmModal
        ringingNotes={ringingNotes}
        minimized={alarmMinimized}
        onMinimize={() => setAlarmMinimized(true)}
        onExpand={() => setAlarmMinimized(false)}
        onCancelAlarm={handleCancelAlarm}
        onSnoozeAlarm={handleSnoozeAlarm}
        onOpenNote={(n) => setEditingNoteId(n.id)}
        onPlaySound={() => playAlarmTone(settings.alarmTone)}
      />

      <ConfirmDialog
        open={confirmPermanentDeleteId !== null}
        title="Not Kalıcı Olarak Silinsin mi?"
        description="Bu not çöp kutusundan kalıcı olarak silinecek ve geri alınamayacaktır."
        confirmLabel="Kalıcı Sil"
        variant="danger"
        onConfirm={() =>
          confirmPermanentDeleteId && handlePermanentDelete(confirmPermanentDeleteId)
        }
        onCancel={() => setConfirmPermanentDeleteId(null)}
      />

      <ConfirmDialog
        open={confirmEmptyTrash}
        title="Çöp Kutusu Boşaltılsın mı?"
        description="Çöp kutusundaki tüm notlar kalıcı olarak silinecektir."
        confirmLabel="Tümünü Sil"
        variant="danger"
        onConfirm={handleEmptyTrash}
        onCancel={() => setConfirmEmptyTrash(false)}
      />

      <OfflineIndicator />
    </div>
  );
}
