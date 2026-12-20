import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Clock,
  FileText,
  Layers,
  Mic,
  Pause,
  Play,
  Plus,
  Settings2,
  Square,
  X,
} from 'lucide-react';
import {
  AppSettings,
  Note,
  NoteColorId,
  QuickReminderPreset,
  QuickSaveMode,
  VoiceClip,
} from '../types/note';
import { NOTE_COLORS } from '../lib/colors';
import {
  blobToDataUrl,
  createTurkishSpeechRecognizer,
  formatDuration,
  pickSupportedAudioMimeType,
  SilentAudioError,
  SpeechRecognitionLike,
  transcribeAudioClip,
} from '../lib/voiceRecorder';
import {
  createQuickReminderFromPreset,
  formatQuickPresetSummary,
  formatQuickSaveModeLabel,
  QUICK_REMINDER_OPTIONS,
  requestAndroidNotificationPermissionIfNeeded,
} from '../lib/quickVoice';
import { extractFirstSentenceTitle } from '../lib/noteTitle';
import { getTranslations } from '../lib/i18n';
import {
  formatDateYYYYMMDD,
  formatTimeHHMM,
  requestBrowserNotificationPermission,
} from '../lib/reminderEngine';
import { DateTimePicker } from './DateTimePicker';

interface QuickVoiceModalProps {
  open: boolean;
  settings: AppSettings;
  availableCategories: string[];
  initialPreset?: QuickReminderPreset;
  autoStartRecording?: boolean;
  onSaveNewNote: (note: Note, noticeMessage: string) => void;
  onAddCustomCategory?: (category: string) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

type ModalStage = 'ready' | 'recording' | 'decision' | 'saving';

export const QuickVoiceModal: React.FC<QuickVoiceModalProps> = ({
  open,
  settings,
  availableCategories,
  initialPreset = 'none',
  autoStartRecording = true,
  onSaveNewNote,
  onAddCustomCategory,
  onOpenSettings,
  onClose,
}) => {
  const [stage, setStage] = useState<ModalStage>('ready');
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [liveSpeechText, setLiveSpeechText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savingStatus, setSavingStatus] = useState<string>('');

  const [capturedClip, setCapturedClip] = useState<VoiceClip | null>(null);
  const [capturedSpeech, setCapturedSpeech] = useState('');

  const t = getTranslations(settings.language);
  const [selectedPreset, setSelectedPreset] = useState<QuickReminderPreset>(initialPreset);
  const [useCustomDateTime, setUseCustomDateTime] = useState(false);
  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [customDate, setCustomDate] = useState<string>(() => formatDateYYYYMMDD(new Date()));
  const [customTime, setCustomTime] = useState<string>(() =>
    formatTimeHHMM(new Date(Date.now() + 30 * 60_000))
  );
  const [draftCustomDate, setDraftCustomDate] = useState<string>(() => formatDateYYYYMMDD(new Date()));
  const [draftCustomTime, setDraftCustomTime] = useState<string>(() =>
    formatTimeHHMM(new Date(Date.now() + 30 * 60_000))
  );
  const [selectedCategory, setSelectedCategory] = useState<string>(
    settings.quickDefaultCategory || 'Hızlı Ses'
  );
  const [showCustomCategoryInput, setShowCustomCategoryInput] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [selectedColor, setSelectedColor] = useState<NoteColorId>(
    settings.quickDefaultColor || 'purple'
  );

  // Visible decision countdown
  const [secondsLeft, setSecondsLeft] = useState<number>(settings.quickDecisionSeconds);
  const [countdownPaused, setCountdownPaused] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordSecondsRef = useRef(0);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const speechFinalRef = useRef('');
  const speechLatestRef = useRef('');
  const deadlineMsRef = useRef<number | null>(null);
  const autoSaveTriggeredRef = useRef(false);
  const stageRef = useRef<ModalStage>('ready');
  const finalizeRef = useRef<(mode: QuickSaveMode) => Promise<void>>(async () => {});

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  const stopRecordingHardware = useCallback(() => {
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
        // ignore speech stop error
      }
      speechRecRef.current = null;
    }
    if (recordStreamRef.current) {
      recordStreamRef.current.getTracks().forEach((t) => t.stop());
      recordStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  const finalizeAndSave = useCallback(
    async (chosenMode: QuickSaveMode) => {
      if (autoSaveTriggeredRef.current) return;
      if (!capturedClip) return;
      autoSaveTriggeredRef.current = true;
      setStage('saving');
      setErrorMsg(null);

      let transcript = capturedSpeech.trim();
      const needsTranscript = chosenMode === 'text' || chosenMode === 'both';

      if (needsTranscript) {
        setSavingStatus('Konuşmanız metne dönüştürülüyor...');
        try {
          const decodedText = await transcribeAudioClip(
            capturedClip.dataUrl,
            capturedClip.mimeType,
            (msg) => setSavingStatus(msg)
          );
          if (decodedText.trim()) {
            transcript = decodedText.trim();
          }
        } catch (err) {
          if (err instanceof SilentAudioError && !transcript) {
            transcript = '';
          }
          // Fall back cleanly to any captured live speech or keep audio safe
        }
      }

      const now = Date.now();
      const dateObj = new Date(now);
      const timeLabel = dateObj.toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const dateLabel = dateObj.toLocaleDateString('tr-TR', {
        day: '2-digit',
        month: 'short',
      });

      const reminder = useCustomDateTime
        ? {
            id: `rem_${now}_${Math.random().toString(36).slice(2, 6)}`,
            enabled: true,
            scheduleType: 'once' as const,
            date: customDate,
            time: customTime,
            weekdays: [dateObj.getDay()],
            monthDay: dateObj.getDate(),
            intervalMinutes: 60,
            persistUntilCanceled: settings.quickPersistAlarm,
            nagIntervalMinutes: 5,
            soundEnabled: true,
            isRinging: false,
            ringCount: 0,
            lastTriggeredAt: null,
            snoozedUntil: null,
            canceledAt: null,
          }
        : createQuickReminderFromPreset(selectedPreset, settings, dateObj);
      if (reminder) {
        void requestBrowserNotificationPermission();
        requestAndroidNotificationPermissionIfNeeded();
      }

      const clipWithTranscript: VoiceClip = {
        ...capturedClip,
        transcript: transcript || undefined,
      };

      const keepAudio =
        chosenMode === 'voice' ||
        chosenMode === 'both' ||
        (chosenMode === 'text' && !transcript);

      const noteTitle =
        extractFirstSentenceTitle(transcript) ||
        `Sesli Not · ${dateLabel} ${timeLabel}`;

      const noteContent =
        chosenMode === 'text' || chosenMode === 'both'
          ? transcript ||
            'Ses kaydı metne çevrilemediği için ses kaydı olarak güvenle saklandı.'
          : transcript
          ? transcript
          : '';

      const newNote: Note = {
        id: `note_${now}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'text',
        title: noteTitle,
        content: noteContent,
        items: [],
        voiceClips: keepAudio ? [clipWithTranscript] : [],
        category: selectedCategory.trim() || 'Hızlı Ses',
        color: selectedColor,
        pinned: false,
        archived: false,
        trashed: false,
        trashedAt: null,
        createdAt: now,
        updatedAt: now,
        reminder,
      };

      const reminderSummary = useCustomDateTime
        ? `${customDate} ${customTime}`
        : formatQuickPresetSummary(selectedPreset, settings, dateObj);
      const modeName =
        chosenMode === 'text' && !transcript
          ? 'Ses Notu (koruma amaçlı)'
          : formatQuickSaveModeLabel(chosenMode);
      const notice = reminderSummary
        ? `${modeName} kaydedildi · Hatırlatıcı: ${reminderSummary}`
        : `${modeName} kaydedildi.`;

      onSaveNewNote(newNote, notice);
      onClose();
    },
    [
      capturedClip,
      capturedSpeech,
      selectedPreset,
      useCustomDateTime,
      customDate,
      customTime,
      selectedCategory,
      selectedColor,
      settings,
      onSaveNewNote,
      onClose,
    ]
  );

  useEffect(() => {
    finalizeRef.current = finalizeAndSave;
  }, [finalizeAndSave]);

  useEffect(() => {
    if (!open) return;
    const onAndroidBack = (ev: Event) => {
      if (stage === 'saving') {
        ev.preventDefault();
      }
    };
    window.addEventListener('renknot:android-back', onAndroidBack);
    return () => window.removeEventListener('renknot:android-back', onAndroidBack);
  }, [open, stage]);

  const startRecording = useCallback(async () => {
    setErrorMsg(null);
    setLiveSpeechText('');
    setCapturedClip(null);
    setCapturedSpeech('');
    speechFinalRef.current = '';
    speechLatestRef.current = '';
    autoSaveTriggeredRef.current = false;
    deadlineMsRef.current = null;

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Bu cihazda veya tarayıcıda mikrofon kaydı desteklenmiyor.');
      setStage('ready');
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
      setStage('recording');

      const recognizer = createTurkishSpeechRecognizer();
      if (recognizer) {
        speechRecRef.current = recognizer;
        recognizer.onresult = (event) => {
          let interim = '';
          let finals = speechFinalRef.current;
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const piece = res[0]?.transcript || '';
            if (res.isFinal) {
              finals = `${finals} ${piece}`.trim();
            } else {
              interim = `${interim} ${piece}`.trim();
            }
          }
          speechFinalRef.current = finals;
          const combined = `${finals} ${interim}`.trim();
          speechLatestRef.current = combined;
          setLiveSpeechText(combined);
        };
        recognizer.onerror = () => {};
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

        if (speechRecRef.current) {
          try {
            speechRecRef.current.stop();
          } catch {
            // ignore
          }
          await new Promise((r) => setTimeout(r, 240));
        }

        const spokenPreview = (speechFinalRef.current || speechLatestRef.current).trim();
        stopRecordingHardware();

        if (blob.size === 0) {
          setErrorMsg('Ses verisi alınamadı. Lütfen mikrofona tekrar konuşun.');
          setStage('ready');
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
          setCapturedClip(clip);
          setCapturedSpeech(spokenPreview);

          if (settings.quickDecisionSeconds <= 0) {
            setStage('decision');
            // Immediate save if user configured 0s decision delay
            setTimeout(() => {
              void finalizeRef.current(settings.quickSaveMode);
            }, 30);
          } else {
            setCountdownPaused(false);
            setSecondsLeft(settings.quickDecisionSeconds);
            deadlineMsRef.current = Date.now() + settings.quickDecisionSeconds * 1000;
            setStage('decision');
          }
        } catch {
          setErrorMsg('Ses kaydı işlenemedi.');
          setStage('ready');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();

      recordTimerRef.current = window.setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
      }, 1000);
    } catch {
      stopRecordingHardware();
      setErrorMsg('Mikrofon izni verilmedi veya mikrofon bulunamadı.');
      setStage('ready');
    }
  }, [settings.quickDecisionSeconds, settings.quickSaveMode, stopRecordingHardware]);

  // Reset state whenever modal opens/closes
  useEffect(() => {
    if (!open) {
      stopRecordingHardware();
      setStage('ready');
      setCapturedClip(null);
      setErrorMsg(null);
      deadlineMsRef.current = null;
      autoSaveTriggeredRef.current = false;
      return;
    }

    setSelectedPreset(initialPreset);
    setSelectedCategory(settings.quickDefaultCategory || 'Hızlı Ses');
    setSelectedColor(settings.quickDefaultColor || 'purple');
    setSecondsLeft(settings.quickDecisionSeconds);
    setCountdownPaused(false);
    setErrorMsg(null);

    if (autoStartRecording) {
      void startRecording();
    } else {
      setStage('ready');
    }

    return () => {
      stopRecordingHardware();
    };
  }, [
    open,
    initialPreset,
    autoStartRecording,
    settings.quickDefaultCategory,
    settings.quickDefaultColor,
    settings.quickDecisionSeconds,
    startRecording,
    stopRecordingHardware,
  ]);

  // Decision countdown ticker + Pocket / screen-off safety
  useEffect(() => {
    if (!open || stage !== 'decision' || countdownPaused) return;

    if (!deadlineMsRef.current) {
      deadlineMsRef.current = Date.now() + Math.max(1, secondsLeft) * 1000;
    }

    const tickInterval = window.setInterval(() => {
      if (!deadlineMsRef.current || autoSaveTriggeredRef.current) return;
      const remainingMs = deadlineMsRef.current - Date.now();
      if (remainingMs <= 0) {
        setSecondsLeft(0);
        window.clearInterval(tickInterval);
        void finalizeRef.current(settings.quickSaveMode);
      } else {
        setSecondsLeft(Math.ceil(remainingMs / 1000));
      }
    }, 150);

    const handleVisibilityOrHide = () => {
      if (
        (document.visibilityState === 'hidden' || document.hidden) &&
        stageRef.current === 'decision' &&
        !autoSaveTriggeredRef.current
      ) {
        // User locked the phone and put it in their pocket -> save immediately with defaults + chosen reminder!
        void finalizeRef.current(settings.quickSaveMode);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrHide);
    window.addEventListener('pagehide', handleVisibilityOrHide);

    return () => {
      window.clearInterval(tickInterval);
      document.removeEventListener('visibilitychange', handleVisibilityOrHide);
      window.removeEventListener('pagehide', handleVisibilityOrHide);
    };
  }, [open, stage, countdownPaused, secondsLeft, settings.quickSaveMode]);

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      stopRecordingHardware();
    }
  };

  const handlePresetClick = (presetId: QuickReminderPreset) => {
    setSelectedPreset(presetId);
    // Keep countdown alive cleanly if user picks a quick reminder in decision mode
    if (stage === 'decision' && !countdownPaused && settings.quickDecisionSeconds > 0) {
      const freshSeconds = Math.max(3, settings.quickDecisionSeconds);
      setSecondsLeft(freshSeconds);
      deadlineMsRef.current = Date.now() + freshSeconds * 1000;
    }
  };

  const handleTogglePause = () => {
    if (countdownPaused) {
      const resumeSecs = Math.max(2, secondsLeft || settings.quickDecisionSeconds);
      deadlineMsRef.current = Date.now() + resumeSecs * 1000;
      setCountdownPaused(false);
    } else {
      deadlineMsRef.current = null;
      setCountdownPaused(true);
    }
  };

  const handleCancelAndClose = () => {
    stopRecordingHardware();
    autoSaveTriggeredRef.current = true;
    onClose();
  };

  if (!open) return null;

  const progressRatio =
    settings.quickDecisionSeconds > 0
      ? Math.max(0, Math.min(100, (secondsLeft / settings.quickDecisionSeconds) * 100))
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Hızlı Sesli Not Widget'ı"
    >
      <div className="w-full sm:max-w-lg max-h-[94vh] rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#090909] border border-stone-200 dark:border-stone-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-stone-950 flex items-center justify-center shrink-0">
              <Mic className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base text-stone-900 dark:text-stone-50 truncate">
                Hızlı Sesli Not
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                Konuşun, hatırlatıcı seçin veya cebinize koyun
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                handleCancelAndClose();
                onOpenSettings();
              }}
              title="Hızlı Not Ayarları"
              className="min-h-[40px] min-w-[40px] rounded-xl text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center justify-center"
            >
              <Settings2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleCancelAndClose}
              title="Kapat"
              className="min-h-[40px] min-w-[40px] rounded-xl text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          {/* Stage: Ready or Recording */}
          {(stage === 'ready' || stage === 'recording') && (
            <div className="space-y-5">
              <div className="p-6 rounded-2xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 text-center space-y-4">
                <div className="flex flex-col items-center gap-3">
                  <button
                    type="button"
                    onClick={stage === 'recording' ? handleStopRecording : () => void startRecording()}
                    className={`w-20 h-20 rounded-full flex items-center justify-center transition-transform active:scale-95 shadow-lg ${
                      stage === 'recording'
                        ? 'bg-rose-600 text-white'
                        : 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                    }`}
                    aria-label={stage === 'recording' ? 'Kaydı Durdur' : 'Kaydı Başlat'}
                  >
                    {stage === 'recording' ? (
                      <Square className="w-8 h-8 fill-current" />
                    ) : (
                      <Mic className="w-9 h-9" />
                    )}
                  </button>

                  <div>
                    <p className="font-mono tabular-nums text-2xl font-bold text-stone-900 dark:text-stone-50">
                      {formatDuration(recordSeconds)}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                      {stage === 'recording'
                        ? 'Dinleniyor... Bitirdiğinizde aşağıdaki düğmeye basın'
                        : 'Başlamak için mikrofona dokunun'}
                    </p>
                  </div>
                </div>

                {liveSpeechText && (
                  <div className="p-3 rounded-xl bg-white dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 text-left text-xs text-stone-700 dark:text-stone-200">
                    <span className="font-semibold text-stone-500 dark:text-stone-400 block mb-0.5">
                      Algılanan konuşma:
                    </span>
                    {liveSpeechText}
                  </div>
                )}

                {stage === 'recording' && (
                  <button
                    type="button"
                    onClick={handleStopRecording}
                    className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 font-display font-bold text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                  >
                    <Square className="w-4 h-4 fill-current" />
                    <span>Kaydı Bitir ve Seçenekleri Gör</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Stage: Decision Window with Live Countdown */}
          {stage === 'decision' && capturedClip && (
            <div className="space-y-4">
              {/* Countdown Banner */}
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-500/35 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-400 text-stone-950 font-mono tabular-nums font-extrabold text-lg flex items-center justify-center shrink-0">
                      {countdownPaused ? '||' : secondsLeft}
                    </div>
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm text-stone-900 dark:text-stone-50">
                        Sesi nasıl saklamak istersiniz?
                      </p>
                      <p className="text-xs text-stone-600 dark:text-stone-300">
                        {countdownPaused
                          ? 'Sayaç duraklatıldı. İstediğiniz seçeneğe dokunun.'
                          : `${secondsLeft} sn içinde karar vermezseniz varsayılan (${formatQuickSaveModeLabel(
                              settings.quickSaveMode
                            )}) olarak kaydedilir.`}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleTogglePause}
                    title={countdownPaused ? 'Sayacı Devam Ettir' : 'Sayacı Duraklat'}
                    className="min-h-[38px] min-w-[38px] rounded-xl bg-white/80 dark:bg-black/30 border border-amber-300/70 dark:border-amber-500/40 text-stone-800 dark:text-stone-100 flex items-center justify-center shrink-0"
                  >
                    {countdownPaused ? (
                      <Play className="w-4 h-4" />
                    ) : (
                      <Pause className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Countdown Progress Bar */}
                <div className="w-full h-1.5 rounded-full bg-amber-200/80 dark:bg-amber-900/50 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 transition-[width] duration-150 ease-linear"
                    style={{ width: `${progressRatio}%` }}
                  />
                </div>
              </div>

              {/* Audio Preview */}
              <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 space-y-2">
                <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-300">
                  <span className="font-semibold">Kaydedilen Ses</span>
                  <span className="font-mono tabular-nums">
                    {formatDuration(capturedClip.durationSec)}
                  </span>
                </div>
                <audio controls src={capturedClip.dataUrl} className="w-full h-9" />
              </div>

              {/* Primary Save Mode Decision Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => void finalizeAndSave('voice')}
                  className={`min-h-[54px] p-3 rounded-xl border text-left transition-colors flex sm:flex-col items-center sm:items-start justify-between sm:justify-center gap-2 ${
                    settings.quickSaveMode === 'voice'
                      ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-stone-900 dark:border-amber-400'
                      : 'bg-stone-50 dark:bg-stone-900/70 text-stone-900 dark:text-stone-100 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Mic className="w-4 h-4 shrink-0" />
                    <span className="font-display font-bold text-sm">Ses Olarak</span>
                  </div>
                  <span className="text-[11px] opacity-80">
                    {settings.quickSaveMode === 'voice' ? 'Varsayılan · Hemen sakla' : 'Ses kaydı sakla'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void finalizeAndSave('text')}
                  className={`min-h-[54px] p-3 rounded-xl border text-left transition-colors flex sm:flex-col items-center sm:items-start justify-between sm:justify-center gap-2 ${
                    settings.quickSaveMode === 'text'
                      ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-stone-900 dark:border-amber-400'
                      : 'bg-stone-50 dark:bg-stone-900/70 text-stone-900 dark:text-stone-100 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 shrink-0" />
                    <span className="font-display font-bold text-sm">Yazılı Not</span>
                  </div>
                  <span className="text-[11px] opacity-80">
                    {settings.quickSaveMode === 'text' ? 'Varsayılan · Metne çevir' : 'Metne dönüştür'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void finalizeAndSave('both')}
                  className={`min-h-[54px] p-3 rounded-xl border text-left transition-colors flex sm:flex-col items-center sm:items-start justify-between sm:justify-center gap-2 ${
                    settings.quickSaveMode === 'both'
                      ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-stone-900 dark:border-amber-400'
                      : 'bg-stone-50 dark:bg-stone-900/70 text-stone-900 dark:text-stone-100 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 shrink-0" />
                    <span className="font-display font-bold text-sm">Ses + Metin</span>
                  </div>
                  <span className="text-[11px] opacity-80">
                    {settings.quickSaveMode === 'both' ? 'Varsayılan · İkisi birden' : 'İkisini de sakla'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Stage: Saving / Transcribing */}
          {stage === 'saving' && (
            <div className="p-8 rounded-2xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-400 text-stone-950 flex items-center justify-center mx-auto">
                <Clock className="w-6 h-6 animate-spin" />
              </div>
              <p className="font-display font-bold text-base text-stone-900 dark:text-stone-100">
                Notunuz Kaydediliyor
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {savingStatus || 'Lütfen bekleyin...'}
              </p>
            </div>
          )}

          {/* Quick Reminder Preset Strip + Custom Exact Date/Hour/Minute */}
          {stage !== 'saving' && (
            <div className="space-y-2.5 pt-2 border-t border-stone-200 dark:border-stone-800">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300">
                  <Bell className="w-3.5 h-3.5 text-amber-500" />
                  <span>{t.reminderTitle}</span>
                  {useCustomDateTime && !showCustomPicker && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-mono tabular-nums text-[11px] font-bold">
                      {customDate.split('-').reverse().join('.')} · {customTime}
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (showCustomPicker) {
                      setShowCustomPicker(false);
                    } else {
                      setDraftCustomDate(customDate);
                      setDraftCustomTime(customTime);
                      setCountdownPaused(true);
                      setShowCustomPicker(true);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                    showCustomPicker || useCustomDateTime
                      ? 'bg-amber-400 text-stone-950'
                      : 'bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-stone-200 hover:bg-stone-200 dark:hover:bg-white/20'
                  }`}
                >
                  {t.customDateTime}
                </button>
              </div>

              {showCustomPicker ? (
                <DateTimePicker
                  compact
                  date={draftCustomDate}
                  time={draftCustomTime}
                  dateLabel={t.dateLabel}
                  timeLabel={t.timeAndMinuteLabel}
                  todayLabel={t.today}
                  tomorrowLabel={t.tomorrow}
                  hourLabel={t.hour}
                  minuteLabel={t.minute}
                  onChangeDate={setDraftCustomDate}
                  onChangeTime={setDraftCustomTime}
                  confirmLabel={t.confirm}
                  cancelLabel={t.discard}
                  pendingHint={t.pendingConfirmHint}
                  hasPendingChanges={
                    !useCustomDateTime ||
                    draftCustomDate !== customDate ||
                    draftCustomTime !== customTime
                  }
                  onConfirm={() => {
                    setCustomDate(draftCustomDate);
                    setCustomTime(draftCustomTime);
                    setUseCustomDateTime(true);
                    setSelectedPreset('none');
                    setShowCustomPicker(false);
                  }}
                  onCancel={() => {
                    setShowCustomPicker(false);
                  }}
                />
              ) : (
                <>
                  {!useCustomDateTime && selectedPreset !== 'none' && (
                    <span className="block text-xs font-mono tabular-nums text-amber-700 dark:text-amber-300">
                      {formatQuickPresetSummary(selectedPreset, settings)}
                    </span>
                  )}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {QUICK_REMINDER_OPTIONS.map((opt) => {
                      const active = !useCustomDateTime && selectedPreset === opt.id;
                      const hint = opt.getTimeHint(settings);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setUseCustomDateTime(false);
                            setShowCustomPicker(false);
                            handlePresetClick(opt.id);
                          }}
                          className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left transition-colors ${
                            active
                              ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-stone-900 dark:border-amber-400'
                              : 'bg-stone-50 dark:bg-[#050505] text-stone-800 dark:text-stone-200 border-stone-200 dark:border-white/15 hover:bg-stone-100 dark:hover:bg-white/10'
                          }`}
                        >
                          <span className="block text-xs font-semibold whitespace-nowrap truncate">
                            {opt.label}
                          </span>
                          <span className="block text-[10px] font-mono tabular-nums opacity-75 truncate">
                            {hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Quick Category & Color Picker (Visible in Decision / Ready) */}
          {stage !== 'saving' && (
            <div className="space-y-3 pt-2 border-t border-stone-200 dark:border-stone-800">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Kategori
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {Array.from(
                      new Set([
                        ...availableCategories,
                        ...(selectedCategory?.trim() ? [selectedCategory.trim()] : []),
                      ])
                    ).map((cat) => {
                      const active = selectedCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategory(cat)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
                              : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setShowCustomCategoryInput((v) => !v)}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-dashed border-stone-300 dark:border-stone-600 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-1 whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Özel</span>
                    </button>
                  </div>
                </div>

                {showCustomCategoryInput && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={40}
                      value={customCategoryInput}
                      onChange={(e) => setCustomCategoryInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const trimmed = customCategoryInput.trim();
                          if (trimmed) {
                            setSelectedCategory(trimmed);
                            onAddCustomCategory?.(trimmed);
                            setCustomCategoryInput('');
                            setShowCustomCategoryInput(false);
                          }
                        }
                      }}
                      placeholder="Özel kategori adı..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-xs text-stone-900 dark:text-stone-100"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = customCategoryInput.trim();
                        if (trimmed) {
                          setSelectedCategory(trimmed);
                          onAddCustomCategory?.(trimmed);
                        }
                        setCustomCategoryInput('');
                        setShowCustomCategoryInput(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-semibold whitespace-nowrap"
                    >
                      Ekle
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Not Rengi
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {NOTE_COLORS.map((c) => {
                    const active = selectedColor === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedColor(c.id)}
                        title={c.name}
                        aria-label={`Renk: ${c.name}`}
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-transform ${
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
