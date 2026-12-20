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
      id: 'notes',
      icon: 'notes',
      title: 'Notlar & Tasarım',
      items: [
        {
          title: '9 Renkli Not ve Kontrol Listeleri',
          description: 'Metin notlarını ve madde işaretli listeleri renklere göre ayırın; ızgara, liste veya renk grubu görünümüyle düzenleyin.',
        },
        {
          title: 'İlk Cümleden Otomatik Başlık',
          description: 'Başlık boş bırakıldığında ilk cümleyi veya ilk liste maddesini otomatik olarak başlık yapar.',
        },
        {
          title: 'Çizgili Kağıt ve Yazı Boyutu',
          description: 'Not içi çizgili kağıt görünümü, 3 farklı yazı boyutu ve özel kategori/etiket yönetimi.',
        },
        {
          title: 'Zifiri Karanlık (OLED Siyah) Tema',
          description: 'OLED ekranlarda göz yormayan gerçek #000000 siyah tema ve sade, hızlı arayüz.',
        },
        {
          title: 'Çoklu Dil Desteği',
          description: 'Türkçe, English, Deutsch, Français ve Español dilleri arasında anında geçiş.',
        },
      ],
    },
    {
      id: 'voice',
      icon: 'voice',
      title: 'Sesli Not & Dosya Ekleri',
      items: [
        {
          title: 'Hızlı ve Arka Plan Sesli Not',
          description: 'Uygulamayı açmadan kilit ekranı, hızlı ayarlar kutucuğu veya widget üzerinden ses kaydı alıp metne çevirin.',
        },
        {
          title: 'Yerel Ses-Metin Çevirisi',
          description: 'Cihaz içi Whisper desteği sayesinde internet olmadan ses kayıtlarını yazıya dökün.',
        },
        {
          title: 'Fotoğraf ve Dosya Ekleri',
          description: 'Notlarınıza yerel olarak 200 MB’a kadar fotoğraf, belge ve ses kaydı ekleyin.',
        },
      ],
    },
    {
      id: 'alarm',
      icon: 'alarm',
      title: 'Hatırlatıcı & Takvim',
      items: [
        {
          title: 'Onaylı Tarih, Saat ve Dakika Seçici',
          description: 'Tarih, saat (00–23) ve dakikayı (00–59) tek tek seçin; değişiklikler yalnızca “Onayla” ile devreye girer.',
        },
        {
          title: 'İptal Edene Kadar Çalan Alarm',
          description: 'Kalıcı hatırlatıcı modu, siz kapatana kadar belirlediğiniz aralıklarla sesli uyarı vermeye devam eder.',
        },
        {
          title: 'Esnek Tekrar ve Dahili Takvim',
          description: 'Tek seferlik, günlük, haftalık, aylık veya aralıklı planlar; tüm not ve hatırlatıcılar tek takvimde.',
        },
      ],
    },
    {
      id: 'platform',
      icon: 'platform',
      title: 'Masaüstü, Mobil & Web / PWA',
      items: [
        {
          title: 'Windows Masaüstü Widget’ı',
          description: 'Her zaman diğer pencerelerin üstünde kalan, istediğinizde kapatılabilen hızlı masaüstü widget’ı ve otomatik başlama desteği.',
        },
        {
          title: 'Bütünleşik Uygulama Simgeleri',
          description: 'Windows, Android (uyarlanabilir simge + OLED açılış ekranı) ve Web/PWA için tek tip özel RenkNot tasarımı.',
        },
        {
          title: 'Otomatik Güncelleme Kontrolü',
          description: 'Sürüm yeniliklerini tam ekran veya Ayarlar → Güncelleme bölümünden tüm geçmişiyle inceleyin.',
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
          description: 'Hesap bağlamadan tüm notlarınız, dosyalarınız ve hatırlatıcılarınız cihazınızda yerel olarak saklanır.',
        },
        {
          title: 'İsteğe Bağlı Google Drive & Takvim',
          description: 'İsterseniz Google hesabınızı bağlayarak notlarınızı Drive’a yedekleyin ve Google Takvim ile eşitleyin.',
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
      id: 'notes',
      icon: 'notes',
      title: 'Notes & Design',
      items: [
        {
          title: '9 Colored Notes & Checklists',
          description: 'Organize text notes and checklists by color across grid, list, or color-grouped views.',
        },
        {
          title: 'Auto-Title from First Sentence',
          description: 'When the title is empty, the first sentence or checklist item becomes the title automatically.',
        },
        {
          title: 'Lined Paper & Font Sizing',
          description: 'Optional lined paper backdrop, 3 font sizes, and custom categories/tags.',
        },
        {
          title: 'Pitch-Black OLED Dark Theme',
          description: 'True #000000 dark mode crafted for high contrast and comfortable night reading.',
        },
        {
          title: 'Multi-Language Support',
          description: 'Instant switching between Türkçe, English, Deutsch, Français, and Español.',
        },
      ],
    },
    {
      id: 'voice',
      icon: 'voice',
      title: 'Voice Notes & Attachments',
      items: [
        {
          title: 'Quick & Background Voice Capture',
          description: 'Record and transcribe voice notes directly from lock screen, quick tile, or widget without opening the app.',
        },
        {
          title: 'On-Device Transcription',
          description: 'Convert recordings to text offline using local Whisper support.',
        },
        {
          title: 'Photos & File Attachments',
          description: 'Attach images, documents, and audio clips locally up to 200 MB.',
        },
      ],
    },
    {
      id: 'alarm',
      icon: 'alarm',
      title: 'Reminders & Calendar',
      items: [
        {
          title: 'Confirm-Gated Date & Time Picker',
          description: 'Pick exact date, hour (00–23), and minute (00–59); edits stay in draft until you press Confirm.',
        },
        {
          title: 'Persistent Alarms Until Canceled',
          description: 'Repeating alerts keep ringing at your chosen interval until you explicitly cancel them.',
        },
        {
          title: 'Flexible Repeats & Calendar View',
          description: 'Once, daily, weekly, monthly, or custom intervals—all visualized in one calendar.',
        },
      ],
    },
    {
      id: 'platform',
      icon: 'platform',
      title: 'Desktop, Mobile & Web / PWA',
      items: [
        {
          title: 'Windows Always-On-Top Widget',
          description: 'Pin a quick widget above other windows and optionally launch RenkNot at Windows startup.',
        },
        {
          title: 'Unified App Icons',
          description: 'Matching RenkNot icon artwork across Windows, Android adaptive icons/splash, and Web/PWA.',
        },
        {
          title: 'Full Update History',
          description: 'Review every release in reverse chronological order full screen or in Settings → Updates.',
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
          description: 'Use every core feature without an account; notes and media stay safely on your device.',
        },
        {
          title: 'Optional Google Drive & Calendar',
          description: 'Connect Google whenever you want Drive backups and two-way Calendar integration.',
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
      id: 'notes',
      icon: 'notes',
      title: 'Notizen & Design',
      items: [
        {
          title: '9 Farben & Checklisten',
          description: 'Textnotizen und Checklisten farbig sortieren – als Raster, Liste oder Farbgruppen.',
        },
        {
          title: 'Automatischer Titel',
          description: 'Ohne Titel wird der erste Satz oder erste Listenpunkt automatisch als Titel übernommen.',
        },
        {
          title: 'Linienpapier & Schriftgröße',
          description: 'Optionales Linienpapier, 3 Schriftgrößen und eigene Kategorien.',
        },
        {
          title: 'Tiefschwarzes OLED-Design',
          description: 'Echtes #000000-Schwarz für hohen Kontrast und augenschonendes Arbeiten.',
        },
        {
          title: 'Mehrsprachige Oberfläche',
          description: 'Sofortiger Wechsel zwischen Türkçe, English, Deutsch, Français und Español.',
        },
      ],
    },
    {
      id: 'voice',
      icon: 'voice',
      title: 'Sprachnotizen & Anhänge',
      items: [
        {
          title: 'Hintergrund-Sprachaufnahme',
          description: 'Aufnehmen und transkribieren über Sperrbildschirm, Kachel oder Widget ohne die App zu öffnen.',
        },
        {
          title: 'Lokale Transkription',
          description: 'Sprachaufnahmen offline mit lokalem Whisper direkt in Text umwandeln.',
        },
        {
          title: 'Fotos & Dateianhänge',
          description: 'Bis zu 200 MB an Fotos, Dokumenten und Audiodateien lokal speichern.',
        },
      ],
    },
    {
      id: 'alarm',
      icon: 'alarm',
      title: 'Erinnerungen & Kalender',
      items: [
        {
          title: 'Bestätigte Datums- & Zeitauswahl',
          description: 'Datum, Stunde (00–23) und Minute (00–59) frei wählen – aktiv erst nach Bestätigen.',
        },
        {
          title: 'Dauerhafte Alarme',
          description: 'Wiederholte Erinnerungen ertönen im gewählten Intervall bis zum manuellen Abbrechen.',
        },
        {
          title: 'Flexible Wiederholungen',
          description: 'Einmalig, täglich, wöchentlich, monatlich oder in eigenen Abständen mit Kalenderansicht.',
        },
      ],
    },
    {
      id: 'platform',
      icon: 'platform',
      title: 'Desktop, Mobil & Web / PWA',
      items: [
        {
          title: 'Windows-Widget & Autostart',
          description: 'Immer im Vordergrund liegendes Widget sowie optionaler Start mit Windows.',
        },
        {
          title: 'Einheitliches App-Icon',
          description: 'Abgestimmtes RenkNot-Icon für Windows, Android (inkl. OLED-Startbildschirm) und PWA.',
        },
        {
          title: 'Vollständiger Versionsverlauf',
          description: 'Alle Versionen von neu nach alt im Vollbild oder unter Einstellungen → Updates.',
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
          title: 'Optionale Google-Anbindung',
          description: 'Auf Wunsch Sicherung in Google Drive und Abgleich mit Google Kalender.',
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
      id: 'notes',
      icon: 'notes',
      title: 'Notes & Design',
      items: [
        {
          title: '9 couleurs & listes',
          description: 'Classez vos notes texte et listes par couleur en grille, liste ou groupes.',
        },
        {
          title: 'Titre automatique',
          description: 'Si le titre est vide, la première phrase ou le premier élément devient le titre.',
        },
        {
          title: 'Papier ligné & taille de police',
          description: 'Fond ligné optionnel, 3 tailles de texte et catégories personnalisées.',
        },
        {
          title: 'Thème sombre OLED noir pur',
          description: 'Vrai fond #000000 pour un contraste élevé et un confort visuel optimal.',
        },
        {
          title: 'Multilingue complet',
          description: 'Bascule instantanée entre Türkçe, English, Deutsch, Français et Español.',
        },
      ],
    },
    {
      id: 'voice',
      icon: 'voice',
      title: 'Voix & Pièces jointes',
      items: [
        {
          title: 'Dictée rapide en arrière-plan',
          description: 'Enregistrez et transcrivez depuis l’écran verrouillé, la tuile rapide ou le widget.',
        },
        {
          title: 'Transcription locale',
          description: 'Convertissez la voix en texte hors ligne grâce à Whisper local.',
        },
        {
          title: 'Photos & fichiers',
          description: 'Ajoutez localement jusqu’à 200 Mo de photos, documents et enregistrements audio.',
        },
      ],
    },
    {
      id: 'alarm',
      icon: 'alarm',
      title: 'Rappels & Calendrier',
      items: [
        {
          title: 'Sélecteur date/heure confirmé',
          description: 'Choisissez date, heure (00–23) et minute (00–59) ; activé uniquement après confirmation.',
        },
        {
          title: 'Alarmes persistantes',
          description: 'Les alertes se répètent à l’intervalle choisi jusqu’à annulation manuelle.',
        },
        {
          title: 'Répétitions & calendrier intégré',
          description: 'Unique, quotidien, hebdomadaire, mensuel ou personnalisé dans un seul calendrier.',
        },
      ],
    },
    {
      id: 'platform',
      icon: 'platform',
      title: 'Bureau, Mobile & Web / PWA',
      items: [
        {
          title: 'Widget Windows & démarrage auto',
          description: 'Widget toujours au premier plan et lancement automatique avec Windows.',
        },
        {
          title: 'Icônes unifiées',
          description: 'Identité visuelle RenkNot identique sur Windows, Android et Web/PWA.',
        },
        {
          title: 'Historique complet',
          description: 'Consultez toutes les versions de la plus récente à la plus ancienne.',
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
          description: 'Tout fonctionne sans compte ; vos notes restent sur votre appareil.',
        },
        {
          title: 'Google Drive & Agenda optionnels',
          description: 'Connectez Google à tout moment pour sauvegarder et synchroniser vos événements.',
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
      id: 'notes',
      icon: 'notes',
      title: 'Notas y Diseño',
      items: [
        {
          title: '9 colores y listas',
          description: 'Organiza notas de texto y listas por color en vista de cuadrícula, lista o grupos.',
        },
        {
          title: 'Título automático',
          description: 'Si dejas el título vacío, la primera frase o tarea se usa automáticamente.',
        },
        {
          title: 'Papel rayado y tamaño de fuente',
          description: 'Fondo rayado opcional, 3 tamaños de texto y categorías personalizadas.',
        },
        {
          title: 'Tema oscuro OLED negro puro',
          description: 'Negro real #000000 con alto contraste para cuidar la vista.',
        },
        {
          title: 'Soporte multilingüe',
          description: 'Cambia al instante entre Türkçe, English, Deutsch, Français y Español.',
        },
      ],
    },
    {
      id: 'voice',
      icon: 'voice',
      title: 'Notas de voz y adjuntos',
      items: [
        {
          title: 'Captura rápida en segundo plano',
          description: 'Graba y transcribe desde pantalla de bloqueo, acceso rápido o widget sin abrir la app.',
        },
        {
          title: 'Transcripción local',
          description: 'Convierte audio en texto sin conexión gracias a Whisper local.',
        },
        {
          title: 'Fotos y archivos',
          description: 'Adjunta imágenes, documentos y audio localmente hasta 200 MB.',
        },
      ],
    },
    {
      id: 'alarm',
      icon: 'alarm',
      title: 'Recordatorios y Calendario',
      items: [
        {
          title: 'Selector de fecha y hora confirmado',
          description: 'Elige fecha, hora (00–23) y minuto (00–59); solo se activa al pulsar Confirmar.',
        },
        {
          title: 'Alarmas persistentes',
          description: 'Las alertas siguen sonando en el intervalo elegido hasta que las canceles.',
        },
        {
          title: 'Repeticiones y calendario',
          description: 'Una vez, diario, semanal, mensual o por intervalos en un único calendario.',
        },
      ],
    },
    {
      id: 'platform',
      icon: 'platform',
      title: 'Escritorio, Móvil y Web / PWA',
      items: [
        {
          title: 'Widget de Windows e inicio automático',
          description: 'Widget siempre visible encima de otras ventanas e inicio automático con Windows.',
        },
        {
          title: 'Iconos unificados',
          description: 'Diseño de icono RenkNot unificado en Windows, Android (con splash OLED) y Web/PWA.',
        },
        {
          title: 'Historial completo',
          description: 'Consulta todas las versiones ordenadas de la más reciente a la más antigua.',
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
          description: 'Funciona sin cuenta; tus notas y archivos permanecen en tu dispositivo.',
        },
        {
          title: 'Google Drive y Calendario opcionales',
          description: 'Conecta Google cuando quieras respaldar en Drive o sincronizar eventos.',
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
