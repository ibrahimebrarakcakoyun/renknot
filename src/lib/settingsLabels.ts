import { AppLanguage } from '../types/note';
import { resolveLanguage } from './i18n';

export interface SettingsLabels {
  // Nav tabs
  navAppearance: string;
  navVoice: string;
  navReminders: string;
  navSync: string;
  navUpdates: string;
  navAbout: string;
  aboutTagline: string;
  // Section headers
  editorTitle: string;
  editorDesc: string;
  linedPaper: string;
  linedPaperDesc: string;
  moveChecked: string;
  moveCheckedDesc: string;
  fontSize: string;
  fontSmall: string;
  fontMedium: string;
  fontLarge: string;
  // Voice & Widget
  voiceDefaultsTitle: string;
  voiceDefaultsDesc: string;
  defaultSaveMode: string;
  modeVoice: string;
  modeVoiceDesc: string;
  modeText: string;
  modeTextDesc: string;
  modeBoth: string;
  modeBothDesc: string;
  decisionTimer: string;
  instantSec: string;
  secSuffix: string;
  defaultCategory: string;
  defaultColor: string;
  windowsTitle: string;
  windowsDesc: string;
  windowsWidget: string;
  windowsWidgetDesc: string;
  windowsAutoStart: string;
  windowsAutoStartDesc: string;
  androidGuideTitle: string;
  androidGuideWidget: string;
  androidGuideLock: string;
  // Reminders & Sound
  timesTitle: string;
  timesDesc: string;
  quickPersistTitle: string;
  quickPersistDesc: string;
  alarmToneLabel: string;
  toneChime: string;
  toneBell: string;
  tonePulse: string;
  // Sync & Backup
  googleTitle: string;
  googleDesc: string;
  connectedAccount: string;
  savedAccountPending: string;
  switchAccount: string;
  disconnect: string;
  autoSyncTitle: string;
  autoSyncDesc: string;
  syncNow: string;
  syncing: string;
  lastSync: string;
  createBackup: string;
  refreshList: string;
  driveBackupsTitle: string;
  driveFolderDesc: (folderName: string) => string;
  driveBackupsEmpty: string;
  merge: string;
  restore: string;
  overwrite: string;
  localBackupTitle: string;
  localBackupDesc: string;
  exportJson: string;
  importJson: string;
  // Updates
  currentInstall: string;
  autoCheckTitle: string;
  autoCheckDesc: string;
  webUpdateReady: string;
  webUpToDate: string;
  webAutoUpdate: string;
  webReadyDesc: string;
  webUpToDateDesc: string;
  updateAndReload: string;
  updating: string;
  clearCacheReload: string;
  installWebApp: string;
  safeCacheHint: string;
  mobileDesktopPackages: string;
  newVersionReady: string;
  appUpToDate: string;
  downloadInstallApk: string;
  downloadInstallExe: string;
  madeBy: string;
}

const LABELS: Record<AppLanguage, SettingsLabels> = {
  tr: {
    navAppearance: 'Görünüm & Dil',
    navVoice: 'Sesli Not & Widget',
    navReminders: 'Hatırlatıcı & Ses',
    navSync: 'Yedekleme & Google',
    navUpdates: 'Güncelleme',
    navAbout: 'Hakkında',
    aboutTagline: 'Renkli notlar, projeler, diyagramlar, kalıcı hatırlatıcılar ve isteğe bağlı Google yedekleme.',
    editorTitle: 'Düzenleyici Tercihleri',
    editorDesc: 'Not yazma ve kontrol listesi görünümünü özelleştirin.',
    linedPaper: 'Çizgili Kağıt',
    linedPaperDesc: 'Metin notlarının arkasında ince yatay çizgiler gösterir',
    moveChecked: 'Tamamlananları Alta Taşı',
    moveCheckedDesc: 'İşaretlenen liste maddelerini otomatik olarak en alta alır',
    fontSize: 'Yazı Boyutu',
    fontSmall: 'Küçük',
    fontMedium: 'Orta',
    fontLarge: 'Büyük',
    voiceDefaultsTitle: 'Hızlı Sesli Not Varsayılanları',
    voiceDefaultsDesc: 'Sayaç bittiğinde seçim yapmazsanız bu ayarlarla kaydedilir.',
    defaultSaveMode: 'Varsayılan Kayıt Şekli',
    modeVoice: 'Ses Notu',
    modeVoiceDesc: 'Sesi doğrudan saklar',
    modeText: 'Yazılı Not',
    modeTextDesc: 'Konuşmayı metne çevirir',
    modeBoth: 'Ses + Metin',
    modeBothDesc: 'İkisini birlikte saklar',
    decisionTimer: 'Karar Sayacı Süresi',
    instantSec: 'Anında (0sn)',
    secSuffix: 'sn',
    defaultCategory: 'Varsayılan Kategori',
    defaultColor: 'Varsayılan Hızlı Not Rengi',
    windowsTitle: 'Windows Masaüstü Ayarları',
    windowsDesc: 'Her zaman üstte kalan küçük pencere ve otomatik başlatma.',
    windowsWidget: 'Her Zaman Üstte Widget',
    windowsWidgetDesc: 'Tüm pencerelerin üzerinde durur; siz kapatana kadar açık kalır',
    windowsAutoStart: 'Windows Açılışında Başlat',
    windowsAutoStartDesc: 'Bilgisayar açıldığında RenkNot arka planda hazır olur',
    androidGuideTitle: 'Android Widget ve Kilit Ekranı Ses Kaydı',
    androidGuideWidget: 'Ana ekrana basılı tutup Widget’lar → RenkNot Hızlı Ses ekleyin. Arka Plan Kaydı düğmesi uygulamayı açmadan sesi kaydeder.',
    androidGuideLock: 'Bildirim paneline RenkNot · Ses Kaydet kutucuğunu ekleyin veya simgeye uzun basıp Arka Plan Ses kısayolunu kullanın.',
    timesTitle: 'Varsayılan Sabah / Akşam Saatleri',
    timesDesc: 'Widget üzerinden Sabah veya Akşam seçtiğinizde kullanılacak saatler.',
    quickPersistTitle: 'Hızlı Hatırlatıcılarda Kalıcı Alarm',
    quickPersistDesc: 'Bildirim geldiğinde siz iptal edene kadar uyarmaya devam eder',
    alarmToneLabel: 'Alarm Sesi',
    toneChime: 'Yumuşak Çan',
    toneBell: 'Klasik Zil',
    tonePulse: 'Dikkat Çekici',
    googleTitle: 'Google Hesabı ve Senkronizasyon',
    googleDesc: 'Hesabınızı bağladığınızda notlarınız Google Drive ile eşitlenir ve buluta yedeklenir.',
    connectedAccount: 'Bağlı Google Hesabı',
    savedAccountPending: 'Kayıtlı hesap (yeniden doğrulama bekleniyor)',
    switchAccount: 'Hesap Değiştir',
    disconnect: 'Bağlantıyı Kes',
    autoSyncTitle: 'Otomatik Google Senkronizasyonu',
    autoSyncDesc: 'Açılışta ve not değişikliklerinde otomatik eşitler',
    syncNow: 'Şimdi Eşitle',
    syncing: 'Eşitleniyor...',
    lastSync: 'Son',
    createBackup: 'Yeni Drive Yedeği Oluştur',
    refreshList: 'Listeyi Yenile',
    driveBackupsTitle: 'Google Drive Yedekleri',
    driveFolderDesc: (f) => `Tüm yedekler ve ek dosyalar Drive’da “${f}” klasöründe toplanır.`,
    driveBackupsEmpty: 'Bu hesapta henüz bir RenkNot yedeği bulunamadı.',
    merge: 'Birleştir',
    restore: 'Geri Yükle',
    overwrite: 'Üzerine Yaz',
    localBackupTitle: 'Cihaz İçi Dosya Yedeği',
    localBackupDesc: 'İnternetsiz çalışır; JSON olarak dışa veya içe aktarabilirsiniz.',
    exportJson: 'JSON İndir',
    importJson: 'JSON Yükle',
    currentInstall: 'Mevcut Kurulum',
    autoCheckTitle: 'Açılışta Otomatik Denetle',
    autoCheckDesc: 'Yeni sürüm yayınlandığında üst kısımda bildirim gösterir',
    webUpdateReady: 'Web / PWA Yeni Sürüm Hazır',
    webUpToDate: 'Web / PWA Sürümü Güncel',
    webAutoUpdate: 'Web / PWA Otomatik Güncelleme',
    webReadyDesc: 'Yeni arayüz ve özellikler hazır. Uygulamak için dokunun.',
    webUpToDateDesc: 'Yeni sürüm yayınlandığında otomatik algılanır. Önbellekte kalırsa buradan yenileyin.',
    updateAndReload: 'Şimdi Güncelle ve Yenile',
    updating: 'Güncelleniyor...',
    clearCacheReload: 'Önbelleği Temizle ve Yenile',
    installWebApp: 'Web Uygulamasını Kur',
    safeCacheHint: 'Notlarınız, hatırlatıcılarınız ve dosyalarınız (200 MB’a kadar) korunur; yalnızca uygulama dosyaları yenilenir.',
    mobileDesktopPackages: 'Mobil ve Masaüstü Paketleri',
    newVersionReady: 'Yeni Sürüm Hazır',
    appUpToDate: 'Uygulamanız Güncel',
    downloadInstallApk: 'APK İndir ve Kur',
    downloadInstallExe: 'Windows EXE İndir ve Kur',
    madeBy: 'tarafından yapılmıştır.',
  },
  en: {
    navAppearance: 'Appearance & Language',
    navVoice: 'Voice & Widget',
    navReminders: 'Reminders & Sound',
    navSync: 'Backup & Google',
    navUpdates: 'Updates',
    navAbout: 'About',
    aboutTagline: 'Color notes, projects, diagrams, persistent reminders, and optional Google backup.',
    editorTitle: 'Editor Preferences',
    editorDesc: 'Customize how notes and checklists look and behave.',
    linedPaper: 'Lined Paper',
    linedPaperDesc: 'Shows subtle horizontal lines behind text notes',
    moveChecked: 'Move Completed to Bottom',
    moveCheckedDesc: 'Automatically pushes checked items to the bottom of the list',
    fontSize: 'Font Size',
    fontSmall: 'Small',
    fontMedium: 'Medium',
    fontLarge: 'Large',
    voiceDefaultsTitle: 'Quick Voice Defaults',
    voiceDefaultsDesc: 'Used automatically when the countdown ends without a manual choice.',
    defaultSaveMode: 'Default Save Mode',
    modeVoice: 'Voice Note',
    modeVoiceDesc: 'Saves raw audio only',
    modeText: 'Text Note',
    modeTextDesc: 'Transcribes speech to text',
    modeBoth: 'Voice + Text',
    modeBothDesc: 'Keeps both together',
    decisionTimer: 'Decision Countdown',
    instantSec: 'Instant (0s)',
    secSuffix: 's',
    defaultCategory: 'Default Category',
    defaultColor: 'Default Quick Note Color',
    windowsTitle: 'Windows Desktop Settings',
    windowsDesc: 'Control the always-on-top mini window and launch on startup.',
    windowsWidget: 'Always-On-Top Widget',
    windowsWidgetDesc: 'Stays above all windows until you close it',
    windowsAutoStart: 'Start with Windows',
    windowsAutoStartDesc: 'Keeps RenkNot ready in the background after login',
    androidGuideTitle: 'Android Widget & Lock-Screen Recording',
    androidGuideWidget: 'Long-press your home screen and add Widgets → RenkNot Quick Voice. Background Record captures without opening the app.',
    androidGuideLock: 'Add the RenkNot · Record tile to Quick Settings or long-press the app icon for the Background Voice shortcut.',
    timesTitle: 'Default Morning / Evening Times',
    timesDesc: 'Used when selecting Morning or Evening from quick shortcuts.',
    quickPersistTitle: 'Persistent Alarm for Quick Reminders',
    quickPersistDesc: 'Keeps alerting you until you explicitly cancel it',
    alarmToneLabel: 'Alarm Tone',
    toneChime: 'Soft Chime',
    toneBell: 'Classic Bell',
    tonePulse: 'Pulse Alert',
    googleTitle: 'Google Account & Sync',
    googleDesc: 'Connect once to keep your notes backed up and synced with Google Drive.',
    connectedAccount: 'Connected Google Account',
    savedAccountPending: 'Saved account (re-authentication required)',
    switchAccount: 'Switch Account',
    disconnect: 'Disconnect',
    autoSyncTitle: 'Automatic Google Sync',
    autoSyncDesc: 'Syncs automatically on launch and after changes',
    syncNow: 'Sync Now',
    syncing: 'Syncing...',
    lastSync: 'Last',
    createBackup: 'Create Drive Backup',
    refreshList: 'Refresh List',
    driveBackupsTitle: 'Google Drive Backups',
    driveFolderDesc: (f) => `All backups and attachments are grouped inside “${f}” on Drive.`,
    driveBackupsEmpty: 'No RenkNot backups found in this Google account yet.',
    merge: 'Merge',
    restore: 'Restore',
    overwrite: 'Overwrite',
    localBackupTitle: 'Offline File Backup',
    localBackupDesc: 'Works without internet; export or import your notes as JSON.',
    exportJson: 'Export JSON',
    importJson: 'Import JSON',
    currentInstall: 'Installed Version',
    autoCheckTitle: 'Check Automatically on Launch',
    autoCheckDesc: 'Shows a banner at the top when a new release is available',
    webUpdateReady: 'Web / PWA Update Ready',
    webUpToDate: 'Web / PWA is Up to Date',
    webAutoUpdate: 'Web / PWA Auto Update',
    webReadyDesc: 'New interface and features are ready to apply.',
    webUpToDateDesc: 'Updates are detected automatically. Use the button below if cached.',
    updateAndReload: 'Update & Reload',
    updating: 'Updating...',
    clearCacheReload: 'Clear Cache & Reload',
    installWebApp: 'Install Web App',
    safeCacheHint: 'Your notes, reminders, and files (up to 200 MB) are preserved; only app files are refreshed.',
    mobileDesktopPackages: 'Mobile & Desktop Packages',
    newVersionReady: 'New Version Available',
    appUpToDate: 'App is Up to Date',
    downloadInstallApk: 'Download & Install APK',
    downloadInstallExe: 'Download & Install Windows EXE',
    madeBy: 'crafted this app.',
  },
  de: {
    navAppearance: 'Design & Sprache',
    navVoice: 'Sprache & Widget',
    navReminders: 'Erinnerungen & Ton',
    navSync: 'Backup & Google',
    navUpdates: 'Updates',
    navAbout: 'Info',
    aboutTagline: 'Farbnotizen, Projekte, Diagramme, Erinnerungen und optionales Google-Backup.',
    editorTitle: 'Editor-Einstellungen',
    editorDesc: 'Passen Sie Darstellung und Verhalten Ihrer Notizen an.',
    linedPaper: 'Linienpapier',
    linedPaperDesc: 'Zeigt dezente Linien im Hintergrund von Textnotizen',
    moveChecked: 'Erledigte nach unten',
    moveCheckedDesc: 'Verschiebt abgehakte Listenpunkte automatisch nach unten',
    fontSize: 'Schriftgröße',
    fontSmall: 'Klein',
    fontMedium: 'Mittel',
    fontLarge: 'Groß',
    voiceDefaultsTitle: 'Schnell-Sprachnotiz Standards',
    voiceDefaultsDesc: 'Wird genutzt, wenn der Countdown ohne Auswahl abläuft.',
    defaultSaveMode: 'Standard-Speichermodus',
    modeVoice: 'Sprachnotiz',
    modeVoiceDesc: 'Speichert nur Audio',
    modeText: 'Textnotiz',
    modeTextDesc: 'Wandelt Sprache in Text um',
    modeBoth: 'Audio + Text',
    modeBothDesc: 'Speichert beides zusammen',
    decisionTimer: 'Countdown-Dauer',
    instantSec: 'Sofort (0s)',
    secSuffix: 's',
    defaultCategory: 'Standard-Kategorie',
    defaultColor: 'Standard-Farbe',
    windowsTitle: 'Windows-Desktop-Optionen',
    windowsDesc: 'Schwebendes Widget und Autostart beim Systemstart.',
    windowsWidget: 'Widget immer im Vordergrund',
    windowsWidgetDesc: 'Bleibt über allen Fenstern bis zum Schließen',
    windowsAutoStart: 'Mit Windows starten',
    windowsAutoStartDesc: 'Startet RenkNot automatisch im Hintergrund',
    androidGuideTitle: 'Android-Widget & Sperrbildschirm-Aufnahme',
    androidGuideWidget: 'Startbildschirm gedrückt halten → Widgets → RenkNot Schnell-Sprache hinzufügen.',
    androidGuideLock: 'Kachel „RenkNot · Aufnahme“ in den Schnelleinstellungen hinzufügen oder App-Symbol gedrückt halten.',
    timesTitle: 'Morgen- / Abendzeiten',
    timesDesc: 'Standardzeiten für Schnellauswahl Morgen oder Abend.',
    quickPersistTitle: 'Dauerhafter Alarm für Schnell-Erinnerungen',
    quickPersistDesc: 'Erinnert weiter, bis Sie den Alarm abbrechen',
    alarmToneLabel: 'Alarmton',
    toneChime: 'Sanfter Klang',
    toneBell: 'Klassische Glocke',
    tonePulse: 'Puls-Signal',
    googleTitle: 'Google-Konto & Synchronisierung',
    googleDesc: 'Einmal verbinden, um Notizen automatisch in Google Drive zu sichern.',
    connectedAccount: 'Verbundenes Google-Konto',
    savedAccountPending: 'Gespeichertes Konto (erneute Anmeldung nötig)',
    switchAccount: 'Konto wechseln',
    disconnect: 'Trennen',
    autoSyncTitle: 'Automatische Synchronisierung',
    autoSyncDesc: 'Synchronisiert beim Start und nach Änderungen',
    syncNow: 'Jetzt synchronisieren',
    syncing: 'Synchronisiere...',
    lastSync: 'Zuletzt',
    createBackup: 'Drive-Backup erstellen',
    refreshList: 'Aktualisieren',
    driveBackupsTitle: 'Google Drive Backups',
    driveFolderDesc: (f) => `Alle Backups und Anhänge werden im Ordner „${f}“ auf Drive gesammelt.`,
    driveBackupsEmpty: 'Noch keine RenkNot-Backups gefunden.',
    merge: 'Zusammenführen',
    restore: 'Wiederherstellen',
    overwrite: 'Überschreiben',
    localBackupTitle: 'Lokales Datei-Backup',
    localBackupDesc: 'Funktioniert offline als JSON-Export/Import.',
    exportJson: 'JSON exportieren',
    importJson: 'JSON importieren',
    currentInstall: 'Installierte Version',
    autoCheckTitle: 'Beim Start automatisch prüfen',
    autoCheckDesc: 'Zeigt oben einen Hinweis bei neuen Versionen',
    webUpdateReady: 'Web / PWA Update bereit',
    webUpToDate: 'Web / PWA ist aktuell',
    webAutoUpdate: 'Web / PWA Auto-Update',
    webReadyDesc: 'Neue Funktionen sind bereit zur Aktivierung.',
    webUpToDateDesc: 'Updates werden automatisch erkannt. Bei Bedarf Cache leeren.',
    updateAndReload: 'Jetzt aktualisieren',
    updating: 'Aktualisiere...',
    clearCacheReload: 'Cache leeren & neu laden',
    installWebApp: 'Web-App installieren',
    safeCacheHint: 'Ihre Notizen und Dateien (bis 200 MB) bleiben vollständig erhalten.',
    mobileDesktopPackages: 'Mobil- & Desktop-Pakete',
    newVersionReady: 'Neue Version verfügbar',
    appUpToDate: 'App ist aktuell',
    downloadInstallApk: 'APK laden & installieren',
    downloadInstallExe: 'Windows EXE laden',
    madeBy: 'hat diese App erstellt.',
  },
  fr: {
    navAppearance: 'Apparence & Langue',
    navVoice: 'Voix & Widget',
    navReminders: 'Rappels & Son',
    navSync: 'Sauvegarde & Google',
    navUpdates: 'Mises à jour',
    navAbout: 'À propos',
    aboutTagline: 'Notes colorées, projets, diagrammes, rappels persistants et sauvegarde Google.',
    editorTitle: 'Préférences de l’éditeur',
    editorDesc: 'Personnalisez l’affichage des notes et des listes.',
    linedPaper: 'Papier ligné',
    linedPaperDesc: 'Affiche de fines lignes sous les notes texte',
    moveChecked: 'Terminés en bas',
    moveCheckedDesc: 'Place automatiquement les éléments cochés en bas',
    fontSize: 'Taille du texte',
    fontSmall: 'Petit',
    fontMedium: 'Moyen',
    fontLarge: 'Grand',
    voiceDefaultsTitle: 'Valeurs par défaut dictée rapide',
    voiceDefaultsDesc: 'Utilisé automatiquement à la fin du compte à rebours.',
    defaultSaveMode: 'Mode d’enregistrement',
    modeVoice: 'Note vocale',
    modeVoiceDesc: 'Audio uniquement',
    modeText: 'Note texte',
    modeTextDesc: 'Transcrit en texte',
    modeBoth: 'Audio + Texte',
    modeBothDesc: 'Conserve les deux',
    decisionTimer: 'Compte à rebours',
    instantSec: 'Immédiat (0s)',
    secSuffix: 's',
    defaultCategory: 'Catégorie par défaut',
    defaultColor: 'Couleur par défaut',
    windowsTitle: 'Options Windows',
    windowsDesc: 'Widget toujours au premier plan et démarrage auto.',
    windowsWidget: 'Widget au premier plan',
    windowsWidgetDesc: 'Reste visible au-dessus des autres fenêtres',
    windowsAutoStart: 'Lancer avec Windows',
    windowsAutoStartDesc: 'Prépare RenkNot en arrière-plan au démarrage',
    androidGuideTitle: 'Widget Android & écran verrouillé',
    androidGuideWidget: 'Appuyez longuement sur l’écran d’accueil → Widgets → RenkNot Voix Rapide.',
    androidGuideLock: 'Ajoutez la tuile RenkNot · Enregistrer aux paramètres rapides.',
    timesTitle: 'Heures Matin / Soir',
    timesDesc: 'Heures utilisées pour les raccourcis Matin et Soir.',
    quickPersistTitle: 'Alarme persistante rapide',
    quickPersistDesc: 'Continue d’alerter jusqu’à annulation manuelle',
    alarmToneLabel: 'Sonnerie',
    toneChime: 'Carillon doux',
    toneBell: 'Cloche classique',
    tonePulse: 'Alerte vive',
    googleTitle: 'Compte Google & Synchro',
    googleDesc: 'Connectez votre compte pour sauvegarder sur Google Drive.',
    connectedAccount: 'Compte Google connecté',
    savedAccountPending: 'Compte enregistré (reconnexion requise)',
    switchAccount: 'Changer de compte',
    disconnect: 'Déconnecter',
    autoSyncTitle: 'Synchronisation auto',
    autoSyncDesc: 'Synchronise au lancement et après chaque modification',
    syncNow: 'Synchroniser',
    syncing: 'Synchronisation...',
    lastSync: 'Dernière',
    createBackup: 'Nouvelle sauvegarde Drive',
    refreshList: 'Actualiser',
    driveBackupsTitle: 'Sauvegardes Google Drive',
    driveFolderDesc: (f) => `Toutes les sauvegardes et pièces jointes sont regroupées dans « ${f} » sur Drive.`,
    driveBackupsEmpty: 'Aucune sauvegarde trouvée sur ce compte.',
    merge: 'Fusionner',
    restore: 'Restaurer',
    overwrite: 'Remplacer',
    localBackupTitle: 'Sauvegarde locale',
    localBackupDesc: 'Fonctionne hors ligne via fichier JSON.',
    exportJson: 'Exporter JSON',
    importJson: 'Importer JSON',
    currentInstall: 'Version installée',
    autoCheckTitle: 'Vérifier au démarrage',
    autoCheckDesc: 'Affiche un bandeau lorsqu’une mise à jour est disponible',
    webUpdateReady: 'Mise à jour Web / PWA prête',
    webUpToDate: 'Web / PWA à jour',
    webAutoUpdate: 'Mise à jour auto Web / PWA',
    webReadyDesc: 'Les nouveautés sont prêtes à être appliquées.',
    webUpToDateDesc: 'Détection automatique active. Rechargez si besoin.',
    updateAndReload: 'Mettre à jour',
    updating: 'Mise à jour...',
    clearCacheReload: 'Vider le cache et recharger',
    installWebApp: 'Installer l’app Web',
    safeCacheHint: 'Vos notes et fichiers (200 Mo max) restent intacts.',
    mobileDesktopPackages: 'Paquets Mobile & Bureau',
    newVersionReady: 'Nouvelle version disponible',
    appUpToDate: 'Application à jour',
    downloadInstallApk: 'Télécharger APK',
    downloadInstallExe: 'Télécharger EXE Windows',
    madeBy: 'a créé cette app.',
  },
  es: {
    navAppearance: 'Apariencia e Idioma',
    navVoice: 'Voz y Widget',
    navReminders: 'Recordatorios y Sonido',
    navSync: 'Copia y Google',
    navUpdates: 'Actualizaciones',
    navAbout: 'Acerca de',
    aboutTagline: 'Notas de color, proyectos, diagramas, recordatorios persistentes y copia en Google.',
    editorTitle: 'Preferencias del editor',
    editorDesc: 'Personaliza cómo se ven las notas y listas.',
    linedPaper: 'Papel rayado',
    linedPaperDesc: 'Muestra líneas sutiles en notas de texto',
    moveChecked: 'Completados al final',
    moveCheckedDesc: 'Mueve automáticamente los elementos marcados abajo',
    fontSize: 'Tamaño de texto',
    fontSmall: 'Pequeño',
    fontMedium: 'Medio',
    fontLarge: 'Grande',
    voiceDefaultsTitle: 'Voz rápida por defecto',
    voiceDefaultsDesc: 'Se aplica cuando termina el contador sin elegir manualmente.',
    defaultSaveMode: 'Modo de guardado',
    modeVoice: 'Nota de voz',
    modeVoiceDesc: 'Solo audio',
    modeText: 'Nota de texto',
    modeTextDesc: 'Transcribe a texto',
    modeBoth: 'Audio + Texto',
    modeBothDesc: 'Guarda ambos',
    decisionTimer: 'Tiempo de decisión',
    instantSec: 'Instantáneo (0s)',
    secSuffix: 's',
    defaultCategory: 'Categoría por defecto',
    defaultColor: 'Color por defecto',
    windowsTitle: 'Ajustes de Windows',
    windowsDesc: 'Widget siempre visible e inicio automático.',
    windowsWidget: 'Widget siempre encima',
    windowsWidgetDesc: 'Permanece sobre las ventanas hasta cerrarlo',
    windowsAutoStart: 'Iniciar con Windows',
    windowsAutoStartDesc: 'Prepara RenkNot en segundo plano al encender',
    androidGuideTitle: 'Widget Android y pantalla bloqueada',
    androidGuideWidget: 'Mantén pulsado el inicio → Widgets → RenkNot Voz Rápida.',
    androidGuideLock: 'Añade el icono RenkNot · Grabar en ajustes rápidos.',
    timesTitle: 'Horas de mañana / noche',
    timesDesc: 'Usadas al elegir Mañana o Noche desde accesos rápidos.',
    quickPersistTitle: 'Alarma persistente en rápidos',
    quickPersistDesc: 'Sigue avisando hasta que la canceles',
    alarmToneLabel: 'Tono de alarma',
    toneChime: 'Campanilla suave',
    toneBell: 'Campana clásica',
    tonePulse: 'Alerta intensa',
    googleTitle: 'Cuenta Google y sincronización',
    googleDesc: 'Conecta una vez para respaldar tus notas en Google Drive.',
    connectedAccount: 'Cuenta Google conectada',
    savedAccountPending: 'Cuenta guardada (requiere volver a iniciar sesión)',
    switchAccount: 'Cambiar cuenta',
    disconnect: 'Desconectar',
    autoSyncTitle: 'Sincronización automática',
    autoSyncDesc: 'Sincroniza al abrir y tras cada cambio',
    syncNow: 'Sincronizar ahora',
    syncing: 'Sincronizando...',
    lastSync: 'Última',
    createBackup: 'Crear copia en Drive',
    refreshList: 'Actualizar lista',
    driveBackupsTitle: 'Copias en Google Drive',
    driveFolderDesc: (f) => `Todas las copias y adjuntos se agrupan en la carpeta «${f}» de Drive.`,
    driveBackupsEmpty: 'Aún no hay copias en esta cuenta.',
    merge: 'Combinar',
    restore: 'Restaurar',
    overwrite: 'Sobrescribir',
    localBackupTitle: 'Copia local sin conexión',
    localBackupDesc: 'Exporta o importa tus notas en JSON.',
    exportJson: 'Exportar JSON',
    importJson: 'Importar JSON',
    currentInstall: 'Versión instalada',
    autoCheckTitle: 'Comprobar al abrir',
    autoCheckDesc: 'Muestra un aviso arriba cuando haya nueva versión',
    webUpdateReady: 'Actualización Web / PWA lista',
    webUpToDate: 'Web / PWA al día',
    webAutoUpdate: 'Autoactualización Web / PWA',
    webReadyDesc: 'Las novedades están listas para aplicarse.',
    webUpToDateDesc: 'Detección automática activa. Limpia caché si es necesario.',
    updateAndReload: 'Actualizar ahora',
    updating: 'Actualizando...',
    clearCacheReload: 'Limpiar caché y recargar',
    installWebApp: 'Instalar app Web',
    safeCacheHint: 'Tus notas y archivos (hasta 200 MB) no se borran.',
    mobileDesktopPackages: 'Paquetes móvil y escritorio',
    newVersionReady: 'Nueva versión disponible',
    appUpToDate: 'Aplicación al día',
    downloadInstallApk: 'Descargar APK',
    downloadInstallExe: 'Descargar EXE Windows',
    madeBy: 'creó esta app.',
  },
};

export function getSettingsLabels(lang?: AppLanguage): SettingsLabels {
  return LABELS[resolveLanguage(lang)];
}
