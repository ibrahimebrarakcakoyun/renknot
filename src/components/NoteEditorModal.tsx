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
  FileText,
  Lock,
  Mic,
  Pin,
  Plus,
  Square,
  Trash2,
  Unlock,
  Upload,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  ChecklistItem,
  FontSizeOption,
  Note,
  NoteColorId,
  NoteReminder,
  QuickReminderPreset,
  ReminderScheduleType,
  VoiceClip,
} from '../types/note';
import { getNoteColorTheme, NOTE_COLORS } from '../lib/colors';
import { PRESET_CATEGORIES } from '../lib/storage';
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

interface NoteEditorModalProps {
  note: Note | null;
  initialOpenVoice?: boolean;
  accessToken: string | null;
  settings: AppSettings;
  linedPaper: boolean;
  fontSize: FontSizeOption;
  alarmTone: AlarmTone;
  moveCheckedToBottom: boolean;
  onToggleLinedPaper: () => void;
  onChangeFontSize: (size: FontSizeOption) => void;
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
  linedPaper,
  fontSize,
  alarmTone,
  moveCheckedToBottom,
  onToggleLinedPaper,
  onChangeFontSize,
  onSave,
  onClose,
  onDeleteToTrash,
  onRefreshPermissions,
}) => {
  const [draft, setDraft] = useState<Note | null>(null);
  const [newItemText, setNewItemText] = useState('');
  const [showReminderPanel, setShowReminderPanel] = useState(false);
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
      setShowVoicePanel(initialOpenVoice || (note.voiceClips?.length ?? 0) > 0);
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
    if (!note) return;
    const onAndroidBack = (ev: Event) => {
      if (confirmCalendarExport) {
        ev.preventDefault();
        setConfirmCalendarExport(false);
        return;
      }
      if (showPinSetup) {
        ev.preventDefault();
        setShowPinSetup(false);
      }
    };
    window.addEventListener('renknot:android-back', onAndroidBack);
    return () => window.removeEventListener('renknot:android-back', onAndroidBack);
  }, [note, confirmCalendarExport, showPinSetup]);

  if (!draft) return null;

  const color = getNoteColorTheme(draft.color);

  const commitDraft = (next: Note) => {
    const stamped = { ...next, updatedAt: Date.now() };
    draftRef.current = stamped;
    setDraft(stamped);
    onSave(stamped);
  };

  const handleClose = () => {
    stopActiveRecordingCleanup();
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

  const handleReminderChange = (patch: Partial<NoteReminder>) => {
    const base = draft.reminder ?? createDefaultReminder();
    const updatedReminder: NoteReminder = {
      ...base,
      ...patch,
      isRinging: patch.enabled === false ? false : base.isRinging,
      snoozedUntil: null,
      canceledAt: null,
    };
    commitDraft({ ...draft, reminder: updatedReminder });
  };

  const handleToggleReminderEnabled = async () => {
    if (!draft.reminder) {
      const created = createDefaultReminder();
      commitDraft({ ...draft, reminder: created });
      setShowReminderPanel(true);
      const perm = await requestBrowserNotificationPermission();
      if (perm === 'granted') setNotifStatus('Tarayıcı bildirimleri aktif');
      return;
    }
    const nextEnabled = !draft.reminder.enabled;
    handleReminderChange({
      enabled: nextEnabled,
      isRinging: false,
      ringCount: nextEnabled ? 0 : draft.reminder.ringCount,
    });
    if (nextEnabled) {
      setShowReminderPanel(true);
      const perm = await requestBrowserNotificationPermission();
      if (perm === 'granted') setNotifStatus('Tarayıcı bildirimleri aktif');
    }
  };

  const handleWeekdayToggle = (dayNum: number) => {
    const base = draft.reminder ?? createDefaultReminder();
    const exists = base.weekdays.includes(dayNum);
    const nextDays = exists
      ? base.weekdays.filter((d) => d !== dayNum)
      : [...base.weekdays, dayNum];
    handleReminderChange({
      weekdays: nextDays.length > 0 ? nextDays : [dayNum],
    });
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

  const fontSizeClass =
    fontSize === 'sm' ? 'text-sm' : fontSize === 'lg' ? 'text-lg' : 'text-base';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Not Düzenleyici"
    >
      <div
        className={`w-full max-w-3xl max-h-[92vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden transition-colors ${color.surfaceLight} ${color.surfaceDark} ${color.borderLight} ${color.borderDark}`}
      >
        {/* Top Color Header Bar (Two Non-Overlapping Rows) */}
        <div
          className={`px-4 sm:px-5 pt-3 pb-2.5 flex flex-col gap-2.5 ${color.headerLight} ${color.headerDark}`}
        >
          {/* Row 1: Note Type + Color Label on left, Pin + Close on right */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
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
                className="px-2.5 py-1.5 rounded-lg bg-black/10 dark:bg-black/25 hover:bg-black/15 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                {draft.type === 'checklist' ? (
                  <>
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>Kontrol Listesi</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-3.5 h-3.5" />
                    <span>Metin Notu</span>
                  </>
                )}
              </button>

              <span className="text-xs font-medium opacity-80 truncate">
                {color.name}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => commitDraft({ ...draft, pinned: !draft.pinned })}
                title={draft.pinned ? 'Sabitlemeyi Kaldır' : 'Başa Sabitle'}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                  draft.pinned ? 'bg-black/20' : 'hover:bg-black/10'
                }`}
              >
                <Pin className={`w-3.5 h-3.5 ${draft.pinned ? 'fill-current' : ''}`} />
                <span className="hidden sm:inline">
                  {draft.pinned ? 'Sabitli' : 'Sabitle'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleClose}
                title="Kaydet ve Kapat"
                className="p-2 rounded-lg bg-black/15 hover:bg-black/25 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Row 2: Dedicated Action Buttons (Voice, Reminder, Lock, Copy, Archive, Trash) */}
          <div className="pt-2 border-t border-black/10 dark:border-white/15 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowVoicePanel((v) => !v)}
              title="Sesli Not Ekle / Yönet"
              className={`px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                isRecording
                  ? 'bg-rose-600 text-white'
                  : (draft.voiceClips?.length ?? 0) > 0 || showVoicePanel
                  ? 'bg-black/20'
                  : 'bg-black/5 dark:bg-black/15 hover:bg-black/15'
              }`}
            >
              <Mic className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isRecording
                  ? `Kayıt ${formatDuration(recordSeconds)}`
                  : (draft.voiceClips?.length ?? 0) > 0
                  ? `Sesli Not (${draft.voiceClips?.length})`
                  : 'Sesli Not'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowReminderPanel((v) => !v)}
              title="Hatırlatıcı Ayarları"
              className={`px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                draft.reminder?.enabled
                  ? 'bg-black/20'
                  : 'bg-black/5 dark:bg-black/15 hover:bg-black/15'
              }`}
            >
              {draft.reminder?.isRinging ? (
                <BellRing className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Bell className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {draft.reminder?.enabled ? `Alarm ${draft.reminder.time}` : 'Hatırlatıcı'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowPinSetup((v) => !v)}
              title={draft.lockedPin ? 'Not Kilidi Yönet' : 'PIN Kilidi Ekle'}
              className={`px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                draft.lockedPin || showPinSetup
                  ? 'bg-black/20'
                  : 'bg-black/5 dark:bg-black/15 hover:bg-black/15'
              }`}
            >
              {draft.lockedPin ? (
                <Lock className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Unlock className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{draft.lockedPin ? 'Kilitli' : 'Kilitle'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyNote}
              title="Notu Kopyala"
              className="px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-black/15 hover:bg-black/15 transition-colors flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap"
            >
              {copiedNotice ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{copiedNotice ? 'Kopyalandı' : 'Kopyala'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                commitDraft({ ...draft, archived: !draft.archived });
              }}
              title={draft.archived ? 'Arşivden Çıkar' : 'Arşivle'}
              className={`px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                draft.archived
                  ? 'bg-black/20'
                  : 'bg-black/5 dark:bg-black/15 hover:bg-black/15'
              }`}
            >
              <Archive className="w-3.5 h-3.5 shrink-0" />
              <span>{draft.archived ? 'Arşivden Çıkar' : 'Arşivle'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onDeleteToTrash(draft.id);
                onClose();
              }}
              title="Çöp Kutusuna Taşı"
              className="px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-black/15 hover:bg-rose-700/20 transition-colors flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Sil</span>
            </button>
          </div>
        </div>

        {/* Inner Color Picker Strip */}
        <div className="px-4 sm:px-5 py-2.5 border-b border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`text-xs font-medium mr-1 ${color.mutedLight} ${color.mutedDark}`}>
              İç Renk:
            </span>
            {NOTE_COLORS.map((c) => {
              const active = c.id === draft.color;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => commitDraft({ ...draft, color: c.id as NoteColorId })}
                  title={c.name}
                  aria-label={`Not rengi: ${c.name}`}
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-transform ${
                    active
                      ? 'scale-110 border-stone-900 dark:border-white'
                      : 'border-black/15 dark:border-white/20 hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.swatch }}
                >
                  {active && <Check className="w-3.5 h-3.5 text-stone-950 stroke-[2.75]" />}
                </button>
              );
            })}
          </div>

          {isUnlocked && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={draft.category || ''}
                onChange={(e) =>
                  commitDraft({ ...draft, category: e.target.value || undefined })
                }
                aria-label="Not kategorisi"
                className={`px-2 py-1 rounded-md border border-black/10 dark:border-white/15 bg-black/5 dark:bg-black/25 text-xs font-medium ${color.textLight} ${color.textDark}`}
              >
                <option value="">Kategorisiz</option>
                {PRESET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              {draft.type === 'text' && (
                <>
                  <button
                    type="button"
                    onClick={onToggleLinedPaper}
                    className={`px-2.5 py-1 rounded-md border transition-colors whitespace-nowrap ${
                      linedPaper
                        ? 'bg-black/15 dark:bg-white/15 border-black/20 dark:border-white/20 font-semibold'
                        : 'border-black/10 dark:border-white/10 opacity-75 hover:opacity-100'
                    } ${color.textLight} ${color.textDark}`}
                  >
                    Çizgili Kağıt
                  </button>
                  <div className="flex items-center rounded-md border border-black/10 dark:border-white/10 overflow-hidden">
                    {(['sm', 'base', 'lg'] as FontSizeOption[]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onChangeFontSize(sz)}
                        className={`px-2 py-1 transition-colors ${
                          fontSize === sz
                            ? 'bg-black/15 dark:bg-white/15 font-semibold'
                            : 'opacity-70 hover:opacity-100'
                        } ${color.textLight} ${color.textDark}`}
                      >
                        {sz === 'sm' ? 'A-' : sz === 'base' ? 'A' : 'A+'}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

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
          /* Scrollable Body + Reminder Configurator */
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {/* Note Title */}
            <input
              type="text"
              value={draft.title}
              onChange={(e) => commitDraft({ ...draft, title: e.target.value })}
              placeholder="Not başlığı..."
              className={`w-full bg-transparent font-display font-bold text-xl sm:text-2xl focus:outline-none placeholder:opacity-45 ${color.textLight} ${color.textDark}`}
            />

            {/* Note Content or Checklist */}
            {draft.type === 'text' ? (
              <textarea
                value={draft.content}
                onChange={(e) => commitDraft({ ...draft, content: e.target.value })}
                placeholder="Notunuzu buraya yazın..."
                rows={9}
                className={`w-full bg-transparent resize-y min-h-[220px] focus:outline-none placeholder:opacity-45 ${fontSizeClass} ${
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
                    placeholder="Yeni yapılacak madde ekle..."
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

            {/* Voice Notes & Speech-to-Text Transcription Section */}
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

            {/* Persistent Reminder Configuration Section */}
            <div className="pt-3 border-t border-black/10 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setShowReminderPanel((v) => !v)}
                  className={`flex items-center gap-2 text-sm font-display font-semibold ${color.textLight} ${color.textDark}`}
                >
                  <BellRing className="w-4 h-4" />
                  <span>Hatırlatıcı & Kalıcı Alarm</span>
                  {draft.reminder?.enabled && (
                    <span className={`text-xs font-normal ${color.mutedLight} ${color.mutedDark}`}>
                      · {formatReminderSummary(draft.reminder)}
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
                      <span>Hatırlatıcı Aktif (Kapat)</span>
                    </>
                  ) : (
                    <>
                      <BellOff className="w-3.5 h-3.5" />
                      <span>Hatırlatıcı Kur</span>
                    </>
                  )}
                </button>
              </div>

              {showReminderPanel && draft.reminder && (
                <div className="mt-4 p-4 rounded-xl bg-white/75 dark:bg-black/30 border border-black/10 dark:border-white/15 space-y-4 text-stone-900 dark:text-stone-100">
                  {/* Quick Reminder Presets */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-stone-600 dark:text-stone-300 block">
                      Hızlı Zamanlama Seçenekleri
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
                              handleReminderChange({
                                enabled: true,
                                scheduleType: 'once',
                                date: formatDateYYYYMMDD(target),
                                time: formatTimeHHMM(target),
                              });
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-100/80 dark:bg-amber-500/20 hover:bg-amber-200 dark:hover:bg-amber-500/30 text-amber-950 dark:text-amber-200 text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          {opt.label} ({opt.getTimeHint(settings)})
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Schedule Type Tabs */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-stone-600 dark:text-stone-300 block">
                      Tekrarlama Düzeni
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'once', label: 'Tek Seferlik' },
                          { id: 'daily', label: 'Her Gün' },
                          { id: 'weekly', label: 'Belirli Günler' },
                          { id: 'monthly', label: 'Her Ay' },
                          { id: 'interval', label: 'Sürekli Aralık' },
                        ] as { id: ReminderScheduleType; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleReminderChange({ scheduleType: opt.id, enabled: true })}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                            draft.reminder?.scheduleType === opt.id
                              ? 'bg-stone-900 text-white dark:bg-amber-400 dark:text-stone-950'
                              : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Date / Time / Weekdays Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(draft.reminder.scheduleType === 'once' ||
                      draft.reminder.scheduleType === 'interval') && (
                      <div>
                        <label className="text-xs font-medium text-stone-600 dark:text-stone-400 block mb-1">
                          {draft.reminder.scheduleType === 'interval' ? 'Başlangıç Tarihi' : 'Tarih'}
                        </label>
                        <input
                          type="date"
                          value={draft.reminder.date}
                          onChange={(e) =>
                            handleReminderChange({ date: e.target.value, enabled: true })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm font-mono"
                        />
                      </div>
                    )}

                    <div>
                      <label className="text-xs font-medium text-stone-600 dark:text-stone-400 block mb-1">
                        {draft.reminder.scheduleType === 'interval' ? 'Başlangıç Saati' : 'Saat'}
                      </label>
                      <input
                        type="time"
                        value={draft.reminder.time}
                        onChange={(e) =>
                          handleReminderChange({ time: e.target.value, enabled: true })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm font-mono"
                      />
                    </div>

                    {draft.reminder.scheduleType === 'monthly' && (
                      <div>
                        <label className="text-xs font-medium text-stone-600 dark:text-stone-400 block mb-1">
                          Ayın Günü (1-31)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={31}
                          value={draft.reminder.monthDay}
                          onChange={(e) =>
                            handleReminderChange({
                              monthDay: Math.min(31, Math.max(1, Number(e.target.value) || 1)),
                              enabled: true,
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm font-mono"
                        />
                      </div>
                    )}

                    {draft.reminder.scheduleType === 'interval' && (
                      <div>
                        <label className="text-xs font-medium text-stone-600 dark:text-stone-400 block mb-1">
                          Tekrarlama Sıklığı
                        </label>
                        <select
                          value={draft.reminder.intervalMinutes}
                          onChange={(e) =>
                            handleReminderChange({
                              intervalMinutes: Number(e.target.value),
                              enabled: true,
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm"
                        >
                          <option value={5}>Her 5 dakikada bir</option>
                          <option value={15}>Her 15 dakikada bir</option>
                          <option value={30}>Her 30 dakikada bir</option>
                          <option value={60}>Her 1 saatte bir</option>
                          <option value={120}>Her 2 saatte bir</option>
                          <option value={240}>Her 4 saatte bir</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Weekday multi-selector */}
                  {draft.reminder.scheduleType === 'weekly' && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-stone-600 dark:text-stone-400 block">
                        Hangi Günler Hatırlatılsın?
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {WEEKDAY_LABELS_ORDER.map((dayNum) => {
                          const selected = draft.reminder?.weekdays.includes(dayNum);
                          return (
                            <button
                              key={dayNum}
                              type="button"
                              onClick={() => handleWeekdayToggle(dayNum)}
                              className={`min-w-[44px] py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                                selected
                                  ? 'bg-stone-900 text-white dark:bg-amber-400 dark:text-stone-950'
                                  : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                              }`}
                            >
                              {WEEKDAY_LABELS_SHORT[dayNum]}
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
                          İptal Edene Kadar Hatırlat (Kalıcı Alarm)
                        </p>
                        <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">
                          Siz "İptal Et" diyene kadar belirlediğiniz aralıklarla tekrar uyarmaya ve
                          ses çalmaya devam eder.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleReminderChange({
                            persistUntilCanceled: !draft.reminder?.persistUntilCanceled,
                          })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          draft.reminder.persistUntilCanceled
                            ? 'bg-amber-500 text-stone-950'
                            : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200'
                        }`}
                      >
                        {draft.reminder.persistUntilCanceled ? 'Açık' : 'Kapalı'}
                      </button>
                    </div>

                    {draft.reminder.persistUntilCanceled && (
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <label className="text-xs font-medium text-stone-700 dark:text-stone-300">
                          İptal edilmezse tekrar çalma sıklığı:
                        </label>
                        <select
                          value={draft.reminder.nagIntervalMinutes}
                          onChange={(e) =>
                            handleReminderChange({ nagIntervalMinutes: Number(e.target.value) })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-xs font-medium"
                        >
                          <option value={1}>Her 1 dakikada</option>
                          <option value={3}>Her 3 dakikada</option>
                          <option value={5}>Her 5 dakikada</option>
                          <option value={10}>Her 10 dakikada</option>
                          <option value={15}>Her 15 dakikada</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Sound & Test Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleReminderChange({ soundEnabled: !draft.reminder?.soundEnabled })
                        }
                        className="px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 text-xs font-medium flex items-center gap-1.5"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Ses: {draft.reminder.soundEnabled ? 'Açık' : 'Sessiz'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => playAlarmTone(alarmTone)}
                        className="px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-xs font-medium transition-colors"
                      >
                        Alarm Sesini Test Et
                      </button>
                    </div>

                    {notifStatus && (
                      <span className="text-xs text-emerald-700 dark:text-emerald-400">
                        {notifStatus}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Bottom Status Bar */}
        <div className="px-4 sm:px-5 py-3 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`text-xs font-mono tabular-nums ${color.mutedLight} ${color.mutedDark}`}>
              Son düzenleme:{' '}
              {new Date(draft.updatedAt).toLocaleString('tr-TR', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
            {isUnlocked && (
              <button
                type="button"
                onClick={() => setConfirmCalendarExport(true)}
                className={`px-2.5 py-1 rounded-lg bg-black/10 dark:bg-white/10 hover:bg-black/15 dark:hover:bg-white/15 text-xs font-semibold flex items-center gap-1.5 transition-colors ${color.textLight} ${color.textDark}`}
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>Google Takvime Ekle</span>
              </button>
            )}
            {calendarExportMsg && (
              <span className={`text-xs font-medium ${color.textLight} ${color.textDark}`}>
                {calendarExportMsg}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            Tamam
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCalendarExport}
        title="Bu Not Google Takvime Eklensin mi?"
        description={`"${draft.title.trim() || 'RenkNot Notu'}" notunuz ${
          (draft.reminder?.date || formatDateYYYYMMDD(new Date())).split('-').reverse().join('.')
        } ${
          draft.reminder?.enabled ? `saat ${draft.reminder.time}` : '(Tüm gün)'
        } olarak Google Takviminize eklenecektir.`}
        confirmLabel="Google Takvime Ekle"
        busy={calendarExportBusy}
        onConfirm={handleExportToGoogleCalendar}
        onCancel={() => !calendarExportBusy && setConfirmCalendarExport(false)}
      />
    </div>
  );
};
