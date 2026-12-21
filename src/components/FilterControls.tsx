import React from 'react';
import {
  Archive,
  Check,
  FolderOpen,
  LayoutGrid,
  List,
  Palette,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  AppLanguage,
  FolderFilter,
  NoteColorId,
  SortOption,
  ViewMode,
} from '../types/note';
import { NOTE_COLORS } from '../lib/colors';
import {
  getLocalizedCategoryName,
  getLocalizedColorName,
  getTranslations,
} from '../lib/i18n';

interface FilterControlsProps {
  folderFilter: FolderFilter;
  folderCounts: Record<FolderFilter, number>;
  selectedColorFilter: NoteColorId | 'all';
  colorCounts: Record<string, number>;
  selectedCategoryFilter: string;
  availableCategories: string[];
  sortBy: SortOption;
  viewMode: ViewMode;
  language?: AppLanguage;
  onFolderChange: (folder: FolderFilter) => void;
  onColorChange: (color: NoteColorId | 'all') => void;
  onCategoryChange: (category: string) => void;
  onSortChange: (sort: SortOption) => void;
  onViewModeChange: (mode: ViewMode) => void;
  onResetAll: () => void;
  compact?: boolean;
}

export const FilterControls: React.FC<FilterControlsProps> = ({
  folderFilter,
  folderCounts,
  selectedColorFilter,
  colorCounts,
  selectedCategoryFilter,
  availableCategories,
  sortBy,
  viewMode,
  language,
  onFolderChange,
  onColorChange,
  onCategoryChange,
  onSortChange,
  onViewModeChange,
  onResetAll,
  compact = false,
}) => {
  const t = getTranslations(language);
  const hasActiveFilters =
    folderFilter !== 'notes' ||
    selectedColorFilter !== 'all' ||
    selectedCategoryFilter !== 'all';

  const totalInFolder = folderCounts[folderFilter] ?? 0;

  return (
    <div className="space-y-5">
      {/* Folder: Active / Archive / Trash */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">
          {t.folderLabel}
        </p>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-white/5">
          {(
            [
              { id: 'notes', label: t.folderActiveShort, icon: FolderOpen },
              { id: 'archive', label: t.folderArchiveShort, icon: Archive },
              { id: 'trash', label: t.folderTrashShort, icon: Trash2 },
            ] as const
          ).map((f) => {
            const Icon = f.icon;
            const active = folderFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onFolderChange(f.id)}
                className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-white dark:bg-[#141418] text-stone-900 dark:text-stone-50 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{f.label}</span>
                {folderCounts[f.id] > 0 && (
                  <span className="font-mono tabular-nums text-[11px] opacity-65">
                    {folderCounts[f.id]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Colors */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">
            {t.colorLabel}
          </p>
          {selectedColorFilter !== 'all' && (
            <button
              type="button"
              onClick={() => onColorChange('all')}
              className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
            >
              {t.allLabel} ({totalInFolder})
            </button>
          )}
        </div>
        <div className={`grid gap-1.5 ${compact ? 'grid-cols-2' : 'grid-cols-3'}`}>
          <button
            type="button"
            onClick={() => onColorChange('all')}
            className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between gap-1.5 border transition-colors ${
              selectedColorFilter === 'all'
                ? 'border-stone-900 dark:border-amber-400 bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 font-semibold'
                : 'border-stone-200 dark:border-white/10 bg-white dark:bg-[#0a0a0d] text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10'
            }`}
          >
            <span className="truncate">{t.allLabel}</span>
            <span className="font-mono tabular-nums text-[11px] opacity-75 shrink-0">
              {totalInFolder}
            </span>
          </button>

          {NOTE_COLORS.map((c) => {
            const count = colorCounts[c.id] || 0;
            const active = selectedColorFilter === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onColorChange(active ? 'all' : c.id)}
                className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between gap-1.5 border transition-colors ${
                  active
                    ? 'border-stone-900 dark:border-amber-400 bg-stone-100 dark:bg-white/15 text-stone-900 dark:text-stone-50 font-semibold'
                    : 'border-stone-200 dark:border-white/10 bg-white dark:bg-[#0a0a0d] text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full border border-black/15 shrink-0 flex items-center justify-center"
                    style={{ backgroundColor: c.swatch }}
                  >
                    {active && <Check className="w-2 h-2 text-stone-900 stroke-[3]" />}
                  </span>
                  <span className="truncate">{getLocalizedColorName(c.id, language, true)}</span>
                </span>
                {count > 0 && (
                  <span className="font-mono tabular-nums text-[11px] opacity-65 shrink-0">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category & Sort */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 block">
            {t.categoryLabel}
          </span>
          <select
            value={selectedCategoryFilter}
            onChange={(e) => onCategoryChange(e.target.value)}
            aria-label={t.categoryLabel}
            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-[#0f0f12] text-xs font-medium text-stone-800 dark:text-stone-100 border border-transparent dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
          >
            <option value="all">{t.allCategories}</option>
            {availableCategories.map((cat) => (
              <option key={cat} value={cat}>
                {getLocalizedCategoryName(cat, language)}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 block">
            {t.sortLabel}
          </span>
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            aria-label={t.sortLabel}
            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-[#0f0f12] text-xs font-medium text-stone-800 dark:text-stone-100 border border-transparent dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
          >
            <option value="updated">{t.sortUpdated}</option>
            <option value="created">{t.sortCreated}</option>
            <option value="color">{t.sortColor}</option>
            <option value="title">{t.sortTitle}</option>
            <option value="reminder">{t.sortReminder}</option>
          </select>
        </label>
      </div>

      {/* View Layout */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">
          {t.viewLabel}
        </p>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-white/5">
          <button
            type="button"
            onClick={() => onViewModeChange('grid')}
            className={`min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              viewMode === 'grid'
                ? 'bg-white dark:bg-[#141418] text-stone-900 dark:text-stone-50 shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            <span>{t.viewGrid}</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            className={`min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              viewMode === 'list'
                ? 'bg-white dark:bg-[#141418] text-stone-900 dark:text-stone-50 shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            <List className="w-3.5 h-3.5 shrink-0" />
            <span>{t.viewList}</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('color-groups')}
            className={`min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              viewMode === 'color-groups'
                ? 'bg-white dark:bg-[#141418] text-stone-900 dark:text-stone-50 shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            <Palette className="w-3.5 h-3.5 shrink-0" />
            <span>{t.viewGrouped}</span>
          </button>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="pt-2 border-t border-stone-200 dark:border-white/10">
          <button
            type="button"
            onClick={onResetAll}
            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center justify-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.clearFilters}</span>
          </button>
        </div>
      )}
    </div>
  );
};
