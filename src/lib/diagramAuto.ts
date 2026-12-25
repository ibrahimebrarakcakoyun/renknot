import {
  Diagram,
  DiagramEdge,
  DiagramNode,
  DiagramNodeShape,
  Note,
  NoteColorId,
  Project,
} from '../types/note';
import { getNoteColorTheme } from './colors';
import { getAutoTitleForNote } from './noteTitle';
import { buildStrokePath } from './diagramToolbar';

const COLOR_ROTATION: NoteColorId[] = [
  'blue',
  'teal',
  'green',
  'yellow',
  'orange',
  'purple',
  'pink',
  'red',
];

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function estimateNodeWidth(label: string, shape: DiagramNodeShape): number {
  const len = Math.max(8, Math.min(36, label.trim().length));
  const base = Math.round(len * 7.8 + 44);
  if (shape === 'diamond') return Math.max(150, Math.min(240, base + 24));
  return Math.max(140, Math.min(260, base));
}

function guessShape(label: string, index: number, total: number): DiagramNodeShape {
  const lower = label.toLowerCase().trim();
  if (
    lower.endsWith('?') ||
    /\b(if|else|eğer|karar|onay|check|decision|kontrol)\b/i.test(lower)
  ) {
    return 'diamond';
  }
  if (index === 0 || (index === total - 1 && total >= 3)) {
    return 'ellipse';
  }
  return 'rounded';
}

export function layoutDiagramNodes(
  nodes: DiagramNode[],
  edges: DiagramEdge[],
  mode: 'flow' | 'mindmap'
): DiagramNode[] {
  if (nodes.length === 0) return [];

  if (mode === 'mindmap') {
    const center = nodes[0];
    const centerX = 480;
    const centerY = 300;
    const positioned = new Map<string, { x: number; y: number }>();
    positioned.set(center.id, { x: centerX, y: centerY });

    // BFS levels from root
    const childrenMap = new Map<string, string[]>();
    const visited = new Set<string>([center.id]);
    for (const e of edges) {
      if (!childrenMap.has(e.source)) childrenMap.set(e.source, []);
      childrenMap.get(e.source)!.push(e.target);
    }

    const firstLevel = (childrenMap.get(center.id) ?? []).filter((id) => {
      if (visited.has(id)) return false;
      visited.add(id);
      return true;
    });

    // Attach any unlinked nodes to first level visually
    for (const n of nodes) {
      if (!visited.has(n.id) && !edges.some((e) => e.target === n.id)) {
        firstLevel.push(n.id);
        visited.add(n.id);
      }
    }

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const leftBranch: string[] = [];
    const rightBranch: string[] = [];
    firstLevel.forEach((id, i) => {
      if (i % 2 === 0) rightBranch.push(id);
      else leftBranch.push(id);
    });

    const placeSide = (ids: string[], dir: 1 | -1) => {
      const gapY = 115;
      const totalH = (ids.length - 1) * gapY;
      ids.forEach((id, idx) => {
        const y = centerY - totalH / 2 + idx * gapY;
        const x = centerX + dir * 280;
        positioned.set(id, { x, y });

        // Place second-level leaves around branch
        const leaves = (childrenMap.get(id) ?? []).filter((cid) => !visited.has(cid));
        leaves.forEach((cid) => visited.add(cid));
        const leafGapY = 74;
        const leafTotalH = (leaves.length - 1) * leafGapY;
        leaves.forEach((cid, lIdx) => {
          positioned.set(cid, {
            x: x + dir * 245,
            y: y - leafTotalH / 2 + lIdx * leafGapY,
          });
        });
      });
    };

    placeSide(rightBranch, 1);
    placeSide(leftBranch, -1);

    // Remaining nodes in a tidy bottom row
    let orphanIdx = 0;
    for (const n of nodes) {
      if (!positioned.has(n.id)) {
        positioned.set(n.id, {
          x: 200 + (orphanIdx % 4) * 230,
          y: centerY + 300 + Math.floor(orphanIdx / 4) * 90,
        });
        orphanIdx++;
      }
    }

    return nodes.map((n) => {
      const pos = positioned.get(n.id) ?? { x: n.x, y: n.y };
      const info = nodeMap.get(n.id)!;
      return {
        ...n,
        x: Math.round(pos.x - info.width / 2),
        y: Math.round(pos.y - info.height / 2),
      };
    });
  }

  // Flowchart top-to-bottom layered layout
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const n of nodes) {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }
  for (const e of edges) {
    if (inDegree.has(e.target) && adj.has(e.source)) {
      adj.get(e.source)!.push(e.target);
      inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
    }
  }

  const levelMap = new Map<string, number>();
  const queue: string[] = [];
  for (const n of nodes) {
    if ((inDegree.get(n.id) ?? 0) === 0) {
      queue.push(n.id);
      levelMap.set(n.id, 0);
    }
  }
  if (queue.length === 0 && nodes.length > 0) {
    queue.push(nodes[0].id);
    levelMap.set(nodes[0].id, 0);
  }

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const currLvl = levelMap.get(curr) ?? 0;
    for (const next of adj.get(curr) ?? []) {
      const prevLvl = levelMap.get(next);
      if (prevLvl === undefined || (prevLvl < currLvl + 1 && currLvl + 1 <= nodes.length)) {
        levelMap.set(next, currLvl + 1);
        queue.push(next);
      }
    }
  }

  const levels = new Map<number, DiagramNode[]>();
  for (const n of nodes) {
    const lvl = levelMap.get(n.id) ?? 0;
    if (!levels.has(lvl)) levels.set(lvl, []);
    levels.get(lvl)!.push(n);
  }

  const maxRowWidth = Math.max(
    ...Array.from(levels.values()).map((row) =>
      row.reduce((sum, n) => sum + n.width + 44, -44)
    ),
    600
  );
  const centerAxis = Math.max(460, maxRowWidth / 2 + 80);

  const positioned = new Map<string, { x: number; y: number }>();
  const sortedLevels = Array.from(levels.keys()).sort((a, b) => a - b);
  let cursorY = 60;
  for (const lvl of sortedLevels) {
    const row = levels.get(lvl)!;
    const rowWidth = row.reduce((sum, n) => sum + n.width + 48, -48);
    let cursorX = centerAxis - rowWidth / 2;
    let maxH = 0;
    for (const n of row) {
      positioned.set(n.id, { x: Math.round(cursorX), y: Math.round(cursorY) });
      cursorX += n.width + 48;
      maxH = Math.max(maxH, n.height);
    }
    cursorY += Math.max(76, maxH) + 64;
  }

  return nodes.map((n) => {
    const pos = positioned.get(n.id) ?? { x: n.x, y: n.y };
    return { ...n, x: pos.x, y: pos.y };
  });
}

const NON_FLOW_SHAPES = new Set<DiagramNodeShape>([
  'frame',
  'text',
  'sticker',
  'image',
  'sticky',
  'table',
  'code',
]);

export function applyAutoLayout(diagram: Diagram, mode: 'flow' | 'mindmap'): Diagram {
  const flowNodes = diagram.nodes.filter((n) => !NON_FLOW_SHAPES.has(n.shape));
  const freeNodes = diagram.nodes.filter((n) => NON_FLOW_SHAPES.has(n.shape));
  const laidOut = layoutDiagramNodes(flowNodes, diagram.edges, mode);
  return {
    ...diagram,
    layout: mode,
    nodes: [...freeNodes, ...laidOut],
    updatedAt: Date.now(),
  };
}

export function generateDiagramFromText(
  title: string,
  rawText: string,
  mode: 'flow' | 'mindmap',
  projectId?: string | null
): Diagram {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim().replace(/^([-*•]|\d+[.)])\s+/, ''))
    .filter(Boolean);

  const nodes: DiagramNode[] = [];
  const edges: DiagramEdge[] = [];
  const nodeByLabel = new Map<string, DiagramNode>();

  const getOrCreate = (
    rawLabel: string,
    index: number,
    total: number,
    colorHint?: NoteColorId
  ): DiagramNode => {
    const label = rawLabel.trim().slice(0, 64);
    const key = label.toLowerCase();
    const existing = nodeByLabel.get(key);
    if (existing) return existing;
    const shape = mode === 'mindmap' && index === 0 ? 'ellipse' : guessShape(label, index, total);
    const width = estimateNodeWidth(label, shape);
    const height = shape === 'diamond' ? 78 : 58;
    const node: DiagramNode = {
      id: makeId('node'),
      label,
      x: 100,
      y: 100,
      width,
      height,
      shape,
      color: colorHint ?? COLOR_ROTATION[nodes.length % COLOR_ROTATION.length],
    };
    nodes.push(node);
    nodeByLabel.set(key, node);
    return node;
  };

  let prevSequentialNode: DiagramNode | null = null;
  let hasArrowSyntax = false;

  lines.forEach((line) => {
    if (/\s*(->|→|=>)\s*/.test(line)) {
      hasArrowSyntax = true;
      const parts = line
        .split(/\s*(?:->|→|=>)\s*/)
        .map((p) => p.trim())
        .filter(Boolean);
      parts.forEach((part, pIdx) => {
        const node = getOrCreate(part, nodes.length, Math.max(lines.length, parts.length));
        if (pIdx > 0) {
          const src = getOrCreate(parts[pIdx - 1], 0, parts.length);
          if (src.id !== node.id && !edges.some((e) => e.source === src.id && e.target === node.id)) {
            edges.push({ id: makeId('edge'), source: src.id, target: node.id });
          }
        }
      });
      prevSequentialNode = null;
    } else {
      const node = getOrCreate(line, nodes.length, lines.length);
      if (mode === 'flow' && prevSequentialNode && prevSequentialNode.id !== node.id) {
        edges.push({
          id: makeId('edge'),
          source: prevSequentialNode.id,
          target: node.id,
        });
      }
      prevSequentialNode = node;
    }
  });

  if (mode === 'mindmap' && !hasArrowSyntax && nodes.length > 1) {
    const root = nodes[0];
    for (let i = 1; i < nodes.length; i++) {
      edges.push({
        id: makeId('edge'),
        source: root.id,
        target: nodes[i].id,
      });
    }
  }

  const now = Date.now();
  const safeTitle = title.trim() || (nodes[0]?.label ? nodes[0].label.slice(0, 40) : 'Diyagram');
  return {
    id: makeId('diag'),
    title: safeTitle,
    projectId: projectId ?? null,
    layout: mode,
    nodes: layoutDiagramNodes(nodes, edges, mode),
    edges,
    createdAt: now,
    updatedAt: now,
  };
}

export function generateDiagramFromNote(
  note: Note,
  mode: 'flow' | 'mindmap',
  customTitle?: string
): Diagram {
  const noteTitle = (note.title.trim() || getAutoTitleForNote(note) || 'Not').slice(0, 50);
  const bodyLines =
    note.type === 'checklist'
      ? note.items.map((item) => `${item.checked ? '✓ ' : ''}${item.text}`.trim()).filter(Boolean)
      : note.content
          .split('\n')
          .map((l) => l.trim().replace(/^([-*•]|\d+[.)])\s+/, ''))
          .filter(Boolean);

  const lines = [noteTitle, ...bodyLines.slice(0, 18)];
  const diagram = generateDiagramFromText(
    customTitle?.trim() || noteTitle,
    lines.join('\n'),
    mode,
    note.projectId ?? null
  );
  if (diagram.nodes[0]) {
    diagram.nodes[0].noteId = note.id;
    diagram.nodes[0].color = note.color;
  }
  return diagram;
}

export function generateDiagramFromProject(
  project: Project,
  projectNotes: Note[],
  mode: 'flow' | 'mindmap',
  customTitle?: string
): Diagram {
  const active = projectNotes.filter((n) => !n.trashed);
  const now = Date.now();
  const rootWidth = estimateNodeWidth(project.name, 'ellipse');
  const rootNode: DiagramNode = {
    id: makeId('node'),
    label: project.name.slice(0, 48),
    x: 420,
    y: 60,
    width: rootWidth,
    height: 64,
    shape: 'ellipse',
    color: project.color,
  };

  const nodes: DiagramNode[] = [rootNode];
  const edges: DiagramEdge[] = [];

  if (mode === 'mindmap') {
    const groups = new Map<string, Note[]>();
    for (const note of active) {
      const cat = (note.category || 'Genel').trim();
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat)!.push(note);
    }

    let gIdx = 0;
    for (const [cat, gNotes] of groups.entries()) {
      const groupColor = COLOR_ROTATION[gIdx % COLOR_ROTATION.length];
      gIdx++;
      const useGroupNode = groups.size > 1;
      let parentId = rootNode.id;

      if (useGroupNode) {
        const gNode: DiagramNode = {
          id: makeId('node'),
          label: cat.slice(0, 32),
          x: 200,
          y: 200,
          width: estimateNodeWidth(cat, 'rounded'),
          height: 52,
          shape: 'rounded',
          color: groupColor,
        };
        nodes.push(gNode);
        edges.push({ id: makeId('edge'), source: rootNode.id, target: gNode.id });
        parentId = gNode.id;
      }

      for (const note of gNotes.slice(0, 12)) {
        const label = (note.title.trim() || getAutoTitleForNote(note) || 'Not').slice(0, 40);
        const nNode: DiagramNode = {
          id: makeId('node'),
          label,
          x: 200,
          y: 200,
          width: estimateNodeWidth(label, 'rect'),
          height: 52,
          shape: 'rect',
          color: note.color,
          noteId: note.id,
        };
        nodes.push(nNode);
        edges.push({ id: makeId('edge'), source: parentId, target: nNode.id });
      }
    }
  } else {
    let prevId = rootNode.id;
    const sorted = [...active].sort((a, b) => a.createdAt - b.createdAt);
    for (const note of sorted.slice(0, 18)) {
      const label = (note.title.trim() || getAutoTitleForNote(note) || 'Not').slice(0, 40);
      const shape: DiagramNodeShape = note.type === 'checklist' ? 'rect' : 'rounded';
      const nNode: DiagramNode = {
        id: makeId('node'),
        label,
        x: 200,
        y: 200,
        width: estimateNodeWidth(label, shape),
        height: 56,
        shape,
        color: note.color,
        noteId: note.id,
      };
      nodes.push(nNode);
      edges.push({ id: makeId('edge'), source: prevId, target: nNode.id });
      prevId = nNode.id;
    }
  }

  return {
    id: makeId('diag'),
    title: customTitle?.trim() || `${project.name} — ${mode === 'mindmap' ? 'Zihin Haritası' : 'Akış'}`,
    projectId: project.id,
    layout: mode,
    nodes: layoutDiagramNodes(nodes, edges, mode),
    edges,
    createdAt: now,
    updatedAt: now,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildDiagramSvgString(diagram: Diagram, isDark: boolean): string {
  const strokes = diagram.strokes ?? [];
  const comments = diagram.comments ?? [];
  if (diagram.nodes.length === 0 && strokes.length === 0 && comments.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400"><rect width="100%" height="100%" fill="${isDark ? '#050505' : '#FAF9F6'}"/></svg>`;
  }

  const xs: number[] = [];
  const ys: number[] = [];
  for (const n of diagram.nodes) {
    xs.push(n.x, n.x + n.width);
    ys.push(n.y, n.y + n.height);
  }
  for (const st of strokes) {
    for (const p of st.points) {
      xs.push(p.x - st.width, p.x + st.width);
      ys.push(p.y - st.width, p.y + st.width);
    }
  }
  for (const c of comments) {
    xs.push(c.x - 24, c.x + 24);
    ys.push(c.y - 24, c.y + 24);
  }

  const pad = 60;
  const minX = (xs.length ? Math.min(...xs) : 0) - pad;
  const minY = (ys.length ? Math.min(...ys) : 0) - pad;
  const maxX = (xs.length ? Math.max(...xs) : 800) + pad;
  const maxY = (ys.length ? Math.max(...ys) : 400) + pad;
  const w = Math.max(320, maxX - minX);
  const h = Math.max(240, maxY - minY);

  const bg = isDark ? '#050507' : '#FFFFFF';
  const strokeEdge = isDark ? '#A8A29E' : '#57534E';
  const textFill = isDark ? '#F5F5F4' : '#1C1917';
  const nodeMap = new Map(diagram.nodes.map((n) => [n.id, n]));

  const sortedNodes = [...diagram.nodes].sort((a, b) => {
    const za = a.shape === 'frame' ? (a.zIndex ?? -10) : (a.zIndex ?? 0);
    const zb = b.shape === 'frame' ? (b.zIndex ?? -10) : (b.zIndex ?? 0);
    return za - zb;
  });

  const renderNode = (n: DiagramNode): string => {
    const theme = getNoteColorTheme(n.color);
    const fill = isDark ? '#141416' : '#FFFFFF';
    const stroke = theme.swatch;
    const cx = n.x + n.width / 2;
    const cy = n.y + n.height / 2;
    const fs = n.fontSize ?? 13;

    if (n.shape === 'frame') {
      const fBg = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(28,25,23,0.03)';
      return `<g>
        <rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="12" fill="${fBg}" stroke="${stroke}" stroke-width="2" stroke-dasharray="6 4" />
        <text x="${n.x + 12}" y="${n.y + 22}" font-family="sans-serif" font-size="13" font-weight="700" fill="${textFill}">${escapeXml(n.label)}</text>
      </g>`;
    }

    if (n.shape === 'sticky') {
      const bgHex = isDark ? '#27272A' : theme.swatch;
      const fgHex = isDark ? '#FAFAFA' : '#1C1917';
      const fold = 18;
      const lines = (n.label || '').split('\n').slice(0, 6);
      const textEls = lines
        .map(
          (ln, i) =>
            `<text x="${n.x + 12}" y="${n.y + 26 + i * (fs + 5)}" font-family="sans-serif" font-size="${fs}" font-weight="500" fill="${fgHex}">${escapeXml(ln)}</text>`
        )
        .join('');
      return `<g>
        <polygon points="${n.x},${n.y} ${n.x + n.width},${n.y} ${n.x + n.width},${n.y + n.height - fold} ${n.x + n.width - fold},${n.y + n.height} ${n.x},${n.y + n.height}" fill="${bgHex}" stroke="${isDark ? stroke : 'rgba(0,0,0,0.12)'}" stroke-width="1.5" />
        <polygon points="${n.x + n.width - fold},${n.y + n.height} ${n.x + n.width - fold},${n.y + n.height - fold} ${n.x + n.width},${n.y + n.height - fold}" fill="rgba(0,0,0,0.16)" />
        ${textEls}
      </g>`;
    }

    if (n.shape === 'text') {
      const lines = (n.label || '').split('\n');
      return lines
        .map(
          (ln, i) =>
            `<text x="${n.x + 6}" y="${n.y + fs + 6 + i * (fs + 6)}" font-family="sans-serif" font-size="${fs}" font-weight="600" fill="${n.color === 'gray' ? textFill : stroke}">${escapeXml(ln)}</text>`
        )
        .join('');
    }

    if (n.shape === 'sticker') {
      const eSize = Math.min(n.width, n.height) * 0.72;
      return `<text x="${cx}" y="${cy + eSize * 0.32}" text-anchor="middle" font-size="${Math.round(eSize)}">${escapeXml(n.label)}</text>`;
    }

    if (n.shape === 'image' && n.imageDataUrl) {
      return `<image href="${escapeXml(n.imageDataUrl)}" x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" preserveAspectRatio="xMidYMid meet" />`;
    }

    if (n.shape === 'code') {
      const lines = (n.label || '').split('\n').slice(0, 12);
      const tEls = lines
        .map(
          (ln, i) =>
            `<text x="${n.x + 12}" y="${n.y + 24 + i * 16}" font-family="monospace" font-size="11.5" fill="#E4E4E7">${escapeXml(ln)}</text>`
        )
        .join('');
      return `<g>
        <rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="10" fill="#18181B" stroke="${stroke}" stroke-width="1.5" />
        ${tEls}
      </g>`;
    }

    if (n.shape === 'table' && n.tableData && n.tableData.length > 0) {
      const rows = n.tableData.length;
      const cols = Math.max(1, n.tableData[0].length);
      const rowH = n.height / rows;
      const colW = n.width / cols;
      let cells = '';
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const rx = n.x + c * colW;
          const ry = n.y + r * rowH;
          const val = n.tableData[r]?.[c] ?? '';
          const cellBg = r === 0 ? (isDark ? '#27272A' : '#F5F5F4') : fill;
          cells += `<rect x="${rx}" y="${ry}" width="${colW}" height="${rowH}" fill="${cellBg}" stroke="${isDark ? '#3F3F46' : '#D6D3D1'}" stroke-width="1" />`;
          cells += `<text x="${rx + 8}" y="${ry + rowH / 2 + 4}" font-family="sans-serif" font-size="11.5" font-weight="${r === 0 ? '700' : '400'}" fill="${textFill}">${escapeXml(val)}</text>`;
        }
      }
      return `<g>${cells}</g>`;
    }

    let shapeSvg = '';
    if (n.shape === 'ellipse') {
      shapeSvg = `<ellipse cx="${cx}" cy="${cy}" rx="${n.width / 2}" ry="${n.height / 2}" fill="${fill}" stroke="${stroke}" stroke-width="2.5" />`;
    } else if (n.shape === 'diamond') {
      const pts = `${cx},${n.y} ${n.x + n.width},${cy} ${cx},${n.y + n.height} ${n.x},${cy}`;
      shapeSvg = `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="2.5" />`;
    } else if (n.shape === 'triangle') {
      const pts = `${cx},${n.y} ${n.x + n.width},${n.y + n.height} ${n.x},${n.y + n.height}`;
      shapeSvg = `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="2.5" />`;
    } else {
      const rx = n.shape === 'rounded' ? 16 : 6;
      shapeSvg = `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="2.5" />`;
    }
    const labelY = n.shape === 'triangle' ? n.y + n.height * 0.68 : cy + 4;
    return `${shapeSvg}<text x="${cx}" y="${labelY}" text-anchor="middle" font-family="sans-serif" font-size="${fs}" font-weight="600" fill="${textFill}">${escapeXml(n.label)}</text>`;
  };

  const framesSvg = sortedNodes
    .filter((n) => n.shape === 'frame')
    .map(renderNode)
    .join('\n');

  const regularNodesSvg = sortedNodes
    .filter((n) => n.shape !== 'frame')
    .map(renderNode)
    .join('\n');

  const edgesSvg = diagram.edges
    .map((e) => {
      const s = nodeMap.get(e.source);
      const t = nodeMap.get(e.target);
      if (!s || !t) return '';
      const x1 = s.x + s.width / 2;
      const y1 = s.y + s.height / 2;
      const x2 = t.x + t.width / 2;
      const y2 = t.y + t.height / 2;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const lbl = e.label
        ? `<text x="${mx}" y="${my - 6}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="${strokeEdge}">${escapeXml(e.label)}</text>`
        : '';
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${strokeEdge}" stroke-width="2" marker-end="url(#arrow)" />${lbl}`;
    })
    .join('\n');

  const strokesSvg = strokes
    .map(
      (st) =>
        `<path d="${buildStrokePath(st.points)}" fill="none" stroke="${escapeXml(st.color)}" stroke-width="${st.width}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="${st.opacity ?? (st.highlighter ? 0.35 : 1)}" />`
    )
    .join('\n');

  const commentsSvg = comments
    .map((c, idx) => {
      const fill = c.resolved ? '#10B981' : getNoteColorTheme(c.color).swatch;
      return `<g>
        <circle cx="${c.x}" cy="${c.y}" r="14" fill="${fill}" stroke="#FFFFFF" stroke-width="2" />
        <text x="${c.x}" y="${c.y + 4}" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#1C1917">${idx + 1}</text>
      </g>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${minX} ${minY} ${w} ${h}">
  <defs>
    <marker id="arrow" markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto" markerUnits="strokeWidth">
      <path d="M0,0 L0,6 L9,3 z" fill="${strokeEdge}" />
    </marker>
  </defs>
  <rect x="${minX}" y="${minY}" width="${w}" height="${h}" fill="${bg}" />
  ${framesSvg}
  ${edgesSvg}
  ${regularNodesSvg}
  ${strokesSvg}
  ${commentsSvg}
</svg>`;
}

export function downloadDiagramAsSvg(diagram: Diagram, isDark: boolean): void {
  const svgStr = buildDiagramSvgString(diagram, isDark);
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(diagram.title || 'diagram').replace(/[^a-zA-Z0-9_-ğüşıöçĞÜŞİÖÇ]+/g, '_')}.svg`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function downloadDiagramAsPng(diagram: Diagram, isDark: boolean): Promise<void> {
  const svgStr = buildDiagramSvgString(diagram, isDark);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('SVG render failed'));
      el.src = svgUrl;
    });
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, img.width * scale);
    canvas.height = Math.max(1, img.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);
    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `${(diagram.title || 'diagram').replace(/[^a-zA-Z0-9_-ğüşıöçĞÜŞİÖÇ]+/g, '_')}.png`;
    a.click();
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
