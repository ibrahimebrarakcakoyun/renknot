import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Circle,
  Code2,
  Diamond,
  Eraser,
  Eye,
  EyeOff,
  Frame,
  Hand,
  Highlighter,
  ImagePlus,
  MessageSquareText,
  MousePointer2,
  PenTool,
  RotateCcw,
  Search,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Square,
  StickyNote,
  Table2,
  Trash2,
  Triangle,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { DiagramComment, DiagramNode, DiagramNodeShape } from '../types/note';
import {
  DEFAULT_TOOLBAR_PREFS,
  DiagramCanvasBg,
  DiagramToolbarPrefs,
  DiagramToolId,
  getDiagramToolbarStrings,
  STICKER_EMOJIS,
  STROKE_COLORS,
} from '../lib/diagramToolbar';
import { AppLanguage } from '../types/note';

interface DiagramToolbarProps {
  activeTool: DiagramToolId;
  selectedShape: DiagramNodeShape;
  strokeColor: string;
  strokeWidth: number;
  prefs: DiagramToolbarPrefs;
  nodes: DiagramNode[];
  comments: DiagramComment[];
  hasStrokes: boolean;
  language?: AppLanguage;
  onSelectTool: (tool: DiagramToolId) => void;
  onOpenAutoModal: () => void;
  onSelectShape: (shape: DiagramNodeShape) => void;
  onPickSticker: (emoji: string) => void;
  onUploadImage: (file: File) => void;
  onStrokeColorChange: (color: string) => void;
  onStrokeWidthChange: (width: number) => void;
  onClearStrokes: () => void;
  onUpdatePrefs: (next: DiagramToolbarPrefs) => void;
  onFocusNode: (nodeId: string) => void;
  onFocusComment: (commentId: string) => void;
}

const SHAPE_OPTIONS: Array<{
  shape: DiagramNodeShape;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { shape: 'rect', icon: Square },
  { shape: 'rounded', icon: Square },
  { shape: 'ellipse', icon: Circle },
  { shape: 'diamond', icon: Diamond },
  { shape: 'triangle', icon: Triangle },
];

export function renderToolIcon(tool: DiagramToolId, className = 'w-[18px] h-[18px]') {
  switch (tool) {
    case 'search':
      return <Search className={className} />;
    case 'auto':
      return <Sparkles className={className} />;
    case 'select':
      return <MousePointer2 className={className} />;
    case 'hand':
      return <Hand className={className} />;
    case 'sticky':
      return <StickyNote className={className} />;
    case 'shape':
      return <Shapes className={className} />;
    case 'text':
      return <Type className={className} />;
    case 'connect':
      return <ArrowUpRight className={className} />;
    case 'frame':
      return <Frame className={className} />;
    case 'media':
      return <ImagePlus className={className} />;
    case 'draw':
      return <PenTool className={className} />;
    case 'highlighter':
      return <Highlighter className={className} />;
    case 'eraser':
      return <Eraser className={className} />;
    case 'table':
      return <Table2 className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'comment':
      return <MessageSquareText className={className} />;
  }
}

export const DiagramToolbar: React.FC<DiagramToolbarProps> = ({
  activeTool,
  selectedShape,
  strokeColor,
  strokeWidth,
  prefs,
  nodes,
  comments,
  hasStrokes,
  language,
  onSelectTool,
  onOpenAutoModal,
  onSelectShape,
  onPickSticker,
  onUploadImage,
  onStrokeColorChange,
  onStrokeWidthChange,
  onClearStrokes,
  onUpdatePrefs,
  onFocusNode,
  onFocusComment,
}) => {
  const s = getDiagramToolbarStrings(language);
  const [openPopover, setOpenPopover] = useState<
    'search' | 'shape' | 'media' | 'draw' | 'customize' | null
  >(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [mediaTab, setMediaTab] = useState<'sticker' | 'upload'>('sticker');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const visibleTools = prefs.order.filter((id) => !prefs.hidden.includes(id));
  const isBottom = prefs.position === 'bottom';

  const handleToolClick = (id: DiagramToolId) => {
    if (id === 'auto') {
      setOpenPopover(null);
      onOpenAutoModal();
      return;
    }
    if (id === 'search') {
      setOpenPopover((p) => (p === 'search' ? null : 'search'));
      return;
    }
    if (id === 'shape') {
      onSelectTool('shape');
      setOpenPopover((p) => (p === 'shape' ? null : 'shape'));
      return;
    }
    if (id === 'media') {
      setOpenPopover((p) => (p === 'media' ? null : 'media'));
      return;
    }
    if (id === 'draw' || id === 'highlighter') {
      onSelectTool(id);
      setOpenPopover((p) => (p === 'draw' ? null : 'draw'));
      return;
    }
    setOpenPopover(null);
    onSelectTool(id);
  };

  const toggleHidden = (id: DiagramToolId) => {
    const hiddenSet = new Set(prefs.hidden);
    if (hiddenSet.has(id)) {
      hiddenSet.delete(id);
    } else {
      // Keep at least 'select' visible so user always has a basic cursor
      if (id === 'select') return;
      hiddenSet.add(id);
    }
    onUpdatePrefs({ ...prefs, hidden: Array.from(hiddenSet) });
  };

  const moveTool = (id: DiagramToolId, dir: -1 | 1) => {
    const idx = prefs.order.indexOf(id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= prefs.order.length) return;
    const nextOrder = [...prefs.order];
    [nextOrder[idx], nextOrder[target]] = [nextOrder[target], nextOrder[idx]];
    onUpdatePrefs({ ...prefs, order: nextOrder });
  };

  const query = searchTerm.trim().toLowerCase();
  const matchedNodes = query
    ? nodes.filter((n) => (n.label || '').toLowerCase().includes(query))
    : [];
  const matchedComments = query
    ? comments.filter((c) => (c.text || '').toLowerCase().includes(query))
    : [];

  const popoverPosClass = isBottom
    ? 'bottom-16 left-1/2 -translate-x-1/2'
    : 'left-14 top-2';

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onUploadImage(file);
            setOpenPopover(null);
          }
          e.target.value = '';
        }}
      />

      {/* Docked Whiteboard Toolbar Rail */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className={`absolute z-30 flex ${
          isBottom
            ? 'bottom-3 left-3 right-16 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 flex-row items-center overflow-x-auto max-w-[calc(100%-5rem)]'
            : 'top-3 left-3 bottom-3 flex-col items-center overflow-y-auto max-h-[calc(100%-1.5rem)]'
        } gap-0.5 p-1 rounded-xl bg-white/95 dark:bg-[#111114]/95 border border-stone-200 dark:border-white/15 shadow-lg backdrop-blur-sm`}
      >
        {visibleTools.map((toolId) => {
          const isSearch = toolId === 'search';
          const isAuto = toolId === 'auto';
          const isActive =
            activeTool === toolId ||
            (isSearch && openPopover === 'search') ||
            (toolId === 'media' && openPopover === 'media');

          let btnClass =
            'text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10';
          if (isSearch) {
            btnClass = openPopover === 'search'
              ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
              : 'bg-stone-800 dark:bg-stone-800 text-white hover:bg-stone-700';
          } else if (isAuto) {
            btnClass =
              'text-blue-600 dark:text-sky-400 hover:bg-blue-50 dark:hover:bg-sky-950/40';
          } else if (isActive) {
            btnClass =
              'bg-stone-200/90 dark:bg-amber-400/20 text-stone-950 dark:text-amber-300 ring-1 ring-stone-300 dark:ring-amber-400/50';
          }

          return (
            <button
              key={toolId}
              type="button"
              onClick={() => handleToolClick(toolId)}
              title={s.tools[toolId]}
              aria-label={s.tools[toolId]}
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${btnClass}`}
            >
              {renderToolIcon(toolId, 'w-[18px] h-[18px]')}
            </button>
          );
        })}

        <div
          className={`${
            isBottom ? 'w-px h-6 mx-0.5' : 'h-px w-6 my-0.5'
          } bg-stone-200 dark:bg-white/10 shrink-0`}
        />

        {/* Customize Toolbar Button */}
        <button
          type="button"
          onClick={() => setOpenPopover((p) => (p === 'customize' ? null : 'customize'))}
          title={s.customizeTooltip}
          aria-label={s.customizeTooltip}
          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
            openPopover === 'customize'
              ? 'bg-amber-400 text-stone-950'
              : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-white/10 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </div>

      {/* Popovers */}
      {openPopover && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          className={`absolute z-40 ${popoverPosClass} w-64 sm:w-72 rounded-2xl bg-white dark:bg-[#111114] border border-stone-200 dark:border-white/15 shadow-2xl p-3 space-y-3 text-stone-900 dark:text-stone-100`}
        >
          {/* SEARCH POPOVER */}
          {openPopover === 'search' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-display font-bold flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-amber-500" />
                  <span>{s.tools.search}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setOpenPopover(null)}
                  className="p-1 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                type="text"
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={s.searchPlaceholder}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-black text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              {query && (
                <div className="max-h-48 overflow-y-auto space-y-1">
                  {matchedNodes.length === 0 && matchedComments.length === 0 ? (
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 text-center py-3">
                      {s.noSearchMatches}
                    </p>
                  ) : (
                    <>
                      {matchedNodes.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            onFocusNode(n.id);
                            setOpenPopover(null);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10 text-xs truncate flex items-center gap-2"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                          <span className="truncate">{n.label || n.shape}</span>
                        </button>
                      ))}
                      {matchedComments.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            onFocusComment(c.id);
                            setOpenPopover(null);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10 text-xs truncate flex items-center gap-2"
                        >
                          <MessageSquareText className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                          <span className="truncate">{c.text || s.commentTitle}</span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </>
          )}

          {/* SHAPES POPOVER */}
          {openPopover === 'shape' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-display font-bold">{s.tools.shape}</span>
                <button
                  type="button"
                  onClick={() => setOpenPopover(null)}
                  className="p-1 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {SHAPE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = selectedShape === opt.shape;
                  return (
                    <button
                      key={opt.shape}
                      type="button"
                      onClick={() => {
                        onSelectShape(opt.shape);
                        onSelectTool('shape');
                        setOpenPopover(null);
                      }}
                      title={opt.shape}
                      className={`h-10 rounded-xl border flex items-center justify-center transition-colors ${
                        active
                          ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-transparent'
                          : 'border-stone-200 dark:border-white/15 hover:bg-stone-100 dark:hover:bg-white/10'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 ${opt.shape === 'rounded' ? 'rounded-sm' : ''}`}
                      />
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* MEDIA / STICKER POPOVER */}
          {openPopover === 'media' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-display font-bold">{s.tools.media}</span>
                <button
                  type="button"
                  onClick={() => setOpenPopover(null)}
                  className="p-1 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-black">
                <button
                  type="button"
                  onClick={() => setMediaTab('sticker')}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold ${
                    mediaTab === 'sticker'
                      ? 'bg-white dark:bg-amber-400 text-stone-950 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {s.mediaTabSticker}
                </button>
                <button
                  type="button"
                  onClick={() => setMediaTab('upload')}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold ${
                    mediaTab === 'upload'
                      ? 'bg-white dark:bg-amber-400 text-stone-950 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {s.mediaTabUpload}
                </button>
              </div>
              {mediaTab === 'sticker' ? (
                <div className="grid grid-cols-6 gap-1">
                  {STICKER_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        onPickSticker(em);
                        setOpenPopover(null);
                      }}
                      className="h-9 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10 text-xl flex items-center justify-center transition-transform active:scale-90"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-6 rounded-xl border-2 border-dashed border-stone-300 dark:border-white/20 hover:border-amber-400 flex flex-col items-center gap-2 text-xs font-semibold text-stone-700 dark:text-stone-200 transition-colors"
                >
                  <Upload className="w-5 h-5 text-amber-500" />
                  <span>{s.uploadImageBtn}</span>
                </button>
              )}
            </>
          )}

          {/* DRAW / HIGHLIGHTER POPOVER */}
          {openPopover === 'draw' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-display font-bold">
                  {activeTool === 'highlighter' ? s.tools.highlighter : s.tools.draw}
                </span>
                <button
                  type="button"
                  onClick={() => setOpenPopover(null)}
                  className="p-1 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-black">
                <button
                  type="button"
                  onClick={() => onSelectTool('draw')}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold ${
                    activeTool === 'draw'
                      ? 'bg-white dark:bg-amber-400 text-stone-950 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {s.tools.draw}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTool('highlighter')}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold ${
                    activeTool === 'highlighter'
                      ? 'bg-white dark:bg-amber-400 text-stone-950 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {s.tools.highlighter}
                </button>
              </div>
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                  {s.strokeColorLabel}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {STROKE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onStrokeColorChange(c)}
                      className={`w-6 h-6 rounded-full border-2 ${
                        strokeColor === c
                          ? 'scale-110 border-amber-400'
                          : 'border-stone-300 dark:border-white/25'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                  <span>{s.strokeWidthLabel}</span>
                  <span className="font-mono">{strokeWidth}px</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={activeTool === 'highlighter' ? 28 : 14}
                  value={strokeWidth}
                  onChange={(e) => onStrokeWidthChange(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>
              {hasStrokes && (
                <button
                  type="button"
                  onClick={onClearStrokes}
                  className="w-full py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 text-[11px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{s.clearStrokes}</span>
                </button>
              )}
            </>
          )}

          {/* CUSTOMIZE TOOLBAR POPOVER */}
          {openPopover === 'customize' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-display font-bold">{s.customizeTitle}</span>
                <button
                  type="button"
                  onClick={() => setOpenPopover(null)}
                  className="p-1 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Dock position */}
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-stone-600 dark:text-stone-400">
                  {s.dockPosition}
                </span>
                <div className="inline-flex p-0.5 rounded-lg bg-stone-100 dark:bg-black">
                  {(['left', 'bottom'] as const).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => onUpdatePrefs({ ...prefs, position: pos })}
                      className={`px-2.5 py-1 rounded-md font-semibold ${
                        prefs.position === pos
                          ? 'bg-white dark:bg-amber-400 text-stone-950 shadow-xs'
                          : 'text-stone-600 dark:text-stone-400'
                      }`}
                    >
                      {pos === 'left' ? s.dockLeft : s.dockBottom}
                    </button>
                  ))}
                </div>
              </div>

              {/* Canvas background */}
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-stone-600 dark:text-stone-400">
                  {s.canvasBgLabel}
                </span>
                <div className="inline-flex p-0.5 rounded-lg bg-stone-100 dark:bg-black">
                  {(['grid', 'dots', 'none'] as DiagramCanvasBg[]).map((bg) => (
                    <button
                      key={bg}
                      type="button"
                      onClick={() => onUpdatePrefs({ ...prefs, canvasBg: bg })}
                      className={`px-2 py-1 rounded-md font-semibold ${
                        prefs.canvasBg === bg
                          ? 'bg-white dark:bg-amber-400 text-stone-950 shadow-xs'
                          : 'text-stone-600 dark:text-stone-400'
                      }`}
                    >
                      {bg === 'grid' ? s.bgGrid : bg === 'dots' ? s.bgDots : s.bgNone}
                    </button>
                  ))}
                </div>
              </div>

              {/* Snap to grid */}
              <label className="flex items-center justify-between gap-2 text-[11px] font-semibold text-stone-700 dark:text-stone-300 cursor-pointer">
                <span>{s.snapToGrid}</span>
                <input
                  type="checkbox"
                  checked={prefs.snapToGrid}
                  onChange={(e) => onUpdatePrefs({ ...prefs, snapToGrid: e.target.checked })}
                  className="w-4 h-4 accent-amber-500 cursor-pointer"
                />
              </label>

              {/* Show / Hide & Reorder Tools */}
              <div className="space-y-1.5 pt-2 border-t border-stone-200 dark:border-white/10">
                <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 block">
                  {s.visibleToolsLabel}
                </span>
                <div className="max-h-48 overflow-y-auto space-y-1 pr-0.5">
                  {prefs.order.map((toolId, idx) => {
                    const isHidden = prefs.hidden.includes(toolId);
                    return (
                      <div
                        key={toolId}
                        className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-stone-50 dark:bg-white/5 text-[11px]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {renderToolIcon(toolId, 'w-3.5 h-3.5 shrink-0 opacity-80')}
                          <span className={`truncate ${isHidden ? 'line-through opacity-50' : ''}`}>
                            {s.tools[toolId].replace(/\s*\([^)]*\)$/, '')}
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveTool(toolId, -1)}
                            className="p-1 rounded hover:bg-stone-200 dark:hover:bg-white/10 disabled:opacity-30"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === prefs.order.length - 1}
                            onClick={() => moveTool(toolId, 1)}
                            className="p-1 rounded hover:bg-stone-200 dark:hover:bg-white/10 disabled:opacity-30"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={toolId === 'select'}
                            onClick={() => toggleHidden(toolId)}
                            className="p-1 rounded hover:bg-stone-200 dark:hover:bg-white/10 disabled:opacity-30"
                          >
                            {isHidden ? (
                              <EyeOff className="w-3 h-3 text-rose-500" />
                            ) : (
                              <Eye className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onUpdatePrefs(DEFAULT_TOOLBAR_PREFS)}
                className="w-full py-1.5 rounded-lg border border-stone-200 dark:border-white/15 text-[11px] font-semibold flex items-center justify-center gap-1.5 hover:bg-stone-100 dark:hover:bg-white/10"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{s.resetToolbar}</span>
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
};
