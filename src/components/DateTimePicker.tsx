import React from 'react';
import { Calendar, Check, ChevronDown, ChevronUp, Clock, Minus, Plus, X } from 'lucide-react';
import { formatDateYYYYMMDD, parseTimeHHMM } from '../lib/reminderEngine';

interface DateTimePickerProps {
  date: string;
  time: string;
  showDate?: boolean;
  dateLabel?: string;
  timeLabel?: string;
  todayLabel?: string;
  tomorrowLabel?: string;
  hourLabel?: string;
  minuteLabel?: string;
  onChangeDate?: (nextDate: string) => void;
  onChangeTime: (nextTime: string) => void;
  compact?: boolean;
  /** Optional explicit confirmation gate: when supplied, changes do not activate until user clicks Confirm */
  onConfirm?: () => void;
  onCancel?: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  pendingHint?: string;
  hasPendingChanges?: boolean;
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

function shiftDateString(dateStr: string, deltaDays: number): string {
  const parts = (dateStr || '').split('-').map((n) => Number.parseInt(n, 10));
  const base =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  base.setDate(base.getDate() + deltaDays);
  return formatDateYYYYMMDD(base);
}

export const DateTimePicker: React.FC<DateTimePickerProps> = ({
  date,
  time,
  showDate = true,
  dateLabel = 'Tarih',
  timeLabel = 'Saat ve Dakika',
  todayLabel = 'Bugün',
  tomorrowLabel = 'Yarın',
  hourLabel = 'Saat',
  minuteLabel = 'Dakika',
  onChangeDate,
  onChangeTime,
  compact = false,
  onConfirm,
  onCancel,
  confirmLabel = 'Onayla',
  cancelLabel = 'Vazgeç',
  pendingHint,
  hasPendingChanges = true,
}) => {
  const { hours, minutes } = parseTimeHHMM(time || '09:00');
  const hh = String(Math.max(0, Math.min(23, hours))).padStart(2, '0');
  const mm = String(Math.max(0, Math.min(59, minutes))).padStart(2, '0');

  const safeDate =
    date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : formatDateYYYYMMDD(new Date());
  const todayStr = formatDateYYYYMMDD(new Date());
  const tomorrowStr = shiftDateString(todayStr, 1);

  const setHour = (nextH: number) => {
    const wrapped = ((nextH % 24) + 24) % 24;
    onChangeTime(`${String(wrapped).padStart(2, '0')}:${mm}`);
  };

  const setMinute = (nextM: number) => {
    const wrapped = ((nextM % 60) + 60) % 60;
    onChangeTime(`${hh}:${String(wrapped).padStart(2, '0')}`);
  };

  const displayDate = safeDate.split('-').reverse().join('.');
  const pad = compact ? 'p-2.5' : 'p-3';

  return (
    <div className="space-y-3">
      {showDate && onChangeDate && (
        <div
          className={`${pad} rounded-xl bg-stone-50 dark:bg-[#050505] border border-stone-200 dark:border-white/15 space-y-2`}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300">
              <Calendar className="w-3.5 h-3.5 text-amber-500" />
              <span>{dateLabel}</span>
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onChangeDate(todayStr)}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  safeDate === todayStr
                    ? 'bg-amber-400 text-stone-950'
                    : 'bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-200 hover:bg-stone-300 dark:hover:bg-white/20'
                }`}
              >
                {todayLabel}
              </button>
              <button
                type="button"
                onClick={() => onChangeDate(tomorrowStr)}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  safeDate === tomorrowStr
                    ? 'bg-amber-400 text-stone-950'
                    : 'bg-stone-200/80 dark:bg-white/10 text-stone-700 dark:text-stone-200 hover:bg-stone-300 dark:hover:bg-white/20'
                }`}
              >
                {tomorrowLabel}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeDate(shiftDateString(safeDate, -1))}
              aria-label="-1"
              className="w-9 h-10 rounded-lg border border-stone-200 dark:border-white/15 bg-white dark:bg-[#0d0d0f] hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-200 flex items-center justify-center shrink-0 transition-colors"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <input
              type="date"
              value={safeDate}
              onChange={(e) => {
                if (e.target.value) onChangeDate(e.target.value);
              }}
              className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-white dark:bg-[#0d0d0f] border border-stone-200 dark:border-white/15 text-sm font-mono tabular-nums text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400/60"
            />
            <button
              type="button"
              onClick={() => onChangeDate(shiftDateString(safeDate, 1))}
              aria-label="+1"
              className="w-9 h-10 rounded-lg border border-stone-200 dark:border-white/15 bg-white dark:bg-[#0d0d0f] hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-200 flex items-center justify-center shrink-0 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Custom Exact Hour (00-23) & Minute (00-59) Picker */}
      <div
        className={`${pad} rounded-xl bg-stone-50 dark:bg-[#050505] border border-stone-200 dark:border-white/15 space-y-2.5`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300">
            <Clock className="w-3.5 h-3.5 text-amber-500" />
            <span>{timeLabel}</span>
          </span>
          <span className="font-mono tabular-nums text-xs font-bold text-amber-700 dark:text-amber-300">
            {showDate ? `${displayDate} · ${hh}:${mm}` : `${hh}:${mm}`}
          </span>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {/* Hour Column */}
          <div className="flex flex-col items-center gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              {hourLabel}
            </span>
            <button
              type="button"
              onClick={() => setHour(hours + 1)}
              aria-label={`${hourLabel} +1`}
              className="w-full h-8 rounded-lg border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0d0d0f] hover:bg-stone-100 dark:hover:bg-white/10 text-stone-600 dark:text-stone-300 flex items-center justify-center transition-colors"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <select
              aria-label={hourLabel}
              value={hh}
              onChange={(e) => setHour(Number.parseInt(e.target.value, 10))}
              className="w-full h-11 px-2 rounded-lg bg-white dark:bg-black border border-stone-300 dark:border-white/20 text-center font-mono tabular-nums text-xl font-bold text-stone-950 dark:text-stone-50 focus:outline-none focus:ring-2 focus:ring-amber-400/70 cursor-pointer"
            >
              {HOURS.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setHour(hours - 1)}
              aria-label={`${hourLabel} -1`}
              className="w-full h-8 rounded-lg border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0d0d0f] hover:bg-stone-100 dark:hover:bg-white/10 text-stone-600 dark:text-stone-300 flex items-center justify-center transition-colors"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          <span className="font-mono text-2xl font-bold text-stone-400 dark:text-stone-500 pt-5 select-none">
            :
          </span>

          {/* Minute Column */}
          <div className="flex flex-col items-center gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              {minuteLabel}
            </span>
            <button
              type="button"
              onClick={() => setMinute(minutes + 1)}
              aria-label={`${minuteLabel} +1`}
              className="w-full h-8 rounded-lg border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0d0d0f] hover:bg-stone-100 dark:hover:bg-white/10 text-stone-600 dark:text-stone-300 flex items-center justify-center transition-colors"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <select
              aria-label={minuteLabel}
              value={mm}
              onChange={(e) => setMinute(Number.parseInt(e.target.value, 10))}
              className="w-full h-11 px-2 rounded-lg bg-white dark:bg-black border border-stone-300 dark:border-white/20 text-center font-mono tabular-nums text-xl font-bold text-stone-950 dark:text-stone-50 focus:outline-none focus:ring-2 focus:ring-amber-400/70 cursor-pointer"
            >
              {MINUTES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setMinute(minutes - 1)}
              aria-label={`${minuteLabel} -1`}
              className="w-full h-8 rounded-lg border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0d0d0f] hover:bg-stone-100 dark:hover:bg-white/10 text-stone-600 dark:text-stone-300 flex items-center justify-center transition-colors"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Explicit Confirmation Bar (when confirm-gated mode is enabled) */}
      {onConfirm && (
        <div className="rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/90 dark:border-amber-500/30 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          {pendingHint && (
            <p className="text-[11px] font-medium text-amber-900 dark:text-amber-200 leading-snug">
              {pendingHint}
            </p>
          )}
          <div className="flex items-center justify-end gap-2 shrink-0">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-stone-300 dark:border-white/20 bg-white dark:bg-[#0d0d0f] hover:bg-stone-100 dark:hover:bg-white/10 text-xs font-semibold text-stone-700 dark:text-stone-200 flex items-center gap-1 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>{cancelLabel}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onConfirm}
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                hasPendingChanges
                  ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 hover:opacity-90'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700'
              }`}
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>{confirmLabel}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
