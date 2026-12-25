import { AppLanguage } from '../types/note';
import { resolveLanguage } from './i18n';

export type DiagramToolId =
  | 'search'
  | 'auto'
  | 'select'
  | 'hand'
  | 'sticky'
  | 'shape'
  | 'text'
  | 'connect'
  | 'frame'
  | 'media'
  | 'draw'
  | 'highlighter'
  | 'eraser'
  | 'table'
  | 'code'
  | 'comment';

export type DiagramCanvasBg = 'grid' | 'dots' | 'none';
export type DiagramToolbarPosition = 'left' | 'bottom';

export interface DiagramToolbarPrefs {
  order: DiagramToolId[];
  hidden: DiagramToolId[];
  position: DiagramToolbarPosition;
  canvasBg: DiagramCanvasBg;
  snapToGrid: boolean;
}

export const TOOLBAR_PREFS_KEY = 'renknot_diagram_toolbar_v1';

export const DEFAULT_TOOL_ORDER: DiagramToolId[] = [
  'search',
  'auto',
  'select',
  'sticky',
  'shape',
  'text',
  'connect',
  'frame',
  'media',
  'draw',
  'comment',
  // Extra whiteboard tools (all enabled by default, customizable/hideable)
  'hand',
  'highlighter',
  'table',
  'code',
  'eraser',
];

export const DEFAULT_TOOLBAR_PREFS: DiagramToolbarPrefs = {
  order: DEFAULT_TOOL_ORDER,
  hidden: [],
  position: 'left',
  canvasBg: 'grid',
  snapToGrid: true,
};

export function loadToolbarPrefs(): DiagramToolbarPrefs {
  try {
    const raw = localStorage.getItem(TOOLBAR_PREFS_KEY);
    if (!raw) return DEFAULT_TOOLBAR_PREFS;
    const parsed = JSON.parse(raw) as Partial<DiagramToolbarPrefs>;
    const validSet = new Set<DiagramToolId>(DEFAULT_TOOL_ORDER);
    const savedOrder = Array.isArray(parsed.order)
      ? parsed.order.filter((id): id is DiagramToolId => validSet.has(id as DiagramToolId))
      : [];
    // Ensure any newly introduced tools are appended cleanly
    const mergedOrder = [
      ...savedOrder,
      ...DEFAULT_TOOL_ORDER.filter((id) => !savedOrder.includes(id)),
    ];
    const hidden = Array.isArray(parsed.hidden)
      ? parsed.hidden.filter((id): id is DiagramToolId => validSet.has(id as DiagramToolId))
      : [];
    return {
      order: mergedOrder,
      hidden,
      position: parsed.position === 'bottom' ? 'bottom' : 'left',
      canvasBg:
        parsed.canvasBg === 'dots' || parsed.canvasBg === 'none' ? parsed.canvasBg : 'grid',
      snapToGrid: parsed.snapToGrid !== false,
    };
  } catch {
    return DEFAULT_TOOLBAR_PREFS;
  }
}

export function saveToolbarPrefs(prefs: DiagramToolbarPrefs): void {
  try {
    localStorage.setItem(TOOLBAR_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export const STICKER_EMOJIS = [
  '⭐', '✅', '🔥', '💡', '🚀', '🎯',
  '⚠️', '📌', '❤️', '📊', '🧠', '🗓️',
  '🔒', '⚡', '🏆', '🎉', '👀', '🧩',
  '💬', '📎', '🛠️', '🌱', '💎', '🎨',
];

export const STROKE_COLORS = [
  '#1C1917',
  '#EF4444',
  '#F59E0B',
  '#10B981',
  '#0EA5E9',
  '#6366F1',
  '#EC4899',
  '#FFFFFF',
];

export interface DiagramToolbarStrings {
  tools: Record<DiagramToolId, string>;
  searchPlaceholder: string;
  noSearchMatches: string;
  customizeTitle: string;
  customizeTooltip: string;
  dockPosition: string;
  dockLeft: string;
  dockBottom: string;
  canvasBgLabel: string;
  bgGrid: string;
  bgDots: string;
  bgNone: string;
  snapToGrid: string;
  visibleToolsLabel: string;
  resetToolbar: string;
  shapeTriangle: string;
  shapeSticky: string;
  shapeText: string;
  shapeFrame: string;
  shapeTable: string;
  shapeCode: string;
  mediaTabUpload: string;
  mediaTabSticker: string;
  uploadImageBtn: string;
  strokeColorLabel: string;
  strokeWidthLabel: string;
  clearStrokes: string;
  undo: string;
  redo: string;
  duplicate: string;
  bringForward: string;
  sendBackward: string;
  fontSizeLabel: string;
  stickyDefault: string;
  textDefault: string;
  frameDefault: string;
  codeDefault: string;
  tableHeaderA: string;
  tableHeaderB: string;
  tableCellPlaceholder: string;
  addRow: string;
  addCol: string;
  commentTitle: string;
  commentPlaceholder: string;
  commentResolved: string;
  commentResolve: string;
  commentReopen: string;
  commentHint: string;
  drawHint: string;
  highlighterHint: string;
  eraserHint: string;
  handHint: string;
  placeHint: (label: string) => string;
  resizeHandleTitle: string;
  imageTooLarge: string;
  widthLabel: string;
  heightLabel: string;
}

const STRINGS: Record<AppLanguage, DiagramToolbarStrings> = {
  tr: {
    tools: {
      search: 'Tuvalde Ara',
      auto: 'Otomatik Oluştur',
      select: 'Seç ve Taşı (V)',
      hand: 'El / Kaydır (H)',
      sticky: 'Yapışkan Not (S)',
      shape: 'Şekiller',
      text: 'Metin (T)',
      connect: 'Ok / Bağlantı (A)',
      frame: 'Çerçeve / Bölüm (F)',
      media: 'Görsel & Çıkartma',
      draw: 'Kalem / Çizim (P)',
      highlighter: 'Fosforlu Kalem',
      eraser: 'Silgi (E)',
      table: 'Mini Tablo',
      code: 'Kod Bloğu',
      comment: 'Yorum Pini (C)',
    },
    searchPlaceholder: 'Düğüm, not, metin veya yorum ara...',
    noSearchMatches: 'Eşleşme bulunamadı',
    customizeTitle: 'Araç Çubuğunu Özelleştir',
    customizeTooltip: 'Araç çubuğunu özelleştir',
    dockPosition: 'Konum',
    dockLeft: 'Sol',
    dockBottom: 'Alt',
    canvasBgLabel: 'Arka Plan',
    bgGrid: 'Kareli',
    bgDots: 'Noktalı',
    bgNone: 'Düz',
    snapToGrid: 'Izgaraya yapıştır',
    visibleToolsLabel: 'Araçlar (Gizle / Sırala)',
    resetToolbar: 'Varsayılana Sıfırla',
    shapeTriangle: 'Üçgen',
    shapeSticky: 'Yapışkan',
    shapeText: 'Metin',
    shapeFrame: 'Çerçeve',
    shapeTable: 'Tablo',
    shapeCode: 'Kod',
    mediaTabUpload: 'Görsel Yükle',
    mediaTabSticker: 'Çıkartma',
    uploadImageBtn: 'Bilgisayardan Görsel Seç',
    strokeColorLabel: 'Çizgi Rengi',
    strokeWidthLabel: 'Kalınlık',
    clearStrokes: 'Çizimleri Temizle',
    undo: 'Geri Al (Ctrl+Z)',
    redo: 'Yinele (Ctrl+Y)',
    duplicate: 'Çoğalt',
    bringForward: 'Öne Getir',
    sendBackward: 'Arkaya Gönder',
    fontSizeLabel: 'Yazı Boyutu',
    stickyDefault: 'Yapışkan not...',
    textDefault: 'Başlık veya metin',
    frameDefault: 'Bölüm Başlığı',
    codeDefault: '// kod veya formül\nconst sonuc = 1 + 2;',
    tableHeaderA: 'Başlık',
    tableHeaderB: 'Durum',
    tableCellPlaceholder: 'Hücre',
    addRow: '+ Satır',
    addCol: '+ Sütun',
    commentTitle: 'Yorum Pini',
    commentPlaceholder: 'Bu alan hakkında not veya yorum yazın...',
    commentResolved: 'Çözüldü',
    commentResolve: 'Çözüldü İşaretle',
    commentReopen: 'Yeniden Aç',
    commentHint: 'Yorum pini eklemek için tuvalde bir yere tıklayın.',
    drawHint: 'Serbest çizim yapmak için tuvalde sürükleyin.',
    highlighterHint: 'Vurgulamak için tuvalde sürükleyin.',
    eraserHint: 'Silmek istediğiniz çizim, kutu veya yorum pinine tıklayın.',
    handHint: 'Tuvali kaydırmak için sürükleyin.',
    placeHint: (label) => `“${label}” eklemek için tuvalde bir yere tıklayın.`,
    resizeHandleTitle: 'Boyutlandırmak için sürükleyin',
    imageTooLarge: 'Görsel işlenemedi veya çok büyük (en fazla 4 MB).',
    widthLabel: 'Genişlik',
    heightLabel: 'Yükseklik',
  },
  en: {
    tools: {
      search: 'Find on Canvas',
      auto: 'Auto Generate',
      select: 'Select & Move (V)',
      hand: 'Hand / Pan (H)',
      sticky: 'Sticky Note (S)',
      shape: 'Shapes',
      text: 'Text (T)',
      connect: 'Arrow / Connector (A)',
      frame: 'Frame / Section (F)',
      media: 'Image & Sticker',
      draw: 'Pen / Draw (P)',
      highlighter: 'Highlighter',
      eraser: 'Eraser (E)',
      table: 'Mini Table',
      code: 'Code Block',
      comment: 'Comment Pin (C)',
    },
    searchPlaceholder: 'Search nodes, stickies, text, comments...',
    noSearchMatches: 'No matches found',
    customizeTitle: 'Customize Toolbar',
    customizeTooltip: 'Customize toolbar',
    dockPosition: 'Position',
    dockLeft: 'Left',
    dockBottom: 'Bottom',
    canvasBgLabel: 'Background',
    bgGrid: 'Grid',
    bgDots: 'Dots',
    bgNone: 'Blank',
    snapToGrid: 'Snap to grid',
    visibleToolsLabel: 'Tools (Show / Reorder)',
    resetToolbar: 'Reset Defaults',
    shapeTriangle: 'Triangle',
    shapeSticky: 'Sticky',
    shapeText: 'Text',
    shapeFrame: 'Frame',
    shapeTable: 'Table',
    shapeCode: 'Code',
    mediaTabUpload: 'Upload Image',
    mediaTabSticker: 'Stickers',
    uploadImageBtn: 'Choose Image from Device',
    strokeColorLabel: 'Stroke Color',
    strokeWidthLabel: 'Thickness',
    clearStrokes: 'Clear Drawings',
    undo: 'Undo (Ctrl+Z)',
    redo: 'Redo (Ctrl+Y)',
    duplicate: 'Duplicate',
    bringForward: 'Bring Forward',
    sendBackward: 'Send Backward',
    fontSizeLabel: 'Font Size',
    stickyDefault: 'Sticky note...',
    textDefault: 'Heading or text',
    frameDefault: 'Section Title',
    codeDefault: '// code or formula\nconst total = 1 + 2;',
    tableHeaderA: 'Item',
    tableHeaderB: 'Status',
    tableCellPlaceholder: 'Cell',
    addRow: '+ Row',
    addCol: '+ Col',
    commentTitle: 'Comment Pin',
    commentPlaceholder: 'Write a note or comment here...',
    commentResolved: 'Resolved',
    commentResolve: 'Mark Resolved',
    commentReopen: 'Reopen',
    commentHint: 'Click anywhere on the canvas to drop a comment pin.',
    drawHint: 'Drag on the canvas to draw freehand.',
    highlighterHint: 'Drag on the canvas to highlight.',
    eraserHint: 'Click any stroke, node, or comment to remove it.',
    handHint: 'Drag to pan the canvas.',
    placeHint: (label) => `Click anywhere on the canvas to place “${label}”.`,
    resizeHandleTitle: 'Drag to resize',
    imageTooLarge: 'Image could not be loaded or is too large (max 4 MB).',
    widthLabel: 'Width',
    heightLabel: 'Height',
  },
  de: {
    tools: {
      search: 'Auf Leinwand suchen',
      auto: 'Automatisch erstellen',
      select: 'Auswählen (V)',
      hand: 'Hand / Verschieben (H)',
      sticky: 'Haftnotiz (S)',
      shape: 'Formen',
      text: 'Text (T)',
      connect: 'Pfeil / Verbindung (A)',
      frame: 'Rahmen / Bereich (F)',
      media: 'Bild & Sticker',
      draw: 'Stift / Zeichnen (P)',
      highlighter: 'Textmarker',
      eraser: 'Radierer (E)',
      table: 'Mini-Tabelle',
      code: 'Code-Block',
      comment: 'Kommentar-Pin (C)',
    },
    searchPlaceholder: 'Knoten, Text oder Kommentar suchen...',
    noSearchMatches: 'Keine Treffer',
    customizeTitle: 'Werkzeugleiste anpassen',
    customizeTooltip: 'Werkzeugleiste anpassen',
    dockPosition: 'Position',
    dockLeft: 'Links',
    dockBottom: 'Unten',
    canvasBgLabel: 'Hintergrund',
    bgGrid: 'Raster',
    bgDots: 'Punkte',
    bgNone: 'Leer',
    snapToGrid: 'Am Raster ausrichten',
    visibleToolsLabel: 'Werkzeuge (Ein-/Ausblenden & Sortieren)',
    resetToolbar: 'Standard wiederherstellen',
    shapeTriangle: 'Dreieck',
    shapeSticky: 'Haftnotiz',
    shapeText: 'Text',
    shapeFrame: 'Rahmen',
    shapeTable: 'Tabelle',
    shapeCode: 'Code',
    mediaTabUpload: 'Bild hochladen',
    mediaTabSticker: 'Sticker',
    uploadImageBtn: 'Bild vom Gerät wählen',
    strokeColorLabel: 'Linienfarbe',
    strokeWidthLabel: 'Stärke',
    clearStrokes: 'Zeichnungen löschen',
    undo: 'Rückgängig (Strg+Z)',
    redo: 'Wiederholen (Strg+Y)',
    duplicate: 'Duplizieren',
    bringForward: 'Nach vorne',
    sendBackward: 'Nach hinten',
    fontSizeLabel: 'Schriftgröße',
    stickyDefault: 'Haftnotiz...',
    textDefault: 'Überschrift oder Text',
    frameDefault: 'Bereichstitel',
    codeDefault: '// Code oder Formel\nconst summe = 1 + 2;',
    tableHeaderA: 'Punkt',
    tableHeaderB: 'Status',
    tableCellPlaceholder: 'Zelle',
    addRow: '+ Zeile',
    addCol: '+ Spalte',
    commentTitle: 'Kommentar-Pin',
    commentPlaceholder: 'Notiz oder Kommentar schreiben...',
    commentResolved: 'Erledigt',
    commentResolve: 'Als erledigt markieren',
    commentReopen: 'Wieder öffnen',
    commentHint: 'Klicken Sie auf die Leinwand, um einen Kommentar zu setzen.',
    drawHint: 'Auf der Leinwand ziehen, um frei zu zeichnen.',
    highlighterHint: 'Ziehen, um Bereiche zu markieren.',
    eraserHint: 'Auf Zeichnung, Element oder Kommentar klicken zum Löschen.',
    handHint: 'Ziehen, um die Leinwand zu verschieben.',
    placeHint: (label) => `Klicken Sie auf die Leinwand für „${label}“.`,
    resizeHandleTitle: 'Zum Ändern der Größe ziehen',
    imageTooLarge: 'Bild zu groß oder ungültig (max. 4 MB).',
    widthLabel: 'Breite',
    heightLabel: 'Höhe',
  },
  fr: {
    tools: {
      search: 'Rechercher',
      auto: 'Générer automatiquement',
      select: 'Sélectionner (V)',
      hand: 'Main / Déplacer (H)',
      sticky: 'Post-it (S)',
      shape: 'Formes',
      text: 'Texte (T)',
      connect: 'Flèche / Lien (A)',
      frame: 'Cadre / Section (F)',
      media: 'Image & Sticker',
      draw: 'Stylo / Dessin (P)',
      highlighter: 'Surligneur',
      eraser: 'Gomme (E)',
      table: 'Mini-tableau',
      code: 'Bloc de code',
      comment: 'Commentaire (C)',
    },
    searchPlaceholder: 'Chercher nœuds, textes ou commentaires...',
    noSearchMatches: 'Aucun résultat',
    customizeTitle: 'Personnaliser la barre d’outils',
    customizeTooltip: 'Personnaliser les outils',
    dockPosition: 'Position',
    dockLeft: 'Gauche',
    dockBottom: 'Bas',
    canvasBgLabel: 'Arrière-plan',
    bgGrid: 'Grille',
    bgDots: 'Points',
    bgNone: 'Vide',
    snapToGrid: 'Aligner sur la grille',
    visibleToolsLabel: 'Outils (Afficher / Réorganiser)',
    resetToolbar: 'Réinitialiser',
    shapeTriangle: 'Triangle',
    shapeSticky: 'Post-it',
    shapeText: 'Texte',
    shapeFrame: 'Cadre',
    shapeTable: 'Tableau',
    shapeCode: 'Code',
    mediaTabUpload: 'Importer une image',
    mediaTabSticker: 'Stickers',
    uploadImageBtn: 'Choisir une image',
    strokeColorLabel: 'Couleur du trait',
    strokeWidthLabel: 'Épaisseur',
    clearStrokes: 'Effacer les dessins',
    undo: 'Annuler (Ctrl+Z)',
    redo: 'Rétablir (Ctrl+Y)',
    duplicate: 'Dupliquer',
    bringForward: 'Mettre devant',
    sendBackward: 'Mettre derrière',
    fontSizeLabel: 'Taille du texte',
    stickyDefault: 'Note adhésive...',
    textDefault: 'Titre ou texte',
    frameDefault: 'Titre de section',
    codeDefault: '// code ou formule\nconst total = 1 + 2;',
    tableHeaderA: 'Élément',
    tableHeaderB: 'Statut',
    tableCellPlaceholder: 'Cellule',
    addRow: '+ Ligne',
    addCol: '+ Colonne',
    commentTitle: 'Commentaire',
    commentPlaceholder: 'Écrivez un commentaire ici...',
    commentResolved: 'Résolu',
    commentResolve: 'Marquer résolu',
    commentReopen: 'Rouvrir',
    commentHint: 'Cliquez sur le canevas pour placer un commentaire.',
    drawHint: 'Glissez sur le canevas pour dessiner.',
    highlighterHint: 'Glissez pour surligner.',
    eraserHint: 'Cliquez sur un trait, élément ou commentaire pour supprimer.',
    handHint: 'Glissez pour déplacer le canevas.',
    placeHint: (label) => `Cliquez sur le canevas pour placer « ${label} ».`,
    resizeHandleTitle: 'Glisser pour redimensionner',
    imageTooLarge: 'Image invalide ou trop lourde (max 4 Mo).',
    widthLabel: 'Largeur',
    heightLabel: 'Hauteur',
  },
  es: {
    tools: {
      search: 'Buscar en lienzo',
      auto: 'Generar automáticamente',
      select: 'Seleccionar (V)',
      hand: 'Mano / Mover (H)',
      sticky: 'Nota adhesiva (S)',
      shape: 'Formas',
      text: 'Texto (T)',
      connect: 'Flecha / Conector (A)',
      frame: 'Marco / Sección (F)',
      media: 'Imagen y Sticker',
      draw: 'Lápiz / Dibujo (P)',
      highlighter: 'Resaltador',
      eraser: 'Borrador (E)',
      table: 'Mini tabla',
      code: 'Bloque de código',
      comment: 'Comentario (C)',
    },
    searchPlaceholder: 'Buscar nodos, notas, textos o comentarios...',
    noSearchMatches: 'Sin resultados',
    customizeTitle: 'Personalizar barra de herramientas',
    customizeTooltip: 'Personalizar herramientas',
    dockPosition: 'Posición',
    dockLeft: 'Izquierda',
    dockBottom: 'Abajo',
    canvasBgLabel: 'Fondo',
    bgGrid: 'Cuadrícula',
    bgDots: 'Puntos',
    bgNone: 'Blanco',
    snapToGrid: 'Ajustar a cuadrícula',
    visibleToolsLabel: 'Herramientas (Mostrar / Ordenar)',
    resetToolbar: 'Restablecer',
    shapeTriangle: 'Triángulo',
    shapeSticky: 'Adhesiva',
    shapeText: 'Texto',
    shapeFrame: 'Marco',
    shapeTable: 'Tabla',
    shapeCode: 'Código',
    mediaTabUpload: 'Subir imagen',
    mediaTabSticker: 'Stickers',
    uploadImageBtn: 'Elegir imagen del dispositivo',
    strokeColorLabel: 'Color de trazo',
    strokeWidthLabel: 'Grosor',
    clearStrokes: 'Borrar dibujos',
    undo: 'Deshacer (Ctrl+Z)',
    redo: 'Rehacer (Ctrl+Y)',
    duplicate: 'Duplicar',
    bringForward: 'Traer al frente',
    sendBackward: 'Enviar atrás',
    fontSizeLabel: 'Tamaño de fuente',
    stickyDefault: 'Nota adhesiva...',
    textDefault: 'Título o texto',
    frameDefault: 'Título de sección',
    codeDefault: '// código o fórmula\nconst total = 1 + 2;',
    tableHeaderA: 'Elemento',
    tableHeaderB: 'Estado',
    tableCellPlaceholder: 'Celda',
    addRow: '+ Fila',
    addCol: '+ Col.',
    commentTitle: 'Comentario',
    commentPlaceholder: 'Escribe una nota o comentario aquí...',
    commentResolved: 'Resuelto',
    commentResolve: 'Marcar resuelto',
    commentReopen: 'Reabrir',
    commentHint: 'Haz clic en el lienzo para añadir un comentario.',
    drawHint: 'Arrastra sobre el lienzo para dibujar.',
    highlighterHint: 'Arrastra para resaltar.',
    eraserHint: 'Haz clic en un trazo, elemento o comentario para borrar.',
    handHint: 'Arrastra para mover el lienzo.',
    placeHint: (label) => `Haz clic en el lienzo para colocar “${label}”.`,
    resizeHandleTitle: 'Arrastra para redimensionar',
    imageTooLarge: 'Imagen inválida o muy grande (máx. 4 MB).',
    widthLabel: 'Ancho',
    heightLabel: 'Alto',
  },
};

export function getDiagramToolbarStrings(lang?: AppLanguage): DiagramToolbarStrings {
  return STRINGS[resolveLanguage(lang)];
}

export function buildStrokePath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x} ${p.y} L ${p.x + 0.1} ${p.y + 0.1}`;
  }
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x} ${points[i].y} ${midX} ${midY}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

export function compressDiagramImage(file: File, maxDim = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error('Image too large'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Read failed'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.82));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
