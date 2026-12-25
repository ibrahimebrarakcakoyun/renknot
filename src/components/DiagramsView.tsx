import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Maximize2,
  MessageSquareText,
  PanelRight,
  Plus,
  Redo2,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AppLanguage,
  Diagram,
  DiagramComment,
  DiagramEdge,
  DiagramNode,
  DiagramNodeShape,
  DiagramStroke,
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
import {
  buildStrokePath,
  compressDiagramImage,
  DiagramToolbarPrefs,
  DiagramToolId,
  getDiagramToolbarStrings,
  loadToolbarPrefs,
  saveToolbarPrefs,
} from '../lib/diagramToolbar';
import { DiagramToolbar } from './DiagramToolbar';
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

const BASIC_SHAPES: DiagramNodeShape[] = ['rect', 'rounded', 'ellipse', 'diamond', 'triangle'];
const GRID_STEP = 24;

function snap(val: number, enabled: boolean): number {
  return enabled ? Math.round(val / GRID_STEP) * GRID_STEP : Math.round(val);
}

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
  const tb = getDiagramToolbarStrings(language);

  const [projectFilter, setProjectFilter] = useState<string>(filterProjectId || 'all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Customizable toolbar preferences (persisted locally)
  const [toolbarPrefs, setToolbarPrefs] = useState<DiagramToolbarPrefs>(() => loadToolbarPrefs());
  const updateToolbarPrefs = (next: DiagramToolbarPrefs) => {
    setToolbarPrefs(next);
    saveToolbarPrefs(next);
  };

  // Active tool & style state
  const [activeTool, setActiveTool] = useState<DiagramToolId>('select');
  const [selectedShape, setSelectedShape] = useState<DiagramNodeShape>('rounded');
  const [strokeColor, setStrokeColor] = useState<string>(isDark ? '#FFFFFF' : '#1C1917');
  const [strokeWidth, setStrokeWidth] = useState<number>(3);
  const [activeStroke, setActiveStroke] = useState<DiagramStroke | null>(null);
  const [toolNotice, setToolNotice] = useState<string | null>(null);

  // Selection & viewport state
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [selectedCommentId, setSelectedCommentId] = useState<string | null>(null);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [inspectorPinned, setInspectorPinned] = useState(false);

  // Undo / Redo history per active diagram
  const [past, setPast] = useState<Diagram[]>([]);
  const [future, setFuture] = useState<Diagram[]>([]);
  const historyCapturedRef = useRef(false);

  const dragStateRef = useRef<{
    kind: 'node' | 'resize' | 'pan' | 'draw' | 'comment';
    id?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW?: number;
    origH?: number;
  } | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  // Auto-generate modal state
  const [showAutoModal, setShowAutoModal] = useState(false);
  const [autoSource, setAutoSource] = useState<AutoGenSource>('text');
  const [autoLayout, setAutoLayout] = useState<'flow' | 'mindmap'>('flow');
  const [autoProjectId, setAutoProjectId] = useState<string>(
    filterProjectId || projects[0]?.id || ''
  );
  const [autoNoteId, setAutoNoteId] = useState<string>(notes.find((n) => !n.trashed)?.id || '');
  const [autoText, setAutoText] = useState('');
  const [autoTitle, setAutoTitle] = useState('');
  const [autoError, setAutoError] = useState<string | null>(null);

  useEffect(() => {
    if (filterProjectId) setProjectFilter(filterProjectId);
  }, [filterProjectId]);

  useEffect(() => {
    if (activeTool === 'highlighter') {
      setStrokeWidth((w) => (w < 12 ? 16 : w));
      if (strokeColor === '#1C1917' || strokeColor === '#FFFFFF') {
        setStrokeColor('#F59E0B');
      }
    } else if (activeTool === 'draw') {
      setStrokeWidth((w) => (w > 14 ? 3 : w));
    }
  }, [activeTool, strokeColor]);

  const activeDiagram = useMemo(
    () => diagrams.find((d) => d.id === activeDiagramId) ?? null,
    [diagrams, activeDiagramId]
  );

  useEffect(() => {
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setSelectedCommentId(null);
    setConnectSourceId(null);
    setActiveTool('select');
    setActiveStroke(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPast([]);
    setFuture([]);
  }, [activeDiagramId]);

  useEffect(() => {
    if (!toolNotice) return;
    const id = window.setTimeout(() => setToolNotice(null), 3200);
    return () => window.clearTimeout(id);
  }, [toolNotice]);

  const activeNotes = useMemo(() => notes.filter((n) => !n.trashed), [notes]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const filteredDiagrams = useMemo(() => {
    const sorted = [...diagrams].sort((a, b) => b.updatedAt - a.updatedAt);
    if (projectFilter === 'all') return sorted;
    if (projectFilter === 'standalone') return sorted.filter((d) => !d.projectId);
    return sorted.filter((d) => d.projectId === projectFilter);
  }, [diagrams, projectFilter]);

  const pushHistory = useCallback((snapshot: Diagram) => {
    setPast((prev) => [...prev.slice(-29), snapshot]);
    setFuture([]);
  }, []);

  const updateActiveDiagram = useCallback(
    (updater: (d: Diagram) => Diagram, recordHistory = true) => {
      if (!activeDiagram) return;
      if (recordHistory) pushHistory(activeDiagram);
      onSaveDiagram({ ...updater(activeDiagram), updatedAt: Date.now() });
    },
    [activeDiagram, onSaveDiagram, pushHistory]
  );

  const handleUndo = useCallback(() => {
    if (!activeDiagram || past.length === 0) return;
    const prev = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((fArr) => [activeDiagram, ...fArr.slice(0, 29)]);
    onSaveDiagram({ ...prev, updatedAt: Date.now() });
  }, [activeDiagram, past, onSaveDiagram]);

  const handleRedo = useCallback(() => {
    if (!activeDiagram || future.length === 0) return;
    const next = future[0];
    setFuture((fArr) => fArr.slice(1));
    setPast((p) => [...p.slice(-29), activeDiagram]);
    onSaveDiagram({ ...next, updatedAt: Date.now() });
  }, [activeDiagram, future, onSaveDiagram]);

  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = canvasWrapRef.current?.getBoundingClientRect();
      if (!rect) return { x: 200, y: 150 };
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan.x, pan.y, zoom]
  );

  const getViewportCenterWorld = useCallback(() => {
    const rect = canvasWrapRef.current?.getBoundingClientRect();
    if (!rect) return { x: 320, y: 200 };
    return {
      x: (rect.width / 2 - pan.x) / zoom,
      y: (rect.height / 2 - pan.y) / zoom,
    };
  }, [pan.x, pan.y, zoom]);

  const handleCreateBlank = (targetProjectId?: string | null) => {
    const now = Date.now();
    const id = `diag_${now}_${Math.random().toString(36).slice(2, 6)}`;
    const firstNode: DiagramNode = {
      id: `node_${now}_1`,
      label: f.diagramNodeDefault,
      x: 360,
      y: 168,
      width: 176,
      height: 60,
      shape: 'ellipse',
      color: 'blue',
    };
    const next: Diagram = {
      id,
      title: `${f.newDiagram} ${diagrams.length + 1}`,
      projectId:
        targetProjectId ??
        (projectFilter !== 'all' && projectFilter !== 'standalone' ? projectFilter : null),
      layout: 'flow',
      nodes: [firstNode],
      edges: [],
      strokes: [],
      comments: [],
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

  const createNodeAt = useCallback(
    (shape: DiagramNodeShape, wx: number, wy: number, extra?: Partial<DiagramNode>) => {
      if (!activeDiagram) return;
      const count = activeDiagram.nodes.length;
      const now = Date.now();
      let width = 176;
      let height = 60;
      let label = `${f.diagramNodeDefault} ${count + 1}`;
      let color: NoteColorId = NOTE_COLORS[count % NOTE_COLORS.length].id;
      let fontSize = 13;
      let tableData: string[][] | undefined;
      let zIndex = 0;

      if (shape === 'sticky') {
        width = 180;
        height = 160;
        label = tb.stickyDefault;
        color = 'yellow';
        fontSize = 13;
      } else if (shape === 'text') {
        width = 200;
        height = 46;
        label = tb.textDefault;
        color = 'gray';
        fontSize = 18;
      } else if (shape === 'frame') {
        width = 380;
        height = 260;
        label = tb.frameDefault;
        color = 'blue';
        zIndex = -10;
      } else if (shape === 'diamond') {
        width = 160;
        height = 84;
      } else if (shape === 'triangle') {
        width = 148;
        height = 112;
      } else if (shape === 'sticker') {
        width = 76;
        height = 76;
        label = '⭐';
      } else if (shape === 'image') {
        width = 240;
        height = 180;
        label = '';
      } else if (shape === 'code') {
        width = 260;
        height = 120;
        label = tb.codeDefault;
        color = 'purple';
        fontSize = 12;
      } else if (shape === 'table') {
        width = 260;
        height = 132;
        label = '';
        color = 'teal';
        tableData = [
          [tb.tableHeaderA, tb.tableHeaderB],
          ['1', ''],
          ['2', ''],
        ];
      }

      const newNode: DiagramNode = {
        id: `node_${now}_${Math.random().toString(36).slice(2, 6)}`,
        label,
        x: snap(wx - width / 2, toolbarPrefs.snapToGrid),
        y: snap(wy - height / 2, toolbarPrefs.snapToGrid),
        width,
        height,
        shape,
        color,
        fontSize,
        tableData,
        zIndex,
        ...extra,
      };
      updateActiveDiagram((d) => ({ ...d, nodes: [...d.nodes, newNode] }));
      setSelectedNodeId(newNode.id);
      setSelectedEdgeId(null);
      setSelectedCommentId(null);
      if (shape !== 'sticky' && shape !== 'text' && shape !== 'frame') {
        setActiveTool('select');
      }
    },
    [activeDiagram, f.diagramNodeDefault, tb, toolbarPrefs.snapToGrid, updateActiveDiagram]
  );

  const handleAddCommentAt = useCallback(
    (wx: number, wy: number) => {
      if (!activeDiagram) return;
      const newComment: DiagramComment = {
        id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        x: Math.round(wx),
        y: Math.round(wy),
        text: '',
        color: 'yellow',
        resolved: false,
        createdAt: Date.now(),
      };
      updateActiveDiagram((d) => ({
        ...d,
        comments: [...(d.comments ?? []), newComment],
      }));
      setSelectedCommentId(newComment.id);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setActiveTool('select');
    },
    [activeDiagram, updateActiveDiagram]
  );

  const handlePickSticker = (emoji: string) => {
    const center = getViewportCenterWorld();
    createNodeAt('sticker', center.x, center.y, { label: emoji });
  };

  const handleUploadDiagramImage = async (file: File) => {
    try {
      const dataUrl = await compressDiagramImage(file, 900);
      const center = getViewportCenterWorld();
      createNodeAt('image', center.x, center.y, {
        label: file.name.slice(0, 32),
        imageDataUrl: dataUrl,
      });
    } catch {
      setToolNotice(tb.imageTooLarge);
    }
  };

  const handleDeleteSelected = useCallback(() => {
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
    } else if (selectedCommentId) {
      updateActiveDiagram((d) => ({
        ...d,
        comments: (d.comments ?? []).filter((c) => c.id !== selectedCommentId),
      }));
      setSelectedCommentId(null);
    }
  }, [activeDiagram, selectedNodeId, selectedEdgeId, selectedCommentId, updateActiveDiagram]);

  const handleDuplicateSelected = () => {
    if (!activeDiagram || !selectedNodeId) return;
    const orig = activeDiagram.nodes.find((n) => n.id === selectedNodeId);
    if (!orig) return;
    const copy: DiagramNode = {
      ...orig,
      id: `node_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x: orig.x + 28,
      y: orig.y + 28,
      tableData: orig.tableData ? orig.tableData.map((r) => [...r]) : undefined,
    };
    updateActiveDiagram((d) => ({ ...d, nodes: [...d.nodes, copy] }));
    setSelectedNodeId(copy.id);
  };

  const handleLayerShift = (delta: number) => {
    if (!activeDiagram || !selectedNodeId) return;
    updateActiveDiagram((d) => ({
      ...d,
      nodes: d.nodes.map((n) =>
        n.id === selectedNodeId ? { ...n, zIndex: (n.zIndex ?? (n.shape === 'frame' ? -10 : 0)) + delta } : n
      ),
    }));
  };

  const handleFitView = () => {
    if (!activeDiagram || !canvasWrapRef.current) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const strokes = activeDiagram.strokes ?? [];
    const comments = activeDiagram.comments ?? [];
    const xs: number[] = [];
    const ys: number[] = [];
    activeDiagram.nodes.forEach((n) => {
      xs.push(n.x, n.x + n.width);
      ys.push(n.y, n.y + n.height);
    });
    strokes.forEach((st) =>
      st.points.forEach((p) => {
        xs.push(p.x);
        ys.push(p.y);
      })
    );
    comments.forEach((c) => {
      xs.push(c.x);
      ys.push(c.y);
    });
    if (xs.length === 0) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const rect = canvasWrapRef.current.getBoundingClientRect();
    const minX = Math.min(...xs) - 56;
    const minY = Math.min(...ys) - 48;
    const maxX = Math.max(...xs) + 56;
    const maxY = Math.max(...ys) + 48;
    const contentW = Math.max(200, maxX - minX);
    const contentH = Math.max(200, maxY - minY);
    const nextZoom = Math.max(
      0.35,
      Math.min(1.25, Math.min(rect.width / contentW, rect.height / contentH))
    );
    setZoom(Number(nextZoom.toFixed(2)));
    setPan({
      x: Math.round((rect.width - contentW * nextZoom) / 2 - minX * nextZoom),
      y: Math.round((rect.height - contentH * nextZoom) / 2 - minY * nextZoom),
    });
  };

  const focusPoint = (wx: number, wy: number) => {
    const rect = canvasWrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const targetZoom = Math.max(0.85, zoom);
    setZoom(targetZoom);
    setPan({
      x: Math.round(rect.width / 2 - wx * targetZoom),
      y: Math.round(rect.height / 2 - wy * targetZoom),
    });
  };

  // Keyboard shortcuts while editing diagram
  useEffect(() => {
    if (!activeDiagram) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (inInput) return;

      const k = e.key.toLowerCase();
      if (k === 'delete' || k === 'backspace') {
        if (selectedNodeId || selectedEdgeId || selectedCommentId) {
          e.preventDefault();
          handleDeleteSelected();
        }
      } else if (k === 'v') {
        setActiveTool('select');
      } else if (k === 'h') {
        setActiveTool('hand');
      } else if (k === 's') {
        setActiveTool('sticky');
      } else if (k === 't') {
        setActiveTool('text');
      } else if (k === 'a') {
        setActiveTool('connect');
        setConnectSourceId(null);
      } else if (k === 'f') {
        setActiveTool('frame');
      } else if (k === 'p') {
        setActiveTool('draw');
      } else if (k === 'e') {
        setActiveTool('eraser');
      } else if (k === 'c') {
        setActiveTool('comment');
      } else if (k === 'escape') {
        setActiveTool('select');
        setConnectSourceId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeDiagram,
    handleUndo,
    handleRedo,
    handleDeleteSelected,
    selectedNodeId,
    selectedEdgeId,
    selectedCommentId,
  ]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeDiagram) return;
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.canvasBg) return;

    const world = clientToWorld(e.clientX, e.clientY);

    if (activeTool === 'draw' || activeTool === 'highlighter') {
      const isHi = activeTool === 'highlighter';
      const stroke: DiagramStroke = {
        id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        points: [{ x: Math.round(world.x), y: Math.round(world.y) }],
        color: strokeColor,
        width: strokeWidth,
        opacity: isHi ? 0.35 : 1,
        highlighter: isHi,
      };
      setActiveStroke(stroke);
      dragStateRef.current = {
        kind: 'draw',
        startX: e.clientX,
        startY: e.clientY,
        origX: 0,
        origY: 0,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (activeTool === 'sticky') {
      createNodeAt('sticky', world.x, world.y);
      return;
    }
    if (activeTool === 'shape') {
      createNodeAt(selectedShape, world.x, world.y);
      return;
    }
    if (activeTool === 'text') {
      createNodeAt('text', world.x, world.y);
      return;
    }
    if (activeTool === 'frame') {
      createNodeAt('frame', world.x, world.y);
      return;
    }
    if (activeTool === 'table') {
      createNodeAt('table', world.x, world.y);
      return;
    }
    if (activeTool === 'code') {
      createNodeAt('code', world.x, world.y);
      return;
    }
    if (activeTool === 'comment') {
      handleAddCommentAt(world.x, world.y);
      return;
    }

    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setSelectedCommentId(null);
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
    if (activeTool === 'draw' || activeTool === 'highlighter') return;
    e.stopPropagation();

    if (activeTool === 'eraser') {
      updateActiveDiagram((d) => ({
        ...d,
        nodes: d.nodes.filter((n) => n.id !== node.id),
        edges: d.edges.filter((ed) => ed.source !== node.id && ed.target !== node.id),
      }));
      if (selectedNodeId === node.id) setSelectedNodeId(null);
      return;
    }

    if (activeTool === 'hand') {
      dragStateRef.current = {
        kind: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origX: pan.x,
        origY: pan.y,
      };
      canvasWrapRef.current?.setPointerCapture(e.pointerId);
      return;
    }

    if (activeTool === 'connect') {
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
        setActiveTool('select');
        setSelectedNodeId(node.id);
      } else {
        setConnectSourceId(null);
      }
      return;
    }

    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);
    setSelectedCommentId(null);
    historyCapturedRef.current = false;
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

  const handleResizePointerDown = (e: React.PointerEvent, node: DiagramNode) => {
    e.stopPropagation();
    historyCapturedRef.current = false;
    dragStateRef.current = {
      kind: 'resize',
      id: node.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: node.x,
      origY: node.y,
      origW: node.width,
      origH: node.height,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleCommentPointerDown = (e: React.PointerEvent, comment: DiagramComment) => {
    e.stopPropagation();
    if (activeTool === 'eraser') {
      updateActiveDiagram((d) => ({
        ...d,
        comments: (d.comments ?? []).filter((c) => c.id !== comment.id),
      }));
      if (selectedCommentId === comment.id) setSelectedCommentId(null);
      return;
    }
    setSelectedCommentId(comment.id);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    historyCapturedRef.current = false;
    dragStateRef.current = {
      kind: 'comment',
      id: comment.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: comment.x,
      origY: comment.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    if (!drag || !activeDiagram) return;

    if (drag.kind === 'draw' && activeStroke) {
      const world = clientToWorld(e.clientX, e.clientY);
      const pts = activeStroke.points;
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(world.x - last.x, world.y - last.y) >= 3) {
        setActiveStroke({
          ...activeStroke,
          points: [...pts, { x: Math.round(world.x), y: Math.round(world.y) }],
        });
      }
      return;
    }

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (drag.kind === 'pan') {
      setPan({ x: drag.origX + dx, y: drag.origY + dy });
      return;
    }

    if (!historyCapturedRef.current && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
      pushHistory(activeDiagram);
      historyCapturedRef.current = true;
    }

    if (drag.kind === 'node' && drag.id) {
      const nextX = snap(drag.origX + dx / zoom, toolbarPrefs.snapToGrid);
      const nextY = snap(drag.origY + dy / zoom, toolbarPrefs.snapToGrid);
      updateActiveDiagram(
        (d) => ({
          ...d,
          nodes: d.nodes.map((n) => (n.id === drag.id ? { ...n, x: nextX, y: nextY } : n)),
        }),
        false
      );
    } else if (drag.kind === 'resize' && drag.id) {
      const nextW = Math.max(56, snap((drag.origW ?? 160) + dx / zoom, toolbarPrefs.snapToGrid));
      const nextH = Math.max(40, snap((drag.origH ?? 60) + dy / zoom, toolbarPrefs.snapToGrid));
      updateActiveDiagram(
        (d) => ({
          ...d,
          nodes: d.nodes.map((n) => (n.id === drag.id ? { ...n, width: nextW, height: nextH } : n)),
        }),
        false
      );
    } else if (drag.kind === 'comment' && drag.id) {
      const nextX = Math.round(drag.origX + dx / zoom);
      const nextY = Math.round(drag.origY + dy / zoom);
      updateActiveDiagram(
        (d) => ({
          ...d,
          comments: (d.comments ?? []).map((c) =>
            c.id === drag.id ? { ...c, x: nextX, y: nextY } : c
          ),
        }),
        false
      );
    }
  };

  const handlePointerUp = () => {
    if (dragStateRef.current?.kind === 'draw' && activeStroke && activeDiagram) {
      updateActiveDiagram((d) => ({
        ...d,
        strokes: [...(d.strokes ?? []), activeStroke],
      }));
      setActiveStroke(null);
    }
    dragStateRef.current = null;
    historyCapturedRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!activeDiagram) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((z) => Number(Math.max(0.3, Math.min(2.4, z + delta)).toFixed(2)));
  };

  const selectedNode = activeDiagram?.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const selectedEdge = activeDiagram?.edges.find((e) => e.id === selectedEdgeId) ?? null;
  const selectedComment =
    activeDiagram?.comments?.find((c) => c.id === selectedCommentId) ?? null;
  const nodeMap = useMemo(
    () => new Map((activeDiagram?.nodes ?? []).map((n) => [n.id, n])),
    [activeDiagram]
  );

  const sortedNodes = useMemo(() => {
    if (!activeDiagram) return [];
    return [...activeDiagram.nodes].sort((a, b) => {
      const za = a.zIndex ?? (a.shape === 'frame' ? -10 : 0);
      const zb = b.zIndex ?? (b.shape === 'frame' ? -10 : 0);
      return za - zb;
    });
  }, [activeDiagram]);

  const activeToolBanner = useMemo(() => {
    if (activeTool === 'connect') return f.connectModeHint;
    if (activeTool === 'draw') return tb.drawHint;
    if (activeTool === 'highlighter') return tb.highlighterHint;
    if (activeTool === 'eraser') return tb.eraserHint;
    if (activeTool === 'hand') return tb.handHint;
    if (activeTool === 'comment') return tb.commentHint;
    if (
      activeTool === 'sticky' ||
      activeTool === 'shape' ||
      activeTool === 'text' ||
      activeTool === 'frame' ||
      activeTool === 'table' ||
      activeTool === 'code'
    ) {
      return tb.placeHint(tb.tools[activeTool].replace(/\s*\([^)]*\)$/, ''));
    }
    return null;
  }, [activeTool, f.connectModeHint, tb]);

  const canvasBgStyle: React.CSSProperties =
    toolbarPrefs.canvasBg === 'none'
      ? {}
      : toolbarPrefs.canvasBg === 'dots'
      ? {
          backgroundImage: isDark
            ? 'radial-gradient(rgba(255,255,255,0.1) 1px, transparent 1px)'
            : 'radial-gradient(rgba(28,25,23,0.14) 1px, transparent 1px)',
          backgroundSize: `${GRID_STEP * zoom}px ${GRID_STEP * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }
      : {
          backgroundImage: isDark
            ? 'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)'
            : 'linear-gradient(to right, rgba(28,25,23,0.065) 1px, transparent 1px), linear-gradient(to bottom, rgba(28,25,23,0.065) 1px, transparent 1px)',
          backgroundSize: `${GRID_STEP * zoom}px ${GRID_STEP * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        };

  const cursorClass =
    activeTool === 'draw' || activeTool === 'highlighter' || activeTool === 'shape' || activeTool === 'sticky' || activeTool === 'text' || activeTool === 'frame' || activeTool === 'table' || activeTool === 'code' || activeTool === 'comment'
      ? 'cursor-crosshair'
      : activeTool === 'hand'
      ? 'cursor-grab active:cursor-grabbing'
      : activeTool === 'eraser'
      ? 'cursor-pointer'
      : 'cursor-default';

  const autoGenModal = showAutoModal ? (
    <div
      className="fixed inset-0 z-[75] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => setShowAutoModal(false)}
    >
      <form
        onSubmit={handleRunAutoGenerate}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-stone-200 dark:border-white/15 bg-white dark:bg-[#090909] p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-base text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-500" />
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
            <p className="text-[11px] text-stone-500 dark:text-stone-400">{f.autoGenTextHint}</p>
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
  ) : null;

  // ==================== DIAGRAM STUDIO EDITOR (FULL SCREEN) ====================
  if (activeDiagram) {
    const pendingDelete = diagrams.find((d) => d.id === confirmDeleteId);
    const strokes = activeDiagram.strokes ?? [];
    const comments = activeDiagram.comments ?? [];
    const hasSelection = Boolean(selectedNode || selectedEdge || selectedComment);
    const showInspector = hasSelection || inspectorPinned;

    return (
      <div className="fixed inset-0 z-40 flex flex-col bg-white dark:bg-[#000000] text-stone-900 dark:text-stone-100">
        {/* Compact Full-Width Top Editor Header */}
        <header className="shrink-0 border-b border-stone-200 dark:border-white/10 bg-white/95 dark:bg-[#070709]/95 backdrop-blur-sm px-3 sm:px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] flex flex-wrap items-center justify-between gap-2">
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
              onChange={(e) => updateActiveDiagram((d) => ({ ...d, title: e.target.value }), false)}
              placeholder={f.diagramTitlePlaceholder}
              className="min-w-0 flex-1 max-w-md bg-transparent font-display font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100 focus:outline-none border-b border-transparent focus:border-amber-500 px-1 py-0.5"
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
              onClick={handleUndo}
              disabled={past.length === 0}
              title={tb.undo}
              className="p-2 rounded-xl border border-stone-200 dark:border-white/15 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-35"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              title={tb.redo}
              className="p-2 rounded-xl border border-stone-200 dark:border-white/15 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-35"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onSaveDiagram(
                  applyAutoLayout(
                    activeDiagram,
                    activeDiagram.layout === 'flow' ? 'flow' : 'mindmap'
                  )
                )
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
              onClick={() => setInspectorPinned((v) => !v)}
              className={`p-2 rounded-xl border transition-colors ${
                showInspector
                  ? 'border-amber-400 bg-amber-400/15 text-amber-700 dark:text-amber-300'
                  : 'border-stone-200 dark:border-white/15 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10'
              }`}
              title={f.nodeLabel}
              aria-label={f.nodeLabel}
            >
              <PanelRight className="w-3.5 h-3.5" />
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
        </header>

        {/* Full-Viewport Canvas + Optional Right Inspector */}
        <div className="flex-1 min-h-0 flex relative overflow-hidden">
          <div
            ref={canvasWrapRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onWheel={handleWheel}
            style={canvasBgStyle}
            className={`flex-1 min-w-0 h-full relative overflow-hidden bg-white dark:bg-[#050507] touch-none select-none ${cursorClass}`}
          >
            {/* Floating Active Tool Hint Pill inside Canvas */}
            {(toolNotice || activeToolBanner) && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute top-3 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-6rem)] px-3.5 py-1.5 rounded-full bg-sky-50/95 dark:bg-sky-950/90 border border-sky-200 dark:border-sky-600/50 text-sky-900 dark:text-sky-100 text-xs font-medium shadow-md backdrop-blur-sm flex items-center gap-2.5"
              >
                <span className="truncate">{toolNotice || activeToolBanner}</span>
                {activeTool !== 'select' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTool('select');
                      setConnectSourceId(null);
                    }}
                    className="text-[11px] font-bold underline shrink-0"
                  >
                    {t.cancel}
                  </button>
                )}
              </div>
            )}
            {/* Floating Customizable Whiteboard Toolbar */}
            <DiagramToolbar
              activeTool={activeTool}
              selectedShape={selectedShape}
              strokeColor={strokeColor}
              strokeWidth={strokeWidth}
              prefs={toolbarPrefs}
              nodes={activeDiagram.nodes}
              comments={comments}
              hasStrokes={strokes.length > 0}
              language={language}
              onSelectTool={(tool) => {
                setActiveTool(tool);
                if (tool !== 'connect') setConnectSourceId(null);
              }}
              onOpenAutoModal={() => {
                setAutoError(null);
                setAutoProjectId(activeDiagram.projectId || projects[0]?.id || '');
                setAutoNoteId(activeNotes[0]?.id || '');
                setShowAutoModal(true);
              }}
              onSelectShape={setSelectedShape}
              onPickSticker={handlePickSticker}
              onUploadImage={(file) => void handleUploadDiagramImage(file)}
              onStrokeColorChange={setStrokeColor}
              onStrokeWidthChange={setStrokeWidth}
              onClearStrokes={() => updateActiveDiagram((d) => ({ ...d, strokes: [] }))}
              onUpdatePrefs={updateToolbarPrefs}
              onFocusNode={(nodeId) => {
                const n = activeDiagram.nodes.find((item) => item.id === nodeId);
                if (!n) return;
                setSelectedNodeId(n.id);
                setSelectedEdgeId(null);
                setSelectedCommentId(null);
                focusPoint(n.x + n.width / 2, n.y + n.height / 2);
              }}
              onFocusComment={(commentId) => {
                const c = comments.find((item) => item.id === commentId);
                if (!c) return;
                setSelectedCommentId(c.id);
                setSelectedNodeId(null);
                setSelectedEdgeId(null);
                focusPoint(c.x, c.y);
              }}
            />

            {/* World Transform Layer */}
            <div
              data-canvas-bg="true"
              className="absolute inset-0 origin-top-left"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              }}
            >
              {/* SVG Edges */}
              <svg className="overflow-visible pointer-events-none absolute top-0 left-0" style={{ width: 1, height: 1 }}>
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
                    <path d="M0,0 L0,6 L9,3 z" fill={isDark ? '#A8A29E' : '#57534E'} />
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
                          if (activeTool === 'eraser') {
                            updateActiveDiagram((d) => ({
                              ...d,
                              edges: d.edges.filter((ed) => ed.id !== edge.id),
                            }));
                            return;
                          }
                          setSelectedEdgeId(edge.id);
                          setSelectedNodeId(null);
                          setSelectedCommentId(null);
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

              {/* All Canvas Elements (Frames sorted to back) */}
              {sortedNodes.map((node) => {
                const theme = getNoteColorTheme(node.color);
                const isSel = node.id === selectedNodeId;
                const isSrc = node.id === connectSourceId;
                const fs = node.fontSize ?? 13;

                const resizeHandle = isSel && activeTool === 'select' && (
                  <div
                    onPointerDown={(e) => handleResizePointerDown(e, node)}
                    title={tb.resizeHandleTitle}
                    className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-sm bg-sky-500 border-2 border-white dark:border-black cursor-nwse-resize z-30 shadow-xs"
                  />
                );

                // Frame / Section
                if (node.shape === 'frame') {
                  return (
                    <div
                      key={node.id}
                      onPointerDown={(e) => handleNodePointerDown(e, node)}
                      style={{
                        left: node.x,
                        top: node.y,
                        width: node.width,
                        height: node.height,
                        borderColor: theme.swatch,
                      }}
                      className={`absolute rounded-xl border-2 border-dashed bg-stone-500/[0.03] dark:bg-white/[0.025] cursor-move ${
                        isSel ? 'ring-2 ring-sky-400' : ''
                      }`}
                    >
                      <div
                        className="px-2.5 py-1 text-[11px] font-display font-bold truncate rounded-tl-lg inline-block"
                        style={{ color: isDark ? '#F5F5F4' : '#1C1917' }}
                      >
                        {node.label}
                      </div>
                      {resizeHandle}
                    </div>
                  );
                }

                // Sticky Note
                if (node.shape === 'sticky') {
                  return (
                    <div
                      key={node.id}
                      onPointerDown={(e) => handleNodePointerDown(e, node)}
                      style={{
                        left: node.x,
                        top: node.y,
                        width: node.width,
                        height: node.height,
                        backgroundColor: isDark ? '#1e1e24' : theme.swatch,
                        borderColor: isDark ? theme.swatch : 'rgba(0,0,0,0.12)',
                      }}
                      className={`absolute rounded-sm border shadow-md p-3 cursor-move overflow-hidden ${
                        isSel ? 'ring-2 ring-sky-400 z-20' : 'z-10'
                      } ${isSrc ? 'ring-4 ring-sky-400/50' : ''}`}
                    >
                      <div
                        style={{ fontSize: fs }}
                        className={`whitespace-pre-wrap break-words leading-snug font-medium ${
                          isDark ? 'text-stone-100' : 'text-stone-900'
                        }`}
                      >
                        {node.label}
                      </div>
                      <span
                        aria-hidden="true"
                        className="absolute right-0 bottom-0 w-4 h-4 bg-black/15"
                        style={{ clipPath: 'polygon(100% 0, 0 100%, 100% 100%)' }}
                      />
                      {resizeHandle}
                    </div>
                  );
                }

                // Freeform Text
                if (node.shape === 'text') {
                  return (
                    <div
                      key={node.id}
                      onPointerDown={(e) => handleNodePointerDown(e, node)}
                      style={{
                        left: node.x,
                        top: node.y,
                        width: node.width,
                        minHeight: node.height,
                        fontSize: fs,
                        color:
                          node.color === 'gray'
                            ? isDark
                              ? '#F5F5F4'
                              : '#1C1917'
                            : theme.swatch,
                      }}
                      className={`absolute px-1.5 py-1 font-display font-bold leading-snug whitespace-pre-wrap break-words cursor-move rounded-md ${
                        isSel ? 'ring-2 ring-sky-400 bg-sky-500/5 z-20' : 'z-10'
                      }`}
                    >
                      {node.label}
                      {resizeHandle}
                    </div>
                  );
                }

                // Sticker
                if (node.shape === 'sticker') {
                  return (
                    <div
                      key={node.id}
                      onPointerDown={(e) => handleNodePointerDown(e, node)}
                      style={{
                        left: node.x,
                        top: node.y,
                        width: node.width,
                        height: node.height,
                        fontSize: Math.round(Math.min(node.width, node.height) * 0.72),
                      }}
                      className={`absolute flex items-center justify-center leading-none cursor-move rounded-xl ${
                        isSel ? 'ring-2 ring-sky-400 z-20' : 'z-10'
                      }`}
                    >
                      <span>{node.label}</span>
                      {resizeHandle}
                    </div>
                  );
                }

                // Uploaded Image
                if (node.shape === 'image' && node.imageDataUrl) {
                  return (
                    <div
                      key={node.id}
                      onPointerDown={(e) => handleNodePointerDown(e, node)}
                      style={{
                        left: node.x,
                        top: node.y,
                        width: node.width,
                        height: node.height,
                      }}
                      className={`absolute rounded-xl overflow-hidden border border-stone-200 dark:border-white/15 bg-white dark:bg-[#111114] shadow-md cursor-move ${
                        isSel ? 'ring-2 ring-sky-400 z-20' : 'z-10'
                      }`}
                    >
                      <img
                        src={node.imageDataUrl}
                        alt={node.label || 'diagram image'}
                        className="w-full h-full object-contain pointer-events-none"
                        draggable={false}
                      />
                      {resizeHandle}
                    </div>
                  );
                }

                // Code / Formula Block
                if (node.shape === 'code') {
                  return (
                    <div
                      key={node.id}
                      onPointerDown={(e) => handleNodePointerDown(e, node)}
                      style={{
                        left: node.x,
                        top: node.y,
                        width: node.width,
                        height: node.height,
                        borderColor: theme.swatch,
                      }}
                      className={`absolute rounded-xl border-2 bg-[#141418] text-stone-100 p-3 shadow-md cursor-move overflow-hidden ${
                        isSel ? 'ring-2 ring-sky-400 z-20' : 'z-10'
                      }`}
                    >
                      <pre
                        style={{ fontSize: fs }}
                        className="font-mono whitespace-pre-wrap break-words leading-relaxed m-0"
                      >
                        {node.label}
                      </pre>
                      {resizeHandle}
                    </div>
                  );
                }

                // Mini Table Card
                if (node.shape === 'table' && node.tableData) {
                  return (
                    <div
                      key={node.id}
                      onPointerDown={(e) => handleNodePointerDown(e, node)}
                      style={{
                        left: node.x,
                        top: node.y,
                        width: node.width,
                        height: node.height,
                        borderColor: theme.swatch,
                      }}
                      className={`absolute rounded-xl border-2 bg-white dark:bg-[#111114] shadow-md overflow-hidden cursor-move ${
                        isSel ? 'ring-2 ring-sky-400 z-20' : 'z-10'
                      }`}
                    >
                      <table className="w-full h-full border-collapse text-[11px] table-fixed">
                        <tbody>
                          {node.tableData.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className={
                                rIdx === 0
                                  ? 'bg-stone-100 dark:bg-white/10 font-bold'
                                  : 'bg-white dark:bg-transparent'
                              }
                            >
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className="border border-stone-200 dark:border-white/10 px-2 py-1 truncate text-stone-800 dark:text-stone-100"
                                >
                                  {cell || '\u00A0'}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {resizeHandle}
                    </div>
                  );
                }

                // Triangle Shape
                if (node.shape === 'triangle') {
                  return (
                    <div
                      key={node.id}
                      onPointerDown={(e) => handleNodePointerDown(e, node)}
                      style={{
                        left: node.x,
                        top: node.y,
                        width: node.width,
                        height: node.height,
                      }}
                      className={`absolute flex items-end justify-center pb-3 px-4 cursor-move ${
                        isSel ? 'ring-2 ring-sky-400 rounded-lg z-20' : 'z-10'
                      } ${isSrc ? 'ring-4 ring-sky-400/50 rounded-lg' : ''}`}
                    >
                      <svg
                        viewBox={`0 0 ${node.width} ${node.height}`}
                        className="absolute inset-0 w-full h-full pointer-events-none"
                      >
                        <polygon
                          points={`${node.width / 2},2 ${node.width - 2},${node.height - 2} 2,${node.height - 2}`}
                          fill={isDark ? '#141416' : '#FFFFFF'}
                          stroke={isSrc ? '#0EA5E9' : theme.swatch}
                          strokeWidth="2.5"
                        />
                      </svg>
                      <span className="relative text-xs font-semibold text-center leading-tight line-clamp-2 break-words text-stone-900 dark:text-stone-100">
                        {node.label}
                      </span>
                      {resizeHandle}
                    </div>
                  );
                }

                // Standard Shapes (rect, rounded, ellipse, diamond)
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
                      isSel ? 'ring-2 ring-sky-400 shadow-md z-20' : 'z-10'
                    } ${isSrc ? 'ring-4 ring-sky-400/50' : ''}`}
                  >
                    <span
                      style={{
                        transform: node.shape === 'diamond' ? 'skewX(12deg)' : undefined,
                        fontSize: fs,
                      }}
                      className="font-semibold leading-snug line-clamp-3 break-words"
                    >
                      {node.label}
                    </span>
                    {resizeHandle}
                  </div>
                );
              })}

              {/* Freehand Pen & Highlighter SVG Layer */}
              <svg
                className="overflow-visible pointer-events-none absolute top-0 left-0 z-20"
                style={{ width: 1, height: 1 }}
              >
                {strokes.map((st) => (
                  <g key={st.id}>
                    <path
                      d={buildStrokePath(st.points)}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={Math.max(14, st.width + 8)}
                      strokeLinecap="round"
                      className={
                        activeTool === 'eraser' ? 'pointer-events-auto cursor-pointer' : ''
                      }
                      onClick={(ev) => {
                        if (activeTool !== 'eraser') return;
                        ev.stopPropagation();
                        updateActiveDiagram((d) => ({
                          ...d,
                          strokes: (d.strokes ?? []).filter((item) => item.id !== st.id),
                        }));
                      }}
                    />
                    <path
                      d={buildStrokePath(st.points)}
                      fill="none"
                      stroke={st.color}
                      strokeWidth={st.width}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeOpacity={st.opacity ?? (st.highlighter ? 0.35 : 1)}
                    />
                  </g>
                ))}
                {activeStroke && (
                  <path
                    d={buildStrokePath(activeStroke.points)}
                    fill="none"
                    stroke={activeStroke.color}
                    strokeWidth={activeStroke.width}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={activeStroke.opacity ?? (activeStroke.highlighter ? 0.35 : 1)}
                  />
                )}
              </svg>

              {/* Comment Pins */}
              {comments.map((comment, idx) => {
                const isSel = comment.id === selectedCommentId;
                const theme = getNoteColorTheme(comment.color);
                return (
                  <button
                    key={comment.id}
                    type="button"
                    onPointerDown={(e) => handleCommentPointerDown(e, comment)}
                    style={{
                      left: comment.x - 15,
                      top: comment.y - 15,
                      backgroundColor: comment.resolved ? '#10B981' : theme.swatch,
                    }}
                    title={comment.text || tb.commentTitle}
                    className={`absolute z-30 w-8 h-8 rounded-full border-2 border-white dark:border-black shadow-lg flex items-center justify-center text-[11px] font-bold text-stone-950 cursor-pointer transition-transform hover:scale-110 ${
                      isSel ? 'ring-2 ring-sky-400 scale-110' : ''
                    }`}
                  >
                    {comment.resolved ? <Check className="w-4 h-4 text-white" /> : idx + 1}
                  </button>
                );
              })}
            </div>

            {/* Bottom-right Zoom Controls */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute bottom-3 right-3 z-30 flex items-center gap-1 p-1 rounded-xl bg-white/95 dark:bg-[#111114]/95 border border-stone-200 dark:border-white/15 shadow-sm backdrop-blur-sm"
            >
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

          {/* Collapsible Right Inspector Sidebar */}
          {showInspector && (
            <aside className="absolute sm:relative right-0 top-0 bottom-0 z-35 w-[280px] sm:w-[300px] lg:w-[320px] shrink-0 h-full border-l border-stone-200 dark:border-white/10 bg-white/98 dark:bg-[#08080a]/98 backdrop-blur-md p-4 space-y-4 overflow-y-auto shadow-2xl sm:shadow-none">
              <div className="flex items-center justify-end sm:hidden -mt-1 -mr-1">
                <button
                  type="button"
                  onClick={() => {
                    setInspectorPinned(false);
                    setSelectedNodeId(null);
                    setSelectedEdgeId(null);
                    setSelectedCommentId(null);
                  }}
                  className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10"
                  aria-label={t.close}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            {selectedComment ? (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-display font-bold flex items-center gap-1.5">
                    <MessageSquareText className="w-4 h-4 text-amber-500" />
                    <span>{tb.commentTitle}</span>
                  </span>
                  {selectedComment.resolved && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                      {tb.commentResolved}
                    </span>
                  )}
                </div>

                <textarea
                  rows={4}
                  autoFocus
                  value={selectedComment.text}
                  onChange={(e) =>
                    updateActiveDiagram(
                      (d) => ({
                        ...d,
                        comments: (d.comments ?? []).map((c) =>
                          c.id === selectedComment.id ? { ...c, text: e.target.value } : c
                        ),
                      }),
                      false
                    )
                  }
                  placeholder={tb.commentPlaceholder}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-black text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />

                <div className="flex flex-wrap gap-1.5">
                  {NOTE_COLORS.slice(0, 7).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        updateActiveDiagram((d) => ({
                          ...d,
                          comments: (d.comments ?? []).map((cm) =>
                            cm.id === selectedComment.id ? { ...cm, color: c.id } : cm
                          ),
                        }))
                      }
                      className={`w-6 h-6 rounded-full border-2 ${
                        selectedComment.color === c.id
                          ? 'scale-110 border-stone-900 dark:border-white'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c.swatch }}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    updateActiveDiagram((d) => ({
                      ...d,
                      comments: (d.comments ?? []).map((cm) =>
                        cm.id === selectedComment.id
                          ? { ...cm, resolved: !cm.resolved }
                          : cm
                      ),
                    }))
                  }
                  className="w-full py-2 rounded-xl border border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                >
                  {selectedComment.resolved ? tb.commentReopen : tb.commentResolve}
                </button>

                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="w-full py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{f.deleteSelected}</span>
                </button>
              </div>
            ) : selectedNode ? (
              <div className="space-y-3.5">
                {selectedNode.shape !== 'image' && selectedNode.shape !== 'table' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                      {f.nodeLabel}
                    </label>
                    <textarea
                      rows={selectedNode.shape === 'sticky' || selectedNode.shape === 'code' ? 4 : 2}
                      value={selectedNode.label}
                      onChange={(e) =>
                        updateActiveDiagram(
                          (d) => ({
                            ...d,
                            nodes: d.nodes.map((n) =>
                              n.id === selectedNode.id ? { ...n, label: e.target.value } : n
                            ),
                          }),
                          false
                        )
                      }
                      className={`w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-black text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 ${
                        selectedNode.shape === 'code' ? 'font-mono' : ''
                      }`}
                    />
                  </div>
                )}

                {/* Inline Mini Table Editor */}
                {selectedNode.shape === 'table' && selectedNode.tableData && (
                  <div className="space-y-2">
                    <div className="space-y-1 max-h-48 overflow-y-auto">
                      {selectedNode.tableData.map((row, rIdx) => (
                        <div key={rIdx} className="flex gap-1">
                          {row.map((cell, cIdx) => (
                            <input
                              key={cIdx}
                              type="text"
                              value={cell}
                              placeholder={tb.tableCellPlaceholder}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateActiveDiagram(
                                  (d) => ({
                                    ...d,
                                    nodes: d.nodes.map((n) => {
                                      if (n.id !== selectedNode.id || !n.tableData) return n;
                                      const nextRows = n.tableData.map((r, ri) =>
                                        ri === rIdx
                                          ? r.map((c, ci) => (ci === cIdx ? val : c))
                                          : r
                                      );
                                      return { ...n, tableData: nextRows };
                                    }),
                                  }),
                                  false
                                );
                              }}
                              className="flex-1 min-w-0 px-2 py-1 rounded border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-black text-[11px]"
                            />
                          ))}
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveDiagram((d) => ({
                            ...d,
                            nodes: d.nodes.map((n) => {
                              if (n.id !== selectedNode.id || !n.tableData) return n;
                              const cols = n.tableData[0]?.length ?? 2;
                              return {
                                ...n,
                                height: n.height + 34,
                                tableData: [...n.tableData, Array(cols).fill('')],
                              };
                            }),
                          }))
                        }
                        className="py-1.5 rounded-lg border border-stone-200 dark:border-white/15 text-[11px] font-semibold"
                      >
                        {tb.addRow}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveDiagram((d) => ({
                            ...d,
                            nodes: d.nodes.map((n) => {
                              if (n.id !== selectedNode.id || !n.tableData) return n;
                              return {
                                ...n,
                                width: n.width + 80,
                                tableData: n.tableData.map((r) => [...r, '']),
                              };
                            }),
                          }))
                        }
                        className="py-1.5 rounded-lg border border-stone-200 dark:border-white/15 text-[11px] font-semibold"
                      >
                        {tb.addCol}
                      </button>
                    </div>
                  </div>
                )}

                {BASIC_SHAPES.includes(selectedNode.shape) && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                      {f.nodeShape}
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {BASIC_SHAPES.map((shape) => (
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
                            : shape === 'diamond'
                            ? f.shapeDiamond
                            : tb.shapeTriangle}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selectedNode.shape !== 'sticker' && selectedNode.shape !== 'image' && (
                  <>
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

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-stone-600 dark:text-stone-400">
                        <span>{tb.fontSizeLabel}</span>
                        <span className="font-mono">{selectedNode.fontSize ?? 13}px</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={36}
                        value={selectedNode.fontSize ?? 13}
                        onChange={(e) =>
                          updateActiveDiagram(
                            (d) => ({
                              ...d,
                              nodes: d.nodes.map((n) =>
                                n.id === selectedNode.id
                                  ? { ...n, fontSize: Number(e.target.value) }
                                  : n
                              ),
                            }),
                            false
                          )
                        }
                        className="w-full accent-amber-500"
                      />
                    </div>
                  </>
                )}

                {/* Quick Layer & Duplicate Actions */}
                <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-stone-100 dark:border-white/10">
                  <button
                    type="button"
                    onClick={handleDuplicateSelected}
                    title={tb.duplicate}
                    className="py-1.5 rounded-lg border border-stone-200 dark:border-white/15 text-[11px] font-semibold flex items-center justify-center gap-1 hover:bg-stone-100 dark:hover:bg-white/10"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLayerShift(2)}
                    title={tb.bringForward}
                    className="py-1.5 rounded-lg border border-stone-200 dark:border-white/15 text-[11px] font-semibold flex items-center justify-center gap-1 hover:bg-stone-100 dark:hover:bg-white/10"
                  >
                    <Layers className="w-3 h-3" />+
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLayerShift(-2)}
                    title={tb.sendBackward}
                    className="py-1.5 rounded-lg border border-stone-200 dark:border-white/15 text-[11px] font-semibold flex items-center justify-center gap-1 hover:bg-stone-100 dark:hover:bg-white/10"
                  >
                    <Layers className="w-3 h-3" />-
                  </button>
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
                    updateActiveDiagram(
                      (d) => ({
                        ...d,
                        edges: d.edges.map((ed) =>
                          ed.id === selectedEdge.id ? { ...ed, label: e.target.value } : ed
                        ),
                      }),
                      false
                    )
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
            </aside>
          )}
        </div>

        {autoGenModal}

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

  // ==================== DIAGRAMS LIST VIEW ====================
  const pendingDelete = diagrams.find((d) => d.id === confirmDeleteId);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-amber-500" />
            <span>{f.diagramsTitle}</span>
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">{f.diagramsSubtitle}</p>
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

      {autoGenModal}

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
