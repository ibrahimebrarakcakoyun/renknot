import { AppLanguage } from '../types/note';

export interface LanguageOption {
  code: AppLanguage;
  nativeName: string;
  flag: string;
  locale: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'tr', nativeName: 'Türkçe', flag: '🇹🇷', locale: 'tr-TR' },
  { code: 'en', nativeName: 'English', flag: '🇬🇧', locale: 'en-US' },
  { code: 'de', nativeName: 'Deutsch', flag: '🇩🇪', locale: 'de-DE' },
  { code: 'fr', nativeName: 'Français', flag: '🇫🇷', locale: 'fr-FR' },
  { code: 'es', nativeName: 'Español', flag: '🇪🇸', locale: 'es-ES' },
];

export function resolveLanguage(lang?: string | null): AppLanguage {
  if (lang === 'en' || lang === 'de' || lang === 'fr' || lang === 'es' || lang === 'tr') {
    return lang;
  }
  return 'tr';
}

export function getLocaleForLanguage(lang?: AppLanguage): string {
  const resolved = resolveLanguage(lang);
  return LANGUAGE_OPTIONS.find((l) => l.code === resolved)?.locale ?? 'tr-TR';
}

export interface TranslationDict {
  // Common / Header / Nav
  notes: string;
  calendar: string;
  reminders: string;
  settings: string;
  filters: string;
  searchPlaceholder: string;
  newNote: string;
  quickVoice: string;
  textNote: string;
  checklistNote: string;
  voiceNote: string;
  done: string;
  close: string;
  cancel: string;
  save: string;
  menu: string;
  darkTheme: string;
  lightTheme: string;
  emptyTrash: string;
  noNotesTitle: string;
  noNotesSubtitle: string;
  untitledNote: string;
  lockedNote: string;
  // Folders / Views
  folderNotes: string;
  folderArchive: string;
  folderTrash: string;
  // Settings Tabs & Controls
  settingsTitle: string;
  tabGeneral: string;
  tabSync: string;
  tabUpdates: string;
  languageTitle: string;
  languageDesc: string;
  themeTitle: string;
  pitchBlackNote: string;
  autoTitleTitle: string;
  autoTitleDesc: string;
  morningEveningTitle: string;
  morningTime: string;
  eveningTime: string;
  on: string;
  off: string;
  checkUpdates: string;
  checkingUpdates: string;
  releaseNotesTitle: string;
  fullScreen: string;
  // Reminder Date/Time Picker
  reminderTitle: string;
  dateLabel: string;
  startDateLabel: string;
  timeAndMinuteLabel: string;
  startTimeLabel: string;
  today: string;
  tomorrow: string;
  hour: string;
  minute: string;
  customDateTime: string;
  quickPresets: string;
  scheduleOnce: string;
  scheduleDaily: string;
  scheduleWeekly: string;
  scheduleMonthly: string;
  scheduleInterval: string;
  // Release Notes Modal
  updatedTitle: string;
  updatedSubtitle: string;
  showInSettings: string;
  letsStart: string;
  // Widget
  widgetNewNote: string;
  widgetQuickVoice: string;
  widgetEmpty: string;
  widgetOpenMain: string;
  widgetClose: string;
  // Downloads / Install
  downloadsLabel: string;
}

const TR: TranslationDict = {
  notes: 'Notlar',
  calendar: 'Takvim',
  reminders: 'Hatırlatmalar',
  settings: 'Ayarlar',
  filters: 'Filtreler',
  searchPlaceholder: 'Notlarda, listelerde veya kategorilerde ara...',
  newNote: 'Yeni Not',
  quickVoice: 'Hızlı Sesli Not',
  textNote: 'Metin Notu',
  checklistNote: 'Kontrol Listesi',
  voiceNote: 'Sesli Not',
  done: 'Tamam',
  close: 'Kapat',
  cancel: 'İptal',
  save: 'Kaydet',
  menu: 'Menü',
  darkTheme: 'Karanlık Tema (Zifiri Siyah)',
  lightTheme: 'Açık Tema',
  emptyTrash: 'Çöp Kutusunu Boşalt',
  noNotesTitle: 'Henüz not bulunamadı',
  noNotesSubtitle: 'Sağ alttaki “Yeni Not” veya “Hızlı Sesli Not” butonuyla hemen başlayın.',
  untitledNote: 'Başlıksız Not',
  lockedNote: 'Kilitli Not',
  folderNotes: 'Aktif Notlar',
  folderArchive: 'Arşiv',
  folderTrash: 'Çöp Kutusu',
  settingsTitle: 'Ayarlar ve Yedekleme',
  tabGeneral: 'Genel',
  tabSync: 'Google Eşitleme',
  tabUpdates: 'Güncelleme',
  languageTitle: 'Uygulama Dili',
  languageDesc: 'Arayüz, menüler ve tarih/saat seçici dilini değiştirin',
  themeTitle: 'Tema Görünümü',
  pitchBlackNote: 'Karanlık tema OLED ekranlara uygun zifiri siyah (#000000) olarak ayarlanır',
  autoTitleTitle: 'İlk Cümleyi Otomatik Başlık Yap',
  autoTitleDesc: 'Not başlığı boş bırakıldığında ilk cümleyi veya ilk liste maddesini başlık olarak kullanır',
  morningEveningTitle: 'Sabah / Akşam Saatleri ve Hatırlatıcı',
  morningTime: 'Sabah Saati',
  eveningTime: 'Akşam Saati',
  on: 'Açık',
  off: 'Kapalı',
  checkUpdates: 'Güncellemeleri Denetle',
  checkingUpdates: 'Kontrol Ediliyor...',
  releaseNotesTitle: 'Sürüm Notları',
  fullScreen: 'Tam Ekran',
  reminderTitle: 'Hatırlatıcı',
  dateLabel: 'Tarih',
  startDateLabel: 'Başlangıç Tarihi',
  timeAndMinuteLabel: 'Saat ve Dakika',
  startTimeLabel: 'Başlangıç Saati ve Dakikası',
  today: 'Bugün',
  tomorrow: 'Yarın',
  hour: 'Saat',
  minute: 'Dakika',
  customDateTime: 'Özel Tarih & Saat Seç',
  quickPresets: 'Hızlı Kısayollar (İsteğe Bağlı)',
  scheduleOnce: 'Tek Seferlik',
  scheduleDaily: 'Her Gün',
  scheduleWeekly: 'Belirli Günler',
  scheduleMonthly: 'Her Ay',
  scheduleInterval: 'Sürekli Aralık',
  updatedTitle: 'RenkNot Güncellendi',
  updatedSubtitle: 'Yeni özellikler, tasarım yenilemesi ve tüm iyileştirmeler',
  showInSettings: 'Ayarlar → Güncelleme’de Göster',
  letsStart: 'Tamam, Başlayalım',
  widgetNewNote: 'Yeni Not',
  widgetQuickVoice: 'Hızlı Ses',
  widgetEmpty: 'Henüz not yok. Yukarıdan hızlıca yeni not veya sesli not ekleyebilirsiniz.',
  widgetOpenMain: 'Ana Pencereyi Aç',
  widgetClose: 'Widget’ı Kapat',
  downloadsLabel: 'Kurulum Dosyaları ve Güncelleme',
};

const EN: TranslationDict = {
  notes: 'Notes',
  calendar: 'Calendar',
  reminders: 'Reminders',
  settings: 'Settings',
  filters: 'Filters',
  searchPlaceholder: 'Search notes, checklists, or categories...',
  newNote: 'New Note',
  quickVoice: 'Quick Voice',
  textNote: 'Text Note',
  checklistNote: 'Checklist',
  voiceNote: 'Voice Note',
  done: 'Done',
  close: 'Close',
  cancel: 'Cancel',
  save: 'Save',
  menu: 'Menu',
  darkTheme: 'Dark Theme (Pitch Black)',
  lightTheme: 'Light Theme',
  emptyTrash: 'Empty Trash',
  noNotesTitle: 'No notes yet',
  noNotesSubtitle: 'Tap “New Note” or “Quick Voice” in the bottom-right corner to get started.',
  untitledNote: 'Untitled Note',
  lockedNote: 'Locked Note',
  folderNotes: 'Active Notes',
  folderArchive: 'Archive',
  folderTrash: 'Trash',
  settingsTitle: 'Settings & Backup',
  tabGeneral: 'General',
  tabSync: 'Google Sync',
  tabUpdates: 'Updates',
  languageTitle: 'App Language',
  languageDesc: 'Choose the display language for menus, buttons, and reminders',
  themeTitle: 'Appearance Theme',
  pitchBlackNote: 'Dark mode uses true OLED pitch black (#000000)',
  autoTitleTitle: 'Auto-Title From First Sentence',
  autoTitleDesc: 'Automatically uses the first sentence or checklist item when title is left blank',
  morningEveningTitle: 'Morning / Evening Times & Reminder',
  morningTime: 'Morning Time',
  eveningTime: 'Evening Time',
  on: 'On',
  off: 'Off',
  checkUpdates: 'Check for Updates',
  checkingUpdates: 'Checking...',
  releaseNotesTitle: 'Release Notes',
  fullScreen: 'Full Screen',
  reminderTitle: 'Reminder',
  dateLabel: 'Date',
  startDateLabel: 'Start Date',
  timeAndMinuteLabel: 'Hour & Minute',
  startTimeLabel: 'Start Hour & Minute',
  today: 'Today',
  tomorrow: 'Tomorrow',
  hour: 'Hour',
  minute: 'Minute',
  customDateTime: 'Custom Date & Time',
  quickPresets: 'Quick Shortcuts (Optional)',
  scheduleOnce: 'Once',
  scheduleDaily: 'Daily',
  scheduleWeekly: 'Weekly',
  scheduleMonthly: 'Monthly',
  scheduleInterval: 'Interval',
  updatedTitle: 'RenkNot Updated',
  updatedSubtitle: 'New features, visual improvements, and release highlights',
  showInSettings: 'Show in Settings → Updates',
  letsStart: 'Got It, Let’s Go',
  widgetNewNote: 'New Note',
  widgetQuickVoice: 'Quick Voice',
  widgetEmpty: 'No notes yet. Add a note or voice memo from the buttons above.',
  widgetOpenMain: 'Open Main Window',
  widgetClose: 'Close Widget',
  downloadsLabel: 'Installers & Updates',
};

const DE: TranslationDict = {
  notes: 'Notizen',
  calendar: 'Kalender',
  reminders: 'Erinnerungen',
  settings: 'Einstellungen',
  filters: 'Filter',
  searchPlaceholder: 'In Notizen, Listen oder Kategorien suchen...',
  newNote: 'Neue Notiz',
  quickVoice: 'Schnell-Sprache',
  textNote: 'Textnotiz',
  checklistNote: 'Checkliste',
  voiceNote: 'Sprachnotiz',
  done: 'Fertig',
  close: 'Schließen',
  cancel: 'Abbrechen',
  save: 'Speichern',
  menu: 'Menü',
  darkTheme: 'Dunkles Design (Tiefschwarz)',
  lightTheme: 'Helles Design',
  emptyTrash: 'Papierkorb leeren',
  noNotesTitle: 'Keine Notizen gefunden',
  noNotesSubtitle: 'Starten Sie über „Neue Notiz“ oder „Schnell-Sprache“ unten rechts.',
  untitledNote: 'Unbenannte Notiz',
  lockedNote: 'Gesperrte Notiz',
  folderNotes: 'Aktive Notizen',
  folderArchive: 'Archiv',
  folderTrash: 'Papierkorb',
  settingsTitle: 'Einstellungen & Sicherung',
  tabGeneral: 'Allgemein',
  tabSync: 'Google-Sync',
  tabUpdates: 'Updates',
  languageTitle: 'App-Sprache',
  languageDesc: 'Sprache für Menüs, Schaltflächen und Erinnerungen wählen',
  themeTitle: 'Farbschema',
  pitchBlackNote: 'Der Dunkelmodus nutzt echtes OLED-Tiefschwarz (#000000)',
  autoTitleTitle: 'Ersten Satz als Titel nutzen',
  autoTitleDesc: 'Verwendet automatisch den ersten Satz, wenn kein Titel eingegeben wurde',
  morningEveningTitle: 'Morgen- / Abendzeiten & Erinnerung',
  morningTime: 'Morgenzeit',
  eveningTime: 'Abendzeit',
  on: 'Ein',
  off: 'Aus',
  checkUpdates: 'Nach Updates suchen',
  checkingUpdates: 'Prüfe...',
  releaseNotesTitle: 'Versionshinweise',
  fullScreen: 'Vollbild',
  reminderTitle: 'Erinnerung',
  dateLabel: 'Datum',
  startDateLabel: 'Startdatum',
  timeAndMinuteLabel: 'Stunde & Minute',
  startTimeLabel: 'Startzeit',
  today: 'Heute',
  tomorrow: 'Morgen',
  hour: 'Stunde',
  minute: 'Minute',
  customDateTime: 'Eigenes Datum & Uhrzeit',
  quickPresets: 'Schnellwahl (Optional)',
  scheduleOnce: 'Einmalig',
  scheduleDaily: 'Täglich',
  scheduleWeekly: 'Wöchentlich',
  scheduleMonthly: 'Monatlich',
  scheduleInterval: 'Intervall',
  updatedTitle: 'RenkNot aktualisiert',
  updatedSubtitle: 'Neue Funktionen, Design-Updates und Verbesserungen',
  showInSettings: 'In Einstellungen → Updates öffnen',
  letsStart: 'Verstanden, los geht’s',
  widgetNewNote: 'Neue Notiz',
  widgetQuickVoice: 'Sprache',
  widgetEmpty: 'Noch keine Notizen. Erstellen Sie oben schnell eine Notiz.',
  widgetOpenMain: 'Hauptfenster öffnen',
  widgetClose: 'Widget schließen',
  downloadsLabel: 'Downloads & Updates',
};

const FR: TranslationDict = {
  notes: 'Notes',
  calendar: 'Calendrier',
  reminders: 'Rappels',
  settings: 'Paramètres',
  filters: 'Filtres',
  searchPlaceholder: 'Rechercher dans les notes, listes ou catégories...',
  newNote: 'Nouvelle note',
  quickVoice: 'Mémo vocal',
  textNote: 'Note texte',
  checklistNote: 'Liste',
  voiceNote: 'Note vocale',
  done: 'Terminé',
  close: 'Fermer',
  cancel: 'Annuler',
  save: 'Enregistrer',
  menu: 'Menu',
  darkTheme: 'Thème sombre (Noir pur)',
  lightTheme: 'Thème clair',
  emptyTrash: 'Vider la corbeille',
  noNotesTitle: 'Aucune note trouvée',
  noNotesSubtitle: 'Utilisez « Nouvelle note » ou « Mémo vocal » en bas à droite.',
  untitledNote: 'Note sans titre',
  lockedNote: 'Note verrouillée',
  folderNotes: 'Notes actives',
  folderArchive: 'Archive',
  folderTrash: 'Corbeille',
  settingsTitle: 'Paramètres et sauvegarde',
  tabGeneral: 'Général',
  tabSync: 'Sync Google',
  tabUpdates: 'Mises à jour',
  languageTitle: 'Langue de l’application',
  languageDesc: 'Choisissez la langue de l’interface et des rappels',
  themeTitle: 'Thème d’affichage',
  pitchBlackNote: 'Le mode sombre utilise un noir OLED pur (#000000)',
  autoTitleTitle: 'Titre automatique (1ère phrase)',
  autoTitleDesc: 'Utilise automatiquement la première phrase si le titre est vide',
  morningEveningTitle: 'Heures Matin / Soir et rappels',
  morningTime: 'Heure du matin',
  eveningTime: 'Heure du soir',
  on: 'Activé',
  off: 'Désactivé',
  checkUpdates: 'Vérifier les mises à jour',
  checkingUpdates: 'Vérification...',
  releaseNotesTitle: 'Notes de version',
  fullScreen: 'Plein écran',
  reminderTitle: 'Rappel',
  dateLabel: 'Date',
  startDateLabel: 'Date de début',
  timeAndMinuteLabel: 'Heure et minute',
  startTimeLabel: 'Heure de début',
  today: 'Aujourd’hui',
  tomorrow: 'Demain',
  hour: 'Heure',
  minute: 'Minute',
  customDateTime: 'Date et heure personnalisées',
  quickPresets: 'Raccourcis rapides (Optionnel)',
  scheduleOnce: 'Une fois',
  scheduleDaily: 'Chaque jour',
  scheduleWeekly: 'Jours choisis',
  scheduleMonthly: 'Chaque mois',
  scheduleInterval: 'Intervalle',
  updatedTitle: 'RenkNot mis à jour',
  updatedSubtitle: 'Nouveautés, refonte visuelle et améliorations',
  showInSettings: 'Voir dans Paramètres → Mises à jour',
  letsStart: 'C’est parti',
  widgetNewNote: 'Nouvelle note',
  widgetQuickVoice: 'Vocal',
  widgetEmpty: 'Aucune note. Ajoutez une note ou un mémo ci-dessus.',
  widgetOpenMain: 'Ouvrir la fenêtre principale',
  widgetClose: 'Fermer le widget',
  downloadsLabel: 'Installateurs & Mises à jour',
};

const ES: TranslationDict = {
  notes: 'Notas',
  calendar: 'Calendario',
  reminders: 'Recordatorios',
  settings: 'Ajustes',
  filters: 'Filtros',
  searchPlaceholder: 'Buscar en notas, listas o categorías...',
  newNote: 'Nueva nota',
  quickVoice: 'Voz rápida',
  textNote: 'Nota de texto',
  checklistNote: 'Lista',
  voiceNote: 'Nota de voz',
  done: 'Listo',
  close: 'Cerrar',
  cancel: 'Cancelar',
  save: 'Guardar',
  menu: 'Menú',
  darkTheme: 'Tema oscuro (Negro puro)',
  lightTheme: 'Tema claro',
  emptyTrash: 'Vaciar papelera',
  noNotesTitle: 'No hay notas todavía',
  noNotesSubtitle: 'Toca «Nueva nota» o «Voz rápida» en la esquina inferior derecha.',
  untitledNote: 'Nota sin título',
  lockedNote: 'Nota bloqueada',
  folderNotes: 'Notas activas',
  folderArchive: 'Archivo',
  folderTrash: 'Papelera',
  settingsTitle: 'Ajustes y copia de seguridad',
  tabGeneral: 'General',
  tabSync: 'Sync Google',
  tabUpdates: 'Actualizaciones',
  languageTitle: 'Idioma de la aplicación',
  languageDesc: 'Elige el idioma para menús, botones y recordatorios',
  themeTitle: 'Tema visual',
  pitchBlackNote: 'El modo oscuro usa negro puro OLED (#000000)',
  autoTitleTitle: 'Título automático con la 1.ª frase',
  autoTitleDesc: 'Usa la primera frase si el título se deja en blanco',
  morningEveningTitle: 'Horas Mañana / Tarde y recordatorios',
  morningTime: 'Hora de mañana',
  eveningTime: 'Hora de tarde',
  on: 'Activado',
  off: 'Desactivado',
  checkUpdates: 'Buscar actualizaciones',
  checkingUpdates: 'Comprobando...',
  releaseNotesTitle: 'Notas de la versión',
  fullScreen: 'Pantalla completa',
  reminderTitle: 'Recordatorio',
  dateLabel: 'Fecha',
  startDateLabel: 'Fecha de inicio',
  timeAndMinuteLabel: 'Hora y minuto',
  startTimeLabel: 'Hora de inicio',
  today: 'Hoy',
  tomorrow: 'Mañana',
  hour: 'Hora',
  minute: 'Minuto',
  customDateTime: 'Fecha y hora personalizadas',
  quickPresets: 'Atajos rápidos (Opcional)',
  scheduleOnce: 'Una vez',
  scheduleDaily: 'Diario',
  scheduleWeekly: 'Semanal',
  scheduleMonthly: 'Mensual',
  scheduleInterval: 'Intervalo',
  updatedTitle: 'RenkNot actualizado',
  updatedSubtitle: 'Novedades, mejoras de diseño y correcciones',
  showInSettings: 'Ver en Ajustes → Actualizaciones',
  letsStart: 'Entendido, empezar',
  widgetNewNote: 'Nueva nota',
  widgetQuickVoice: 'Voz rápida',
  widgetEmpty: 'Sin notas todavía. Crea una nota o audio arriba.',
  widgetOpenMain: 'Abrir ventana principal',
  widgetClose: 'Cerrar widget',
  downloadsLabel: 'Instaladores y actualizaciones',
};

const DICTIONARIES: Record<AppLanguage, TranslationDict> = {
  tr: TR,
  en: EN,
  de: DE,
  fr: FR,
  es: ES,
};

export function getTranslations(lang?: AppLanguage): TranslationDict {
  return DICTIONARIES[resolveLanguage(lang)];
}
