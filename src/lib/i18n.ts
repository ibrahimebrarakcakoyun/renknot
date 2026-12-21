import { AppLanguage, NoteColorId } from '../types/note';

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
  confirm: string;
  discard: string;
  edit: string;
  deleteLabel: string;
  menu: string;
  darkTheme: string;
  lightTheme: string;
  emptyTrash: string;
  noNotesTitle: string;
  noNotesSubtitle: string;
  untitledNote: string;
  lockedNote: string;
  processing: string;
  copied: string;
  // Folders / Filters / Views
  folderLabel: string;
  folderActiveShort: string;
  folderArchiveShort: string;
  folderTrashShort: string;
  folderNotes: string;
  folderArchive: string;
  folderTrash: string;
  colorLabel: string;
  allLabel: string;
  categoryLabel: string;
  allCategories: string;
  sortLabel: string;
  sortUpdated: string;
  sortCreated: string;
  sortColor: string;
  sortTitle: string;
  sortReminder: string;
  viewLabel: string;
  viewGrid: string;
  viewList: string;
  viewGrouped: string;
  clearFilters: string;
  // NoteCard
  typeNoteShort: string;
  typeListShort: string;
  lockedNoteDesc: string;
  emptyNotePlaceholder: string;
  emptyItemPlaceholder: string;
  noItemsYet: string;
  moreItems: string;
  voiceShort: string;
  attachmentShort: string;
  persistentAlarmShort: string;
  pinLabel: string;
  unpinLabel: string;
  archiveLabel: string;
  unarchiveLabel: string;
  moveToTrash: string;
  restoreNote: string;
  deletePermanently: string;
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
  silent: string;
  soundLabel: string;
  checkUpdates: string;
  checkingUpdates: string;
  releaseNotesTitle: string;
  tabChangelog: string;
  tabGeneralFeatures: string;
  latestBadge: string;
  allVersionsHint: string;
  generalFeaturesIntro: string;
  fullScreen: string;
  // Reminder Date/Time Picker & Confirm Flow
  reminderTitle: string;
  reminderCenterTitle: string;
  reminderCenterDesc: string;
  reminderAndAlarmTitle: string;
  reminderActiveClose: string;
  setupReminder: string;
  confirmAndEnableReminder: string;
  confirmReminderChanges: string;
  pendingConfirmHint: string;
  confirmedReminderBadge: string;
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
  monthDayLabel: string;
  repeatFrequencyLabel: string;
  whichDaysLabel: string;
  persistUntilCanceledTitle: string;
  persistUntilCanceledDesc: string;
  nagIntervalLabel: string;
  everyMinutes: (n: number) => string;
  everyHours: (n: number) => string;
  testAlarmSound: string;
  ringingNowTitle: string;
  scheduledRemindersTitle: string;
  pausedRemindersTitle: string;
  noActiveRemindersEmpty: string;
  activeAlarmLabel: string;
  alertNumber: (n: number) => string;
  cancelStopAlarm: string;
  cancelTurnOff: string;
  snooze5: string;
  snooze15: string;
  snoozedUntil: string;
  reopenLabel: string;
  expandLabel: string;
  minimizeLabel: string;
  openNoteLabel: string;
  activeNaggingBanner: (n: number) => string;
  continuesUntilCanceled: string;
  noContent: string;
  unfinishedItems: (n: number) => string;
  everyMinuteShort: (n: number) => string;
  notScheduled: string;
  nowLabel: string;
  countdownDaysHours: (d: number, h: number) => string;
  countdownHoursMins: (h: number, m: number) => string;
  countdownMins: (m: number) => string;
  countdownSecs: (s: number) => string;
  summaryDaily: (time: string) => string;
  summaryWeekly: (days: string, time: string) => string;
  summaryMonthly: (day: number, time: string) => string;
  summaryIntervalHours: (h: number) => string;
  summaryIntervalMins: (m: number) => string;
  summaryUntilCanceled: string;
  // Calendar
  localCalendarBanner: string;
  connectGoogleCalendar: string;
  refreshCalendarAuth: string;
  calendarLegend: string;
  prevMonth: string;
  nextMonth: string;
  refreshCalendar: string;
  newEventLabel: string;
  newNoteForDay: string;
  noEventsForDay: string;
  // Offline & Install
  offlineModeText: string;
  downloadsLabel: string;
  downloadsTooltip: string;
  // Quick Voice
  savingNoteTitle: string;
  pleaseWait: string;
  customTag: string;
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
  // Weekdays & Months
  weekdaysMonFirst: string[];
  weekdaysShortSunFirst: string[];
  months: string[];
  // Colors
  colors: Record<NoteColorId, { name: string; short: string }>;
  // Connect Screen
  connectTagline: string;
  connectTitle: string;
  connectDesc: string;
  connectFeatureColorsTitle: string;
  connectFeatureColorsDesc: string;
  connectFeatureAlarmTitle: string;
  connectFeatureAlarmDesc: string;
  connectFeatureDriveTitle: string;
  connectFeatureDriveDesc: string;
  connectCardTitle: string;
  connectCardDesc: string;
  lastSelectedAccount: string;
  signingInLabel: string;
  connectFooterLeft: string;
  connectFooterRight: string;
  // Editor extras
  addToGoogleCalendar: string;
  noteTitlePlaceholder: string;
  noteBodyPlaceholder: string;
  addChecklistItemPlaceholder: string;
  attachFilePhoto: string;
  browserNotifActive: string;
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
  confirm: 'Onayla',
  discard: 'Vazgeç',
  edit: 'Düzenle',
  deleteLabel: 'Sil',
  menu: 'Menü',
  darkTheme: 'Karanlık Tema (Zifiri Siyah)',
  lightTheme: 'Açık Tema',
  emptyTrash: 'Çöp Kutusunu Boşalt',
  noNotesTitle: 'Henüz not bulunamadı',
  noNotesSubtitle: 'Sağ alttaki “Yeni Not” veya “Hızlı Sesli Not” butonuyla hemen başlayın.',
  untitledNote: 'Başlıksız Not',
  lockedNote: 'Kilitli Not',
  processing: 'İşleniyor...',
  copied: 'Kopyalandı',
  folderLabel: 'Klasör',
  folderActiveShort: 'Aktif',
  folderArchiveShort: 'Arşiv',
  folderTrashShort: 'Çöp',
  folderNotes: 'Aktif Notlar',
  folderArchive: 'Arşiv',
  folderTrash: 'Çöp Kutusu',
  colorLabel: 'Renk',
  allLabel: 'Tümü',
  categoryLabel: 'Kategori',
  allCategories: 'Tüm Kategoriler',
  sortLabel: 'Sıralama',
  sortUpdated: 'Son Düzenleme',
  sortCreated: 'Oluşturma Tarihi',
  sortColor: 'İç Renge Göre',
  sortTitle: 'Başlık (A-Z)',
  sortReminder: 'Hatırlatıcı Öncelikli',
  viewLabel: 'Görünüm',
  viewGrid: 'Izgara',
  viewList: 'Liste',
  viewGrouped: 'Gruplu',
  clearFilters: 'Filtreleri Temizle',
  typeNoteShort: 'Not',
  typeListShort: 'Liste',
  lockedNoteDesc: 'Bu not şifre ile kilitli. Açmak için tıklayın.',
  emptyNotePlaceholder: 'Boş not...',
  emptyItemPlaceholder: 'Boş madde',
  noItemsYet: 'Henüz madde eklenmedi',
  moreItems: 'madde daha',
  voiceShort: 'ses',
  attachmentShort: 'ek',
  persistentAlarmShort: 'Kalıcı alarm',
  pinLabel: 'Başa Sabitle',
  unpinLabel: 'Sabitlemeyi Kaldır',
  archiveLabel: 'Arşivle',
  unarchiveLabel: 'Arşivden Çıkar',
  moveToTrash: 'Çöp Kutusuna Taşı',
  restoreNote: 'Geri Yükle',
  deletePermanently: 'Kalıcı Olarak Sil',
  settingsTitle: 'Ayarlar ve Yedekleme',
  tabGeneral: 'Genel',
  tabSync: 'Google Eşitleme',
  tabUpdates: 'Güncelleme',
  languageTitle: 'Uygulama Dili',
  languageDesc: 'Arayüz, menüler, renkler ve hatırlatıcı dilini değiştirin',
  themeTitle: 'Tema Görünümü',
  pitchBlackNote: 'Karanlık tema OLED ekranlara uygun zifiri siyah (#000000) olarak ayarlanır',
  autoTitleTitle: 'İlk Cümleyi Otomatik Başlık Yap',
  autoTitleDesc: 'Not başlığı boş bırakıldığında ilk cümleyi veya ilk liste maddesini başlık olarak kullanır',
  morningEveningTitle: 'Sabah / Akşam Saatleri ve Hatırlatıcı',
  morningTime: 'Sabah Saati',
  eveningTime: 'Akşam Saati',
  on: 'Açık',
  off: 'Kapalı',
  silent: 'Sessiz',
  soundLabel: 'Ses',
  checkUpdates: 'Güncellemeleri Denetle',
  checkingUpdates: 'Kontrol Ediliyor...',
  releaseNotesTitle: 'Sürüm Notları',
  tabChangelog: 'Sürüm Geçmişi',
  tabGeneralFeatures: 'Genel Özellikler',
  latestBadge: 'En Yeni',
  allVersionsHint: 'Tüm sürümler en yeniden eskiye sıralıdır.',
  generalFeaturesIntro: 'RenkNot’un tüm platformlardaki temel yetenekleri.',
  fullScreen: 'Tam Ekran',
  reminderTitle: 'Hatırlatıcı',
  reminderCenterTitle: 'Kalıcı Hatırlatıcı Merkezi',
  reminderCenterDesc:
    'Belirlediğiniz saat ve günlerde çalışan, siz iptal edene kadar uyarmaya devam eden tüm not alarmlarınız.',
  reminderAndAlarmTitle: 'Hatırlatıcı & Kalıcı Alarm',
  reminderActiveClose: 'Hatırlatıcı Aktif (Kapat)',
  setupReminder: 'Hatırlatıcı Kur',
  confirmAndEnableReminder: 'Onayla ve Hatırlatıcıyı Kur',
  confirmReminderChanges: 'Değişiklikleri Onayla',
  pendingConfirmHint: 'Seçiminiz henüz aktif değil; devreye almak için onaylayın.',
  confirmedReminderBadge: 'Onaylandı',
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
  monthDayLabel: 'Ayın Günü (1-31)',
  repeatFrequencyLabel: 'Tekrarlama Sıklığı',
  whichDaysLabel: 'Hangi Günler Hatırlatılsın?',
  persistUntilCanceledTitle: 'İptal Edene Kadar Hatırlat (Kalıcı Alarm)',
  persistUntilCanceledDesc:
    'Siz "İptal Et" diyene kadar belirlediğiniz aralıklarla tekrar uyarmaya ve ses çalmaya devam eder.',
  nagIntervalLabel: 'İptal edilmezse tekrar çalma sıklığı:',
  everyMinutes: (n) => (n === 1 ? 'Her 1 dakikada bir' : `Her ${n} dakikada bir`),
  everyHours: (n) => `Her ${n} saatte bir`,
  testAlarmSound: 'Alarm Sesini Test Et',
  ringingNowTitle: 'Şu An Aktif Çalan Hatırlatıcılar',
  scheduledRemindersTitle: 'Planlanmış Hatırlatıcılar',
  pausedRemindersTitle: 'Duraklatılmış / İptal Edilmiş',
  noActiveRemindersEmpty:
    'Şu anda aktif bekleyen hatırlatıcı yok. Herhangi bir notu açıp “Hatırlatıcı Kur” düğmesiyle tarih, saat ve dakika seçip onaylayabilirsiniz.',
  activeAlarmLabel: 'Aktif Alarm',
  alertNumber: (n) => `${n}. uyarı`,
  cancelStopAlarm: 'İptal Et / Durdur',
  cancelTurnOff: 'İptal Et / Kapat',
  snooze5: '5 dk Ertele',
  snooze15: '15 dk Ertele',
  snoozedUntil: 'Ertelendi',
  reopenLabel: 'Yeniden Aç',
  expandLabel: 'Genişlet',
  minimizeLabel: 'Küçült',
  openNoteLabel: 'Notu Aç',
  activeNaggingBanner: (n) => `${n} Aktif Hatırlatıcı Çalıyor`,
  continuesUntilCanceled: 'İptal edilene kadar uyarmaya devam eder',
  noContent: 'İçerik yok',
  unfinishedItems: (n) => `${n} tamamlanmamış madde`,
  everyMinuteShort: (n) => `Her ${n} dk’da tekrar`,
  notScheduled: 'Planlanmadı',
  nowLabel: 'Şimdi',
  countdownDaysHours: (d, h) => `${d}g ${h}s kaldı`,
  countdownHoursMins: (h, m) => `${h}s ${m}dk kaldı`,
  countdownMins: (m) => `${m}dk kaldı`,
  countdownSecs: (s) => `${s}sn kaldı`,
  summaryDaily: (time) => `Her gün · ${time}`,
  summaryWeekly: (days, time) => `${days || 'Haftalık'} · ${time}`,
  summaryMonthly: (day, time) => `Her ayın ${day}. günü · ${time}`,
  summaryIntervalHours: (h) => `Her ${h} saatte bir`,
  summaryIntervalMins: (m) => `Her ${m} dk’da bir`,
  summaryUntilCanceled: 'İptal edene kadar',
  localCalendarBanner:
    'Yerel Takvim Modu — Notlarınız ve hatırlatıcılarınız takvimde görünüyor. İsterseniz Google Takvim etkinliklerinizi de bağlayabilirsiniz.',
  connectGoogleCalendar: 'Google Takvim’i Bağla',
  refreshCalendarAuth: 'Google Takvim İznini Yenile',
  calendarLegend: 'Renkli noktalar: RenkNot notları · Mavi çizgi: Google Takvim etkinlikleri',
  prevMonth: 'Önceki Ay',
  nextMonth: 'Sonraki Ay',
  refreshCalendar: 'Google Takvimi Yenile',
  newEventLabel: 'Etkinlik Ekle',
  newNoteForDay: 'Bu Güne Not Ekle',
  noEventsForDay: 'Bu tarihte planlanmış not veya etkinlik yok.',
  offlineModeText: 'Çevrimdışı Mod — Notlar cihazda güvenle saklanıyor',
  downloadsLabel: 'Kurulum ve İndirmeler',
  downloadsTooltip: 'Kurulum dosyaları ve uygulama indirme ekranını aç',
  savingNoteTitle: 'Notunuz Kaydediliyor',
  pleaseWait: 'Lütfen bekleyin...',
  customTag: 'Özel',
  updatedTitle: 'RenkNot Güncellendi',
  updatedSubtitle: 'Yeni özellikler, tasarım yenilemesi ve tüm iyileştirmeler',
  showInSettings: 'Ayarlar → Güncelleme’de Göster',
  letsStart: 'Tamam, Başlayalım',
  widgetNewNote: 'Yeni Not',
  widgetQuickVoice: 'Hızlı Ses',
  widgetEmpty: 'Henüz not yok. Yukarıdan hızlıca yeni not veya sesli not ekleyebilirsiniz.',
  widgetOpenMain: 'Ana Pencereyi Aç',
  widgetClose: 'Widget’ı Kapat',
  weekdaysMonFirst: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'],
  weekdaysShortSunFirst: ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'],
  months: [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
  ],
  colors: {
    yellow: { name: 'Güneş Sarısı', short: 'Sarı' },
    orange: { name: 'Mandarin Turuncu', short: 'Turuncu' },
    red: { name: 'Mercan Kırmızısı', short: 'Kırmızı' },
    pink: { name: 'Gül Pembesi', short: 'Pembe' },
    purple: { name: 'Lavanta Moru', short: 'Mor' },
    blue: { name: 'Gökyüzü Mavisi', short: 'Mavi' },
    teal: { name: 'Turkuaz', short: 'Turkuaz' },
    green: { name: 'Nane Yeşili', short: 'Yeşil' },
    gray: { name: 'Taş Grisi', short: 'Gri' },
  },
  connectTagline: 'Akıllı Renkli Not & Hatırlatıcı Defteri',
  connectTitle: 'Yedekleme için Google e-posta adresinizi seçerek başlayın',
  connectDesc:
    'RenkNot, tüm renkli notlarınızı, kontrol listelerinizi ve kalıcı hatırlatıcılarınızı seçtiğiniz Google hesabının Google Drive alanına yedekleyebilmeniz ve Google Takvim etkinliklerinizle eşitleyebilmeniz için oturum açmanızı ister.',
  connectFeatureColorsTitle: 'İç Renklerle Ayırma',
  connectFeatureColorsDesc: '9 farklı canlı renk ile notları gruplayın ve filtreleyin.',
  connectFeatureAlarmTitle: 'Kalıcı Hatırlatıcı',
  connectFeatureAlarmDesc: 'Belirlediğiniz saat ve günlerde siz iptal edene kadar uyarır.',
  connectFeatureDriveTitle: 'Google Drive Yedek',
  connectFeatureDriveDesc: 'Notlarınızı seçtiğiniz Google hesabına tek tıkla yedekleyin.',
  connectCardTitle: 'Google Hesabı Seçin',
  connectCardDesc:
    'Yedekleme ve geri yükleme işlemleri için yalnızca bu uygulamanın oluşturduğu yedek dosyalarına erişen güvenli Google Drive bağlantısı kullanılır.',
  lastSelectedAccount: 'Son seçilen hesap',
  signingInLabel: 'Google Hesabı Açılıyor...',
  connectFooterLeft: 'RenkNot · Renkli Notlar ve Kalıcı Hatırlatıcılar',
  connectFooterRight: 'Google Drive Yedekleme Destekli',
  addToGoogleCalendar: 'Google Takvime Ekle',
  noteTitlePlaceholder: 'Not başlığı...',
  noteBodyPlaceholder: 'Notunuzu buraya yazın...',
  addChecklistItemPlaceholder: 'Yeni madde ekle...',
  attachFilePhoto: 'Fotoğraf ve Dosya Ekle',
  browserNotifActive: 'Tarayıcı bildirimleri aktif',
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
  confirm: 'Confirm',
  discard: 'Discard',
  edit: 'Edit',
  deleteLabel: 'Delete',
  menu: 'Menu',
  darkTheme: 'Dark Theme (Pitch Black)',
  lightTheme: 'Light Theme',
  emptyTrash: 'Empty Trash',
  noNotesTitle: 'No notes found',
  noNotesSubtitle: 'Tap “New Note” or “Quick Voice” in the bottom-right corner to get started.',
  untitledNote: 'Untitled Note',
  lockedNote: 'Locked Note',
  processing: 'Processing...',
  copied: 'Copied',
  folderLabel: 'Folder',
  folderActiveShort: 'Active',
  folderArchiveShort: 'Archive',
  folderTrashShort: 'Trash',
  folderNotes: 'Active Notes',
  folderArchive: 'Archive',
  folderTrash: 'Trash',
  colorLabel: 'Color',
  allLabel: 'All',
  categoryLabel: 'Category',
  allCategories: 'All Categories',
  sortLabel: 'Sort By',
  sortUpdated: 'Last Updated',
  sortCreated: 'Date Created',
  sortColor: 'By Color',
  sortTitle: 'Title (A-Z)',
  sortReminder: 'Reminders First',
  viewLabel: 'Layout',
  viewGrid: 'Grid',
  viewList: 'List',
  viewGrouped: 'Grouped',
  clearFilters: 'Clear Filters',
  typeNoteShort: 'Note',
  typeListShort: 'List',
  lockedNoteDesc: 'This note is locked with a PIN. Tap to unlock.',
  emptyNotePlaceholder: 'Empty note...',
  emptyItemPlaceholder: 'Empty item',
  noItemsYet: 'No items yet',
  moreItems: 'more items',
  voiceShort: 'voice',
  attachmentShort: 'file',
  persistentAlarmShort: 'Persistent alarm',
  pinLabel: 'Pin to Top',
  unpinLabel: 'Unpin',
  archiveLabel: 'Archive',
  unarchiveLabel: 'Unarchive',
  moveToTrash: 'Move to Trash',
  restoreNote: 'Restore',
  deletePermanently: 'Delete Permanently',
  settingsTitle: 'Settings & Backup',
  tabGeneral: 'General',
  tabSync: 'Google Sync',
  tabUpdates: 'Updates',
  languageTitle: 'App Language',
  languageDesc: 'Translate menus, colors, buttons, and reminders across the app',
  themeTitle: 'Appearance Theme',
  pitchBlackNote: 'Dark mode uses true OLED pitch black (#000000)',
  autoTitleTitle: 'Auto-Title From First Sentence',
  autoTitleDesc: 'Automatically uses the first sentence or checklist item when title is left blank',
  morningEveningTitle: 'Morning / Evening Times & Reminder',
  morningTime: 'Morning Time',
  eveningTime: 'Evening Time',
  on: 'On',
  off: 'Off',
  silent: 'Muted',
  soundLabel: 'Sound',
  checkUpdates: 'Check for Updates',
  checkingUpdates: 'Checking...',
  releaseNotesTitle: 'Release Notes',
  tabChangelog: 'Version History',
  tabGeneralFeatures: 'General Features',
  latestBadge: 'Latest',
  allVersionsHint: 'All versions listed from newest to oldest.',
  generalFeaturesIntro: 'Core capabilities of RenkNot across all platforms.',
  fullScreen: 'Full Screen',
  reminderTitle: 'Reminder',
  reminderCenterTitle: 'Persistent Reminder Center',
  reminderCenterDesc:
    'All your note alarms scheduled for exact dates, hours, and minutes that repeat until you cancel them.',
  reminderAndAlarmTitle: 'Reminder & Persistent Alarm',
  reminderActiveClose: 'Reminder Active (Turn Off)',
  setupReminder: 'Set Reminder',
  confirmAndEnableReminder: 'Confirm & Enable Reminder',
  confirmReminderChanges: 'Confirm Changes',
  pendingConfirmHint: 'Selection is not active yet — tap Confirm to activate.',
  confirmedReminderBadge: 'Confirmed',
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
  monthDayLabel: 'Day of Month (1-31)',
  repeatFrequencyLabel: 'Repeat Frequency',
  whichDaysLabel: 'Which days should remind you?',
  persistUntilCanceledTitle: 'Remind Until Canceled (Persistent Alarm)',
  persistUntilCanceledDesc:
    'Continues alerting and playing sound at your chosen interval until you cancel it.',
  nagIntervalLabel: 'Re-alert interval if not canceled:',
  everyMinutes: (n) => (n === 1 ? 'Every 1 minute' : `Every ${n} minutes`),
  everyHours: (n) => (n === 1 ? 'Every 1 hour' : `Every ${n} hours`),
  testAlarmSound: 'Test Alarm Sound',
  ringingNowTitle: 'Ringing Reminders',
  scheduledRemindersTitle: 'Scheduled Reminders',
  pausedRemindersTitle: 'Paused / Canceled',
  noActiveRemindersEmpty:
    'No active reminders yet. Open any note, pick an exact date, hour, and minute, then tap Confirm.',
  activeAlarmLabel: 'Active Alarm',
  alertNumber: (n) => `Alert #${n}`,
  cancelStopAlarm: 'Cancel / Stop',
  cancelTurnOff: 'Cancel / Turn Off',
  snooze5: 'Snooze 5 min',
  snooze15: 'Snooze 15 min',
  snoozedUntil: 'Snoozed',
  reopenLabel: 'Re-enable',
  expandLabel: 'Expand',
  minimizeLabel: 'Minimize',
  openNoteLabel: 'Open Note',
  activeNaggingBanner: (n) => `${n} Active Reminder(s) Ringing`,
  continuesUntilCanceled: 'Continues alerting until canceled',
  noContent: 'No content',
  unfinishedItems: (n) => `${n} unfinished item(s)`,
  everyMinuteShort: (n) => `Repeats every ${n} min`,
  notScheduled: 'Not scheduled',
  nowLabel: 'Now',
  countdownDaysHours: (d, h) => `${d}d ${h}h left`,
  countdownHoursMins: (h, m) => `${h}h ${m}m left`,
  countdownMins: (m) => `${m}m left`,
  countdownSecs: (s) => `${s}s left`,
  summaryDaily: (time) => `Daily · ${time}`,
  summaryWeekly: (days, time) => `${days || 'Weekly'} · ${time}`,
  summaryMonthly: (day, time) => `Monthly (day ${day}) · ${time}`,
  summaryIntervalHours: (h) => `Every ${h}h`,
  summaryIntervalMins: (m) => `Every ${m}m`,
  summaryUntilCanceled: 'Until canceled',
  localCalendarBanner:
    'Local Calendar Mode — Your notes and reminders appear here. Optionally connect Google Calendar to sync events.',
  connectGoogleCalendar: 'Connect Google Calendar',
  refreshCalendarAuth: 'Refresh Calendar Permission',
  calendarLegend: 'Color dots: RenkNot notes · Blue bar: Google Calendar events',
  prevMonth: 'Previous Month',
  nextMonth: 'Next Month',
  refreshCalendar: 'Refresh Google Calendar',
  newEventLabel: 'Add Event',
  newNoteForDay: 'Add Note for Day',
  noEventsForDay: 'No notes or events scheduled for this date.',
  offlineModeText: 'Offline Mode — Notes are safely stored on this device',
  downloadsLabel: 'Install & Downloads',
  downloadsTooltip: 'Open installers and app download panel',
  savingNoteTitle: 'Saving Your Note',
  pleaseWait: 'Please wait...',
  customTag: 'Custom',
  updatedTitle: 'RenkNot Updated',
  updatedSubtitle: 'New features, visual improvements, and release highlights',
  showInSettings: 'Show in Settings → Updates',
  letsStart: 'Got It, Let’s Go',
  widgetNewNote: 'New Note',
  widgetQuickVoice: 'Quick Voice',
  widgetEmpty: 'No notes yet. Add a note or voice memo from the buttons above.',
  widgetOpenMain: 'Open Main Window',
  widgetClose: 'Close Widget',
  weekdaysMonFirst: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  weekdaysShortSunFirst: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  months: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
  colors: {
    yellow: { name: 'Sun Yellow', short: 'Yellow' },
    orange: { name: 'Mandarin Orange', short: 'Orange' },
    red: { name: 'Coral Red', short: 'Red' },
    pink: { name: 'Rose Pink', short: 'Pink' },
    purple: { name: 'Lavender Purple', short: 'Purple' },
    blue: { name: 'Sky Blue', short: 'Blue' },
    teal: { name: 'Teal', short: 'Teal' },
    green: { name: 'Mint Green', short: 'Green' },
    gray: { name: 'Stone Gray', short: 'Gray' },
  },
  connectTagline: 'Smart Colored Notes & Persistent Reminders',
  connectTitle: 'Sign in with Google to enable cloud backup',
  connectDesc:
    'RenkNot lets you back up your colored notes, checklists, and persistent alarms to Google Drive and sync with Google Calendar.',
  connectFeatureColorsTitle: 'Organize by Color',
  connectFeatureColorsDesc: 'Group and filter notes with 9 vivid colors.',
  connectFeatureAlarmTitle: 'Persistent Alarms',
  connectFeatureAlarmDesc: 'Keeps alerting on your exact schedule until canceled.',
  connectFeatureDriveTitle: 'Google Drive Backup',
  connectFeatureDriveDesc: 'Back up your notes safely to your Google account.',
  connectCardTitle: 'Select Google Account',
  connectCardDesc:
    'Uses a secure Google Drive connection that only accesses backup files created by this app.',
  lastSelectedAccount: 'Last selected account',
  signingInLabel: 'Opening Google Sign-In...',
  connectFooterLeft: 'RenkNot · Colored Notes & Persistent Reminders',
  connectFooterRight: 'Powered by Google Drive Backup',
  addToGoogleCalendar: 'Add to Google Calendar',
  noteTitlePlaceholder: 'Note title...',
  noteBodyPlaceholder: 'Write your note here...',
  addChecklistItemPlaceholder: 'Add new item...',
  attachFilePhoto: 'Attach Photo or File',
  browserNotifActive: 'Browser notifications enabled',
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
  confirm: 'Bestätigen',
  discard: 'Verwerfen',
  edit: 'Bearbeiten',
  deleteLabel: 'Löschen',
  menu: 'Menü',
  darkTheme: 'Dunkles Design (Tiefschwarz)',
  lightTheme: 'Helles Design',
  emptyTrash: 'Papierkorb leeren',
  noNotesTitle: 'Keine Notizen gefunden',
  noNotesSubtitle: 'Starten Sie über „Neue Notiz“ oder „Schnell-Sprache“ unten rechts.',
  untitledNote: 'Unbenannte Notiz',
  lockedNote: 'Gesperrte Notiz',
  processing: 'Wird verarbeitet...',
  copied: 'Kopiert',
  folderLabel: 'Ordner',
  folderActiveShort: 'Aktiv',
  folderArchiveShort: 'Archiv',
  folderTrashShort: 'Müll',
  folderNotes: 'Aktive Notizen',
  folderArchive: 'Archiv',
  folderTrash: 'Papierkorb',
  colorLabel: 'Farbe',
  allLabel: 'Alle',
  categoryLabel: 'Kategorie',
  allCategories: 'Alle Kategorien',
  sortLabel: 'Sortierung',
  sortUpdated: 'Zuletzt bearbeitet',
  sortCreated: 'Erstellungsdatum',
  sortColor: 'Nach Farbe',
  sortTitle: 'Titel (A-Z)',
  sortReminder: 'Erinnerungen zuerst',
  viewLabel: 'Ansicht',
  viewGrid: 'Raster',
  viewList: 'Liste',
  viewGrouped: 'Gruppiert',
  clearFilters: 'Filter zurücksetzen',
  typeNoteShort: 'Notiz',
  typeListShort: 'Liste',
  lockedNoteDesc: 'Diese Notiz ist mit einer PIN gesperrt. Tippen zum Entsperren.',
  emptyNotePlaceholder: 'Leere Notiz...',
  emptyItemPlaceholder: 'Leerer Punkt',
  noItemsYet: 'Noch keine Punkte',
  moreItems: 'weitere Punkte',
  voiceShort: 'Audio',
  attachmentShort: 'Anhang',
  persistentAlarmShort: 'Daueralarm',
  pinLabel: 'Anheften',
  unpinLabel: 'Lösen',
  archiveLabel: 'Archivieren',
  unarchiveLabel: 'Aus Archiv holen',
  moveToTrash: 'In Papierkorb',
  restoreNote: 'Wiederherstellen',
  deletePermanently: 'Endgültig löschen',
  settingsTitle: 'Einstellungen & Sicherung',
  tabGeneral: 'Allgemein',
  tabSync: 'Google-Sync',
  tabUpdates: 'Updates',
  languageTitle: 'App-Sprache',
  languageDesc: 'Menüs, Farben, Schaltflächen und Erinnerungen vollständig übersetzen',
  themeTitle: 'Farbschema',
  pitchBlackNote: 'Der Dunkelmodus nutzt echtes OLED-Tiefschwarz (#000000)',
  autoTitleTitle: 'Ersten Satz als Titel nutzen',
  autoTitleDesc: 'Verwendet automatisch den ersten Satz, wenn kein Titel eingegeben wurde',
  morningEveningTitle: 'Morgen- / Abendzeiten & Erinnerung',
  morningTime: 'Morgenzeit',
  eveningTime: 'Abendzeit',
  on: 'Ein',
  off: 'Aus',
  silent: 'Stumm',
  soundLabel: 'Ton',
  checkUpdates: 'Nach Updates suchen',
  checkingUpdates: 'Prüfe...',
  releaseNotesTitle: 'Versionshinweise',
  tabChangelog: 'Versionsverlauf',
  tabGeneralFeatures: 'Allgemeine Funktionen',
  latestBadge: 'Neu',
  allVersionsHint: 'Alle Versionen von der neuesten zur ältesten sortiert.',
  generalFeaturesIntro: 'Kernfunktionen von RenkNot auf allen Plattformen.',
  fullScreen: 'Vollbild',
  reminderTitle: 'Erinnerung',
  reminderCenterTitle: 'Erinnerungs-Zentrale',
  reminderCenterDesc:
    'Alle geplanten Notiz-Alarme, die zu Ihrer exakten Zeit ertönen, bis Sie sie abbrechen.',
  reminderAndAlarmTitle: 'Erinnerung & Daueralarm',
  reminderActiveClose: 'Erinnerung aktiv (Aus)',
  setupReminder: 'Erinnerung setzen',
  confirmAndEnableReminder: 'Bestätigen & Aktivieren',
  confirmReminderChanges: 'Änderungen bestätigen',
  pendingConfirmHint: 'Auswahl noch nicht aktiv — bitte bestätigen.',
  confirmedReminderBadge: 'Bestätigt',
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
  monthDayLabel: 'Tag des Monats (1-31)',
  repeatFrequencyLabel: 'Wiederholung',
  whichDaysLabel: 'An welchen Tagen erinnern?',
  persistUntilCanceledTitle: 'Bis zum Abbruch erinnern (Daueralarm)',
  persistUntilCanceledDesc: 'Erinnert und klingelt im gewählten Intervall, bis Sie abbrechen.',
  nagIntervalLabel: 'Wiederholintervall bei Nicht-Abbruch:',
  everyMinutes: (n) => (n === 1 ? 'Alle 1 Minute' : `Alle ${n} Minuten`),
  everyHours: (n) => (n === 1 ? 'Alle 1 Stunde' : `Alle ${n} Stunden`),
  testAlarmSound: 'Alarmton testen',
  ringingNowTitle: 'Aktive Alarme',
  scheduledRemindersTitle: 'Geplante Erinnerungen',
  pausedRemindersTitle: 'Pausiert / Abgebrochen',
  noActiveRemindersEmpty:
    'Keine aktiven Erinnerungen. Öffnen Sie eine Notiz, wählen Sie Datum, Stunde und Minute und bestätigen Sie.',
  activeAlarmLabel: 'Aktiver Alarm',
  alertNumber: (n) => `${n}. Hinweis`,
  cancelStopAlarm: 'Abbrechen / Stopp',
  cancelTurnOff: 'Ausschalten',
  snooze5: '5 Min. schlummern',
  snooze15: '15 Min. schlummern',
  snoozedUntil: 'Schlummert',
  reopenLabel: 'Wieder aktivieren',
  expandLabel: 'Erweitern',
  minimizeLabel: 'Minimieren',
  openNoteLabel: 'Notiz öffnen',
  activeNaggingBanner: (n) => `${n} aktive Erinnerung(en)`,
  continuesUntilCanceled: 'Erinnert weiter bis zum Abbruch',
  noContent: 'Kein Inhalt',
  unfinishedItems: (n) => `${n} offene Punkte`,
  everyMinuteShort: (n) => `Alle ${n} Min.`,
  notScheduled: 'Nicht geplant',
  nowLabel: 'Jetzt',
  countdownDaysHours: (d, h) => `noch ${d}T ${h}Std`,
  countdownHoursMins: (h, m) => `noch ${h}Std ${m}Min`,
  countdownMins: (m) => `noch ${m}Min`,
  countdownSecs: (s) => `noch ${s}Sek`,
  summaryDaily: (time) => `Täglich · ${time}`,
  summaryWeekly: (days, time) => `${days || 'Wöchentlich'} · ${time}`,
  summaryMonthly: (day, time) => `Monatlich (Tag ${day}) · ${time}`,
  summaryIntervalHours: (h) => `Alle ${h} Std`,
  summaryIntervalMins: (m) => `Alle ${m} Min`,
  summaryUntilCanceled: 'Bis Abbruch',
  localCalendarBanner:
    'Lokaler Kalender — Ihre Notizen und Erinnerungen erscheinen hier. Optional können Sie Google Kalender verbinden.',
  connectGoogleCalendar: 'Google Kalender verbinden',
  refreshCalendarAuth: 'Kalenderberechtigung erneuern',
  calendarLegend: 'Farbpunkte: RenkNot-Notizen · Blaue Linie: Google Kalender',
  prevMonth: 'Vorheriger Monat',
  nextMonth: 'Nächster Monat',
  refreshCalendar: 'Kalender aktualisieren',
  newEventLabel: 'Termin hinzufügen',
  newNoteForDay: 'Notiz für diesen Tag',
  noEventsForDay: 'Keine Notizen oder Termine an diesem Tag.',
  offlineModeText: 'Offline-Modus — Notizen werden lokal gespeichert',
  downloadsLabel: 'Downloads & Updates',
  downloadsTooltip: 'Installationsdateien öffnen',
  savingNoteTitle: 'Notiz wird gespeichert',
  pleaseWait: 'Bitte warten...',
  customTag: 'Eigene',
  updatedTitle: 'RenkNot aktualisiert',
  updatedSubtitle: 'Neue Funktionen, Design-Updates und Verbesserungen',
  showInSettings: 'In Einstellungen → Updates öffnen',
  letsStart: 'Verstanden, los geht’s',
  widgetNewNote: 'Neue Notiz',
  widgetQuickVoice: 'Sprache',
  widgetEmpty: 'Noch keine Notizen. Erstellen Sie oben schnell eine Notiz.',
  widgetOpenMain: 'Hauptfenster öffnen',
  widgetClose: 'Widget schließen',
  weekdaysMonFirst: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  weekdaysShortSunFirst: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  months: [
    'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
    'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
  ],
  colors: {
    yellow: { name: 'Sonnengelb', short: 'Gelb' },
    orange: { name: 'Mandarine', short: 'Orange' },
    red: { name: 'Korallenrot', short: 'Rot' },
    pink: { name: 'Rosa', short: 'Pink' },
    purple: { name: 'Lavendel', short: 'Lila' },
    blue: { name: 'Himmelblau', short: 'Blau' },
    teal: { name: 'Türkis', short: 'Türkis' },
    green: { name: 'Minzgrün', short: 'Grün' },
    gray: { name: 'Steingrau', short: 'Grau' },
  },
  connectTagline: 'Intelligente Farbnotizen & Erinnerungen',
  connectTitle: 'Mit Google anmelden für Cloud-Backup',
  connectDesc:
    'Sichern Sie Ihre Notizen, Checklisten und Erinnerungen in Google Drive und synchronisieren Sie Google Kalender.',
  connectFeatureColorsTitle: 'Nach Farben ordnen',
  connectFeatureColorsDesc: 'Gruppieren und filtern mit 9 klaren Farben.',
  connectFeatureAlarmTitle: 'Daueralarme',
  connectFeatureAlarmDesc: 'Erinnert zuverlässig bis zum Abbruch.',
  connectFeatureDriveTitle: 'Google Drive Backup',
  connectFeatureDriveDesc: 'Notizen sicher in Ihrem Google-Konto speichern.',
  connectCardTitle: 'Google-Konto wählen',
  connectCardDesc: 'Sichere Drive-Verbindung nur für Backup-Dateien dieser App.',
  lastSelectedAccount: 'Zuletzt gewähltes Konto',
  signingInLabel: 'Google-Anmeldung läuft...',
  connectFooterLeft: 'RenkNot · Farbnotizen & Erinnerungen',
  connectFooterRight: 'Mit Google Drive Backup',
  addToGoogleCalendar: 'Zu Google Kalender hinzufügen',
  noteTitlePlaceholder: 'Notiztitel...',
  noteBodyPlaceholder: 'Notiz hier eingeben...',
  addChecklistItemPlaceholder: 'Neuen Punkt hinzufügen...',
  attachFilePhoto: 'Foto oder Datei anhängen',
  browserNotifActive: 'Browser-Benachrichtigungen aktiv',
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
  confirm: 'Confirmer',
  discard: 'Ignorer',
  edit: 'Modifier',
  deleteLabel: 'Supprimer',
  menu: 'Menu',
  darkTheme: 'Thème sombre (Noir pur)',
  lightTheme: 'Thème clair',
  emptyTrash: 'Vider la corbeille',
  noNotesTitle: 'Aucune note trouvée',
  noNotesSubtitle: 'Utilisez « Nouvelle note » ou « Mémo vocal » en bas à droite.',
  untitledNote: 'Note sans titre',
  lockedNote: 'Note verrouillée',
  processing: 'Traitement...',
  copied: 'Copié',
  folderLabel: 'Dossier',
  folderActiveShort: 'Actives',
  folderArchiveShort: 'Archive',
  folderTrashShort: 'Corbeille',
  folderNotes: 'Notes actives',
  folderArchive: 'Archive',
  folderTrash: 'Corbeille',
  colorLabel: 'Couleur',
  allLabel: 'Toutes',
  categoryLabel: 'Catégorie',
  allCategories: 'Toutes les catégories',
  sortLabel: 'Trier par',
  sortUpdated: 'Dernière modification',
  sortCreated: 'Date de création',
  sortColor: 'Par couleur',
  sortTitle: 'Titre (A-Z)',
  sortReminder: 'Rappels en premier',
  viewLabel: 'Affichage',
  viewGrid: 'Grille',
  viewList: 'Liste',
  viewGrouped: 'Groupé',
  clearFilters: 'Réinitialiser les filtres',
  typeNoteShort: 'Note',
  typeListShort: 'Liste',
  lockedNoteDesc: 'Cette note est verrouillée par code PIN. Appuyez pour ouvrir.',
  emptyNotePlaceholder: 'Note vide...',
  emptyItemPlaceholder: 'Élément vide',
  noItemsYet: 'Aucun élément pour le moment',
  moreItems: 'autres éléments',
  voiceShort: 'audio',
  attachmentShort: 'fichier',
  persistentAlarmShort: 'Alarme persistante',
  pinLabel: 'Épingler',
  unpinLabel: 'Désépingler',
  archiveLabel: 'Archiver',
  unarchiveLabel: 'Désarchiver',
  moveToTrash: 'Mettre à la corbeille',
  restoreNote: 'Restaurer',
  deletePermanently: 'Supprimer définitivement',
  settingsTitle: 'Paramètres et sauvegarde',
  tabGeneral: 'Général',
  tabSync: 'Sync Google',
  tabUpdates: 'Mises à jour',
  languageTitle: 'Langue de l’application',
  languageDesc: 'Traduire les menus, couleurs, boutons et rappels',
  themeTitle: 'Thème d’affichage',
  pitchBlackNote: 'Le mode sombre utilise un noir OLED pur (#000000)',
  autoTitleTitle: 'Titre automatique (1ère phrase)',
  autoTitleDesc: 'Utilise automatiquement la première phrase si le titre est vide',
  morningEveningTitle: 'Heures Matin / Soir et rappels',
  morningTime: 'Heure du matin',
  eveningTime: 'Heure du soir',
  on: 'Activé',
  off: 'Désactivé',
  silent: 'Muet',
  soundLabel: 'Son',
  checkUpdates: 'Vérifier les mises à jour',
  checkingUpdates: 'Vérification...',
  releaseNotesTitle: 'Notes de version',
  tabChangelog: 'Historique',
  tabGeneralFeatures: 'Fonctionnalités',
  latestBadge: 'Dernière',
  allVersionsHint: 'Toutes les versions de la plus récente à la plus ancienne.',
  generalFeaturesIntro: 'Fonctionnalités principales de RenkNot sur toutes les plateformes.',
  fullScreen: 'Plein écran',
  reminderTitle: 'Rappel',
  reminderCenterTitle: 'Centre de rappels persistants',
  reminderCenterDesc:
    'Toutes vos alarmes programmées à la minute près qui se répètent jusqu’à annulation.',
  reminderAndAlarmTitle: 'Rappel et alarme persistante',
  reminderActiveClose: 'Rappel actif (Désactiver)',
  setupReminder: 'Configurer un rappel',
  confirmAndEnableReminder: 'Confirmer et activer',
  confirmReminderChanges: 'Confirmer les modifications',
  pendingConfirmHint: 'Choix pas encore actif — appuyez sur Confirmer.',
  confirmedReminderBadge: 'Confirmé',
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
  monthDayLabel: 'Jour du mois (1-31)',
  repeatFrequencyLabel: 'Fréquence de répétition',
  whichDaysLabel: 'Quels jours vous rappeler ?',
  persistUntilCanceledTitle: 'Rappeler jusqu’à annulation (Persistant)',
  persistUntilCanceledDesc: 'Continue à alerter à l’intervalle choisi jusqu’à arrêt manuel.',
  nagIntervalLabel: 'Intervalle de répétition sans arrêt :',
  everyMinutes: (n) => (n === 1 ? 'Toutes les minutes' : `Toutes les ${n} minutes`),
  everyHours: (n) => (n === 1 ? 'Toutes les heures' : `Toutes les ${n} heures`),
  testAlarmSound: 'Tester le son',
  ringingNowTitle: 'Rappels en cours',
  scheduledRemindersTitle: 'Rappels planifiés',
  pausedRemindersTitle: 'En pause / Annulés',
  noActiveRemindersEmpty:
    'Aucun rappel actif. Ouvrez une note, choisissez la date, l’heure et la minute puis confirmez.',
  activeAlarmLabel: 'Alarme active',
  alertNumber: (n) => `Alerte n°${n}`,
  cancelStopAlarm: 'Annuler / Arrêter',
  cancelTurnOff: 'Désactiver',
  snooze5: 'Reporter 5 min',
  snooze15: 'Reporter 15 min',
  snoozedUntil: 'Reporté',
  reopenLabel: 'Réactiver',
  expandLabel: 'Agrandir',
  minimizeLabel: 'Réduire',
  openNoteLabel: 'Ouvrir la note',
  activeNaggingBanner: (n) => `${n} rappel(s) actif(s)`,
  continuesUntilCanceled: 'Continue jusqu’à annulation',
  noContent: 'Aucun contenu',
  unfinishedItems: (n) => `${n} élément(s) restant(s)`,
  everyMinuteShort: (n) => `Répète toutes les ${n} min`,
  notScheduled: 'Non planifié',
  nowLabel: 'Maintenant',
  countdownDaysHours: (d, h) => `dans ${d}j ${h}h`,
  countdownHoursMins: (h, m) => `dans ${h}h ${m}min`,
  countdownMins: (m) => `dans ${m}min`,
  countdownSecs: (s) => `dans ${s}s`,
  summaryDaily: (time) => `Chaque jour · ${time}`,
  summaryWeekly: (days, time) => `${days || 'Hebdo'} · ${time}`,
  summaryMonthly: (day, time) => `Le ${day} du mois · ${time}`,
  summaryIntervalHours: (h) => `Toutes les ${h} h`,
  summaryIntervalMins: (m) => `Toutes les ${m} min`,
  summaryUntilCanceled: 'Jusqu’à annulation',
  localCalendarBanner:
    'Mode calendrier local — Vos notes et rappels apparaissent ici. Vous pouvez aussi connecter Google Agenda.',
  connectGoogleCalendar: 'Connecter Google Agenda',
  refreshCalendarAuth: 'Actualiser l’autorisation',
  calendarLegend: 'Points colorés : notes RenkNot · Ligne bleue : Google Agenda',
  prevMonth: 'Mois précédent',
  nextMonth: 'Mois suivant',
  refreshCalendar: 'Actualiser le calendrier',
  newEventLabel: 'Ajouter un événement',
  newNoteForDay: 'Ajouter une note ce jour',
  noEventsForDay: 'Aucune note ou événement ce jour.',
  offlineModeText: 'Mode hors ligne — Notes enregistrées sur cet appareil',
  downloadsLabel: 'Installateurs & Mises à jour',
  downloadsTooltip: 'Ouvrir les installateurs',
  savingNoteTitle: 'Enregistrement de votre note',
  pleaseWait: 'Veuillez patienter...',
  customTag: 'Perso',
  updatedTitle: 'RenkNot mis à jour',
  updatedSubtitle: 'Nouveautés, refonte visuelle et améliorations',
  showInSettings: 'Voir dans Paramètres → Mises à jour',
  letsStart: 'C’est parti',
  widgetNewNote: 'Nouvelle note',
  widgetQuickVoice: 'Vocal',
  widgetEmpty: 'Aucune note. Ajoutez une note ou un mémo ci-dessus.',
  widgetOpenMain: 'Ouvrir la fenêtre principale',
  widgetClose: 'Fermer le widget',
  weekdaysMonFirst: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
  weekdaysShortSunFirst: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
  months: [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
  ],
  colors: {
    yellow: { name: 'Jaune soleil', short: 'Jaune' },
    orange: { name: 'Mandarine', short: 'Orange' },
    red: { name: 'Rouge corail', short: 'Rouge' },
    pink: { name: 'Rose', short: 'Rose' },
    purple: { name: 'Lavande', short: 'Violet' },
    blue: { name: 'Bleu ciel', short: 'Bleu' },
    teal: { name: 'Turquoise', short: 'Turquoise' },
    green: { name: 'Vert menthe', short: 'Vert' },
    gray: { name: 'Gris pierre', short: 'Gris' },
  },
  connectTagline: 'Notes colorées et rappels persistants',
  connectTitle: 'Connectez Google pour la sauvegarde cloud',
  connectDesc:
    'Sauvegardez vos notes, listes et alarmes dans Google Drive et synchronisez Google Agenda.',
  connectFeatureColorsTitle: 'Tri par couleurs',
  connectFeatureColorsDesc: 'Classez et filtrez avec 9 couleurs vives.',
  connectFeatureAlarmTitle: 'Alarmes persistantes',
  connectFeatureAlarmDesc: 'Alerte jusqu’à annulation manuelle.',
  connectFeatureDriveTitle: 'Sauvegarde Google Drive',
  connectFeatureDriveDesc: 'Vos notes en sécurité dans votre compte Google.',
  connectCardTitle: 'Choisir un compte Google',
  connectCardDesc: 'Connexion sécurisée uniquement aux sauvegardes de cette application.',
  lastSelectedAccount: 'Dernier compte choisi',
  signingInLabel: 'Connexion Google...',
  connectFooterLeft: 'RenkNot · Notes colorées & rappels',
  connectFooterRight: 'Sauvegarde Google Drive',
  addToGoogleCalendar: 'Ajouter à Google Agenda',
  noteTitlePlaceholder: 'Titre de la note...',
  noteBodyPlaceholder: 'Écrivez votre note ici...',
  addChecklistItemPlaceholder: 'Ajouter un élément...',
  attachFilePhoto: 'Joindre une photo ou un fichier',
  browserNotifActive: 'Notifications navigateur actives',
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
  confirm: 'Confirmar',
  discard: 'Descartar',
  edit: 'Editar',
  deleteLabel: 'Eliminar',
  menu: 'Menú',
  darkTheme: 'Tema oscuro (Negro puro)',
  lightTheme: 'Tema claro',
  emptyTrash: 'Vaciar papelera',
  noNotesTitle: 'No hay notas todavía',
  noNotesSubtitle: 'Toca «Nueva nota» o «Voz rápida» en la esquina inferior derecha.',
  untitledNote: 'Nota sin título',
  lockedNote: 'Nota bloqueada',
  processing: 'Procesando...',
  copied: 'Copiado',
  folderLabel: 'Carpeta',
  folderActiveShort: 'Activas',
  folderArchiveShort: 'Archivo',
  folderTrashShort: 'Papelera',
  folderNotes: 'Notas activas',
  folderArchive: 'Archivo',
  folderTrash: 'Papelera',
  colorLabel: 'Color',
  allLabel: 'Todas',
  categoryLabel: 'Categoría',
  allCategories: 'Todas las categorías',
  sortLabel: 'Ordenar por',
  sortUpdated: 'Última edición',
  sortCreated: 'Fecha de creación',
  sortColor: 'Por color',
  sortTitle: 'Título (A-Z)',
  sortReminder: 'Recordatorios primero',
  viewLabel: 'Vista',
  viewGrid: 'Cuadrícula',
  viewList: 'Lista',
  viewGrouped: 'Agrupado',
  clearFilters: 'Limpiar filtros',
  typeNoteShort: 'Nota',
  typeListShort: 'Lista',
  lockedNoteDesc: 'Esta nota está bloqueada con PIN. Toca para desbloquear.',
  emptyNotePlaceholder: 'Nota vacía...',
  emptyItemPlaceholder: 'Elemento vacío',
  noItemsYet: 'Aún no hay elementos',
  moreItems: 'elementos más',
  voiceShort: 'voz',
  attachmentShort: 'adj.',
  persistentAlarmShort: 'Alarma persistente',
  pinLabel: 'Fijar',
  unpinLabel: 'Desfijar',
  archiveLabel: 'Archivar',
  unarchiveLabel: 'Desarchivar',
  moveToTrash: 'Mover a papelera',
  restoreNote: 'Restaurar',
  deletePermanently: 'Eliminar definitivamente',
  settingsTitle: 'Ajustes y copia de seguridad',
  tabGeneral: 'General',
  tabSync: 'Sync Google',
  tabUpdates: 'Actualizaciones',
  languageTitle: 'Idioma de la aplicación',
  languageDesc: 'Traduce menús, colores, botones y recordatorios',
  themeTitle: 'Tema visual',
  pitchBlackNote: 'El modo oscuro usa negro puro OLED (#000000)',
  autoTitleTitle: 'Título automático con la 1.ª frase',
  autoTitleDesc: 'Usa la primera frase si el título se deja en blanco',
  morningEveningTitle: 'Horas Mañana / Tarde y recordatorios',
  morningTime: 'Hora de mañana',
  eveningTime: 'Hora de tarde',
  on: 'Activado',
  off: 'Desactivado',
  silent: 'Silencio',
  soundLabel: 'Sonido',
  checkUpdates: 'Buscar actualizaciones',
  checkingUpdates: 'Comprobando...',
  releaseNotesTitle: 'Notas de la versión',
  tabChangelog: 'Historial',
  tabGeneralFeatures: 'Funciones generales',
  latestBadge: 'Última',
  allVersionsHint: 'Todas las versiones ordenadas de la más reciente a la más antigua.',
  generalFeaturesIntro: 'Funciones principales de RenkNot en todas las plataformas.',
  fullScreen: 'Pantalla completa',
  reminderTitle: 'Recordatorio',
  reminderCenterTitle: 'Centro de recordatorios persistentes',
  reminderCenterDesc:
    'Todas tus alarmas exactas por fecha, hora y minuto que se repiten hasta que las canceles.',
  reminderAndAlarmTitle: 'Recordatorio y alarma persistente',
  reminderActiveClose: 'Recordatorio activo (Apagar)',
  setupReminder: 'Configurar recordatorio',
  confirmAndEnableReminder: 'Confirmar y activar',
  confirmReminderChanges: 'Confirmar cambios',
  pendingConfirmHint: 'La selección aún no está activa — pulsa Confirmar.',
  confirmedReminderBadge: 'Confirmado',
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
  monthDayLabel: 'Día del mes (1-31)',
  repeatFrequencyLabel: 'Frecuencia de repetición',
  whichDaysLabel: '¿Qué días recordar?',
  persistUntilCanceledTitle: 'Recordar hasta cancelar (Alarma persistente)',
  persistUntilCanceledDesc: 'Sigue sonando en el intervalo elegido hasta que la canceles.',
  nagIntervalLabel: 'Intervalo de repetición si no se cancela:',
  everyMinutes: (n) => (n === 1 ? 'Cada 1 minuto' : `Cada ${n} minutos`),
  everyHours: (n) => (n === 1 ? 'Cada 1 hora' : `Cada ${n} horas`),
  testAlarmSound: 'Probar sonido',
  ringingNowTitle: 'Alarmas sonando',
  scheduledRemindersTitle: 'Recordatorios programados',
  pausedRemindersTitle: 'Pausados / Cancelados',
  noActiveRemindersEmpty:
    'No hay recordatorios activos. Abre una nota, elige fecha, hora y minuto y pulsa Confirmar.',
  activeAlarmLabel: 'Alarma activa',
  alertNumber: (n) => `Aviso n.º ${n}`,
  cancelStopAlarm: 'Cancelar / Detener',
  cancelTurnOff: 'Apagar',
  snooze5: 'Posponer 5 min',
  snooze15: 'Posponer 15 min',
  snoozedUntil: 'Pospuesto',
  reopenLabel: 'Reactivar',
  expandLabel: 'Expandir',
  minimizeLabel: 'Minimizar',
  openNoteLabel: 'Abrir nota',
  activeNaggingBanner: (n) => `${n} recordatorio(s) activo(s)`,
  continuesUntilCanceled: 'Sigue avisando hasta cancelar',
  noContent: 'Sin contenido',
  unfinishedItems: (n) => `${n} elemento(s) pendiente(s)`,
  everyMinuteShort: (n) => `Repite cada ${n} min`,
  notScheduled: 'No programado',
  nowLabel: 'Ahora',
  countdownDaysHours: (d, h) => `faltan ${d}d ${h}h`,
  countdownHoursMins: (h, m) => `faltan ${h}h ${m}m`,
  countdownMins: (m) => `faltan ${m}m`,
  countdownSecs: (s) => `faltan ${s}s`,
  summaryDaily: (time) => `Diario · ${time}`,
  summaryWeekly: (days, time) => `${days || 'Semanal'} · ${time}`,
  summaryMonthly: (day, time) => `Día ${day} del mes · ${time}`,
  summaryIntervalHours: (h) => `Cada ${h} h`,
  summaryIntervalMins: (m) => `Cada ${m} min`,
  summaryUntilCanceled: 'Hasta cancelar',
  localCalendarBanner:
    'Modo calendario local — Tus notas y recordatorios aparecen aquí. Opcionalmente conecta Google Calendar.',
  connectGoogleCalendar: 'Conectar Google Calendar',
  refreshCalendarAuth: 'Actualizar permisos',
  calendarLegend: 'Puntos de color: notas RenkNot · Línea azul: Google Calendar',
  prevMonth: 'Mes anterior',
  nextMonth: 'Mes siguiente',
  refreshCalendar: 'Actualizar calendario',
  newEventLabel: 'Añadir evento',
  newNoteForDay: 'Añadir nota este día',
  noEventsForDay: 'No hay notas ni eventos para esta fecha.',
  offlineModeText: 'Modo sin conexión — Las notas se guardan en el dispositivo',
  downloadsLabel: 'Instaladores y actualizaciones',
  downloadsTooltip: 'Abrir panel de descargas',
  savingNoteTitle: 'Guardando tu nota',
  pleaseWait: 'Por favor espera...',
  customTag: 'Pers.',
  updatedTitle: 'RenkNot actualizado',
  updatedSubtitle: 'Novedades, mejoras de diseño y correcciones',
  showInSettings: 'Ver en Ajustes → Actualizaciones',
  letsStart: 'Entendido, empezar',
  widgetNewNote: 'Nueva nota',
  widgetQuickVoice: 'Voz rápida',
  widgetEmpty: 'Sin notas todavía. Crea una nota o audio arriba.',
  widgetOpenMain: 'Abrir ventana principal',
  widgetClose: 'Cerrar widget',
  weekdaysMonFirst: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
  weekdaysShortSunFirst: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
  months: [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
  ],
  colors: {
    yellow: { name: 'Amarillo sol', short: 'Amarillo' },
    orange: { name: 'Mandarina', short: 'Naranja' },
    red: { name: 'Rojo coral', short: 'Rojo' },
    pink: { name: 'Rosa', short: 'Rosa' },
    purple: { name: 'Lavanda', short: 'Morado' },
    blue: { name: 'Azul cielo', short: 'Azul' },
    teal: { name: 'Turquesa', short: 'Turquesa' },
    green: { name: 'Verde menta', short: 'Verde' },
    gray: { name: 'Gris piedra', short: 'Gris' },
  },
  connectTagline: 'Notas de colores y recordatorios persistentes',
  connectTitle: 'Inicia sesión con Google para respaldo en la nube',
  connectDesc:
    'Guarda tus notas, listas y alarmas en Google Drive y sincroniza Google Calendar.',
  connectFeatureColorsTitle: 'Organizar por color',
  connectFeatureColorsDesc: 'Agrupa y filtra con 9 colores vibrantes.',
  connectFeatureAlarmTitle: 'Alarmas persistentes',
  connectFeatureAlarmDesc: 'Avisa hasta que decidas cancelarla.',
  connectFeatureDriveTitle: 'Respaldo Google Drive',
  connectFeatureDriveDesc: 'Tus notas seguras en tu cuenta de Google.',
  connectCardTitle: 'Elegir cuenta de Google',
  connectCardDesc: 'Conexión segura solo a los archivos de copia de esta app.',
  lastSelectedAccount: 'Última cuenta seleccionada',
  signingInLabel: 'Abriendo Google...',
  connectFooterLeft: 'RenkNot · Notas de colores y recordatorios',
  connectFooterRight: 'Respaldo con Google Drive',
  addToGoogleCalendar: 'Añadir a Google Calendar',
  noteTitlePlaceholder: 'Título de la nota...',
  noteBodyPlaceholder: 'Escribe tu nota aquí...',
  addChecklistItemPlaceholder: 'Añadir nuevo elemento...',
  attachFilePhoto: 'Adjuntar foto o archivo',
  browserNotifActive: 'Notificaciones del navegador activas',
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

export function getLocalizedColorName(
  colorId: NoteColorId,
  lang?: AppLanguage,
  short = false
): string {
  const dict = getTranslations(lang);
  const entry = dict.colors[colorId];
  if (!entry) return colorId;
  return short ? entry.short : entry.name;
}

const PRESET_CATEGORY_TRANSLATIONS: Record<string, Record<AppLanguage, string>> = {
  'Hızlı Ses': {
    tr: 'Hızlı Ses',
    en: 'Quick Voice',
    de: 'Schnell-Sprache',
    fr: 'Voix rapide',
    es: 'Voz rápida',
  },
  Genel: {
    tr: 'Genel',
    en: 'General',
    de: 'Allgemein',
    fr: 'Général',
    es: 'General',
  },
  İş: {
    tr: 'İş',
    en: 'Work',
    de: 'Arbeit',
    fr: 'Travail',
    es: 'Trabajo',
  },
  Alışveriş: {
    tr: 'Alışveriş',
    en: 'Shopping',
    de: 'Einkauf',
    fr: 'Courses',
    es: 'Compras',
  },
  Fikir: {
    tr: 'Fikir',
    en: 'Idea',
    de: 'Idee',
    fr: 'Idée',
    es: 'Idea',
  },
  Sağlık: {
    tr: 'Sağlık',
    en: 'Health',
    de: 'Gesundheit',
    fr: 'Santé',
    es: 'Salud',
  },
  Kişisel: {
    tr: 'Kişisel',
    en: 'Personal',
    de: 'Persönlich',
    fr: 'Personnel',
    es: 'Personal',
  },
};

export function resolveCanonicalPresetCategory(category?: string | null): string | null {
  const trimmed = (category ?? '').trim();
  if (!trimmed) return null;
  if (Object.prototype.hasOwnProperty.call(PRESET_CATEGORY_TRANSLATIONS, trimmed)) {
    return trimmed;
  }
  const needle = trimmed.toLocaleLowerCase();
  for (const [canonical, map] of Object.entries(PRESET_CATEGORY_TRANSLATIONS)) {
    if (canonical.toLocaleLowerCase() === needle) return canonical;
    for (const label of Object.values(map)) {
      if (label.toLocaleLowerCase() === needle) return canonical;
    }
  }
  return null;
}

export function getLocalizedCategoryName(
  category?: string | null,
  lang?: AppLanguage
): string {
  const raw = category ?? '';
  if (!raw.trim()) return raw;
  const canonical = resolveCanonicalPresetCategory(raw);
  if (!canonical) return raw;
  return PRESET_CATEGORY_TRANSLATIONS[canonical][resolveLanguage(lang)] ?? raw;
}

