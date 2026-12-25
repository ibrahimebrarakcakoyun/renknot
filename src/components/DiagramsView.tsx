import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  GitBranch,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  Maximize2,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AppLanguage,
  Diagram,
  DiagramEdge,
  DiagramNode,
  DiagramNodeShape,
  Note,
  NoteColorId,
  Project,
} from '../types/note';
import { getNoteColorTheme, NOTE_COLORS } from '../lib/colors';
import { getFeatureStrings } from '../lib/featureStrings';
import { getTranslations } from '../lib/i18n';
import { getAutoTitleForNote } from '../lib/noteTitle';
import {
  applyAutoLayout,
  downloadDiagramAsPng,
  downloadDiagramAsSvg,
  generateDiagramFromNote,
  generateDiagramFromProject,
  generateDiagramFromText,
} from '../lib/diagramAuto';
import { ConfirmDialog } from './ConfirmDialog';

interface DiagramsViewProps {
  diagrams: Diagram[];
  projects: Project[];
  notes: Note[];
  isDark: boolean;
  language?: AppLanguage;
  activeDiagramId: string | null;
  filterProjectId?: string | null;
  onSelectDiagram: (id: string | null) => void;
  onSaveDiagram: (diagram: Diagram) => void;
  onDeleteDiagram: (id: string) => void;
  onOpenLinkedNote: (noteId: string) => void;
}

type AutoGenSource = 'project' | 'note' | 'text';

const SHAPES: DiagramNodeShape[] = ['rect', 'rounded', 'ellipse', 'diamond'];

export const DiagramsView: React.FC<DiagramsViewProps> = ({
  diagrams,
  projects,
  notes,
  isDark,
  language,
  activeDiagramId,
  filterProjectId,
  onSelectDiagram,
  onSaveDiagram,
  onDeleteDiagram,
  onOpenLinkedNote,
}) => {
  const f = getFeatureStrings(language);
  const t = getTranslations(language);

  const [projectFilter, setProjectFilter] = useState<string>(filterProjectId || 'all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Canvas editing state
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragStateRef = useRef<{
    kind: 'node' | 'pan';
    id?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  // Auto-generate modal state
  const [showAutoModal, setShowAutoModal] = useState(false);
  const [autoSource, setAutoSource] = useState<AutoGenSource>('text');
  const [autoLayout, setAutoLayout] = useState<'flow' | 'mindmap'>('flow');
  const [autoProjectId, setAutoProjectId] = useState<string>(filterProjectId || projects[0]?.id || '');
  const [autoNoteId, setAutoNoteId] = useState<string>(notes.find((n) => !n.trashed)?.id || '');
  const [autoText, setAutoText] = useState('');
  const [autoTitle, setAutoTitle] = useState('');
  const [autoError, setAutoError] = useState<string | null>(null);

  useEffect(() => {
    if (filterProjectId) setProjectFilter(filterProjectId);
  }, [filterProjectId]);

  const activeDiagram = useMemo(
    () => diagrams.find((d) => d.id === activeDiagramId) ?? null,
    [diagrams, activeDiagramId]
  );

  useEffect(() => {
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setConnectMode(false);
    setConnectSourceId(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [activeDiagramId]);

  const activeNotes = useMemo(() => notes.filter((n) => !n.trashed), [notes]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const filteredDiagrams = useMemo(() => {
    const sorted = [...diagrams].sort((a, b) => b.updatedAt - a.updatedAt);
    if (projectFilter === 'all') return sorted;
    if (projectFilter === 'standalone') return sorted.filter((d) => !d.projectId);
    return sorted.filter((d) => d.projectId === projectFilter);
  }, [diagrams, projectFilter]);

  const handleCreateBlank = (targetProjectId?: string | null) => {
    const now = Date.now();
    const id = `diag_${now}_${Math.random().toString(36).slice(2, 6)}`;
    const firstNode: DiagramNode = {
      id: `node_${now}_1`,
      label: f.diagramNodeDefault,
      x: 340,
      y: 120,
      width: 170,
      height: 58,
      shape: 'ellipse',
      color: 'blue',
    };
    const next: Diagram = {
      id,
      title: `${f.newDiagram} ${diagrams.length + 1}`,
      projectId: targetProjectId ?? (projectFilter !== 'all' && projectFilter !== 'standalone' ? projectFilter : null),
      layout: 'flow',
      nodes: [firstNode],
      edges: [],
      createdAt: now,
      updatedAt: now,
    };
    onSaveDiagram(next);
    onSelectDiagram(next.id);
  };

  const handleRunAutoGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setAutoError(null);
    let generated: Diagram | null = null;
    if (autoSource === 'project') {
      const proj = projects.find((p) => p.id === autoProjectId);
      if (!proj) {
        setAutoError(f.autoGenEmptyError);
        return;
      }
      const pNotes = activeNotes.filter((n) => n.projectId === proj.id);
      generated = generateDiagramFromProject(proj, pNotes, autoLayout, autoTitle);
    } else if (autoSource === 'note') {
      const note = activeNotes.find((n) => n.id === autoNoteId);
      if (!note) {
        setAutoError(f.autoGenEmptyError);
        return;
      }
      generated = generateDiagramFromNote(note, autoLayout, autoTitle);
    } else {
      if (!autoText.trim()) {
        setAutoError(f.autoGenEmptyError);
        return;
      }
      generated = generateDiagramFromText(
        autoTitle,
        autoText,
        autoLayout,
        projectFilter !== 'all' && projectFilter !== 'standalone' ? projectFilter : null
      );
    }

    if (generated) {
      onSaveDiagram(generated);
      onSelectDiagram(generated.id);
      setShowAutoModal(false);
      setAutoTitle('');
      setAutoText('');
    }
  };

  const updateActiveDiagram = (updater: (d: Diagram) => Diagram) => {
    if (!activeDiagram) return;
    onSaveDiagram({ ...updater(activeDiagram), updatedAt: Date.now() });
  };

  const handleAddNode = () => {
    if (!activeDiagram) return;
    const count = activeDiagram.nodes.length;
    const newNode: DiagramNode = {
      id: `node_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: `${f.diagramNodeDefault} ${count + 1}`,
      x: 240 + (count % 4) * 40 - pan.x / zoom,
      y: 120 + (count % 4) * 35 - pan.y / zoom,
      width: 170,
      height: 58,
      shape: 'rounded',
      color: NOTE_COLORS[count % NOTE_COLORS.length].id,
    };
    updateActiveDiagram((d) => ({ ...d, nodes: [...d.nodes, newNode] }));
    setSelectedNodeId(newNode.id);
    setSelectedEdgeId(null);
  };

  const handleDeleteSelected = () => {
    if (!activeDiagram) return;
    if (selectedNodeId) {
      updateActiveDiagram((d) => ({
        ...d,
        nodes: d.nodes.filter((n) => n.id !== selectedNodeId),
        edges: d.edges.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId),
      }));
      setSelectedNodeId(null);
    } else if (selectedEdgeId) {
      updateActiveDiagram((d) => ({
        ...d,
        edges: d.edges.filter((e) => e.id !== selectedEdgeId),
      }));
      setSelectedEdgeId(null);
    }
  };

  const handleFitView = () => {
    if (!activeDiagram || activeDiagram.nodes.length === 0 || !canvasWrapRef.current) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const rect = canvasWrapRef.current.getBoundingClientRect();
    const minX = Math.min(...activeDiagram.nodes.map((n) => n.x)) - 40;
    const minY = Math.min(...activeDiagram.nodes.map((n) => n.y)) - 40;
    const maxX = Math.max(...activeDiagram.nodes.map((n) => n.x + n.width)) + 40;
    const maxY = Math.max(...activeDiagram.nodes.map((n) => n.y + n.height)) + 40;
    const contentW = Math.max(200, maxX - minX);
    const contentH = Math.max(200, maxY - minY);
    const nextZoom = Math.max(0.35, Math.min(1.25, Math.min(rect.width / contentW, rect.height / contentH)));
    setZoom(Number(nextZoom.toFixed(2)));
    setPan({
      x: Math.round((rect.width - contentW * nextZoom) / 2 - minX * nextZoom),
      y: Math.round((rect.height - contentH * nextZoom) / 2 - minY * nextZoom),
    });
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.canvasBg) return;
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    dragStateRef.current = {
      kind: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleNodePointerDown = (e: React.PointerEvent, node: DiagramNode) => {
    e.stopPropagation();
    if (connectMode) {
      if (!connectSourceId) {
        setConnectSourceId(node.id);
        setSelectedNodeId(node.id);
      } else if (connectSourceId !== node.id) {
        const exists = activeDiagram?.edges.some(
          (ed) => ed.source === connectSourceId && ed.target === node.id
        );
        if (!exists) {
          const newEdge: DiagramEdge = {
            id: `edge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            source: connectSourceId,
            target: node.id,
          };
          updateActiveDiagram((d) => ({ ...d, edges: [...d.edges, newEdge] }));
        }
        setConnectSourceId(null);
        setConnectMode(false);
        setSelectedNodeId(node.id);
      } else {
        setConnectSourceId(null);
      }
      return;
    }

    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);
    dragStateRef.current = {
      kind: 'node',
      id: node.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: node.x,
      origY: node.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    if (!drag || !activeDiagram) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (drag.kind === 'pan') {
      setPan({ x: drag.origX + dx, y: drag.origY + dy });
    } else if (drag.kind === 'node' && drag.id) {
      const nextX = Math.round(drag.origX + dx / zoom);
      const nextY = Math.round(drag.origY + dy / zoom);
      updateActiveDiagram((d) => ({
        ...d,
        nodes: d.nodes.map((n) => (n.id === drag.id ? { ...n, x: nextX, y: nextY } : n)),
      }));
    }
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!activeDiagram) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((z) => Number(Math.max(0.3, Math.min(2.4, z + delta)).toFixed(2)));
  };

  const selectedNode = activeDiagram?.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const selectedEdge = activeDiagram?.edges.find((e) => e.id === selectedEdgeId) ?? null;
  const nodeMap = useMemo(
    () => new Map((activeDiagram?.nodes ?? []).map((n) => [n.id, n])),
    [activeDiagram]
  );

  // Diagram Studio Editor View
  if (activeDiagram) {
    const pendingDelete = diagrams.find((d) => d.id === confirmDeleteId);
    return (
      <div className="space-y-3">
        {/* Top Editor Toolbar */}
        <div className="rounded-2xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#090909] p-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onSelectDiagram(null)}
              className="p-2 rounded-xl border border-stone-200 dark:border-white/15 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-200 shrink-0"
              title={f.backToDiagrams}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <input
              type="text"
              value={activeDiagram.title}
              onChange={(e) =>
                updateActiveDiagram((d) => ({ ...d, title: e.target.value }))
              }
              placeholder={f.diagramTitlePlaceholder}
              className="min-w-0 flex-1 bg-transparent font-display font-bold text-base text-stone-900 dark:text-stone-100 focus:outline-none border-b border-transparent focus:border-amber-500 px-1 py-0.5"
            />
            <select
              value={activeDiagram.projectId || ''}
              onChange={(e) =>
                updateActiveDiagram((d) => ({
                  ...d,
                  projectId: e.target.value || null,
                }))
              }
              className="hidden sm:block px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-black text-xs text-stone-800 dark:text-stone-200"
            >
              <option value="">{f.noProjectOption}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleAddNode}
              className="px-3 py-1.5 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{f.addNode}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setConnectMode((v) => !v);
                setConnectSourceId(null);
              }}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                connectMode
                  ? 'bg-sky-500 text-white border-sky-500'
                  : 'border-stone-200 dark:border-white/15 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>{connectMode ? f.cancelConnect : f.connectNodes}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onSaveDiagram(applyAutoLayout(activeDiagram, activeDiagram.layout === 'flow' ? 'flow' : 'mindmap'))
              }
              title={f.autoLayout}
              className="px-2.5 py-1.5 rounded-xl border border-stone-200 dark:border-white/15 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center gap-1.5"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{f.autoLayout}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onSaveDiagram(
                  applyAutoLayout(
                    activeDiagram,
                    activeDiagram.layout === 'flow' ? 'mindmap' : 'flow'
                  )
                )
              }
              className="px-2.5 py-1.5 rounded-xl border border-stone-200 dark:border-white/15 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10"
            >
              {activeDiagram.layout === 'flow' ? f.layoutMindmap : f.layoutFlow}
            </button>
            <button
              type="button"
              onClick={() => downloadDiagramAsSvg(activeDiagram, isDark)}
              className="px-2.5 py-1.5 rounded-xl border border-stone-200 dark:border-white/15 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center gap-1"
              title={f.exportSvg}
            >
              <Download className="w-3.5 h-3.5" />
              <span>SVG</span>
            </button>
            <button
              type="button"
              onClick={() => void downloadDiagramAsPng(activeDiagram, isDark)}
              className="px-2.5 py-1.5 rounded-xl border border-stone-200 dark:border-white/15 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center gap-1"
              title={f.exportPng}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>PNG</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(activeDiagram.id)}
              className="p-2 rounded-xl border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              title={t.deleteLabel}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {connectMode && (
          <div className="px-3.5 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-700/50 text-sky-800 dark:text-sky-200 text-xs font-medium">
            {f.connectModeHint}
          </div>
        )}

        {/* Canvas + Inspector Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
          <div
            ref={canvasWrapRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onWheel={handleWheel}
            className="lg:col-span-9 relative h-[520px] sm:h-[600px] rounded-2xl border border-stone-200 dark:border-white/10 overflow-hidden bg-stone-50 dark:bg-[#050507] touch-none select-none cursor-grab active:cursor-grabbing"
            style={{
              backgroundImage: isDark
                ? 'radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px)'
                : 'radial-gradient(rgba(28,25,23,0.12) 1px, transparent 1px)',
              backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
              backgroundPosition: `${pan.x}px ${pan.y}px`,
            }}
          >
            {/* World transform layer */}
            <div
              data-canvas-bg="true"
              className="absolute inset-0 origin-top-left"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              }}
            >
              {/* SVG Edges */}
              <svg
                className="overflow-visible pointer-events-none"
                style={{ width: 1, height: 1 }}
              >
                <defs>
                  <marker
                    id="diag-arrow"
                    markerWidth="10"
                    markerHeight="10"
                    refX="9"
                    refY="3"
                    orient="auto"
                    markerUnits="strokeWidth"
                  >
                    <path
                      d="M0,0 L0,6 L9,3 z"
                      fill={isDark ? '#A8A29E' : '#57534E'}
                    />
                  </marker>
                </defs>
                {activeDiagram.edges.map((edge) => {
                  const s = nodeMap.get(edge.source);
                  const tgt = nodeMap.get(edge.target);
                  if (!s || !tgt) return null;
                  const x1 = s.x + s.width / 2;
                  const y1 = s.y + s.height / 2;
                  const x2 = tgt.x + tgt.width / 2;
                  const y2 = tgt.y + tgt.height / 2;
                  const mx = (x1 + x2) / 2;
                  const my = (y1 + y2) / 2;
                  const isSel = edge.id === selectedEdgeId;
                  return (
                    <g key={edge.id}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="transparent"
                        strokeWidth={16}
                        className="pointer-events-auto cursor-pointer"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setSelectedEdgeId(edge.id);
                          setSelectedNodeId(null);
                        }}
                      />
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={isSel ? '#0EA5E9' : isDark ? '#A8A29E' : '#57534E'}
                        strokeWidth={isSel ? 3 : 2}
                        markerEnd="url(#diag-arrow)"
                      />
                      {edge.label && (
                        <text
                          x={mx}
                          y={my - 8}
                          textAnchor="middle"
                          fontSize={12}
                          fontWeight={600}
                          fill={isDark ? '#E7E5E4' : '#292524'}
                        >
                          {edge.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Nodes */}
              {activeDiagram.nodes.map((node) => {
                const theme = getNoteColorTheme(node.color);
                const isSel = node.id === selectedNodeId;
                const isSrc = node.id === connectSourceId;
                const radiusClass =
                  node.shape === 'ellipse'
                    ? 'rounded-full'
                    : node.shape === 'rounded'
                    ? 'rounded-2xl'
                    : node.shape === 'diamond'
                    ? 'rounded-xl'
                    : 'rounded-md';

                return (
                  <div
                    key={node.id}
                    onPointerDown={(e) => handleNodePointerDown(e, node)}
                    style={{
                      left: node.x,
                      top: node.y,
                      width: node.width,
                      height: node.height,
                      borderColor: isSrc ? '#0EA5E9' : theme.swatch,
                      transform: node.shape === 'diamond' ? 'skewX(-12deg)' : undefined,
                    }}
                    className={`absolute flex items-center justify-center px-3 text-center border-2 bg-white dark:bg-[#111114] text-stone-900 dark:text-stone-100 shadow-sm cursor-move transition-shadow ${radiusClass} ${
                      isSel ? 'ring-2 ring-sky-400 shadow-md z-10' : ''
                    } ${isSrc ? 'ring-4 ring-sky-400/50' : ''}`}
                  >
                    <span
                      style={{
                        transform: node.shape === 'diamond' ? 'skewX(12deg)' : undefined,
                      }}
                      className="text-xs font-semibold leading-snug line-clamp-2 break-words"
                    >
                      {node.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Bottom-right Zoom Controls */}
            <div className="absolute bottom-3 right-3 flex items-center gap-1 p-1 rounded-xl bg-white/90 dark:bg-black/85 border border-stone-200 dark:border-white/15 shadow-sm backdrop-blur-sm">
              <button
                type="button"
                onClick={() => setZoom((z) => Number(Math.max(0.3, z - 0.15).toFixed(2)))}
                className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-200"
                title={f.zoomOut}
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="px-1.5 text-[11px] font-mono tabular-nums text-stone-700 dark:text-stone-300">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Number(Math.min(2.4, z + 0.15).toFixed(2)))}
                className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-200"
                title={f.zoomIn}
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleFitView}
                className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-200"
                title={f.fitView}
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Inspector Sidebar */}
          <div className="lg:col-span-3 rounded-2xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#090909] p-4 space-y-4">
            {selectedNode ? (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                    {f.nodeLabel}
                  </label>
                  <textarea
                    rows={2}
                    value={selectedNode.label}
                    onChange={(e) =>
                      updateActiveDiagram((d) => ({
                        ...d,
                        nodes: d.nodes.map((n) =>
                          n.id === selectedNode.id ? { ...n, label: e.target.value } : n
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-black text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                    {f.nodeShape}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SHAPES.map((shape) => (
                      <button
                        key={shape}
                        type="button"
                        onClick={() =>
                          updateActiveDiagram((d) => ({
                            ...d,
                            nodes: d.nodes.map((n) =>
                              n.id === selectedNode.id ? { ...n, shape } : n
                            ),
                          }))
                        }
                        className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold ${
                          selectedNode.shape === shape
                            ? 'border-stone-900 dark:border-amber-400 bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950'
                            : 'border-stone-200 dark:border-white/15 text-stone-700 dark:text-stone-300'
                        }`}
                      >
                        {shape === 'rect'
                          ? f.shapeRect
                          : shape === 'rounded'
                          ? f.shapeRounded
                          : shape === 'ellipse'
                          ? f.shapeEllipse
                          : f.shapeDiamond}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                    {f.nodeColor}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {NOTE_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          updateActiveDiagram((d) => ({
                            ...d,
                            nodes: d.nodes.map((n) =>
                              n.id === selectedNode.id ? { ...n, color: c.id } : n
                            ),
                          }))
                        }
                        className={`w-6 h-6 rounded-full border-2 transition-transform ${
                          selectedNode.color === c.id
                            ? 'scale-110 border-stone-900 dark:border-white'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: c.swatch }}
                      />
                    ))}
                  </div>
                </div>

                {selectedNode.noteId && notes.some((n) => n.id === selectedNode.noteId) && (
                  <button
                    type="button"
                    onClick={() => onOpenLinkedNote(selectedNode.noteId!)}
                    className="w-full py-2 rounded-xl bg-amber-400 text-stone-950 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{f.openLinkedNote}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="w-full py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{f.deleteSelected}</span>
                </button>
              </div>
            ) : selectedEdge ? (
              <div className="space-y-3">
                <p className="text-xs font-bold text-stone-800 dark:text-stone-200">
                  {f.selectedEdge}
                </p>
                <input
                  type="text"
                  value={selectedEdge.label || ''}
                  onChange={(e) =>
                    updateActiveDiagram((d) => ({
                      ...d,
                      edges: d.edges.map((ed) =>
                        ed.id === selectedEdge.id ? { ...ed, label: e.target.value } : ed
                      ),
                    }))
                  }
                  placeholder={f.edgeLabelPlaceholder}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-black text-xs text-stone-900 dark:text-stone-100"
                />
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="w-full py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{f.deleteEdge}</span>
                </button>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-2 text-stone-500 dark:text-stone-400">
                <GitBranch className="w-8 h-8 opacity-40" />
                <p className="text-xs leading-relaxed">{f.selectElementHint}</p>
              </div>
            )}
          </div>
        </div>

        <ConfirmDialog
          open={Boolean(pendingDelete)}
          language={language}
          title={t.deleteLabel}
          description={f.deleteDiagramConfirm(pendingDelete?.title || '')}
          confirmLabel={t.deleteLabel}
          variant="danger"
          onConfirm={() => {
            if (confirmDeleteId) {
              onDeleteDiagram(confirmDeleteId);
              if (activeDiagramId === confirmDeleteId) onSelectDiagram(null);
            }
            setConfirmDeleteId(null);
          }}
          onCancel={() => setConfirmDeleteId(null)}
        />
      </div>
    );
  }

  // Diagrams List View
  const pendingDelete = diagrams.find((d) => d.id === confirmDeleteId);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-amber-500" />
            <span>{f.diagramsTitle}</span>
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            {f.diagramsSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-tour="diagrams-auto"
            onClick={() => {
              setAutoError(null);
              setAutoProjectId(projects[0]?.id || '');
              setAutoNoteId(activeNotes[0]?.id || '');
              setShowAutoModal(true);
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center gap-1.5 hover:opacity-90"
          >
            <Sparkles className="w-4 h-4" />
            <span>{f.autoGenerateDiagram}</span>
          </button>
          <button
            type="button"
            data-tour="diagrams-add"
            onClick={() => handleCreateBlank()}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-bold flex items-center gap-1.5 hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            <span>{f.newDiagram}</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setProjectFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
            projectFilter === 'all'
              ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-transparent'
              : 'bg-white dark:bg-[#090909] border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300'
          }`}
        >
          {f.allProjectsOption}
        </button>
        <button
          type="button"
          onClick={() => setProjectFilter('standalone')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
            projectFilter === 'standalone'
              ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-transparent'
              : 'bg-white dark:bg-[#090909] border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300'
          }`}
        >
          {f.standaloneDiagrams}
        </button>
        {projects.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setProjectFilter(p.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
              projectFilter === p.id
                ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-transparent'
                : 'bg-white dark:bg-[#090909] border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300'
            }`}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: getNoteColorTheme(p.color).swatch }}
            />
            <span>{p.name}</span>
          </button>
        ))}
      </div>

      {filteredDiagrams.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 dark:border-white/15 py-16 px-6 text-center bg-white/60 dark:bg-[#090909]/60 space-y-3">
          <LayoutGrid className="w-10 h-10 mx-auto text-stone-400" />
          <h3 className="font-display font-bold text-base text-stone-800 dark:text-stone-200">
            {f.noDiagramsTitle}
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto">
            {f.noDiagramsDesc}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDiagrams.map((diag) => {
            const proj = diag.projectId ? projectMap.get(diag.projectId) : null;
            return (
              <div
                key={diag.id}
                onClick={() => onSelectDiagram(diag.id)}
                className="group rounded-2xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#090909] p-4 cursor-pointer hover:border-amber-400 transition-all space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                      {diag.title}
                    </h3>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                      {diag.layout === 'mindmap' ? f.layoutMindmap : f.layoutFlow} ·{' '}
                      {f.diagramCountNodes(diag.nodes.length)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDeleteId(diag.id);
                    }}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                    title={t.deleteLabel}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {proj && (
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-stone-100 dark:bg-white/10 text-[11px] font-semibold text-stone-700 dark:text-stone-300">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: getNoteColorTheme(proj.color).swatch }}
                    />
                    <span className="truncate">{proj.name}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Auto-Generate Modal */}
      {showAutoModal && (
        <div
          className="fixed inset-0 z-[65] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowAutoModal(false)}
        >
          <form
            onSubmit={handleRunAutoGenerate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-stone-200 dark:border-white/15 bg-white dark:bg-[#090909] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>{f.autoGenTitle}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAutoModal(false)}
                className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-black border border-stone-200 dark:border-white/10">
              {(['text', 'note', 'project'] as AutoGenSource[]).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setAutoSource(src)}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors ${
                    autoSource === src
                      ? 'bg-white dark:bg-amber-400 text-stone-950 shadow-sm'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {src === 'text'
                    ? f.autoGenSourceText
                    : src === 'note'
                    ? f.autoGenSourceNote
                    : f.autoGenSourceProject}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={autoTitle}
              onChange={(e) => setAutoTitle(e.target.value)}
              placeholder={f.autoGenDiagramNamePlaceholder}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-black text-xs text-stone-900 dark:text-stone-100"
            />

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                {f.autoGenLayoutLabel}:
              </span>
              {(['flow', 'mindmap'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setAutoLayout(m)}
                  className={`px-3 py-1 rounded-lg border text-xs font-semibold ${
                    autoLayout === m
                      ? 'bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 border-transparent'
                      : 'border-stone-200 dark:border-white/15 text-stone-700 dark:text-stone-300'
                  }`}
                >
                  {m === 'flow' ? f.layoutFlow : f.layoutMindmap}
                </button>
              ))}
            </div>

            {autoSource === 'text' && (
              <div className="space-y-1.5">
                <textarea
                  rows={6}
                  value={autoText}
                  onChange={(e) => setAutoText(e.target.value)}
                  placeholder={f.autoGenTextPlaceholder}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-black text-xs text-stone-900 dark:text-stone-100"
                />
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  {f.autoGenTextHint}
                </p>
              </div>
            )}

            {autoSource === 'note' && (
              <select
                value={autoNoteId}
                onChange={(e) => setAutoNoteId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-black text-xs text-stone-900 dark:text-stone-100"
              >
                <option value="">{f.autoGenSelectNote}</option>
                {activeNotes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title.trim() || getAutoTitleForNote(n) || t.untitledNote}
                  </option>
                ))}
              </select>
            )}

            {autoSource === 'project' && (
              <select
                value={autoProjectId}
                onChange={(e) => setAutoProjectId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-black text-xs text-stone-900 dark:text-stone-100"
              >
                <option value="">{f.autoGenSelectProject}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}

            {autoError && <p className="text-xs text-rose-600 dark:text-rose-400">{autoError}</p>}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAutoModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-bold"
              >
                {f.autoGenSubmit}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        language={language}
        title={t.deleteLabel}
        description={f.deleteDiagramConfirm(pendingDelete?.title || '')}
        confirmLabel={t.deleteLabel}
        variant="danger"
        onConfirm={() => {
          if (confirmDeleteId) onDeleteDiagram(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
};
