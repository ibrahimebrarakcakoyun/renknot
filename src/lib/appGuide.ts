import { AppLanguage, ViewMode } from '../types/note';
import { resolveLanguage } from './i18n';

const GUIDE_STORAGE_KEY = 'renknot_guide_state_v1';

export interface GuideState {
  /** User checked "Bir daha gösterme" */
  dontShowAgain: boolean;
  /** Last app version the user completed or dismissed the guide on */
  lastSeenVersion: string | null;
  /** Specific step IDs already seen by the user (new feature steps auto-detect) */
  seenStepIds: string[];
}

export type GuideIconName =
  | 'plus'
  | 'search'
  | 'sliders'
  | 'projects'
  | 'diagrams'
  | 'sparkles'
  | 'calendar'
  | 'paperclip'
  | 'zoom'
  | 'palette'
  | 'bell'
  | 'settings'
  | 'help';

export type GuideActionType =
  | 'open-settings-general'
  | 'open-settings-sync'
  | 'open-new-menu'
  | 'switch-projects'
  | 'switch-diagrams'
  | 'switch-calendar'
  | 'switch-grid'
  | 'switch-reminders';

export interface LocalizedGuideStepCopy {
  title: string;
  where: string;
  description: string;
  actionHint: string;
  actionLabel?: string;
}

export interface GuideStepDefinition {
  id: string;
  /** Version when this feature was added (or '1.0.0' for core controls) */
  sinceVersion: string;
  /** Primary DOM selector to spotlight */
  selector: string;
  /** Fallback selector if primary is hidden (e.g. mobile drawer menu icon) */
  fallbackSelector?: string;
  /** Optional view mode to switch into so user sees the real workspace */
  viewMode?: ViewMode;
  /** Optional interactive button inside the card */
  actionType?: GuideActionType;
  icon: GuideIconName;
  copy: Record<AppLanguage, LocalizedGuideStepCopy>;
}

export interface GuideUiStrings {
  badgeNew: string;
  badgeGuide: string;
  whatsNewBanner: (version: string, count: number) => string;
  showAllSteps: (count: number) => string;
  showNewOnly: (count: number) => string;
  whereLabel: string;
  dontShowAgain: string;
  dontShowHint: string;
  skip: string;
  back: string;
  next: string;
  finish: string;
  close: string;
  settingsCardTitle: string;
  settingsCardDesc: string;
  btnStartFullTour: string;
  btnStartNewTour: (version: string) => string;
  autoShowToggleTitle: string;
  autoShowToggleDesc: string;
  headerHelpTooltip: string;
  drawerHelpLabel: string;
}

const DEFAULT_GUIDE_STATE: GuideState = {
  dontShowAgain: false,
  lastSeenVersion: null,
  seenStepIds: [],
};

export function loadGuideState(): GuideState {
  try {
    const raw = localStorage.getItem(GUIDE_STORAGE_KEY);
    if (!raw) return DEFAULT_GUIDE_STATE;
    const parsed = JSON.parse(raw) as Partial<GuideState>;
    return {
      dontShowAgain: Boolean(parsed.dontShowAgain),
      lastSeenVersion:
        typeof parsed.lastSeenVersion === 'string' ? parsed.lastSeenVersion : null,
      seenStepIds: Array.isArray(parsed.seenStepIds)
        ? parsed.seenStepIds.filter((x): x is string => typeof x === 'string')
        : [],
    };
  } catch {
    return DEFAULT_GUIDE_STATE;
  }
}

export function saveGuideState(state: GuideState): void {
  try {
    localStorage.setItem(GUIDE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export const GUIDE_STEPS: GuideStepDefinition[] = [
  {
    id: 'core-new-note',
    sinceVersion: '1.0.0',
    selector: '[data-tour="new-note-fab"]',
    viewMode: 'grid',
    actionType: 'open-new-menu',
    icon: 'plus',
    copy: {
      tr: {
        title: 'Yeni Not ve Hızlı Sesli Not',
        where: 'Sağ alt köşe · “Yeni Not” düğmesi',
        description:
          'Metin notu, kontrol listesi, sesli not veya tek dokunuşla Hızlı Sesli Not oluşturmak için bu düğmeye basın.',
        actionHint: 'Oluşturduğunuz notu açıp renk, kategori, PIN kilidi veya hatırlatıcı ekleyebilirsiniz.',
        actionLabel: 'Menüyü Aç',
      },
      en: {
        title: 'New Note & Quick Voice',
        where: 'Bottom right · “New Note” button',
        description:
          'Tap this button to create a text note, checklist, voice note, or instant Quick Voice Note.',
        actionHint: 'Inside any note you can set color, category, PIN lock, or a persistent reminder.',
        actionLabel: 'Open Menu',
      },
      de: {
        title: 'Neue Notiz & Schnellsprache',
        where: 'Unten rechts · Schaltfläche „Neue Notiz“',
        description:
          'Tippen Sie hier für Textnotiz, Checkliste, Sprachnotiz oder sofortige Schnellsprachnotiz.',
        actionHint: 'In jeder Notiz lassen sich Farbe, Kategorie, PIN-Sperre und Erinnerung festlegen.',
        actionLabel: 'Menü öffnen',
      },
      fr: {
        title: 'Nouvelle note & Voix rapide',
        where: 'En bas à droite · Bouton « Nouvelle note »',
        description:
          'Appuyez ici pour créer une note texte, une liste, une note vocale ou une note vocale rapide.',
        actionHint: 'Dans chaque note, choisissez couleur, catégorie, verrou PIN ou rappel persistant.',
        actionLabel: 'Ouvrir le menu',
      },
      es: {
        title: 'Nueva nota y Voz rápida',
        where: 'Abajo a la derecha · Botón “Nueva nota”',
        description:
          'Pulsa aquí para crear una nota de texto, lista, nota de voz o nota de voz rápida.',
        actionHint: 'Dentro de cada nota puedes añadir color, categoría, PIN o recordatorio persistente.',
        actionLabel: 'Abrir menú',
      },
    },
  },
  {
    id: 'feat-projects',
    sinceVersion: '1.3.0',
    selector: '[data-tour="projects-add"]',
    fallbackSelector: '[data-tour="nav-projects"]',
    viewMode: 'projects',
    icon: 'projects',
    copy: {
      tr: {
        title: 'Proje Bazlı Çalışma Alanları',
        where: 'Üst menü · Projeler → “Yeni Proje”',
        description:
          'Notlarınızı ve diyagramlarınızı tek bir proje altında toplayın. Her proje için özel renk ve açıklama seçebilirsiniz.',
        actionHint: 'Bir projeye tıkladığınızda içinden doğrudan yeni not, mevcut not bağlama ve proje diyagramı oluşturabilirsiniz.',
      },
      en: {
        title: 'Project Workspaces',
        where: 'Top menu · Projects → “New Project”',
        description:
          'Group related notes and diagrams inside color-coded project workspaces with custom descriptions.',
        actionHint: 'Open a project to create notes, link existing notes, or generate a project diagram.',
      },
      de: {
        title: 'Projekt-Arbeitsbereiche',
        where: 'Obere Leiste · Projekte → „Neues Projekt“',
        description:
          'Bündeln Sie zusammengehörige Notizen und Diagramme in farblich markierten Projekten.',
        actionHint: 'Öffnen Sie ein Projekt, um Notizen hinzuzufügen oder ein Projektdiagramm zu erstellen.',
      },
      fr: {
        title: 'Espaces de projet',
        where: 'Barre supérieure · Projets → « Nouveau projet »',
        description:
          'Regroupez vos notes et diagrammes dans des projets colorés avec description dédiée.',
        actionHint: 'Ouvrez un projet pour créer ou lier des notes et générer un diagramme de projet.',
      },
      es: {
        title: 'Espacios de proyecto',
        where: 'Barra superior · Proyectos → “Nuevo proyecto”',
        description:
          'Agrupa notas y diagramas relacionados dentro de proyectos con color y descripción.',
        actionHint: 'Abre un proyecto para crear o vincular notas y generar un diagrama del proyecto.',
      },
    },
  },
  {
    id: 'feat-diagrams',
    sinceVersion: '1.3.0',
    selector: '[data-tour="diagrams-auto"]',
    fallbackSelector: '[data-tour="diagrams-add"]',
    viewMode: 'diagrams',
    icon: 'sparkles',
    copy: {
      tr: {
        title: 'Diyagramlar: Otomatik & Manuel',
        where: 'Üst menü · Diyagramlar',
        description:
          'İster “Yeni Diyagram” ile elle akış çizin, ister “Otomatik Oluştur” ile metin, not veya projeden %100 çevrimdışı akış şeması / zihin haritası üretin.',
        actionHint: 'Tuvalde kutuları sürükleyin, bağlantı oku ekleyin, notlarla eşleştirin ve SVG/PNG olarak indirin.',
      },
      en: {
        title: 'Diagrams: Auto & Manual',
        where: 'Top menu · Diagrams',
        description:
          'Draw manually with “New Diagram” or use “Auto Generate” to turn text, a note, or a project into an offline flowchart or mind map.',
        actionHint: 'Drag nodes, connect arrows, link notes, and export your diagram as SVG or PNG.',
      },
      de: {
        title: 'Diagramme: Auto & Manuell',
        where: 'Obere Leiste · Diagramme',
        description:
          'Zeichnen Sie frei oder erstellen Sie offline aus Text, Notiz oder Projekt ein Flussdiagramm bzw. eine Mindmap.',
        actionHint: 'Knoten verschieben, Pfeile verbinden, Notizen verknüpfen und als SVG/PNG exportieren.',
      },
      fr: {
        title: 'Diagrammes : Auto & Manuel',
        where: 'Barre supérieure · Diagrammes',
        description:
          'Dessinez librement ou générez hors ligne un organigramme ou une carte mentale à partir d’un texte, d’une note ou d’un projet.',
        actionHint: 'Déplacez les nœuds, reliez les flèches, liez des notes et exportez en SVG/PNG.',
      },
      es: {
        title: 'Diagramas: Auto y Manual',
        where: 'Barra superior · Diagramas',
        description:
          'Dibuja libremente o genera sin conexión un diagrama de flujo o mapa mental desde texto, una nota o un proyecto.',
        actionHint: 'Arrastra nodos, conecta flechas, vincula notas y exporta como SVG o PNG.',
      },
    },
  },
  {
    id: 'feat-diagram-toolbar',
    sinceVersion: '1.3.0',
    selector: '[data-tour="diagrams-add"]',
    fallbackSelector: '[data-tour="nav-diagrams"]',
    viewMode: 'diagrams',
    icon: 'diagrams',
    copy: {
      tr: {
        title: 'Özelleştirilebilir Diyagram Araç Çubuğu',
        where: 'Diyagram açıldığında · Sol / Alt araç çubuğu',
        description:
          'Ara, Otomatik Oluştur, Seç/Taşı, El/Kaydır, Yapışkan Not, Şekiller (Üçgen dahil), Metin, Ok/Bağlantı, Çerçeve, Görsel & Çıkartma, Kalem, Fosforlu Kalem, Silgi, Mini Tablo, Kod Bloğu ve Yorum Pini araçlarının tümü eklendi.',
        actionHint: 'En alttaki özelleştirme simgesinden araçları gizleyip sıralayabilir, çubuğu sola veya alta alabilir ve ızgara/nokta/düz arka plan seçebilirsiniz.',
      },
      en: {
        title: 'Customizable Diagram Toolbar',
        where: 'Inside any diagram · Left / Bottom rail',
        description:
          'Includes Search, Auto Generate, Select, Hand/Pan, Sticky Note, Shapes (incl. Triangle), Text, Arrow, Frame, Image & Stickers, Pen, Highlighter, Eraser, Mini Table, Code Block, and Comment Pins.',
        actionHint: 'Click the customize icon on the rail to hide/reorder tools, switch left/bottom dock, or toggle grid, dots, and snap-to-grid.',
      },
      de: {
        title: 'Anpassbare Diagramm-Werkzeugleiste',
        where: 'Im Diagramm · Linke / untere Leiste',
        description:
          'Enthält Suche, Auto-Erstellung, Auswahl, Hand, Haftnotiz, Formen (inkl. Dreieck), Text, Pfeil, Rahmen, Bild & Sticker, Stift, Textmarker, Radierer, Mini-Tabelle, Code-Block und Kommentar-Pins.',
        actionHint: 'Über das Anpassen-Symbol lassen sich Werkzeuge ein-/ausblenden, sortieren und die Leiste links oder unten andocken.',
      },
      fr: {
        title: 'Barre d’outils Diagramme personnalisable',
        where: 'Dans un diagramme · Barre gauche / bas',
        description:
          'Comprend Recherche, Auto-génération, Sélection, Main, Post-it, Formes (triangle inclus), Texte, Flèche, Cadre, Image & Stickers, Stylo, Surligneur, Gomme, Mini-tableau, Code et Commentaires.',
        actionHint: 'Cliquez sur personnaliser pour masquer/réorganiser les outils, déplacer la barre ou changer la grille de fond.',
      },
      es: {
        title: 'Barra de diagramas personalizable',
        where: 'Dentro de un diagrama · Barra izquierda / inferior',
        description:
          'Incluye Buscar, Auto-generar, Seleccionar, Mano, Nota adhesiva, Formas (triángulo), Texto, Flecha, Marco, Imagen y Stickers, Lápiz, Resaltador, Borrador, Mini tabla, Código y Comentarios.',
        actionHint: 'Pulsa personalizar para ocultar/ordenar herramientas, mover la barra o cambiar el fondo de cuadrícula.',
      },
    },
  },
  {
    id: 'feat-calendar-dnd',
    sinceVersion: '1.3.0',
    selector: '[data-tour="calendar-quick-note"]',
    fallbackSelector: '[data-tour="nav-calendar"]',
    viewMode: 'calendar',
    icon: 'calendar',
    copy: {
      tr: {
        title: 'Takvimde Sürükle-Bırak Not',
        where: 'Üst menü · Takvim → Hızlı Not Kutusu',
        description:
          'Buraya notunuzu yazıp tutamaçtan sürükleyerek istediğiniz güne bırakın. Mevcut takvim notlarını da başka günlere sürükleyip taşıyabilirsiniz.',
        actionHint: 'Dokunmatik cihazlarda hızlı tarih seçiciyle de tek dokunuşta taşıma yapabilirsiniz.',
      },
      en: {
        title: 'Calendar Drag & Drop Notes',
        where: 'Top menu · Calendar → Quick Note Bar',
        description:
          'Type a quick note and drag its handle onto any day cell. Existing calendar notes can also be dragged between days.',
        actionHint: 'On touch screens, use the inline date picker to move notes in one tap.',
      },
      de: {
        title: 'Kalender Drag & Drop',
        where: 'Obere Leiste · Kalender → Schnellnotiz',
        description:
          'Geben Sie eine Notiz ein und ziehen Sie sie auf den gewünschten Tag. Vorhandene Notizen lassen sich ebenso verschieben.',
        actionHint: 'Auf Touch-Geräten verschieben Sie Notizen bequem über die Datumsauswahl.',
      },
      fr: {
        title: 'Glisser-déposer dans le calendrier',
        where: 'Barre supérieure · Calendrier → Note rapide',
        description:
          'Écrivez une note et faites-la glisser vers le jour souhaité. Les notes existantes se déplacent aussi par glisser-déposer.',
        actionHint: 'Sur écran tactile, utilisez le sélecteur de date intégré pour déplacer une note.',
      },
      es: {
        title: 'Arrastrar y soltar en calendario',
        where: 'Barra superior · Calendario → Nota rápida',
        description:
          'Escribe una nota y arrástrala al día que quieras. También puedes mover notas existentes entre días.',
        actionHint: 'En pantallas táctiles, usa el selector de fecha para mover notas al instante.',
      },
    },
  },
  {
    id: 'feat-file-dnd-zoom',
    sinceVersion: '1.3.0',
    selector: '[data-tour="new-note-fab"]',
    viewMode: 'grid',
    icon: 'paperclip',
    copy: {
      tr: {
        title: 'Sürükle-Bırak Ek & Görsel Yakınlaştırma',
        where: 'Not Kartları ve Not Düzenleyici',
        description:
          'Bilgisayardan fotoğraf veya dosyaları doğrudan bir not kartının ya da açık not düzenleyicinin üzerine bırakarak ekleyin.',
        actionHint: 'Eklenen görsele tıklayıp fare tekerleği, çift tık veya iki parmakla (5×’e kadar) yakınlaştırıp kaydırabilirsiniz.',
      },
      en: {
        title: 'File Drop & Image Zoom',
        where: 'Note Cards & Note Editor',
        description:
          'Drag files or photos straight from your computer onto any note card or inside the open editor to attach them.',
        actionHint: 'Tap an attached image to zoom (up to 5×) and pan with mouse wheel, double-click, or pinch.',
      },
      de: {
        title: 'Datei-Drop & Bild-Zoom',
        where: 'Notizkarten & Notiz-Editor',
        description:
          'Ziehen Sie Dateien oder Fotos direkt vom Computer auf eine Notizkarte oder in den offenen Editor.',
        actionHint: 'Klicken Sie auf ein Bild zum Zoomen (bis 5×) per Mausrad, Doppelklick oder Zwei-Finger-Geste.',
      },
      fr: {
        title: 'Dépôt de fichiers & Zoom image',
        where: 'Cartes de note & Éditeur',
        description:
          'Faites glisser des fichiers ou photos directement depuis votre ordinateur sur une carte ou dans l’éditeur.',
        actionHint: 'Touchez une image pour zoomer (jusqu’à 5×) via molette, double-clic ou pincement.',
      },
      es: {
        title: 'Soltar archivos y Zoom de imagen',
        where: 'Tarjetas de nota y Editor',
        description:
          'Arrastra archivos o fotos directamente desde tu ordenador sobre cualquier tarjeta o dentro del editor.',
        actionHint: 'Toca una imagen para hacer zoom (hasta 5×) con la rueda, doble clic o pellizco.',
      },
    },
  },
  {
    id: 'core-search-filters',
    sinceVersion: '1.1.0',
    selector: '[data-tour="search-bar"]',
    viewMode: 'grid',
    icon: 'search',
    copy: {
      tr: {
        title: 'Anlık Arama ve Filtreler',
        where: 'Üst arama çubuğu ve yanındaki “Filtre” düğmesi',
        description:
          'Not başlığı, içerik veya liste maddelerinde anında arama yapın. Filtre düğmesinden renk, kategori, klasör (Arşiv/Çöp) ve sıralama seçin.',
        actionHint: 'Sağdaki Renk Grupları görünümüyle tüm notlarınızı renklerine göre sütunlarda inceleyebilirsiniz.',
      },
      en: {
        title: 'Instant Search & Filters',
        where: 'Search bar & “Filters” button beside it',
        description:
          'Search titles, text, and checklist items in real time. Open Filters for color, category, Archive/Trash, and sorting.',
        actionHint: 'Switch to Color Groups to browse your notes organized by color.',
      },
      de: {
        title: 'Sofortsuche & Filter',
        where: 'Suchleiste und „Filter“-Schaltfläche',
        description:
          'Durchsuchen Sie Titel, Texte und Checklisten in Echtzeit. Filter bieten Farbe, Kategorie, Archiv/Papierkorb und Sortierung.',
        actionHint: 'Wechseln Sie zu Farbgruppen für eine übersichtliche Farbsortierung.',
      },
      fr: {
        title: 'Recherche & Filtres rapides',
        where: 'Barre de recherche et bouton « Filtres »',
        description:
          'Recherchez instantanément dans les titres, textes et listes. Utilisez Filtres pour couleur, catégorie, Archives/Corbeille et tri.',
        actionHint: 'Passez en Groupes de couleurs pour organiser vos notes visuellement.',
      },
      es: {
        title: 'Búsqueda y filtros',
        where: 'Barra de búsqueda y botón “Filtros”',
        description:
          'Busca al instante en títulos, contenido y listas. Usa Filtros para color, categoría, Archivo/Papelera y orden.',
        actionHint: 'Cambia a Grupos de color para ver tus notas organizadas por tono.',
      },
    },
  },
  {
    id: 'feat-themes-settings',
    sinceVersion: '1.3.0',
    selector: '[data-tour="settings-btn"]',
    actionType: 'open-settings-general',
    icon: 'palette',
    copy: {
      tr: {
        title: 'Temalar, Duvar Kağıdı ve Google Yedekleme',
        where: 'Sağ üst · “Ayarlar” düğmesi',
        description:
          '7 hazır tema, özel vurgu ve arka plan rengi, desen veya özel duvar kağıdı görseli (opaklık & bulanıklık), 5 dil ve Google Drive yedekleme burada yer alır.',
        actionHint: 'Tüm yedekleriniz Google Drive’da otomatik olarak “RenkNot Yedekleri” klasöründe toplanır.',
        actionLabel: 'Ayarları Aç',
      },
      en: {
        title: 'Themes, Wallpaper & Google Backup',
        where: 'Top right · “Settings” button',
        description:
          'Customize 7 theme presets, accent & background colors, pattern or uploaded wallpapers (opacity & blur), 5 languages, and Google Drive sync.',
        actionHint: 'All backups are organized inside the “RenkNot Yedekleri” folder in your Google Drive.',
        actionLabel: 'Open Settings',
      },
      de: {
        title: 'Designs, Hintergrund & Google-Backup',
        where: 'Oben rechts · „Einstellungen“',
        description:
          '7 Design-Vorlagen, Akzent- & Hintergrundfarben, Muster oder eigenes Hintergrundbild (Deckkraft & Unschärfe), 5 Sprachen und Google Drive.',
        actionHint: 'Alle Backups werden automatisch im Ordner „RenkNot Yedekleri“ gespeichert.',
        actionLabel: 'Einstellungen öffnen',
      },
      fr: {
        title: 'Thèmes, fond d’écran & Sauvegarde',
        where: 'En haut à droite · « Paramètres »',
        description:
          '7 thèmes, couleurs personnalisées, fonds d’écran (motifs ou image avec opacité/flou), 5 langues et synchronisation Google Drive.',
        actionHint: 'Toutes vos sauvegardes sont rangées dans le dossier « RenkNot Yedekleri ».',
        actionLabel: 'Ouvrir Paramètres',
      },
      es: {
        title: 'Temas, fondos y copia en Google',
        where: 'Arriba a la derecha · “Ajustes”',
        description:
          'Personaliza 7 temas, colores de acento/fondo, patrones o imagen propia (opacidad y desenfoque), 5 idiomas y Google Drive.',
        actionHint: 'Todas las copias se guardan en la carpeta “RenkNot Yedekleri” de tu Drive.',
        actionLabel: 'Abrir Ajustes',
      },
    },
  },
  {
    id: 'core-help-btn',
    sinceVersion: '1.3.0',
    selector: '[data-tour="guide-btn"]',
    icon: 'help',
    copy: {
      tr: {
        title: 'Rehberi İstediğiniz Zaman Açın',
        where: 'Sağ üst · “?” Yardım düğmesi',
        description:
          'Nerede ne olduğunu unutursanız bu simgeye veya Ayarlar → Genel bölümündeki rehber düğmesine dokunarak yönergeyi tekrar başlatabilirsiniz.',
        actionHint: '“Bir daha gösterme” işaretlenmediği sürece her yeni güncellemede yeni özellikler otomatik olarak burada gösterilir.',
      },
      en: {
        title: 'Reopen This Guide Anytime',
        where: 'Top right · “?” Help button',
        description:
          'Tap this icon anytime—or use Settings → General—to replay the interactive walkthrough.',
        actionHint: 'Unless you check “Don’t show again”, future updates automatically spotlight new features here.',
      },
      de: {
        title: 'Anleitung jederzeit öffnen',
        where: 'Oben rechts · „?“-Hilfesymbol',
        description:
          'Tippen Sie jederzeit hier oder unter Einstellungen → Allgemein, um die interaktive Tour erneut zu starten.',
        actionHint: 'Solange „Nicht mehr anzeigen“ nicht aktiviert ist, werden neue Funktionen nach jedem Update automatisch gezeigt.',
      },
      fr: {
        title: 'Rouvrir le guide à tout moment',
        where: 'En haut à droite · Bouton « ? »',
        description:
          'Touchez cette icône ou passez par Paramètres → Général pour relancer la visite interactive.',
        actionHint: 'Sauf si vous cochez « Ne plus afficher », les nouveautés de chaque mise à jour seront présentées ici.',
      },
      es: {
        title: 'Reabrir esta guía cuando quieras',
        where: 'Arriba a la derecha · Botón “?”',
        description:
          'Pulsa este icono o ve a Ajustes → General para repetir la guía interactiva.',
        actionHint: 'Mientras no marques “No volver a mostrar”, cada actualización destacará aquí sus novedades.',
      },
    },
  },
];

const GUIDE_UI_STRINGS: Record<AppLanguage, GuideUiStrings> = {
  tr: {
    badgeNew: 'YENİ',
    badgeGuide: 'REHBER',
    whatsNewBanner: (version, count) => `v${version} ile ${count} yeni özellik hazır`,
    showAllSteps: (count) => `Tüm rehber (${count})`,
    showNewOnly: (count) => `Sadece yenilikler (${count})`,
    whereLabel: 'Nerede',
    dontShowAgain: 'Bir daha gösterme',
    dontShowHint: 'İsterseniz üstteki ? düğmesinden veya Ayarlar’dan tekrar açabilirsiniz.',
    skip: 'Kapat',
    back: 'Geri',
    next: 'İleri',
    finish: 'Tamamla',
    close: 'Rehberi kapat',
    settingsCardTitle: 'Uygulama Rehberi (Nasıl Kullanılır?)',
    settingsCardDesc: 'Özelliklerin yerini ve kullanımını ekranda adım adım gösteren etkileşimli yönerge.',
    btnStartFullTour: 'Tüm Rehberi Başlat',
    btnStartNewTour: (v) => `v${v} Yeniliklerini Göster`,
    autoShowToggleTitle: 'Güncellemelerde rehberi otomatik göster',
    autoShowToggleDesc: 'Kapalıysa yalnızca ? simgesinden veya buradan elle açılır.',
    headerHelpTooltip: 'Nasıl Kullanılır? (Uygulama Rehberi)',
    drawerHelpLabel: 'Uygulama Rehberi',
  },
  en: {
    badgeNew: 'NEW',
    badgeGuide: 'GUIDE',
    whatsNewBanner: (version, count) => `${count} new features in v${version}`,
    showAllSteps: (count) => `Full guide (${count})`,
    showNewOnly: (count) => `What’s new (${count})`,
    whereLabel: 'Where',
    dontShowAgain: 'Don’t show again',
    dontShowHint: 'You can reopen it anytime from the ? button or Settings.',
    skip: 'Close',
    back: 'Back',
    next: 'Next',
    finish: 'Done',
    close: 'Close guide',
    settingsCardTitle: 'App Guide (How to Use)',
    settingsCardDesc: 'Interactive walkthrough spotlighting where features live and how to use them.',
    btnStartFullTour: 'Start Full Guide',
    btnStartNewTour: (v) => `Show v${v} New Features`,
    autoShowToggleTitle: 'Auto-show guide on updates',
    autoShowToggleDesc: 'When off, open it manually from ? or this panel.',
    headerHelpTooltip: 'How to Use (App Guide)',
    drawerHelpLabel: 'App Guide',
  },
  de: {
    badgeNew: 'NEU',
    badgeGuide: 'GUIDE',
    whatsNewBanner: (version, count) => `${count} neue Funktionen in v${version}`,
    showAllSteps: (count) => `Gesamter Guide (${count})`,
    showNewOnly: (count) => `Nur Neuheiten (${count})`,
    whereLabel: 'Wo',
    dontShowAgain: 'Nicht mehr anzeigen',
    dontShowHint: 'Jederzeit über das ?-Symbol oder die Einstellungen erneut öffnen.',
    skip: 'Schließen',
    back: 'Zurück',
    next: 'Weiter',
    finish: 'Fertig',
    close: 'Guide schließen',
    settingsCardTitle: 'App-Guide (So funktioniert’s)',
    settingsCardDesc: 'Interaktive Schritt-für-Schritt-Anleitung direkt auf den Schaltflächen.',
    btnStartFullTour: 'Gesamten Guide starten',
    btnStartNewTour: (v) => `v${v}-Neuheiten zeigen`,
    autoShowToggleTitle: 'Guide bei Updates automatisch zeigen',
    autoShowToggleDesc: 'Wenn deaktiviert, nur manuell über ? oder hier öffnen.',
    headerHelpTooltip: 'So funktioniert’s (App-Guide)',
    drawerHelpLabel: 'App-Guide',
  },
  fr: {
    badgeNew: 'NOUVEAU',
    badgeGuide: 'GUIDE',
    whatsNewBanner: (version, count) => `${count} nouveautés dans la v${version}`,
    showAllSteps: (count) => `Guide complet (${count})`,
    showNewOnly: (count) => `Nouveautés (${count})`,
    whereLabel: 'Où',
    dontShowAgain: 'Ne plus afficher',
    dontShowHint: 'Vous pouvez le rouvrir à tout moment via ? ou Paramètres.',
    skip: 'Fermer',
    back: 'Retour',
    next: 'Suivant',
    finish: 'Terminer',
    close: 'Fermer le guide',
    settingsCardTitle: 'Guide de l’application',
    settingsCardDesc: 'Parcours interactif indiquant où trouver et utiliser chaque fonctionnalité.',
    btnStartFullTour: 'Lancer le guide complet',
    btnStartNewTour: (v) => `Voir les nouveautés v${v}`,
    autoShowToggleTitle: 'Afficher automatiquement aux mises à jour',
    autoShowToggleDesc: 'Désactivé : ouverture manuelle via ? ou ici.',
    headerHelpTooltip: 'Comment utiliser (Guide)',
    drawerHelpLabel: 'Guide',
  },
  es: {
    badgeNew: 'NUEVO',
    badgeGuide: 'GUÍA',
    whatsNewBanner: (version, count) => `${count} novedades en v${version}`,
    showAllSteps: (count) => `Guía completa (${count})`,
    showNewOnly: (count) => `Solo novedades (${count})`,
    whereLabel: 'Dónde',
    dontShowAgain: 'No volver a mostrar',
    dontShowHint: 'Puedes abrirla cuando quieras desde ? o en Ajustes.',
    skip: 'Cerrar',
    back: 'Atrás',
    next: 'Siguiente',
    finish: 'Listo',
    close: 'Cerrar guía',
    settingsCardTitle: 'Guía de uso de la app',
    settingsCardDesc: 'Recorrido interactivo que señala dónde está cada función y cómo usarla.',
    btnStartFullTour: 'Iniciar guía completa',
    btnStartNewTour: (v) => `Ver novedades v${v}`,
    autoShowToggleTitle: 'Mostrar automáticamente en actualizaciones',
    autoShowToggleDesc: 'Si está desactivado, ábrela manualmente desde ? o aquí.',
    headerHelpTooltip: 'Cómo usar (Guía)',
    drawerHelpLabel: 'Guía',
  },
};

export function getGuideUiStrings(lang?: AppLanguage): GuideUiStrings {
  return GUIDE_UI_STRINGS[resolveLanguage(lang)];
}

export function getStepIdsForVersion(versionName: string): string[] {
  const clean = versionName.trim() || '1.3.0';
  return GUIDE_STEPS.filter((s) => compareVersions(s.sinceVersion, clean) === 0).map((s) => s.id);
}

/**
 * Returns whether the guide should auto-open after an update or on first launch,
 * and which mode ('full' | 'whats-new') fits best.
 */
export function evaluateAutoGuideLaunch(
  currentVersion: string,
  state: GuideState
): { shouldOpen: boolean; mode: 'full' | 'whats-new'; newStepIds: string[] } {
  const cleanVersion = currentVersion.trim() || '1.3.0';
  const unseenSteps = GUIDE_STEPS.filter((s) => !state.seenStepIds.includes(s.id));
  const versionUpdated =
    state.lastSeenVersion === null || compareVersions(cleanVersion, state.lastSeenVersion) > 0;

  if (state.dontShowAgain) {
    return { shouldOpen: false, mode: 'whats-new', newStepIds: [] };
  }

  // Brand new user (never seen guide on any version)
  if (state.lastSeenVersion === null) {
    return {
      shouldOpen: true,
      mode: 'full',
      newStepIds: GUIDE_STEPS.filter((s) => compareVersions(s.sinceVersion, cleanVersion) === 0).map(
        (s) => s.id
      ),
    };
  }

  // App updated OR brand-new feature guide step added since last visit
  if (versionUpdated || unseenSteps.length > 0) {
    const relevantNewIds =
      unseenSteps.length > 0
        ? unseenSteps.map((s) => s.id)
        : GUIDE_STEPS.filter((s) => compareVersions(s.sinceVersion, cleanVersion) === 0).map(
            (s) => s.id
          );

    return {
      shouldOpen: true,
      mode: relevantNewIds.length > 0 ? 'whats-new' : 'full',
      newStepIds: relevantNewIds,
    };
  }

  return { shouldOpen: false, mode: 'full', newStepIds: [] };
}
