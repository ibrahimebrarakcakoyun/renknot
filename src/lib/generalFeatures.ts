import { AppLanguage } from '../types/note';
import { resolveLanguage } from './i18n';

export type FeatureCategoryIcon =
  | 'notes'
  | 'voice'
  | 'alarm'
  | 'platform'
  | 'cloud';

export interface GeneralFeatureCategory {
  id: string;
  icon: FeatureCategoryIcon;
  title: string;
  items: {
    title: string;
    description: string;
  }[];
}

const FEATURES_BY_LANG: Record<AppLanguage, GeneralFeatureCategory[]> = {
  tr: [
    {
      id: 'workspace',
      icon: 'notes',
      title: 'Projeler & Diyagram Stüdyosu',
      items: [
        {
          title: 'Proje Bazlı Çalışma Alanları',
          description: 'Notlarınızı ve diyagramlarınızı renkli proje kartları altında toplayın; proje içinden doğrudan yeni not açın veya mevcut notları bağlayın.',
        },
        {
          title: 'Tam Ekran Diyagram ve Beyaz Tahta Stüdyosu',
          description: 'Proje bazlı veya bağımsız diyagramları PC ve mobilde tam ekran, ızgaralı/noktalı/düz tuvalde verimli şekilde düzenleyin.',
        },
        {
          title: '16 Araçlı Özelleştirilebilir Araç Çubuğu',
          description: 'Tuvalde Ara, Otomatik Oluştur, Seç/Taşı, El/Kaydır, Yapışkan Not, Şekiller (Üçgen dahil), Metin, Ok/Bağlantı, Çerçeve, Görsel & Çıkartma, Kalem, Fosforlu Kalem, Silgi, Mini Tablo, Kod Bloğu ve Yorum Pinleri. Araçları gizleyip sıralayabilir ve çubuğu sola veya alta alabilirsiniz.',
        },
        {
          title: 'Manuel & %100 Çevrimdışı Otomatik Diyagram',
          description: 'Metin/ana hat, not veya projeden internet olmadan otomatik Akış Şeması ya da Zihin Haritası üretin; geri al/yinele (Ctrl+Z / Ctrl+Y), boyutlandırma ve SVG/PNG dışa aktarma dahildir.',
        },
      ],
    },
    {
      id: 'notes',
      icon: 'notes',
      title: 'Notlar, Temalar & Tasarım',
      items: [
        {
          title: '9 Renkli Not ve Kontrol Listeleri',
          description: 'Metin notlarını ve madde işaretli listeleri renklere göre ayırın; ızgara, liste veya renk grubu görünümüyle düzenleyin.',
        },
        {
          title: 'Kişiselleştirilebilir Temalar & Duvar Kağıdı',
          description: '7 hazır tema önayarı, özel vurgu ve arka plan rengi, 8 hazır desen veya cihazınızdan özel duvar kağıdı görseli (opaklık ve bulanıklık ayarlı).',
        },
        {
          title: 'İlk Cümleden Otomatik Başlık & Çizgili Kağıt',
          description: 'Başlık boş bırakıldığında ilk cümle otomatik başlık olur; çizgili kağıt, 3 yazı boyutu ve 5 dilde dinamik kategoriler.',
        },
        {
          title: 'Zifiri Karanlık (OLED Siyah) Tema & Yeni “R” Logosu',
          description: 'OLED ekranlara uygun gerçek #000000 siyah tema ve mobil, masaüstü ile web genelinde bütünleşik yeni RenkNot “R” logosu.',
        },
        {
          title: 'Tam 5 Dil Desteği',
          description: 'Türkçe, English, Deutsch, Français ve Español dilleri arasında tüm menü ve varsayılan kategorilerle anında geçiş.',
        },
      ],
    },
    {
      id: 'voice',
      icon: 'voice',
      title: 'Sesli Not, Dosya Ekleri & Görsel Yakınlaştırma',
      items: [
        {
          title: 'Bilgisayardan Sürükle-Bırak Ek Ekleme',
          description: 'Bilgisayardaki fotoğraf veya dosyaları doğrudan not kartının üzerine ya da açık not düzenleyiciye sürükleyip bırakarak ekleyin.',
        },
        {
          title: 'Görsel Yakınlaştırma ve Kaydırma (0.5×–5×)',
          description: 'Eklenen görsellere tıklayıp fare tekerleği, çift tık, iki parmakla yakınlaştırma (pinch) veya +/-/sıfırla düğmeleriyle inceleyin.',
        },
        {
          title: 'Hızlı, Arka Plan Sesli Not & Yerel Çeviri',
          description: 'Kilit ekranı, hızlı ayarlar kutucuğu veya widget üzerinden kayıt alın; cihaz içi Whisper desteğiyle çevrimdışı metne çevirin.',
        },
        {
          title: 'Yerel Ek Depolama',
          description: 'Notlarınıza yerel olarak 200 MB’a kadar fotoğraf, belge ve ses kaydı ekleyin.',
        },
      ],
    },
    {
      id: 'alarm',
      icon: 'alarm',
      title: 'Hatırlatıcı & Sürükle-Bırak Takvim',
      items: [
        {
          title: 'Takvimde Sürükle-Bırak Hızlı Not & Taşıma',
          description: 'Takvim ekranındaki hızlı not kutusundan not yazıp istediğiniz güne sürükleyin; mevcut notları da sürükle-bırak veya tarih seçiciyle başka günlere taşıyın.',
        },
        {
          title: 'Onaylı Tarih, Saat ve Dakika Seçici',
          description: 'Tarih, saat (00–23) ve dakikayı (00–59) tek tek seçin; değişiklikler yalnızca “Onayla” ile devreye girer.',
        },
        {
          title: 'İptal Edene Kadar Çalan Alarm & Esnek Tekrar',
          description: 'Tek seferlik, günlük, haftalık, aylık veya aralıklı planlar; kalıcı mod siz kapatana kadar sesli uyarı vermeye devam eder.',
        },
      ],
    },
    {
      id: 'platform',
      icon: 'platform',
      title: 'Masaüstü, Mobil, Web / PWA & Rehber',
      items: [
        {
          title: 'Etkileşimli Kullanım Rehberi (“Nasıl Kullanılır?”)',
          description: 'Özelliklerin yerini doğrudan düğmeleri aydınlatıp gösteren adım adım yönerge; “Bir daha gösterme” işaretlenene kadar güncellemelerde yeni özellikleri otomatik vurgular.',
        },
        {
          title: 'Windows Masaüstü Widget’ı & Otomatik Başlama',
          description: 'Her zaman diğer pencerelerin üstünde kalan hızlı masaüstü widget’ı ve bilgisayar açılışında otomatik başlama desteği.',
        },
        {
          title: 'Ayrılmış Güncelleme & Hakkında Deneyimi',
          description: 'Tam ekran Ayarlar’da Güncelleme indirmeleri ve Hakkında (mevcut sürüm, rehber, sürüm geçmişi ve genel özellikler) temiz iki sekmede sunulur.',
        },
      ],
    },
    {
      id: 'cloud',
      icon: 'cloud',
      title: 'Yedekleme & Gizlilik',
      items: [
        {
          title: 'Çevrimdışı Öncelikli Çalışma',
          description: 'Hesap bağlamadan tüm notlarınız, projeleriniz, diyagramlarınız, dosyalarınız ve hatırlatıcılarınız cihazınızda yerel olarak saklanır.',
        },
        {
          title: 'Google Drive “RenkNot Yedekleri” Klasörü',
          description: 'İsteğe bağlı Google hesabınızı bağladığınızda tüm not, proje, diyagram yedekleri ve ekler tek klasörde otomatik toplanır.',
        },
        {
          title: 'PIN Kilidi, Arşiv ve Çöp Kutusu',
          description: 'Özel notları PIN ile kilitleyin; arşiv ve çöp kutusu klasörleriyle düzenli tutun.',
        },
      ],
    },
  ],
  en: [
    {
      id: 'workspace',
      icon: 'notes',
      title: 'Projects & Diagram Studio',
      items: [
        {
          title: 'Project Workspaces',
          description: 'Organize notes and diagrams inside color-coded project cards; create new notes or link existing ones directly inside a project.',
        },
        {
          title: 'Full-Screen Diagram & Whiteboard Studio',
          description: 'Work comfortably edge-to-edge on PC and mobile with grid, dots, or blank canvas backgrounds.',
        },
        {
          title: 'Customizable 16-Tool Whiteboard Rail',
          description: 'Search, Auto Generate, Select, Hand/Pan, Sticky Note, Shapes (incl. Triangle), Text, Arrow, Frame, Image & Stickers, Pen, Highlighter, Eraser, Mini Table, Code Block, and Comment Pins. Hide, reorder, or dock left/bottom.',
        },
        {
          title: 'Manual & 100% Offline Auto Diagrams',
          description: 'Generate Flowcharts or Mind Maps from text, notes, or projects offline; includes undo/redo (Ctrl+Z/Y), resizing, layers, and SVG/PNG export.',
        },
      ],
    },
    {
      id: 'notes',
      icon: 'notes',
      title: 'Notes, Themes & Design',
      items: [
        {
          title: '9 Colored Notes & Checklists',
          description: 'Organize text notes and checklists by color across grid, list, or color-grouped views.',
        },
        {
          title: 'Customizable Themes & Wallpapers',
          description: '7 theme presets, custom accent & background colors, 8 patterns, or uploaded custom wallpaper with opacity and blur controls.',
        },
        {
          title: 'Auto-Title & Lined Paper',
          description: 'Uses the first sentence as title when empty; lined paper, 3 font sizes, and localized preset categories.',
        },
        {
          title: 'Pitch-Black OLED Dark Theme & New “R” Logo',
          description: 'True #000000 dark mode and unified RenkNot “R” logo across web, mobile, and desktop.',
        },
        {
          title: 'Full 5-Language Support',
          description: 'Instant switching between Türkçe, English, Deutsch, Français, and Español.',
        },
      ],
    },
    {
      id: 'voice',
      icon: 'voice',
      title: 'Voice, File Drop & Image Zoom',
      items: [
        {
          title: 'Desktop Drag-and-Drop Attachments',
          description: 'Drop files or photos straight from your computer onto any note card or into the open note editor.',
        },
        {
          title: 'Interactive Image Zoom & Pan (0.5×–5×)',
          description: 'Inspect attached images with mouse wheel, double-click, pinch-to-zoom, drag pan, and +/-/reset controls.',
        },
        {
          title: 'Quick & Background Voice Capture',
          description: 'Record from lock screen, quick tile, or widget and transcribe offline using local Whisper support.',
        },
        {
          title: 'Local Attachment Storage',
          description: 'Attach images, documents, and audio clips locally up to 200 MB.',
        },
      ],
    },
    {
      id: 'alarm',
      icon: 'alarm',
      title: 'Reminders & Drag-and-Drop Calendar',
      items: [
        {
          title: 'Calendar Drag & Drop Notes',
          description: 'Write a quick note right inside the calendar and drag it onto any day; drag existing notes between days or use the date picker.',
        },
        {
          title: 'Confirm-Gated Date & Time Picker',
          description: 'Pick exact date, hour (00–23), and minute (00–59); edits stay in draft until you press Confirm.',
        },
        {
          title: 'Persistent Alarms & Flexible Repeats',
          description: 'Once, daily, weekly, monthly, or interval alerts that keep ringing until explicitly canceled.',
        },
      ],
    },
    {
      id: 'platform',
      icon: 'platform',
      title: 'Desktop, Mobile, Web / PWA & Guide',
      items: [
        {
          title: 'Interactive App Guide (“How to Use”)',
          description: 'Step-by-step spotlight walkthrough pointing to real buttons; automatically highlights new features after updates until dismissed.',
        },
        {
          title: 'Windows Always-On-Top Widget',
          description: 'Pin a quick widget above other windows and optionally launch RenkNot at Windows startup.',
        },
        {
          title: 'Dedicated Updates & About Tabs',
          description: 'Full-screen Settings separates Updates from About (current version, guide, changelog, and general features).',
        },
      ],
    },
    {
      id: 'cloud',
      icon: 'cloud',
      title: 'Backup & Privacy',
      items: [
        {
          title: 'Offline-First Storage',
          description: 'Use every core feature without an account; notes, projects, diagrams, and media stay on your device.',
        },
        {
          title: 'Google Drive “RenkNot Yedekleri” Folder',
          description: 'Connect Google to automatically sync notes, projects, diagrams, and attachments inside one Drive folder.',
        },
        {
          title: 'PIN Lock, Archive & Trash',
          description: 'Lock sensitive notes with a PIN and keep everything tidy with Archive and Trash folders.',
        },
      ],
    },
  ],
  de: [
    {
      id: 'workspace',
      icon: 'notes',
      title: 'Projekte & Diagramm-Studio',
      items: [
        {
          title: 'Projekt-Arbeitsbereiche',
          description: 'Notizen und Diagramme in farblich markierten Projekten bündeln und direkt verknüpfen.',
        },
        {
          title: 'Vollbild-Diagramm & Whiteboard',
          description: 'Auf PC und Mobilgerät im Vollbild mit Raster-, Punkt- oder leerem Hintergrund arbeiten.',
        },
        {
          title: 'Anpassbare 16-Werkzeug-Leiste',
          description: 'Suche, Auto-Erstellung, Auswahl, Hand, Haftnotiz, Formen (inkl. Dreieck), Text, Pfeil, Rahmen, Bild & Sticker, Stift, Textmarker, Radierer, Mini-Tabelle, Code-Block und Kommentar-Pins.',
        },
        {
          title: 'Manuell & 100 % Offline-Automatik',
          description: 'Flussdiagramme und Mindmaps offline aus Text, Notiz oder Projekt erzeugen; Rückgängig/Wiederholen und SVG/PNG-Export.',
        },
      ],
    },
    {
      id: 'notes',
      icon: 'notes',
      title: 'Notizen, Designs & Darstellung',
      items: [
        {
          title: '9 Farben & Checklisten',
          description: 'Textnotizen und Checklisten farbig sortieren – als Raster, Liste oder Farbgruppen.',
        },
        {
          title: 'Individuelle Designs & Hintergrundbild',
          description: '7 Design-Vorlagen, Akzent-/Hintergrundfarben, 8 Muster oder eigenes Hintergrundbild (Deckkraft & Unschärfe).',
        },
        {
          title: 'Auto-Titel & Linienpapier',
          description: 'Erster Satz als Titel, optionales Linienpapier, 3 Schriftgrößen und übersetzte Standardkategorien.',
        },
        {
          title: 'Tiefschwarzes OLED-Design & neues „R“-Logo',
          description: 'Echtes #000000-Schwarz und einheitliches RenkNot-Logo auf Web, Mobil und Desktop.',
        },
        {
          title: '5 Sprachen vollständig übersetzt',
          description: 'Sofortiger Wechsel zwischen Türkçe, English, Deutsch, Français und Español.',
        },
      ],
    },
    {
      id: 'voice',
      icon: 'voice',
      title: 'Sprachnotizen, Datei-Drop & Bild-Zoom',
      items: [
        {
          title: 'Drag & Drop vom Computer',
          description: 'Dateien oder Fotos direkt auf eine Notizkarte oder in den offenen Editor ziehen.',
        },
        {
          title: 'Bild-Zoom & Verschieben (0.5×–5×)',
          description: 'Bilder per Mausrad, Doppelklick, Zwei-Finger-Geste oder +/-/Reset betrachten.',
        },
        {
          title: 'Hintergrund-Sprachaufnahme & Whisper',
          description: 'Aufnehmen über Sperrbildschirm, Kachel oder Widget und offline transkribieren.',
        },
        {
          title: 'Lokaler Anhang-Speicher',
          description: 'Bis zu 200 MB an Fotos, Dokumenten und Audiodateien lokal speichern.',
        },
      ],
    },
    {
      id: 'alarm',
      icon: 'alarm',
      title: 'Erinnerungen & Drag-&-Drop-Kalender',
      items: [
        {
          title: 'Kalender Drag & Drop',
          description: 'Schnellnotiz direkt im Kalender schreiben und auf einen Tag ziehen; vorhandene Notizen ebenso verschieben.',
        },
        {
          title: 'Bestätigte Datums- & Zeitauswahl',
          description: 'Datum, Stunde (00–23) und Minute (00–59) frei wählen – aktiv erst nach Bestätigen.',
        },
        {
          title: 'Dauerhafte Alarme',
          description: 'Wiederholte Erinnerungen ertönen im gewählten Intervall bis zum manuellen Abbrechen.',
        },
      ],
    },
    {
      id: 'platform',
      icon: 'platform',
      title: 'Desktop, Mobil, Web / PWA & Guide',
      items: [
        {
          title: 'Interaktiver App-Guide',
          description: 'Schritt-für-Schritt-Anleitung direkt auf den Schaltflächen; zeigt Neuheiten nach Updates bis „Nicht mehr anzeigen“.',
        },
        {
          title: 'Windows-Widget & Autostart',
          description: 'Immer im Vordergrund liegendes Widget sowie optionaler Start mit Windows.',
        },
        {
          title: 'Getrennte Tabs: Updates & Info',
          description: 'Vollbild-Einstellungen trennen Updates sauber von Info (Version, Guide, Verlauf & Funktionen).',
        },
      ],
    },
    {
      id: 'cloud',
      icon: 'cloud',
      title: 'Sicherung & Datenschutz',
      items: [
        {
          title: 'Offline zuerst',
          description: 'Alle Kernfunktionen funktionieren ohne Konto; Daten bleiben lokal auf dem Gerät.',
        },
        {
          title: 'Google-Drive-Ordner „RenkNot Yedekleri“',
          description: 'Notizen, Projekte, Diagramme und Anhänge werden automatisch in einem Drive-Ordner gesichert.',
        },
        {
          title: 'PIN-Sperre, Archiv & Papierkorb',
          description: 'Private Notizen mit PIN schützen und sauber organisieren.',
        },
      ],
    },
  ],
  fr: [
    {
      id: 'workspace',
      icon: 'notes',
      title: 'Projets & Studio de Diagrammes',
      items: [
        {
          title: 'Espaces de projet',
          description: 'Regroupez notes et diagrammes dans des projets colorés et reliez vos notes en un clic.',
        },
        {
          title: 'Diagramme & Tableau blanc plein écran',
          description: 'Travaillez en plein écran sur PC et mobile avec fond grille, points ou vierge.',
        },
        {
          title: 'Barre personnalisable à 16 outils',
          description: 'Recherche, Auto, Sélection, Main, Post-it, Formes (triangle inclus), Texte, Flèche, Cadre, Image & Stickers, Stylo, Surligneur, Gomme, Mini-tableau, Code et Commentaires.',
        },
        {
          title: 'Manuel & Automatique 100 % hors ligne',
          description: 'Générez organigrammes ou cartes mentales depuis un texte, une note ou un projet avec annulation/rétablissement et export SVG/PNG.',
        },
      ],
    },
    {
      id: 'notes',
      icon: 'notes',
      title: 'Notes, Thèmes & Design',
      items: [
        {
          title: '9 couleurs & listes',
          description: 'Classez vos notes texte et listes par couleur en grille, liste ou groupes.',
        },
        {
          title: 'Thèmes & fonds d’écran personnalisables',
          description: '7 thèmes, couleurs d’accent/fond, 8 motifs ou image personnalisée (opacité et flou).',
        },
        {
          title: 'Titre automatique & papier ligné',
          description: 'Première phrase comme titre, fond ligné, 3 tailles et catégories traduites.',
        },
        {
          title: 'Thème sombre OLED & nouveau logo « R »',
          description: 'Vrai fond #000000 et logo RenkNot « R » unifié sur Web, mobile et bureau.',
        },
        {
          title: 'Multilingue complet (5 langues)',
          description: 'Bascule instantanée entre Türkçe, English, Deutsch, Français et Español.',
        },
      ],
    },
    {
      id: 'voice',
      icon: 'voice',
      title: 'Voix, Dépôt de fichiers & Zoom image',
      items: [
        {
          title: 'Glisser-déposer depuis l’ordinateur',
          description: 'Déposez des photos ou fichiers directement sur une carte de note ou dans l’éditeur.',
        },
        {
          title: 'Zoom & déplacement d’image (0.5×–5×)',
          description: 'Zoomez avec la molette, le double-clic, le pincement ou les boutons +/-/réinitialiser.',
        },
        {
          title: 'Dictée rapide & Whisper local',
          description: 'Enregistrez depuis l’écran verrouillé ou le widget et transcrivez hors ligne.',
        },
        {
          title: 'Stockage local des pièces jointes',
          description: 'Ajoutez localement jusqu’à 200 Mo de photos, documents et enregistrements audio.',
        },
      ],
    },
    {
      id: 'alarm',
      icon: 'alarm',
      title: 'Rappels & Calendrier glisser-déposer',
      items: [
        {
          title: 'Glisser-déposer dans le calendrier',
          description: 'Écrivez une note rapide dans le calendrier et glissez-la sur un jour ; déplacez aussi les notes existantes.',
        },
        {
          title: 'Sélecteur date/heure confirmé',
          description: 'Choisissez date, heure (00–23) et minute (00–59) ; activé uniquement après confirmation.',
        },
        {
          title: 'Alarmes persistantes',
          description: 'Les alertes se répètent à l’intervalle choisi jusqu’à annulation manuelle.',
        },
      ],
    },
    {
      id: 'platform',
      icon: 'platform',
      title: 'Bureau, Mobile, Web / PWA & Guide',
      items: [
        {
          title: 'Guide interactif de l’application',
          description: 'Parcours pas à pas éclairant les vrais boutons ; présente les nouveautés à chaque mise à jour.',
        },
        {
          title: 'Widget Windows & démarrage auto',
          description: 'Widget toujours au premier plan et lancement automatique avec Windows.',
        },
        {
          title: 'Onglets séparés : Mises à jour & À propos',
          description: 'Paramètres plein écran séparant clairement Mises à jour et À propos (version, guide, historique, fonctionnalités).',
        },
      ],
    },
    {
      id: 'cloud',
      icon: 'cloud',
      title: 'Sauvegarde & Confidentialité',
      items: [
        {
          title: 'Hors ligne par défaut',
          description: 'Tout fonctionne sans compte ; vos notes, projets et diagrammes restent sur votre appareil.',
        },
        {
          title: 'Dossier Google Drive « RenkNot Yedekleri »',
          description: 'Notes, projets, diagrammes et fichiers sont regroupés dans un seul dossier Drive.',
        },
        {
          title: 'Verrou PIN, Archive & Corbeille',
          description: 'Protégez vos notes privées par code PIN et gardez votre espace rangé.',
        },
      ],
    },
  ],
  es: [
    {
      id: 'workspace',
      icon: 'notes',
      title: 'Proyectos y Estudio de Diagramas',
      items: [
        {
          title: 'Espacios de proyecto',
          description: 'Organiza notas y diagramas en tarjetas de proyecto con color y vinculación directa.',
        },
        {
          title: 'Diagramas y Pizarra a pantalla completa',
          description: 'Trabaja a pantalla completa en PC y móvil con fondo de cuadrícula, puntos o en blanco.',
        },
        {
          title: 'Barra personalizable de 16 herramientas',
          description: 'Buscar, Auto, Seleccionar, Mano, Nota adhesiva, Formas (triángulo), Texto, Flecha, Marco, Imagen y Stickers, Lápiz, Resaltador, Borrador, Mini tabla, Código y Comentarios.',
        },
        {
          title: 'Manual y Automático 100 % sin conexión',
          description: 'Genera diagramas de flujo o mapas mentales desde texto, nota o proyecto con deshacer/rehacer y exportación SVG/PNG.',
        },
      ],
    },
    {
      id: 'notes',
      icon: 'notes',
      title: 'Notas, Temas y Diseño',
      items: [
        {
          title: '9 colores y listas',
          description: 'Organiza notas de texto y listas por color en vista de cuadrícula, lista o grupos.',
        },
        {
          title: 'Temas y fondos personalizables',
          description: '7 temas, colores de acento/fondo, 8 patrones o imagen propia con opacidad y desenfoque.',
        },
        {
          title: 'Título automático y papel rayado',
          description: 'Usa la primera frase como título, fondo rayado, 3 tamaños y categorías traducidas.',
        },
        {
          title: 'Tema oscuro OLED y nuevo logo “R”',
          description: 'Negro real #000000 y nuevo logo RenkNot “R” unificado en Web, móvil y escritorio.',
        },
        {
          title: 'Soporte completo en 5 idiomas',
          description: 'Cambia al instante entre Türkçe, English, Deutsch, Français y Español.',
        },
      ],
    },
    {
      id: 'voice',
      icon: 'voice',
      title: 'Voz, Soltar archivos y Zoom de imagen',
      items: [
        {
          title: 'Arrastrar archivos desde el ordenador',
          description: 'Suelta fotos o archivos directamente sobre una tarjeta o dentro del editor abierto.',
        },
        {
          title: 'Zoom y desplazamiento de imagen (0.5×–5×)',
          description: 'Inspecciona imágenes con rueda, doble clic, pellizco o botones +/-/restablecer.',
        },
        {
          title: 'Captura rápida y Whisper local',
          description: 'Graba desde pantalla de bloqueo o widget y transcribe sin conexión.',
        },
        {
          title: 'Almacenamiento local de adjuntos',
          description: 'Adjunta imágenes, documentos y audio localmente hasta 200 MB.',
        },
      ],
    },
    {
      id: 'alarm',
      icon: 'alarm',
      title: 'Recordatorios y Calendario arrastrable',
      items: [
        {
          title: 'Arrastrar y soltar en calendario',
          description: 'Escribe una nota rápida y arrástrala al día deseado; mueve notas existentes entre días.',
        },
        {
          title: 'Selector de fecha y hora confirmado',
          description: 'Elige fecha, hora (00–23) y minuto (00–59); solo se activa al pulsar Confirmar.',
        },
        {
          title: 'Alarmas persistentes',
          description: 'Las alertas siguen sonando en el intervalo elegido hasta que las canceles.',
        },
      ],
    },
    {
      id: 'platform',
      icon: 'platform',
      title: 'Escritorio, Móvil, Web / PWA y Guía',
      items: [
        {
          title: 'Guía interactiva (“Cómo usar”)',
          description: 'Recorrido que ilumina los botones reales; destaca novedades tras cada actualización hasta ocultarla.',
        },
        {
          title: 'Widget de Windows e inicio automático',
          description: 'Widget siempre visible encima de otras ventanas e inicio automático con Windows.',
        },
        {
          title: 'Pestañas separadas: Actualizaciones y Acerca de',
          description: 'Ajustes a pantalla completa separa Actualizaciones de Acerca de (versión, guía, historial y funciones).',
        },
      ],
    },
    {
      id: 'cloud',
      icon: 'cloud',
      title: 'Copia de seguridad y privacidad',
      items: [
        {
          title: 'Sin conexión por defecto',
          description: 'Funciona sin cuenta; tus notas, proyectos y diagramas permanecen en tu dispositivo.',
        },
        {
          title: 'Carpeta Google Drive “RenkNot Yedekleri”',
          description: 'Todas las copias de notas, proyectos, diagramas y adjuntos se reúnen en una carpeta.',
        },
        {
          title: 'Bloqueo PIN, Archivo y Papelera',
          description: 'Protege notas privadas con PIN y mantén todo ordenado.',
        },
      ],
    },
  ],
};

export function getGeneralFeatures(lang?: AppLanguage): GeneralFeatureCategory[] {
  return FEATURES_BY_LANG[resolveLanguage(lang)];
}
