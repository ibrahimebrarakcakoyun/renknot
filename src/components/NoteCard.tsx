import React, { useState } from 'react';
import {
  Archive,
  Bell,
  BellRing,
  Check,
  FolderKanban,
  Lock,
  Mic,
  Paperclip,
  Pin,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppLanguage, Note, NoteColorId } from '../types/note';
import { getNoteColorTheme } from '../lib/colors';
import { getFeatureStrings } from '../lib/featureStrings';
import { getAutoTitleForNote } from '../lib/noteTitle';
import { formatReminderSummary } from '../lib/reminderEngine';
import {
  getLocaleForLanguage,
  getLocalizedCategoryName,
  getLocalizedColorName,
  getTranslations,
} from '../lib/i18n';

interface NoteCardProps {
  note: Note;
  layout: 'grid' | 'list';
  language?: AppLanguage;
  projectName?: string;
  projectColor?: NoteColorId;
  onOpen: (note: Note) => void;
  onTogglePin: (noteId: string) => void;
  onToggleChecklistItem: (noteId: string, itemId: string) => void;
  onArchive: (noteId: string) => void;
  onTrash: (noteId: string) => void;
  onRestore: (noteId: string) => void;
  onPermanentDelete: (noteId: string) => void;
  onDropFiles?: (noteId: string, files: FileList) => void;
}

export const NoteCard: React.FC<NoteCardProps> = ({
  note,
  layout,
  language,
  projectName,
  projectColor,
  onOpen,
  onTogglePin,
  onToggleChecklistItem,
  onArchive,
  onTrash,
  onRestore,
  onPermanentDelete,
  onDropFiles,
}) => {
  const t = getTranslations(language);
  const f = getFeatureStrings(language);
  const locale = getLocaleForLanguage(language);
  const color = getNoteColorTheme(note.color);
  const [isDragOver, setIsDragOver] = useState(false);
  const completedCount = note.items.filter((i) => i.checked).length;
  const totalCount = note.items.length;
  const voiceCount = note.voiceClips?.length ?? 0;
  const attachments = note.attachments ?? [];
  const attCount = attachments.length;
  const imageAttachments = attachments.filter((a) => a.kind === 'image');
  const otherAttachments = attachments.filter((a) => a.kind !== 'image');

  const updatedDateLabel = new Date(note.updatedAt).toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  const isRinging = Boolean(note.reminder?.enabled && note.reminder?.isRinging);

  return (
    <article
      onDragOver={(e) => {
        if (onDropFiles && !note.lockedPin && e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          e.stopPropagation();
          setIsDragOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsDragOver(false);
      }}
      onDrop={(e) => {
        if (onDropFiles && !note.lockedPin && e.dataTransfer.files?.length) {
          e.preventDefault();
          e.stopPropagation();
          setIsDragOver(false);
          onDropFiles(note.id, e.dataTransfer.files);
        }
      }}
      className={`group relative rounded-2xl border overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 ${color.surfaceLight} ${color.surfaceDark} ${color.borderLight} ${color.borderDark} ${
        isRinging ? `ring-2 ${color.ringClass}` : ''
      } ${isDragOver ? 'ring-2 ring-amber-500 border-amber-500 border-dashed scale-[1.01]' : ''} ${
        layout === 'list' ? 'flex flex-col sm:flex-row sm:items-stretch' : 'flex flex-col'
      }`}
    >
      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 z-20 bg-amber-500/20 backdrop-blur-[1px] flex flex-col items-center justify-center gap-1.5 text-amber-950 dark:text-amber-100 font-display font-bold text-xs">
          <Upload className="w-5 h-5" />
          <span>{f.dropFilesCardHint}</span>
        </div>
      )}
      {/* Signature Top Color Strip */}
      <div
        onClick={() => onOpen(note)}
        className={`cursor-pointer px-4 py-2 flex flex-wrap items-center justify-between gap-2 ${color.headerLight} ${color.headerDark} ${
          layout === 'list'
            ? 'sm:w-52 sm:shrink-0 sm:flex-col sm:items-start sm:justify-between sm:py-3'
            : ''
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0 max-w-full">
          {note.pinned && <Pin className="w-3.5 h-3.5 shrink-0 fill-current" />}
          {note.lockedPin && <Lock className="w-3.5 h-3.5 shrink-0" />}
          <span className="text-xs font-semibold truncate">
            {note.type === 'checklist' ? t.typeListShort : t.typeNoteShort} ·{' '}
            {getLocalizedColorName(note.color, language, true)}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {voiceCount > 0 && (
            <span
              className="flex items-center gap-1 text-[11px] font-medium whitespace-nowrap"
              title={`${voiceCount} ${t.voiceShort}`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{voiceCount}</span>
            </span>
          )}
          {attCount > 0 && (
            <span
              className="flex items-center gap-1 text-[11px] font-medium whitespace-nowrap"
              title={`${attCount} ${t.attachmentShort}`}
            >
              <Paperclip className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{attCount}</span>
            </span>
          )}
          {note.reminder?.enabled && (
            <span
              className="flex items-center gap-1 text-[11px] font-medium whitespace-nowrap"
              title={formatReminderSummary(note.reminder, language)}
            >
              {isRinging ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
              <span className="font-mono tabular-nums">{note.reminder.time}</span>
            </span>
          )}
        </div>
      </div>

      {/* Note Inner Body */}
      <div
        onClick={() => onOpen(note)}
        className="flex-1 p-4 cursor-pointer flex flex-col justify-between gap-3 min-w-0"
      >
        <div className="space-y-2 min-w-0">
          <h3
            className={`font-display font-bold text-base leading-snug truncate ${color.textLight} ${color.textDark}`}
          >
            {note.title.trim() || getAutoTitleForNote(note) || t.untitledNote}
          </h3>

          {note.lockedPin ? (
            <div
              className={`flex items-center gap-2 py-3 text-xs ${color.mutedLight} ${color.mutedDark}`}
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>{t.lockedNoteDesc}</span>
            </div>
          ) : note.type === 'text' ? (
            <p
              className={`text-sm leading-relaxed whitespace-pre-line ${
                layout === 'list' ? 'line-clamp-2' : 'line-clamp-5'
              } ${color.textLight} ${color.textDark} opacity-90`}
            >
              {note.content.trim() || t.emptyNotePlaceholder}
            </p>
          ) : (
            <ul className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
              {note.items.slice(0, layout === 'list' ? 3 : 5).map((item) => (
                <li key={item.id} className="flex items-start gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => onToggleChecklistItem(note.id, item.id)}
                    aria-label={item.text || t.emptyItemPlaceholder}
                    className={`mt-0.5 w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 transition-colors ${
                      item.checked
                        ? 'bg-stone-800 border-stone-800 text-white dark:bg-stone-100 dark:border-stone-100 dark:text-stone-900'
                        : 'border-stone-500/50 dark:border-stone-400/50 hover:border-stone-800 dark:hover:border-stone-200'
                    }`}
                  >
                    {item.checked && <Check className="w-3 h-3 stroke-[2.5]" />}
                  </button>
                  <span
                    onClick={() => onOpen(note)}
                    className={`text-sm leading-snug truncate ${color.textLight} ${color.textDark} ${
                      item.checked ? 'line-through opacity-55' : ''
                    }`}
                  >
                    {item.text || t.emptyItemPlaceholder}
                  </span>
                </li>
              ))}
              {note.items.length > (layout === 'list' ? 3 : 5) && (
                <li className={`text-xs ${color.mutedLight} ${color.mutedDark}`}>
                  +{note.items.length - (layout === 'list' ? 3 : 5)} {t.moreItems}
                </li>
              )}
              {note.items.length === 0 && (
                <li className={`text-xs ${color.mutedLight} ${color.mutedDark}`}>
                  {t.noItemsYet}
                </li>
              )}
            </ul>
          )}

          {!note.lockedPin && imageAttachments.length > 0 && (
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {imageAttachments.slice(0, 3).map((img, idx) => {
                const extra = imageAttachments.length - 3;
                const previewSrc = img.thumbnailDataUrl || img.dataUrl;
                return (
                  <div
                    key={img.id}
                    className="relative aspect-square rounded-lg overflow-hidden border border-black/10 dark:border-white/10 bg-black/5"
                  >
                    {previewSrc ? (
                      <img
                        src={previewSrc}
                        alt={img.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] font-semibold opacity-70 px-1 text-center truncate">
                        {img.name}
                      </div>
                    )}
                    {idx === 2 && extra > 0 && (
                      <div className="absolute inset-0 bg-black/55 text-white text-xs font-bold flex items-center justify-center">
                        +{extra}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {!note.lockedPin && otherAttachments.length > 0 && (
            <div
              className={`flex flex-wrap items-center gap-1 pt-0.5 text-[11px] ${color.mutedLight} ${color.mutedDark}`}
            >
              <Paperclip className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {otherAttachments
                  .slice(0, 2)
                  .map((a) => a.name)
                  .join(', ')}
                {otherAttachments.length > 2 ? ` +${otherAttachments.length - 2}` : ''}
              </span>
            </div>
          )}
        </div>

        {/* Clean Metadata + Actions Footer */}
        <div
          className="pt-2 border-t border-black/5 dark:border-white/10 flex items-center justify-between gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className={`flex items-center gap-1.5 text-[11px] truncate ${color.mutedLight} ${color.mutedDark}`}
          >
            <span className="font-mono tabular-nums">{updatedDateLabel}</span>
            {projectName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 truncate font-medium">
                  <FolderKanban
                    className="w-3 h-3 shrink-0"
                    style={projectColor ? { color: getNoteColorTheme(projectColor).swatch } : undefined}
                  />
                  <span className="truncate">{projectName}</span>
                </span>
              </>
            )}
            {note.category && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">
                  {getLocalizedCategoryName(note.category, language)}
                </span>
              </>
            )}
            {note.type === 'checklist' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {completedCount}/{totalCount}
                </span>
              </>
            )}
            {voiceCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {voiceCount} {t.voiceShort}
                </span>
              </>
            )}
            {attCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {attCount} {t.attachmentShort}
                </span>
              </>
            )}
            {note.reminder?.enabled && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">
                  {note.reminder.persistUntilCanceled ? t.persistentAlarmShort : t.reminderTitle}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            {!note.trashed ? (
              <>
                <button
                  type="button"
                  onClick={() => onTogglePin(note.id)}
                  title={note.pinned ? t.unpinLabel : t.pinLabel}
                  className={`p-1.5 rounded-lg transition-colors hover:bg-black/10 dark:hover:bg-white/10 ${color.textLight} ${color.textDark}`}
                >
                  <Pin className={`w-3.5 h-3.5 ${note.pinned ? 'fill-current' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => onArchive(note.id)}
                  title={note.archived ? t.unarchiveLabel : t.archiveLabel}
                  className={`p-1.5 rounded-lg transition-colors hover:bg-black/10 dark:hover:bg-white/10 ${color.textLight} ${color.textDark}`}
                >
                  <Archive className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onTrash(note.id)}
                  title={t.moveToTrash}
                  className="p-1.5 rounded-lg transition-colors hover:bg-rose-500/20 text-rose-700 dark:text-rose-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onRestore(note.id)}
                  title={t.restoreNote}
                  className={`p-1.5 rounded-lg transition-colors hover:bg-black/10 dark:hover:bg-white/10 ${color.textLight} ${color.textDark}`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onPermanentDelete(note.id)}
                  title={t.deletePermanently}
                  className="p-1.5 rounded-lg transition-colors hover:bg-rose-500/20 text-rose-700 dark:text-rose-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
