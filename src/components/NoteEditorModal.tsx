import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  BellRing,
  CalendarPlus,
  Check,
  CheckSquare,
  Copy,
  Download,
  FileArchive,
  FileCode,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
  Lock,
  Maximize2,
  Mic,
  MoreVertical,
  Palette,
  Paperclip,
  Pin,
  Plus,
  Square,
  Tag,
  Trash2,
  Unlock,
  Upload,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  AttachmentKind,
  ChecklistItem,
  FontSizeOption,
  Note,
  NoteAttachment,
  NoteColorId,
  NoteReminder,
  QuickReminderPreset,
  ReminderScheduleType,
  VoiceClip,
} from '../types/note';
import { getNoteColorTheme, NOTE_COLORS } from '../lib/colors';
import { applyAutoTitleIfNeeded } from '../lib/noteTitle';
import { getLocaleForLanguage, getTranslations } from '../lib/i18n';
import { DateTimePicker } from './DateTimePicker';
import {
  fileToNoteAttachment,
  formatFileSize,
  getAttachmentKindLabel,
  resolveAttachmentObjectUrl,
  triggerAttachmentOpenOrDownload,
} from '../lib/attachments';
import { deleteAttachmentBlob } from '../lib/attachmentStore';
import {
  computeQuickPresetTargetDate,
  QUICK_REMINDER_OPTIONS,
} from '../lib/quickVoice';
import {
  createDefaultReminder,
  formatDateYYYYMMDD,
  formatReminderSummary,
  formatTimeHHMM,
  requestBrowserNotificationPermission,
  WEEKDAY_LABELS_ORDER,
  WEEKDAY_LABELS_SHORT,
} from '../lib/reminderEngine';
import { AlarmTone, playAlarmTone } from '../lib/sound';
import {
  CalendarAuthExpiredError,
  createCalendarEvent,
} from '../lib/googleCalendar';
import {
  blobToDataUrl,
  canUseAndroidNativeDictation,
  createTurkishSpeechRecognizer,
  formatDuration,
  pickSupportedAudioMimeType,
  SilentAudioError,
  SpeechRecognitionLike,
  startAndroidNativeDictation,
  transcribeAudioClip,
  TranscribeBackendUnavailableError,
} from '../lib/voiceRecorder';
import { ConfirmDialog } from './ConfirmDialog';

const AttachmentVideoPlayer: React.FC<{
  attachment: NoteAttachment;
  accessToken: string | null;
}> = ({ attachment, accessToken }) => {
  const [videoSrc, setVideoSrc] = useState<string | null>(attachment.dataUrl || null);

  useEffect(() => {
    let active = true;
    let revokeFn: (() => void) | null = null;
    if (attachment.dataUrl) {
      setVideoSrc(attachment.dataUrl);
      return;
    }
    void resolveAttachmentObjectUrl(attachment, accessToken).then((res) => {
      if (!active) {
        if (res?.revoke && res.url) URL.revokeObjectURL(res.url);
        return;
      }
      if (res) {
        setVideoSrc(res.url);
        if (res.revoke) {
          revokeFn = () => URL.revokeObjectURL(res.url);
        }
      }
    });
    return () => {
      active = false;
      revokeFn?.();
    };
  }, [attachment, accessToken]);

  if (!videoSrc) {
    return (
      <p className="text-[11px] text-stone-500 dark:text-stone-400">
        Video önizlemesi cihaz depolamasından yükleniyor veya indirilmeyi bekliyor...
      </p>
    );
  }

  return <video controls src={videoSrc} className="w-full max-h-52 rounded-lg bg-black" />;
};

interface NoteEditorModalProps {
  note: Note | null;
  initialOpenVoice?: boolean;
  accessToken: string | null;
  settings: AppSettings;
  availableCategories: string[];
  linedPaper: boolean;
  fontSize: FontSizeOption;
  alarmTone: AlarmTone;
  moveCheckedToBottom: boolean;
  onToggleLinedPaper: () => void;
  onChangeFontSize: (size: FontSizeOption) => void;
  onAddCustomCategory?: (category: string) => void;
  onSave: (updated: Note) => void;
  onClose: () => void;
  onDeleteToTrash: (noteId: string) => void;
  onRefreshPermissions: () => Promise<void>;
}

export const NoteEditorModal: React.FC<NoteEditorModalProps> = ({
  note,
  initialOpenVoice = false,
  accessToken,
  settings,
  availableCategories,
  linedPaper,
  fontSize,
  alarmTone,
  moveCheckedToBottom,
  onToggleLinedPaper,
  onChangeFontSize,
  onAddCustomCategory,
  onSave,
  onClose,
  onDeleteToTrash,
  onRefreshPermissions,
}) => {
  const [draft, setDraft] = useState<Note | null>(null);
  const [newItemText, setNewItemText] = useState('');
  const [showReminderPanel, setShowReminderPanel] = useState(false);
  const [reminderDraft, setReminderDraft] = useState<NoteReminder | null>(null);
  const [reminderDraftDirty, setReminderDraftDirty] = useState(false);
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinUnlockInput, setPinUnlockInput] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(true);
  const [pinError, setPinError] = useState<string | null>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);
  const [confirmCalendarExport, setConfirmCalendarExport] = useState(false);
  const [calendarExportBusy, setCalendarExportBusy] = useState(false);
  const [calendarExportMsg, setCalendarExportMsg] = useState<string | null>(null);

  // Voice recording & transcription state
  const [showVoicePanel, setShowVoicePanel] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [autoTranscribeOnStop, setAutoTranscribeOnStop] = useState(true);
  const [transcribingClipId, setTranscribingClipId] = useState<string | null>(null);
  const [transcribeProgress, setTranscribeProgress] = useState<string | null>(null);
  const [nativeDictationBusy, setNativeDictationBusy] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [liveSpeechText, setLiveSpeechText] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordSecondsRef = useRef(0);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const speechFinalTextRef = useRef('');
  const speechLatestTextRef = useRef('');
  const audioUploadRef = useRef<HTMLInputElement>(null);

  // Manual custom category state
  const [showCustomCategoryInput, setShowCustomCategoryInput] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState('');

  // Attachments state
  const [showAttachmentsPanel, setShowAttachmentsPanel] = useState(false);
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [lightboxAttachment, setLightboxAttachment] = useState<NoteAttachment | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const anyFileInputRef = useRef<HTMLInputElement>(null);

  // Simplified editor popover menus
  const [showAppearanceMenu, setShowAppearanceMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const appearanceMenuRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  const draftRef = useRef<Note | null>(null);
  const loadedNoteIdRef = useRef<string | null>(null);
  const newItemRef = useRef<HTMLInputElement>(null);

  const stopActiveRecordingCleanup = () => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.onresult = null;
        speechRecRef.current.onerror = null;
        speechRecRef.current.onend = null;
        speechRecRef.current.stop();
      } catch {
        // ignore speech stop errors
      }
      speechRecRef.current = null;
    }
    if (recordStreamRef.current) {
      recordStreamRef.current.getTracks().forEach((t) => t.stop());
      recordStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
  };

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    if (!note) {
      stopActiveRecordingCleanup();
      loadedNoteIdRef.current = null;
      draftRef.current = null;
      setDraft(null);
      return;
    }

    if (loadedNoteIdRef.current !== note.id) {
      stopActiveRecordingCleanup();
      const cloned = JSON.parse(JSON.stringify(note)) as Note;
      loadedNoteIdRef.current = note.id;
      draftRef.current = cloned;
      setDraft(cloned);
      setIsUnlocked(!note.lockedPin);
      setPinUnlockInput('');
      setPinError(null);
      setShowPinSetup(false);
      setPinInput('');
      setShowReminderPanel(Boolean(note.reminder?.enabled));
      setReminderDraft(
        cloned.reminder ? { ...cloned.reminder, weekdays: [...cloned.reminder.weekdays] } : null
      );
      setReminderDraftDirty(false);
      setShowVoicePanel(initialOpenVoice || (note.voiceClips?.length ?? 0) > 0);
      setShowAttachmentsPanel((note.attachments?.length ?? 0) > 0);
      setAttachmentBusy(false);
      setAttachmentError(null);
      setIsDraggingFiles(false);
      setLightboxAttachment(null);
      setShowCustomCategoryInput(false);
      setCustomCategoryInput('');
      setShowAppearanceMenu(false);
      setShowMoreMenu(false);
      setTranscribeProgress(null);
      setNativeDictationBusy(false);
      setVoiceError(null);
      setLiveSpeechText('');
      speechFinalTextRef.current = '';
      speechLatestTextRef.current = '';
    }
  }, [note, initialOpenVoice]);

  useEffect(() => {
    return () => {
      stopActiveRecordingCleanup();
    };
  }, []);

  useEffect(() => {
    if (!lightboxAttachment) {
      setLightboxSrc(null);
      return;
    }
    let active = true;
    let revokeUrl: string | null = null;
    setLightboxSrc(lightboxAttachment.dataUrl || lightboxAttachment.thumbnailDataUrl || null);

    if (!lightboxAttachment.dataUrl) {
      void resolveAttachmentObjectUrl(lightboxAttachment, accessToken).then((res) => {
        if (!active) {
          if (res?.revoke && res.url) URL.revokeObjectURL(res.url);
          return;
        }
        if (res?.url) {
          setLightboxSrc(res.url);
          if (res.revoke) revokeUrl = res.url;
        }
      });
    }

    return () => {
      active = false;
      if (revokeUrl) URL.revokeObjectURL(revokeUrl);
    };
  }, [lightboxAttachment, accessToken]);

  useEffect(() => {
    if (!showAppearanceMenu && !showMoreMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        showAppearanceMenu &&
        appearanceMenuRef.current &&
        !appearanceMenuRef.current.contains(target)
      ) {
        setShowAppearanceMenu(false);
      }
      if (showMoreMenu && moreMenuRef.current && !moreMenuRef.current.contains(target)) {
        setShowMoreMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAppearanceMenu(false);
        setShowMoreMenu(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showAppearanceMenu, showMoreMenu]);

  useEffect(() => {
    if (!note) return;
    const onAndroidBack = (ev: Event) => {
      if (lightboxAttachment) {
        ev.preventDefault();
        setLightboxAttachment(null);
        return;
      }
      if (confirmCalendarExport) {
        ev.preventDefault();
        setConfirmCalendarExport(false);
        return;
      }
      if (showAppearanceMenu) {
        ev.preventDefault();
        setShowAppearanceMenu(false);
        return;
      }
      if (showMoreMenu) {
        ev.preventDefault();
        setShowMoreMenu(false);
        return;
      }
      if (showCustomCategoryInput) {
        ev.preventDefault();
        setShowCustomCategoryInput(false);
        return;
      }
      if (showPinSetup) {
        ev.preventDefault();
        setShowPinSetup(false);
      }
    };
    window.addEventListener('renknot:android-back', onAndroidBack);
    return () => window.removeEventListener('renknot:android-back', onAndroidBack);
  }, [
    note,
    lightboxAttachment,
    confirmCalendarExport,
    showAppearanceMenu,
    showMoreMenu,
    showCustomCategoryInput,
    showPinSetup,
  ]);

  if (!draft) return null;

  const color = getNoteColorTheme(draft.color);
  const t = getTranslations(settings.language);

  const commitDraft = (next: Note) => {
    const stamped = { ...next, updatedAt: Date.now() };
    draftRef.current = stamped;
    setDraft(stamped);
    onSave(stamped);
  };

  const handleClose = () => {
    stopActiveRecordingCleanup();
    const current = draftRef.current;
    if (current && settings.autoTitleFromContent !== false && !current.title.trim()) {
      const titled = applyAutoTitleIfNeeded(current, true);
      if (titled.title !== current.title) {
        const stamped = { ...titled, updatedAt: Date.now() };
        draftRef.current = stamped;
        onSave(stamped);
      }
    }
    onClose();
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinUnlockInput === draft.lockedPin) {
      setIsUnlocked(true);
      setPinError(null);
    } else {
      setPinError('Hatalı PIN kodu.');
    }
  };

  const handleSetPin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (!/^\d{4}$/.test(cleaned)) {
      setPinError('Lütfen 4 haneli rakam girin.');
      return;
    }
    commitDraft({ ...draft, lockedPin: cleaned });
    setShowPinSetup(false);
    setPinInput('');
    setPinError(null);
  };

  const handleRemovePin = () => {
    commitDraft({ ...draft, lockedPin: null });
    setShowPinSetup(false);
    setPinError(null);
  };

  const handleAddChecklistItem = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newItemText.trim();
    if (!trimmed) return;
    const item: ChecklistItem = {
      id: `chk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text: trimmed,
      checked: false,
    };
    const nextItems = [...draft.items, item];
    commitDraft({ ...draft, items: nextItems });
    setNewItemText('');
    newItemRef.current?.focus();
  };

  const handleToggleItem = (itemId: string) => {
    let nextItems = draft.items.map((item) =>
      item.id === itemId ? { ...item, checked: !item.checked } : item
    );
    if (moveCheckedToBottom) {
      const unchecked = nextItems.filter((i) => !i.checked);
      const checked = nextItems.filter((i) => i.checked);
      nextItems = [...unchecked, ...checked];
    }
    commitDraft({ ...draft, items: nextItems });
  };

  const handleUpdateItemText = (itemId: string, text: string) => {
    const nextItems = draft.items.map((item) =>
      item.id === itemId ? { ...item, text } : item
    );
    commitDraft({ ...draft, items: nextItems });
  };

  const handleMoveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draft.items.length) return;
    const nextItems = [...draft.items];
    const [moved] = nextItems.splice(index, 1);
    nextItems.splice(target, 0, moved);
    commitDraft({ ...draft, items: nextItems });
  };

  const handleDeleteItem = (itemId: string) => {
    commitDraft({
      ...draft,
      items: draft.items.filter((i) => i.id !== itemId),
    });
  };

  const openOrInitReminderDraft = () => {
    const base = draft.reminder
      ? { ...draft.reminder, weekdays: [...draft.reminder.weekdays] }
      : { ...createDefaultReminder(), enabled: false };
    setReminderDraft(base);
    setReminderDraftDirty(!draft.reminder?.enabled);
    setShowReminderPanel(true);
  };

  const handleReminderDraftPatch = (patch: Partial<NoteReminder>) => {
    setReminderDraft((prev) => {
      const base = prev ?? (draft.reminder ? { ...draft.reminder, weekdays: [...draft.reminder.weekdays] } : { ...createDefaultReminder(), enabled: false });
      return { ...base, ...patch };
    });
    setReminderDraftDirty(true);
    setNotifStatus(null);
  };

  const handleConfirmReminder = async () => {
    if (!reminderDraft) return;
    const confirmed: NoteReminder = {
      ...reminderDraft,
      enabled: true,
      isRinging: false,
      ringCount: 0,
      snoozedUntil: null,
      canceledAt: null,
    };
    commitDraft({ ...draft, reminder: confirmed });
    setReminderDraft(confirmed);
    setReminderDraftDirty(false);
    const perm = await requestBrowserNotificationPermission();
    setNotifStatus(
      perm === 'granted'
        ? `${t.confirmedReminderBadge} · ${t.browserNotifActive}`
        : t.confirmedReminderBadge
    );
  };

  const handleDiscardReminderDraft = () => {
    if (draft.reminder?.enabled) {
      setReminderDraft({ ...draft.reminder, weekdays: [...draft.reminder.weekdays] });
      setReminderDraftDirty(false);
    } else {
      setReminderDraft(null);
      setReminderDraftDirty(false);
      setShowReminderPanel(false);
    }
    setNotifStatus(null);
  };

  const handleToggleReminderEnabled = () => {
    if (draft.reminder?.enabled) {
      const disabled: NoteReminder = {
        ...draft.reminder,
        enabled: false,
        isRinging: false,
        snoozedUntil: null,
      };
      commitDraft({ ...draft, reminder: disabled });
      setReminderDraft(disabled);
      setReminderDraftDirty(false);
      setNotifStatus(null);
      return;
    }
    openOrInitReminderDraft();
  };

  const handleWeekdayToggle = (dayNum: number) => {
    setReminderDraft((prev) => {
      const base = prev ?? (draft.reminder ? { ...draft.reminder, weekdays: [...draft.reminder.weekdays] } : { ...createDefaultReminder(), enabled: false });
      const exists = base.weekdays.includes(dayNum);
      const nextDays = exists
        ? base.weekdays.filter((d) => d !== dayNum)
        : [...base.weekdays, dayNum];
      return {
        ...base,
        weekdays: nextDays.length > 0 ? nextDays : [dayNum],
      };
    });
    setReminderDraftDirty(true);
    setNotifStatus(null);
  };

  const handleCopyNote = async () => {
    const lines =
      draft.type === 'checklist'
        ? draft.items.map((i) => `${i.checked ? '[x]' : '[ ]'} ${i.text}`).join('\n')
        : draft.content;
    const full = `${draft.title ? draft.title + '\n\n' : ''}${lines}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportToGoogleCalendar = async () => {
    if (!accessToken) {
      setConfirmCalendarExport(false);
      setCalendarExportMsg(
        'Google Takvime aktarmak için önce Google hesabınızı bağlamanız gerekir.'
      );
      await onRefreshPermissions();
      return;
    }
    setCalendarExportBusy(true);
    setCalendarExportMsg(null);
    try {
      const targetDate = draft.reminder?.date || formatDateYYYYMMDD(new Date());
      const desc =
        draft.type === 'checklist'
          ? draft.items.map((i) => `${i.checked ? '[x]' : '[ ]'} ${i.text}`).join('\n')
          : draft.content;
      await createCalendarEvent(accessToken, {
        summary: draft.title.trim() || 'RenkNot Notu',
        description: desc,
        date: targetDate,
        time: draft.reminder?.enabled ? draft.reminder.time : undefined,
        allDay: !draft.reminder?.enabled,
      });
      setCalendarExportMsg('Google Takvime eklendi.');
      setConfirmCalendarExport(false);
    } catch (err) {
      setConfirmCalendarExport(false);
      if (err instanceof CalendarAuthExpiredError) {
        setCalendarExportMsg('Takvim izni yenilenmeli. Lütfen Google hesabını yeniden onaylayın.');
        await onRefreshPermissions();
      } else {
        setCalendarExportMsg(
          err instanceof Error ? err.message : 'Google Takvime eklenemedi.'
        );
      }
    } finally {
      setCalendarExportBusy(false);
    }
  };

  const handleTranscribeClip = async (
    clipId: string,
    overrideClip?: VoiceClip,
    baseNote?: Note,
    fallbackSpeech?: string
  ) => {
    const targetNote = baseNote ?? draftRef.current ?? draft;
    const clip = overrideClip ?? targetNote.voiceClips?.find((c) => c.id === clipId);
    if (!clip) return;

    setTranscribingClipId(clipId);
    setTranscribeProgress('Ses kaydı hazırlanıyor...');
    setVoiceError(null);
    try {
      let text = '';
      let backendUnavailableMsg: string | null = null;

      try {
        text = await transcribeAudioClip(
          clip.dataUrl,
          clip.mimeType,
          (progressMsg) => setTranscribeProgress(progressMsg)
        );
      } catch (err) {
        if (err instanceof TranscribeBackendUnavailableError) {
          backendUnavailableMsg = err.message;
        } else {
          throw err;
        }
      }

      if (!text && fallbackSpeech?.trim()) {
        text = fallbackSpeech.trim();
      }

      if (!text) {
        if (backendUnavailableMsg) {
          setVoiceError(
            `${backendUnavailableMsg} Ses kaydınız güvenli şekilde saklandı.`
          );
        } else {
          setVoiceError('Ses kaydında anlaşılır konuşma tespit edilemedi.');
        }
        return;
      }

      const currentLatest = draftRef.current ?? targetNote;
      const updatedClips = (currentLatest.voiceClips ?? []).map((c) =>
        c.id === clipId ? { ...c, transcript: text } : c
      );
      commitDraft({
        ...currentLatest,
        voiceClips: updatedClips,
      });
    } catch (err) {
      if (err instanceof SilentAudioError) {
        setVoiceError(err.message);
      } else {
        setVoiceError(
          err instanceof Error ? err.message : 'Ses metne dönüştürülemedi.'
        );
      }
    } finally {
      setTranscribingClipId(null);
      setTranscribeProgress(null);
    }
  };

  const handleInsertTranscriptToNote = (text: string) => {
    if (!text.trim()) return;
    const latest = draftRef.current ?? draft;
    if (latest.type === 'text') {
      const separator = latest.content.trim() ? '\n\n' : '';
      commitDraft({
        ...latest,
        content: `${latest.content}${separator}${text.trim()}`,
      });
    } else {
      const lines = text
        .split(/\r?\n|(?<=[.!?])\s+/)
        .map((l) => l.trim())
        .filter(Boolean);
      const newItems: ChecklistItem[] = lines.map((line, i) => ({
        id: `chk_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        text: line,
        checked: false,
      }));
      commitDraft({
        ...latest,
        items: [...latest.items, ...newItems],
      });
    }
  };

  const handleAndroidNativeDictation = async () => {
    setVoiceError(null);
    setNativeDictationBusy(true);
    try {
      const recognized = await startAndroidNativeDictation();
      if (recognized) {
        handleInsertTranscriptToNote(recognized);
        setShowVoicePanel(true);
      } else {
        setVoiceError('Konuşma algılanamadı.');
      }
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : 'Sesli yazdırma başlatılamadı.'
      );
    } finally {
      setNativeDictationBusy(false);
    }
  };

  const handleStartRecording = async () => {
    setVoiceError(null);
    setLiveSpeechText('');
    speechFinalTextRef.current = '';
    speechLatestTextRef.current = '';

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceError('Bu tarayıcıda mikrofon kaydı desteklenmiyor.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      recordStreamRef.current = stream;
      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recordChunksRef.current = [];
      recordSecondsRef.current = 0;
      setRecordSeconds(0);

      // Start live Turkish SpeechRecognition alongside MediaRecorder as instant/offline fallback
      const recognizer = createTurkishSpeechRecognizer();
      if (recognizer) {
        speechRecRef.current = recognizer;
        recognizer.onresult = (event) => {
          let interim = '';
          let finals = speechFinalTextRef.current;
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const piece = res[0]?.transcript || '';
            if (res.isFinal) {
              finals = `${finals} ${piece}`.trim();
            } else {
              interim = `${interim} ${piece}`.trim();
            }
          }
          speechFinalTextRef.current = finals;
          const combined = `${finals} ${interim}`.trim();
          speechLatestTextRef.current = combined;
          setLiveSpeechText(combined);
        };
        recognizer.onerror = () => {
          // Non-fatal; server WAV transcription handles the full audio
        };
        try {
          recognizer.start();
        } catch {
          speechRecRef.current = null;
        }
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const durationSec = Math.max(1, recordSecondsRef.current);
        const blob = new Blob(recordChunksRef.current, { type: finalMime });

        // Give SpeechRecognition a moment to deliver any final result before cleanup
        if (speechRecRef.current) {
          try {
            speechRecRef.current.stop();
          } catch {
            // ignore
          }
          await new Promise((r) => setTimeout(r, 280));
        }
        const capturedSpeech = (
          speechFinalTextRef.current || speechLatestTextRef.current
        ).trim();

        stopActiveRecordingCleanup();

        if (blob.size === 0) {
          setVoiceError('Ses verisi kaydedilemedi. Lütfen tekrar deneyin.');
          return;
        }

        try {
          const dataUrl = await blobToDataUrl(blob);
          const clip: VoiceClip = {
            id: `voice_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            dataUrl,
            mimeType: finalMime,
            durationSec,
            createdAt: Date.now(),
          };
          const currentDraft = draftRef.current ?? draft;
          const updatedNote: Note = {
            ...currentDraft,
            voiceClips: [...(currentDraft.voiceClips ?? []), clip],
            updatedAt: Date.now(),
          };
          commitDraft(updatedNote);

          if (autoTranscribeOnStop) {
            await handleTranscribeClip(clip.id, clip, updatedNote, capturedSpeech);
          }
        } catch (err) {
          setVoiceError(
            err instanceof Error ? err.message : 'Ses kaydı kaydedilemedi.'
          );
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setShowVoicePanel(true);

      recordTimerRef.current = window.setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
      }, 1000);
    } catch {
      stopActiveRecordingCleanup();
      setVoiceError('Mikrofon izni verilmedi veya mikrofon bulunamadı.');
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      stopActiveRecordingCleanup();
    }
  };

  const handleUploadAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setVoiceError(null);
    if (file.size > 12 * 1024 * 1024) {
      setVoiceError('Ses dosyası 12 MB boyutundan küçük olmalıdır.');
      return;
    }

    try {
      const dataUrl = await blobToDataUrl(file);
      const mimeType = file.type || 'audio/mpeg';
      const clip: VoiceClip = {
        id: `voice_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        dataUrl,
        mimeType,
        durationSec: 0,
        createdAt: Date.now(),
      };
      const updatedNote: Note = {
        ...draft,
        voiceClips: [...(draft.voiceClips ?? []), clip],
        updatedAt: Date.now(),
      };
      commitDraft(updatedNote);
      setShowVoicePanel(true);
      if (autoTranscribeOnStop) {
        await handleTranscribeClip(clip.id, clip, updatedNote);
      }
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Ses dosyası eklenemedi.');
    }
  };

  const handleDeleteVoiceClip = (clipId: string) => {
    commitDraft({
      ...draft,
      voiceClips: (draft.voiceClips ?? []).filter((c) => c.id !== clipId),
    });
  };

  const handleSaveCustomCategory = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = customCategoryInput.trim();
    if (!trimmed) {
      setShowCustomCategoryInput(false);
      return;
    }
    const latest = draftRef.current ?? draft;
    commitDraft({ ...latest, category: trimmed });
    onAddCustomCategory?.(trimmed);
    setCustomCategoryInput('');
    setShowCustomCategoryInput(false);
  };

  const handleAttachFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setAttachmentBusy(true);
    setAttachmentError(null);
    setShowAttachmentsPanel(true);

    const added: NoteAttachment[] = [];
    const errors: string[] = [];

    for (const file of files) {
      try {
        const attachment = await fileToNoteAttachment(file);
        added.push(attachment);
      } catch (err) {
        errors.push(
          err instanceof Error ? err.message : `"${file.name}" dosyası eklenemedi.`
        );
      }
    }

    if (added.length > 0) {
      const latest = draftRef.current ?? draft;
      commitDraft({
        ...latest,
        attachments: [...(latest.attachments ?? []), ...added],
      });
    }

    if (errors.length > 0) {
      setAttachmentError(errors.join(' '));
    }

    setAttachmentBusy(false);
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length > 0) {
      await handleAttachFiles(files);
    }
  };

  const handleDeleteAttachment = (attId: string) => {
    const latest = draftRef.current ?? draft;
    commitDraft({
      ...latest,
      attachments: (latest.attachments ?? []).filter((a) => a.id !== attId),
    });
    void deleteAttachmentBlob(attId);
    if (lightboxAttachment?.id === attId) {
      setLightboxAttachment(null);
    }
  };

  const handleOpenOrDownloadAttachment = async (att: NoteAttachment) => {
    setAttachmentError(null);
    try {
      await triggerAttachmentOpenOrDownload(att, accessToken);
    } catch (err) {
      setAttachmentError(
        err instanceof Error ? err.message : `"${att.name}" açılamadı.`
      );
    }
  };

  const handleEditorPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (!isUnlocked) return;
    const files = Array.from(e.clipboardData?.files ?? []);
    if (files.length > 0) {
      e.preventDefault();
      void handleAttachFiles(files);
    }
  };

  const renderAttachmentIcon = (kind: AttachmentKind) => {
    switch (kind) {
      case 'image':
        return <ImageIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
      case 'video':
        return <Film className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />;
      case 'audio':
        return <Volume2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />;
      case 'pdf':
        return <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />;
      case 'spreadsheet':
        return <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
      case 'archive':
        return <FileArchive className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />;
      case 'code':
        return <FileCode className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />;
      default:
        return <Paperclip className="w-4 h-4 text-stone-600 dark:text-stone-300 shrink-0" />;
    }
  };

  const mergedCategories = Array.from(
    new Set([
      ...availableCategories,
      ...(draft.category?.trim() ? [draft.category.trim()] : []),
    ])
  );
  const attachments = draft.attachments ?? [];
  const imageAttachments = attachments.filter((a) => a.kind === 'image');
  const otherAttachments = attachments.filter((a) => a.kind !== 'image');

  const fontSizeClass =
    fontSize === 'sm' ? 'text-sm' : fontSize === 'lg' ? 'text-lg' : 'text-base';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-5 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Not Düzenleyici"
    >
      <div
        onPaste={handleEditorPaste}
        className={`w-full max-w-3xl h-full sm:h-auto sm:max-h-[90vh] sm:min-h-[580px] rounded-none sm:rounded-2xl border-0 sm:border shadow-2xl flex flex-col overflow-hidden transition-colors ${color.surfaceLight} ${color.surfaceDark} ${color.borderLight} ${color.borderDark}`}
      >
        {/* Clean Single-Row Header */}
        <div
          className={`relative px-3 sm:px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:py-2 min-h-[56px] shrink-0 flex items-center justify-between gap-2 ${color.headerLight} ${color.headerDark}`}
        >
          <button
            type="button"
            onClick={() =>
              commitDraft({
                ...draft,
                type: draft.type === 'text' ? 'checklist' : 'text',
              })
            }
            title={
              draft.type === 'text'
                ? 'Kontrol Listesine Çevir'
                : 'Metin Notuna Çevir'
            }
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-black/10 dark:bg-black/20 hover:bg-black/15 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            {draft.type === 'checklist' ? (
              <>
                <CheckSquare className="w-4 h-4 shrink-0" />
                <span>Liste</span>
              </>
            ) : (
              <>
                <FileText className="w-4 h-4 shrink-0" />
                <span>Metin</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => commitDraft({ ...draft, pinned: !draft.pinned })}
              title={draft.pinned ? 'Sabitlemeyi Kaldır' : 'Başa Sabitle'}
              aria-label={draft.pinned ? 'Sabitlemeyi Kaldır' : 'Başa Sabitle'}
              className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
                draft.pinned ? 'bg-black/20' : 'hover:bg-black/10'
              }`}
            >
              <Pin className={`w-[18px] h-[18px] ${draft.pinned ? 'fill-current' : ''}`} />
            </button>

            {isUnlocked && (
              <div ref={appearanceMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowAppearanceMenu((v) => !v);
                  }}
                  title="Renk, Kategori ve Görünüm"
                  aria-label="Renk, Kategori ve Görünüm"
                  className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
                    showAppearanceMenu ? 'bg-black/20' : 'hover:bg-black/10'
                  }`}
                >
                  <Palette className="w-[18px] h-[18px]" />
                </button>

                {showAppearanceMenu && (
                  <div className="absolute right-0 top-12 z-40 w-[290px] max-w-[calc(100vw-24px)] p-4 rounded-2xl bg-white dark:bg-[#1a1d24] border border-stone-200 dark:border-stone-700 shadow-2xl space-y-4 text-stone-900 dark:text-stone-100">
                    {/* Inner Colors */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                          Not Rengi
                        </span>
                        <span className="text-[11px] text-stone-400">{color.name}</span>
                      </div>
                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                        {NOTE_COLORS.map((c) => {
                          const active = c.id === draft.color;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() =>
                                commitDraft({ ...draft, color: c.id as NoteColorId })
                              }
                              title={c.name}
                              aria-label={`Not rengi: ${c.name}`}
                              className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-transform ${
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

                    {/* Category */}
                    <div className="space-y-2 pt-3 border-t border-stone-200 dark:border-stone-800">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                          Kategori
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setShowAppearanceMenu(false);
                            setShowCustomCategoryInput(true);
                          }}
                          className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                        >
                          <Tag className="w-3 h-3" />
                          <span>+ Özel Ekle</span>
                        </button>
                      </div>
                      <select
                        value={draft.category || ''}
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setShowAppearanceMenu(false);
                            setShowCustomCategoryInput(true);
                            return;
                          }
                          commitDraft({ ...draft, category: e.target.value || undefined });
                        }}
                        aria-label="Not kategorisi"
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-xs font-medium text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                      >
                        <option value="">Kategorisiz</option>
                        {mergedCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                        <option value="__custom__">+ Özel Kategori Yaz...</option>
                      </select>
                    </div>

                    {/* Paper & Font Size (Text notes only) */}
                    {draft.type === 'text' && (
                      <div className="space-y-2.5 pt-3 border-t border-stone-200 dark:border-stone-800">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                            Çizgili Kağıt
                          </span>
                          <button
                            type="button"
                            onClick={onToggleLinedPaper}
                            className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                              linedPaper
                                ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
                                : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                            }`}
                          >
                            {linedPaper ? 'Açık' : 'Kapalı'}
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                            Yazı Boyutu
                          </span>
                          <div className="flex items-center rounded-lg border border-stone-200 dark:border-stone-700 overflow-hidden bg-stone-50 dark:bg-stone-900">
                            {(['sm', 'base', 'lg'] as FontSizeOption[]).map((sz) => (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => onChangeFontSize(sz)}
                                className={`min-h-[32px] px-3 text-xs font-semibold transition-colors ${
                                  fontSize === sz
                                    ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
                                    : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800'
                                }`}
                              >
                                {sz === 'sm' ? 'A-' : sz === 'base' ? 'A' : 'A+'}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowAppearanceMenu(false);
                  setShowMoreMenu((v) => !v);
                }}
                title="Diğer İşlemler"
                aria-label="Diğer İşlemler"
                className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
                  showMoreMenu ? 'bg-black/20' : 'hover:bg-black/10'
                }`}
              >
                <MoreVertical className="w-[18px] h-[18px]" />
              </button>

              {showMoreMenu && (
                <div className="absolute right-0 top-12 z-40 w-56 p-1.5 rounded-2xl bg-white dark:bg-[#1a1d24] border border-stone-200 dark:border-stone-700 shadow-2xl text-stone-800 dark:text-stone-100 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowPinSetup((v) => !v);
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold flex items-center gap-2.5 text-left"
                  >
                    {draft.lockedPin ? (
                      <Lock className="w-4 h-4 shrink-0" />
                    ) : (
                      <Unlock className="w-4 h-4 shrink-0" />
                    )}
                    <span>{draft.lockedPin ? 'Not Kilidini Yönet' : 'PIN ile Kilitle'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void handleCopyNote();
                      setShowMoreMenu(false);
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold flex items-center gap-2.5 text-left"
                  >
                    {copiedNotice ? (
                      <Check className="w-4 h-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4 shrink-0" />
                    )}
                    <span>{copiedNotice ? 'Kopyalandı' : 'Notu Kopyala'}</span>
                  </button>

                  {isUnlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        setConfirmCalendarExport(true);
                      }}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold flex items-center gap-2.5 text-left"
                    >
                      <CalendarPlus className="w-4 h-4 shrink-0" />
                      <span>{t.addToGoogleCalendar}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      commitDraft({ ...draft, archived: !draft.archived });
                      setShowMoreMenu(false);
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold flex items-center gap-2.5 text-left"
                  >
                    <Archive className="w-4 h-4 shrink-0" />
                    <span>{draft.archived ? 'Arşivden Çıkar' : 'Arşivle'}</span>
                  </button>

                  <div className="my-1 border-t border-stone-200 dark:border-stone-800" />

                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      onDeleteToTrash(draft.id);
                      onClose();
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-2.5 text-left"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Çöp Kutusuna Taşı</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleClose}
              title="Kaydet ve Kapat"
              aria-label="Kaydet ve Kapat"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-black/15 hover:bg-black/25 flex items-center justify-center transition-colors ml-0.5"
            >
              <X className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>

        {/* Inline Manual Custom Category Drawer */}
        {showCustomCategoryInput && isUnlocked && (
          <form
            onSubmit={handleSaveCustomCategory}
            className="px-4 sm:px-5 py-2.5 bg-black/5 dark:bg-white/5 border-b border-black/10 dark:border-white/10 flex flex-wrap items-center gap-2"
          >
            <Tag className={`w-3.5 h-3.5 shrink-0 ${color.mutedLight} ${color.mutedDark}`} />
            <input
              type="text"
              autoFocus
              maxLength={40}
              value={customCategoryInput}
              onChange={(e) => setCustomCategoryInput(e.target.value)}
              placeholder="Özel kategori adı yazın (örn: Fatura, Proje, Okul)..."
              className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-white/85 dark:bg-black/30 border border-black/15 dark:border-white/15 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-semibold whitespace-nowrap"
            >
              Kategoriyi Ekle
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCustomCategoryInput(false);
                setCustomCategoryInput('');
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-black/10 dark:hover:bg-white/10 ${color.textLight} ${color.textDark}`}
            >
              Vazgeç
            </button>
          </form>
        )}

        {/* Optional PIN Setup Drawer */}
        {showPinSetup && isUnlocked && (
          <div className="px-4 sm:px-5 py-3 bg-black/5 dark:bg-white/5 border-b border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            {draft.lockedPin ? (
              <div className="flex items-center justify-between w-full gap-3">
                <span className={`text-xs font-medium ${color.textLight} ${color.textDark}`}>
                  Bu not 4 haneli bir PIN ile kilitli.
                </span>
                <button
                  type="button"
                  onClick={handleRemovePin}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors"
                >
                  Kilidi Kaldır
                </button>
              </div>
            ) : (
              <form onSubmit={handleSetPin} className="flex flex-wrap items-center gap-2 w-full">
                <label className={`text-xs font-medium ${color.textLight} ${color.textDark}`}>
                  4 Haneli Not Kilidi:
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="Örn: 1234"
                  className="w-28 px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-black/30 border border-black/15 dark:border-white/15 text-sm font-mono tabular-nums text-stone-900 dark:text-stone-100"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold"
                >
                  Kilitle
                </button>
                {pinError && <span className="text-xs text-rose-600 dark:text-rose-400">{pinError}</span>}
              </form>
            )}
          </div>
        )}

        {/* Lock Gate if Locked */}
        {!isUnlocked ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <form onSubmit={handleUnlock} className="w-full max-w-xs space-y-4 text-center">
              <div className="w-12 h-12 rounded-2xl bg-black/10 dark:bg-white/10 flex items-center justify-center mx-auto">
                <Lock className={`w-6 h-6 ${color.textLight} ${color.textDark}`} />
              </div>
              <div>
                <h4 className={`font-display font-bold text-lg ${color.textLight} ${color.textDark}`}>
                  Kilitli Not
                </h4>
                <p className={`text-xs mt-1 ${color.mutedLight} ${color.mutedDark}`}>
                  İçeriği görüntülemek için 4 haneli PIN kodunu girin.
                </p>
              </div>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                autoFocus
                value={pinUnlockInput}
                onChange={(e) => setPinUnlockInput(e.target.value.replace(/\D/g, ''))}
                placeholder="••••"
                className="w-full text-center tracking-[0.5em] px-4 py-2.5 rounded-xl bg-white/80 dark:bg-black/30 border border-black/15 dark:border-white/15 text-lg font-mono text-stone-900 dark:text-stone-100"
              />
              {pinError && <p className="text-xs text-rose-600 dark:text-rose-400">{pinError}</p>}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-sm font-semibold"
              >
                Kilidi Aç
              </button>
            </form>
          </div>
        ) : (
          /* Scrollable Body */
          <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5 space-y-4">
            {/* Subtle Unboxed Metadata Line (Only when active) */}
            {(draft.category || draft.reminder?.enabled || draft.lockedPin || draft.archived) && (
              <div
                className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs ${color.mutedLight} ${color.mutedDark}`}
              >
                {draft.category && <span>{draft.category}</span>}
                {draft.category && (draft.reminder?.enabled || draft.lockedPin || draft.archived) && (
                  <span aria-hidden="true">·</span>
                )}
                {draft.reminder?.enabled && (
                  <button
                    type="button"
                    onClick={() => setShowReminderPanel(true)}
                    className="hover:underline font-medium"
                  >
                    Alarm {draft.reminder.time}
                  </button>
                )}
                {draft.reminder?.enabled && (draft.lockedPin || draft.archived) && (
                  <span aria-hidden="true">·</span>
                )}
                {draft.lockedPin && <span>Kilitli</span>}
                {draft.lockedPin && draft.archived && <span aria-hidden="true">·</span>}
                {draft.archived && <span>Arşivde</span>}
              </div>
            )}

            {/* Note Title */}
            <input
              type="text"
              value={draft.title}
              onChange={(e) => commitDraft({ ...draft, title: e.target.value })}
              placeholder={t.noteTitlePlaceholder}
              className={`w-full bg-transparent font-display font-bold text-xl sm:text-2xl focus:outline-none placeholder:opacity-45 ${color.textLight} ${color.textDark}`}
            />

            {/* Note Content or Checklist */}
            {draft.type === 'text' ? (
              <textarea
                value={draft.content}
                onChange={(e) => commitDraft({ ...draft, content: e.target.value })}
                placeholder={t.noteBodyPlaceholder}
                rows={12}
                className={`w-full bg-transparent resize-none min-h-[42vh] sm:min-h-[320px] focus:outline-none placeholder:opacity-45 ${fontSizeClass} ${
                  linedPaper ? 'note-lined-paper' : 'leading-relaxed'
                } ${color.textLight} ${color.textDark}`}
              />
            ) : (
              <div className="space-y-3">
                <form onSubmit={handleAddChecklistItem} className="flex items-center gap-2">
                  <input
                    ref={newItemRef}
                    type="text"
                    value={newItemText}
                    onChange={(e) => setNewItemText(e.target.value)}
                    placeholder={t.addChecklistItemPlaceholder}
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-black/25 border border-black/10 dark:border-white/15 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-500 dark:placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/20 dark:focus:ring-white/20"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Ekle</span>
                  </button>
                </form>

                <ul className="space-y-1.5">
                  {draft.items.map((item, idx) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/55 dark:bg-black/20 border border-black/5 dark:border-white/10"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleItem(item.id)}
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          item.checked
                            ? 'bg-stone-900 border-stone-900 text-white dark:bg-stone-100 dark:border-stone-100 dark:text-stone-900'
                            : 'border-stone-500/60 dark:border-stone-400/60'
                        }`}
                      >
                        {item.checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      </button>

                      <input
                        type="text"
                        value={item.text}
                        onChange={(e) => handleUpdateItemText(item.id, e.target.value)}
                        className={`flex-1 bg-transparent text-sm focus:outline-none ${color.textLight} ${color.textDark} ${
                          item.checked ? 'line-through opacity-55' : ''
                        }`}
                      />

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveItem(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded-md opacity-60 hover:opacity-100 disabled:opacity-25"
                          title="Yukarı Taşı"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveItem(idx, 1)}
                          disabled={idx === draft.items.length - 1}
                          className="p-1 rounded-md opacity-60 hover:opacity-100 disabled:opacity-25"
                          title="Aşağı Taşı"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          className="p-1 rounded-md text-rose-600 dark:text-rose-400 opacity-75 hover:opacity-100"
                          title="Maddeyi Sil"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                  {draft.items.length === 0 && (
                    <p className={`text-sm py-4 text-center ${color.mutedLight} ${color.mutedDark}`}>
                      Yukarıdan kontrol listesi maddesi ekleyin.
                    </p>
                  )}
                </ul>
              </div>
            )}

            {/* Voice Notes & Speech-to-Text Transcription Section (Only shown when active or opened) */}
            {(showVoicePanel || isRecording || (draft.voiceClips?.length ?? 0) > 0) && (
            <div className="pt-3 border-t border-black/10 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowVoicePanel((v) => !v)}
                  className={`flex items-center gap-2 text-sm font-display font-semibold ${color.textLight} ${color.textDark}`}
                >
                  <Mic className="w-4 h-4" />
                  <span>Sesli Not & Metne Dönüştürme</span>
                  {(draft.voiceClips?.length ?? 0) > 0 && (
                    <span className={`text-xs font-normal ${color.mutedLight} ${color.mutedDark}`}>
                      · {draft.voiceClips?.length} kayıt
                    </span>
                  )}
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {isRecording ? (
                    <button
                      type="button"
                      onClick={handleStopRecording}
                      className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Durdur ({formatDuration(recordSeconds)})</span>
                    </button>
                  ) : (
                    <>
                      {canUseAndroidNativeDictation() && (
                        <button
                          type="button"
                          onClick={handleAndroidNativeDictation}
                          disabled={nativeDictationBusy}
                          className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          <span>{nativeDictationBusy ? 'Dinleniyor...' : 'Canlı Dikte'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleStartRecording}
                        className="px-3.5 py-1.5 rounded-xl bg-stone-900 text-white dark:bg-amber-400 dark:text-stone-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        <span>Ses Kaydet</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {showVoicePanel && (
                <div className="mt-3 p-4 rounded-xl bg-white/75 dark:bg-black/30 border border-black/10 dark:border-white/15 space-y-3 text-stone-900 dark:text-stone-100">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoTranscribeOnStop}
                        onChange={(e) => setAutoTranscribeOnStop(e.target.checked)}
                      />
                      <span>Kaydı bitirince otomatik metne dönüştür</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => audioUploadRef.current?.click()}
                      className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-xs font-medium flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Ses Dosyası Yükle</span>
                    </button>
                    <input
                      ref={audioUploadRef}
                      type="file"
                      accept="audio/*"
                      onChange={handleUploadAudioFile}
                      className="hidden"
                    />
                  </div>

                  {isRecording && liveSpeechText && (
                    <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 text-xs text-sky-900 dark:text-sky-100">
                      <span className="font-semibold">Canlı algılanan: </span>
                      <span>{liveSpeechText}</span>
                    </div>
                  )}

                  {transcribingClipId && transcribeProgress && (
                    <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 text-xs font-medium text-sky-900 dark:text-sky-100">
                      {transcribeProgress}
                    </div>
                  )}

                  {voiceError && (
                    <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200">
                      {voiceError}
                    </div>
                  )}

                  {(draft.voiceClips?.length ?? 0) === 0 ? (
                    <p className="text-xs text-stone-500 dark:text-stone-400 text-center py-2">
                      Henüz ses kaydı yok. “Ses Kaydet” düğmesine basarak sesli not ekleyebilirsiniz.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {(draft.voiceClips ?? []).map((clip, idx) => {
                        const isTranscribing = transcribingClipId === clip.id;
                        return (
                          <div
                            key={clip.id}
                            className="p-3 rounded-xl bg-white dark:bg-stone-900/75 border border-stone-200 dark:border-stone-800 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold font-mono tabular-nums text-stone-600 dark:text-stone-300">
                                Kayıt #{idx + 1}
                                {clip.durationSec > 0 ? ` · ${formatDuration(clip.durationSec)}` : ''}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleTranscribeClip(clip.id)}
                                  disabled={isTranscribing}
                                  className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1"
                                >
                                  <Wand2 className="w-3 h-3" />
                                  <span>
                                    {isTranscribing
                                      ? 'Dönüştürülüyor...'
                                      : clip.transcript
                                      ? 'Yeniden Dönüştür'
                                      : 'Metne Dönüştür'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteVoiceClip(clip.id)}
                                  title="Ses Kaydını Sil"
                                  className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <audio
                              controls
                              src={clip.dataUrl}
                              className="w-full h-9"
                            />

                            {clip.transcript && (
                              <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-stone-800/70 border border-stone-200 dark:border-stone-700 space-y-2">
                                <p className="text-xs text-stone-800 dark:text-stone-100 leading-relaxed whitespace-pre-line">
                                  {clip.transcript}
                                </p>
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => handleInsertTranscriptToNote(clip.transcript!)}
                                    className="px-2.5 py-1 rounded-md bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-[11px] font-semibold"
                                  >
                                    {draft.type === 'checklist'
                                      ? 'Maddelere Ekle'
                                      : 'Not Metnine Ekle'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
            )}

            {/* Universal File & Photo Attachments Section (Hidden inputs always mounted) */}
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileInputChange}
              className="hidden"
            />
            <input
              ref={mediaInputRef}
              type="file"
              accept="video/*,audio/*"
              multiple
              onChange={handleFileInputChange}
              className="hidden"
            />
            <input
              ref={docInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.rtf,.odt,.ods,.odp,.md"
              multiple
              onChange={handleFileInputChange}
              className="hidden"
            />
            <input
              ref={anyFileInputRef}
              type="file"
              multiple
              onChange={handleFileInputChange}
              className="hidden"
            />
            {(showAttachmentsPanel || attachmentBusy || attachments.length > 0) && (
            <div className="pt-3 border-t border-black/10 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowAttachmentsPanel((v) => !v)}
                  className={`flex items-center gap-2 text-sm font-display font-semibold ${color.textLight} ${color.textDark}`}
                >
                  <Paperclip className="w-4 h-4" />
                  <span>Dosya & Fotoğraf Ekleri</span>
                  {attachments.length > 0 && (
                    <span className={`text-xs font-normal ${color.mutedLight} ${color.mutedDark}`}>
                      · {attachments.length} ek
                    </span>
                  )}
                </button>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={attachmentBusy}
                    onClick={() => photoInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Fotoğraf</span>
                  </button>
                  <button
                    type="button"
                    disabled={attachmentBusy}
                    onClick={() => anyFileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-stone-900 text-white dark:bg-amber-400 dark:text-stone-950 disabled:opacity-60 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Dosya Seç</span>
                  </button>
                </div>
              </div>

              {showAttachmentsPanel && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFiles(true);
                  }}
                  onDragLeave={() => setIsDraggingFiles(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingFiles(false);
                    if (e.dataTransfer.files?.length) {
                      void handleAttachFiles(e.dataTransfer.files);
                    }
                  }}
                  className={`mt-3 p-4 rounded-xl border transition-colors space-y-3 text-stone-900 dark:text-stone-100 ${
                    isDraggingFiles
                      ? 'bg-amber-50/90 dark:bg-amber-950/35 border-amber-500 border-dashed'
                      : 'bg-white/75 dark:bg-black/30 border-black/10 dark:border-white/15'
                  }`}
                >
                  {/* Specific & Universal File Type Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={attachmentBusy}
                      onClick={() => photoInputRef.current?.click()}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Fotoğraf Ekle</span>
                    </button>
                    <button
                      type="button"
                      disabled={attachmentBusy}
                      onClick={() => mediaInputRef.current?.click()}
                      className="px-2.5 py-1.5 rounded-lg bg-violet-50 dark:bg-violet-950/40 hover:bg-violet-100 dark:hover:bg-violet-900/50 border border-violet-200 dark:border-violet-800/60 text-violet-900 dark:text-violet-200 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>Video / Ses</span>
                    </button>
                    <button
                      type="button"
                      disabled={attachmentBusy}
                      onClick={() => docInputRef.current?.click()}
                      className="px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 border border-sky-200 dark:border-sky-800/60 text-sky-900 dark:text-sky-200 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>PDF / Belge</span>
                    </button>
                    <button
                      type="button"
                      disabled={attachmentBusy}
                      onClick={() => anyFileInputRef.current?.click()}
                      className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-100 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>Tüm Dosyalar (ZIP, Office, Kod vb.)</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    Fotoğraf, PDF, Word, Excel, PowerPoint, ZIP/RAR, video ve neredeyse tüm dosya türlerini ekleyebilir (tek dosya en fazla 200 MB), sürükleyip bırakabilir veya görseli panodan (Ctrl+V) yapıştırabilirsiniz.
                  </p>

                  {attachmentBusy && (
                    <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 text-xs font-medium text-sky-900 dark:text-sky-100">
                      Dosyalar hazırlanıyor...
                    </div>
                  )}

                  {attachmentError && (
                    <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200">
                      {attachmentError}
                    </div>
                  )}

                  {/* Photo Thumbnail Grid */}
                  {imageAttachments.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                        Fotoğraflar ({imageAttachments.length})
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                        {imageAttachments.map((img) => {
                          const previewSrc = img.thumbnailDataUrl || img.dataUrl;
                          return (
                            <div
                              key={img.id}
                              className="group relative rounded-xl overflow-hidden border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-900"
                            >
                              <button
                                type="button"
                                onClick={() => setLightboxAttachment(img)}
                                title="Tam ekranda görüntüle"
                                className="block w-full aspect-square overflow-hidden"
                              >
                                {previewSrc ? (
                                  <img
                                    src={previewSrc}
                                    alt={img.name}
                                    className="w-full h-full object-cover transition-transform duration-150 group-hover:scale-105"
                                  />
                                ) : (
                                  <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-stone-500 dark:text-stone-400 p-2">
                                    <ImageIcon className="w-6 h-6" />
                                    <span className="text-[10px] truncate max-w-full">{img.name}</span>
                                  </div>
                                )}
                              </button>

                              <div className="px-2 py-1.5 bg-white/95 dark:bg-stone-900/95 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-1">
                                <span
                                  className="text-[11px] font-medium truncate text-stone-700 dark:text-stone-200"
                                  title={`${img.name} (${formatFileSize(img.size)})`}
                                >
                                  {img.name}
                                </span>
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => setLightboxAttachment(img)}
                                    title="Büyüt"
                                    className="p-1 rounded text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
                                  >
                                    <Maximize2 className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleOpenOrDownloadAttachment(img)}
                                    title="Aç / İndir"
                                    className="p-1 rounded text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
                                  >
                                    <Download className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAttachment(img.id)}
                                    title="Sil"
                                    className="p-1 rounded text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Other Files & Video List */}
                  {otherAttachments.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                        Dosyalar ({otherAttachments.length})
                      </p>
                      <div className="space-y-2">
                        {otherAttachments.map((att) => (
                          <div
                            key={att.id}
                            className="p-2.5 rounded-xl bg-white dark:bg-stone-900/80 border border-stone-200 dark:border-stone-800 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                {renderAttachmentIcon(att.kind)}
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold truncate text-stone-800 dark:text-stone-100">
                                    {att.name}
                                  </p>
                                  <p className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-stone-400">
                                    {getAttachmentKindLabel(att.kind, att.name)} · {formatFileSize(att.size)}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => void handleOpenOrDownloadAttachment(att)}
                                  className="px-2.5 py-1 rounded-lg bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>Aç / İndir</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAttachment(att.id)}
                                  title="Dosyayı Sil"
                                  className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {att.kind === 'video' && (
                              <AttachmentVideoPlayer attachment={att} accessToken={accessToken} />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {attachments.length === 0 && !attachmentBusy && (
                    <p className="text-xs text-stone-500 dark:text-stone-400 text-center py-1">
                      Henüz eklenmiş dosya veya fotoğraf yok.
                    </p>
                  )}
                </div>
              )}
            </div>
            )}

            {/* Persistent Reminder Configuration Section (Confirm-Gated) */}
            {(showReminderPanel || draft.reminder?.enabled) && (
            <div className="pt-3 border-t border-black/10 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (showReminderPanel) {
                      setShowReminderPanel(false);
                    } else {
                      openOrInitReminderDraft();
                    }
                  }}
                  className={`flex items-center gap-2 text-sm font-display font-semibold ${color.textLight} ${color.textDark}`}
                >
                  <BellRing className="w-4 h-4" />
                  <span>{t.reminderAndAlarmTitle}</span>
                  {draft.reminder?.enabled && (
                    <span className={`text-xs font-normal ${color.mutedLight} ${color.mutedDark}`}>
                      · {formatReminderSummary(draft.reminder, settings.language)}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleToggleReminderEnabled}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    draft.reminder?.enabled
                      ? 'bg-stone-900 text-white dark:bg-amber-400 dark:text-stone-950'
                      : 'bg-black/10 dark:bg-white/10 hover:bg-black/15 dark:hover:bg-white/15'
                  }`}
                >
                  {draft.reminder?.enabled ? (
                    <>
                      <Bell className="w-3.5 h-3.5" />
                      <span>{t.reminderActiveClose}</span>
                    </>
                  ) : (
                    <>
                      <BellOff className="w-3.5 h-3.5" />
                      <span>{t.setupReminder}</span>
                    </>
                  )}
                </button>
              </div>

              {showReminderPanel && reminderDraft && (
                <div className="mt-4 p-4 rounded-xl bg-white/85 dark:bg-black/75 border border-black/10 dark:border-white/15 space-y-4 text-stone-900 dark:text-stone-100">
                  {/* Schedule Type Tabs */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-stone-600 dark:text-stone-300 block">
                      {t.reminderTitle}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'once', label: t.scheduleOnce },
                          { id: 'daily', label: t.scheduleDaily },
                          { id: 'weekly', label: t.scheduleWeekly },
                          { id: 'monthly', label: t.scheduleMonthly },
                          { id: 'interval', label: t.scheduleInterval },
                        ] as { id: ReminderScheduleType; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleReminderDraftPatch({ scheduleType: opt.id })}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                            reminderDraft.scheduleType === opt.id
                              ? 'bg-stone-900 text-white dark:bg-amber-400 dark:text-stone-950'
                              : 'bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-white/20'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Monthly / Interval Extra Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {reminderDraft.scheduleType === 'monthly' && (
                      <div>
                        <label className="text-xs font-medium text-stone-600 dark:text-stone-400 block mb-1">
                          {t.monthDayLabel}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={31}
                          value={reminderDraft.monthDay}
                          onChange={(e) =>
                            handleReminderDraftPatch({
                              monthDay: Math.min(31, Math.max(1, Number(e.target.value) || 1)),
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0d0d0f] border border-stone-300 dark:border-white/15 text-sm font-mono"
                        />
                      </div>
                    )}

                    {reminderDraft.scheduleType === 'interval' && (
                      <div>
                        <label className="text-xs font-medium text-stone-600 dark:text-stone-400 block mb-1">
                          {t.repeatFrequencyLabel}
                        </label>
                        <select
                          value={reminderDraft.intervalMinutes}
                          onChange={(e) =>
                            handleReminderDraftPatch({
                              intervalMinutes: Number(e.target.value),
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0d0d0f] border border-stone-300 dark:border-white/15 text-sm"
                        >
                          <option value={5}>{t.everyMinutes(5)}</option>
                          <option value={15}>{t.everyMinutes(15)}</option>
                          <option value={30}>{t.everyMinutes(30)}</option>
                          <option value={60}>{t.everyHours(1)}</option>
                          <option value={120}>{t.everyHours(2)}</option>
                          <option value={240}>{t.everyHours(4)}</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Weekday multi-selector */}
                  {reminderDraft.scheduleType === 'weekly' && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-stone-600 dark:text-stone-400 block">
                        {t.whichDaysLabel}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {WEEKDAY_LABELS_ORDER.map((dayNum) => {
                          const selected = reminderDraft.weekdays.includes(dayNum);
                          return (
                            <button
                              key={dayNum}
                              type="button"
                              onClick={() => handleWeekdayToggle(dayNum)}
                              className={`min-w-[44px] py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                                selected
                                  ? 'bg-stone-900 text-white dark:bg-amber-400 dark:text-stone-950'
                                  : 'bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-white/20'
                              }`}
                            >
                              {t.weekdaysShortSunFirst[dayNum]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Persist Until Canceled Toggle */}
                  <div className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-500/30 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                          {t.persistUntilCanceledTitle}
                        </p>
                        <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">
                          {t.persistUntilCanceledDesc}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleReminderDraftPatch({
                            persistUntilCanceled: !reminderDraft.persistUntilCanceled,
                          })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          reminderDraft.persistUntilCanceled
                            ? 'bg-amber-500 text-stone-950'
                            : 'bg-stone-200 dark:bg-white/15 text-stone-700 dark:text-stone-200'
                        }`}
                      >
                        {reminderDraft.persistUntilCanceled ? t.on : t.off}
                      </button>
                    </div>

                    {reminderDraft.persistUntilCanceled && (
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <label className="text-xs font-medium text-stone-700 dark:text-stone-300">
                          {t.nagIntervalLabel}
                        </label>
                        <select
                          value={reminderDraft.nagIntervalMinutes}
                          onChange={(e) =>
                            handleReminderDraftPatch({ nagIntervalMinutes: Number(e.target.value) })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0d0d0f] border border-stone-300 dark:border-white/15 text-xs font-medium"
                        >
                          <option value={1}>{t.everyMinutes(1)}</option>
                          <option value={3}>{t.everyMinutes(3)}</option>
                          <option value={5}>{t.everyMinutes(5)}</option>
                          <option value={10}>{t.everyMinutes(10)}</option>
                          <option value={15}>{t.everyMinutes(15)}</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Sound & Test Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleReminderDraftPatch({ soundEnabled: !reminderDraft.soundEnabled })
                        }
                        className="px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-white/10 text-xs font-medium flex items-center gap-1.5"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>
                          {t.soundLabel}: {reminderDraft.soundEnabled ? t.on : t.silent}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => playAlarmTone(alarmTone)}
                        className="px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/20 text-xs font-medium transition-colors"
                      >
                        {t.testAlarmSound}
                      </button>
                    </div>

                    {notifStatus && (
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {notifStatus}
                      </span>
                    )}
                  </div>

                  {/* Optional Quick Reminder Shortcuts (fill draft only — still require Confirm) */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 block">
                      {t.quickPresets}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_REMINDER_OPTIONS.filter((o) => o.id !== 'none').map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            const target = computeQuickPresetTargetDate(
                              opt.id as QuickReminderPreset,
                              settings
                            );
                            if (target) {
                              handleReminderDraftPatch({
                                scheduleType: 'once',
                                date: formatDateYYYYMMDD(target),
                                time: formatTimeHHMM(target),
                              });
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-amber-100/80 dark:bg-amber-500/15 hover:bg-amber-200 dark:hover:bg-amber-500/25 text-amber-950 dark:text-amber-200 text-[11px] font-semibold transition-colors whitespace-nowrap"
                        >
                          {opt.label} ({opt.getTimeHint(settings)})
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Full Custom Date, Hour (00-23) & Minute (00-59) Picker WITH Explicit Confirm Gate */}
                  <DateTimePicker
                    date={reminderDraft.date}
                    time={reminderDraft.time}
                    showDate={
                      reminderDraft.scheduleType === 'once' ||
                      reminderDraft.scheduleType === 'interval'
                    }
                    dateLabel={
                      reminderDraft.scheduleType === 'interval'
                        ? t.startDateLabel
                        : t.dateLabel
                    }
                    timeLabel={
                      reminderDraft.scheduleType === 'interval'
                        ? t.startTimeLabel
                        : t.timeAndMinuteLabel
                    }
                    todayLabel={t.today}
                    tomorrowLabel={t.tomorrow}
                    hourLabel={t.hour}
                    minuteLabel={t.minute}
                    onChangeDate={(nextDate) => handleReminderDraftPatch({ date: nextDate })}
                    onChangeTime={(nextTime) => handleReminderDraftPatch({ time: nextTime })}
                    confirmLabel={
                      draft.reminder?.enabled
                        ? t.confirmReminderChanges
                        : t.confirmAndEnableReminder
                    }
                    cancelLabel={t.discard}
                    pendingHint={
                      reminderDraftDirty || !draft.reminder?.enabled
                        ? t.pendingConfirmHint
                        : `${t.confirmedReminderBadge}: ${formatReminderSummary(draft.reminder!, settings.language)}`
                    }
                    hasPendingChanges={reminderDraftDirty || !draft.reminder?.enabled}
                    onConfirm={handleConfirmReminder}
                    onCancel={handleDiscardReminderDraft}
                  />
                </div>
              )}
            </div>
            )}
          </div>
        )}

        {/* Clean Single-Row Bottom Action Bar */}
        <div className="px-3 sm:px-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] border-t border-black/10 dark:border-white/10 shrink-0 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0">
            {isUnlocked && (
              <>
                <button
                  type="button"
                  onClick={() => setShowVoicePanel((v) => !v)}
                  title={t.voiceNote}
                  aria-label={t.voiceNote}
                  className={`min-h-[42px] px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    isRecording
                      ? 'bg-rose-600 text-white'
                      : showVoicePanel || (draft.voiceClips?.length ?? 0) > 0
                      ? 'bg-black/15 dark:bg-white/15'
                      : 'hover:bg-black/10 dark:hover:bg-white/10'
                  } ${isRecording ? '' : `${color.textLight} ${color.textDark}`}`}
                >
                  <Mic className="w-[18px] h-[18px] shrink-0" />
                  {isRecording ? (
                    <span className="font-mono tabular-nums">{formatDuration(recordSeconds)}</span>
                  ) : (draft.voiceClips?.length ?? 0) > 0 ? (
                    <span className="font-mono tabular-nums">{draft.voiceClips?.length}</span>
                  ) : null}
                </button>

                <button
                  type="button"
                  onClick={() => setShowAttachmentsPanel((v) => !v)}
                  title={t.attachFilePhoto}
                  aria-label={t.attachFilePhoto}
                  className={`min-h-[42px] px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    showAttachmentsPanel || attachments.length > 0
                      ? 'bg-black/15 dark:bg-white/15'
                      : 'hover:bg-black/10 dark:hover:bg-white/10'
                  } ${color.textLight} ${color.textDark}`}
                >
                  <Paperclip className="w-[18px] h-[18px] shrink-0" />
                  {attachments.length > 0 && (
                    <span className="font-mono tabular-nums">{attachments.length}</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (showReminderPanel) {
                      setShowReminderPanel(false);
                    } else {
                      openOrInitReminderDraft();
                    }
                  }}
                  title={t.reminderTitle}
                  aria-label={t.reminderTitle}
                  className={`min-h-[42px] px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    showReminderPanel || draft.reminder?.enabled
                      ? 'bg-black/15 dark:bg-white/15'
                      : 'hover:bg-black/10 dark:hover:bg-white/10'
                  } ${color.textLight} ${color.textDark}`}
                >
                  {draft.reminder?.isRinging ? (
                    <BellRing className="w-[18px] h-[18px] shrink-0" />
                  ) : (
                    <Bell className="w-[18px] h-[18px] shrink-0" />
                  )}
                  {draft.reminder?.enabled && (
                    <span className="hidden sm:inline font-mono tabular-nums">
                      {draft.reminder.time}
                    </span>
                  )}
                </button>
              </>
            )}

            <span
              className={`ml-1.5 text-[11px] font-mono tabular-nums truncate ${color.mutedLight} ${color.mutedDark}`}
            >
              {calendarExportMsg ||
                (copiedNotice
                  ? t.copied
                  : new Date(draft.updatedAt).toLocaleString(getLocaleForLanguage(settings.language), {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    }))}
            </span>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            {t.done}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCalendarExport}
        language={settings.language}
        title={t.addToGoogleCalendar}
        description={`"${draft.title.trim() || 'RenkNot'}" · ${
          (draft.reminder?.date || formatDateYYYYMMDD(new Date())).split('-').reverse().join('.')
        }${draft.reminder?.enabled ? ` · ${draft.reminder.time}` : ''}`}
        confirmLabel={t.addToGoogleCalendar}
        busy={calendarExportBusy}
        onConfirm={handleExportToGoogleCalendar}
        onCancel={() => !calendarExportBusy && setConfirmCalendarExport(false)}
      />

      {/* Photo Lightbox Preview Modal */}
      {lightboxAttachment && (
        <div
          onClick={() => setLightboxAttachment(null)}
          className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxAttachment.name}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full flex flex-col items-center gap-3"
          >
            <div className="w-full flex items-center justify-between gap-3 text-white">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{lightboxAttachment.name}</p>
                <p className="text-xs text-stone-300 font-mono tabular-nums">
                  {getAttachmentKindLabel(lightboxAttachment.kind, lightboxAttachment.name)} ·{' '}
                  {formatFileSize(lightboxAttachment.size)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleOpenOrDownloadAttachment(lightboxAttachment)}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 text-stone-950 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Aç / İndir</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxAttachment(null)}
                  aria-label="Önizlemeyi kapat"
                  className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {lightboxSrc ? (
              <img
                src={lightboxSrc}
                alt={lightboxAttachment.name}
                className="max-h-[80vh] w-auto max-w-full rounded-xl object-contain shadow-2xl border border-white/15"
              />
            ) : (
              <div className="p-10 rounded-xl bg-white/10 text-white text-sm">
                Fotoğraf yükleniyor...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
