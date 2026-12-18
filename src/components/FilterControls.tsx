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
  FolderFilter,
  NoteColorId,
  SortOption,
  ViewMode,
} from '../types/note';
import { NOTE_COLORS } from '../lib/colors';

interface FilterControlsProps {
  folderFilter: FolderFilter;
  folderCounts: Record<FolderFilter, number>;
  selectedColorFilter: NoteColorId | 'all';
  colorCounts: Record<string, number>;
  selectedCategoryFilter: string;
  availableCategories: string[];
  sortBy: SortOption;
  viewMode: ViewMode;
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
  onFolderChange,
  onColorChange,
  onCategoryChange,
  onSortChange,
  onViewModeChange,
  onResetAll,
  compact = false,
}) => {
  const hasActiveFilters =
    folderFilter !== 'notes' ||
    selectedColorFilter !== 'all' ||
    selectedCategoryFilter !== 'all';

  const totalInFolder = folderCounts[folderFilter] ?? 0;

  return (
    <div className="space-y-5">
      {/* Klasör: Aktif / Arşiv / Çöp */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">
          Klasör
        </p>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800/80">
          {(
            [
              { id: 'notes', label: 'Aktif', icon: FolderOpen },
              { id: 'archive', label: 'Arşiv', icon: Archive },
              { id: 'trash', label: 'Çöp', icon: Trash2 },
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
                    ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 shadow-xs'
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

      {/* Renkler */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">
            Renk
          </p>
          {selectedColorFilter !== 'all' && (
            <button
              type="button"
              onClick={() => onColorChange('all')}
              className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
            >
              Tümü ({totalInFolder})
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
                : 'border-stone-200 dark:border-stone-700/80 bg-white dark:bg-stone-900/60 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <span className="truncate">Tümü</span>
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
                    ? 'border-stone-900 dark:border-amber-400 bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-50 font-semibold'
                    : 'border-stone-200 dark:border-stone-700/80 bg-white dark:bg-stone-900/60 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full border border-black/15 shrink-0 flex items-center justify-center"
                    style={{ backgroundColor: c.swatch }}
                  >
                    {active && <Check className="w-2 h-2 text-stone-900 stroke-[3]" />}
                  </span>
                  <span className="truncate">{c.shortName}</span>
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

      {/* Kategori & Sıralama */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 block">
            Kategori
          </span>
          <select
            value={selectedCategoryFilter}
            onChange={(e) => onCategoryChange(e.target.value)}
            aria-label="Kategori filtresi"
            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-xs font-medium text-stone-800 dark:text-stone-100 border border-transparent focus:outline-none focus:ring-2 focus:ring-amber-400/50"
          >
            <option value="all">Tüm Kategoriler</option>
            {availableCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 block">
            Sıralama
          </span>
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            aria-label="Sıralama ölçütü"
            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-xs font-medium text-stone-800 dark:text-stone-100 border border-transparent focus:outline-none focus:ring-2 focus:ring-amber-400/50"
          >
            <option value="updated">Son Düzenleme</option>
            <option value="created">Oluşturma Tarihi</option>
            <option value="color">İç Renge Göre</option>
            <option value="title">Başlık (A-Z)</option>
            <option value="reminder">Hatırlatıcı Öncelikli</option>
          </select>
        </label>
      </div>

      {/* Görünüm Düzeni */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">
          Görünüm
        </p>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800/80">
          <button
            type="button"
            onClick={() => onViewModeChange('grid')}
            className={`min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              viewMode === 'grid'
                ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            <span>Izgara</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            className={`min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              viewMode === 'list'
                ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            <List className="w-3.5 h-3.5 shrink-0" />
            <span>Liste</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('color-groups')}
            className={`min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              viewMode === 'color-groups'
                ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            <Palette className="w-3.5 h-3.5 shrink-0" />
            <span>Gruplu</span>
          </button>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="pt-2 border-t border-stone-200 dark:border-stone-800">
          <button
            type="button"
            onClick={onResetAll}
            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center justify-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Filtreleri Temizle</span>
          </button>
        </div>
      )}
    </div>
  );
};
