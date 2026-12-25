export type NoteType = 'text' | 'checklist';

export type NoteColorId =
  | 'yellow'
  | 'orange'
  | 'red'
  | 'pink'
  | 'purple'
  | 'blue'
  | 'green'
  | 'teal'
  | 'gray';

export interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export type ReminderScheduleType =
  | 'once'       // Tek seferlik (belirli tarih + saat)
  | 'daily'      // Her gün belirli saatte
  | 'weekly'     // Seçili haftanın günlerinde belirli saatte
  | 'monthly'    // Her ayın belirli gününde belirli saatte
  | 'interval';  // Her X dakikada bir (iptal edilene kadar)

export interface NoteReminder {
  id: string;
  enabled: boolean;
  scheduleType: ReminderScheduleType;
  /** YYYY-MM-DD (used for 'once' or start date) */
  date: string;
  /** HH:MM 24h format */
  time: string;
  /** 0 = Pazar, 1 = Pazartesi, ..., 6 = Cumartesi */
  weekdays: number[];
  /** 1..31 for 'monthly' */
  monthDay: number;
  /** Minutes for 'interval' schedule (e.g., 15, 30, 60, 120) */
  intervalMinutes: number;
  /** Core feature: keep ringing/alerting every nagIntervalMinutes until explicitly canceled by user */
  persistUntilCanceled: boolean;
  /** How often to re-alert while ringing/un-canceled (1, 3, 5, 10, 15 min) */
  nagIntervalMinutes: number;
  /** Sound enabled for this reminder */
  soundEnabled: boolean;
  /** Runtime tracking fields */
  isRinging: boolean;
  ringCount: number;
  lastTriggeredAt: number | null;
  snoozedUntil: number | null;
  canceledAt: number | null;
}

export interface VoiceClip {
  id: string;
  dataUrl: string;
  mimeType: string;
  durationSec: number;
  createdAt: number;
  transcript?: string;
}

export type AttachmentKind =
  | 'image'
  | 'video'
  | 'audio'
  | 'pdf'
  | 'document'
  | 'spreadsheet'
  | 'presentation'
  | 'archive'
  | 'code'
  | 'file';

export interface NoteAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
  dataUrl: string;
  thumbnailDataUrl?: string;
  storage?: 'inline' | 'indexeddb';
  driveFileId?: string;
  addedAt: number;
}

export interface Note {
  id: string;
  type: NoteType;
  title: string;
  content: string;
  items: ChecklistItem[];
  voiceClips?: VoiceClip[];
  attachments?: NoteAttachment[];
  category?: string;
  color: NoteColorId;
  pinned: boolean;
  archived: boolean;
  trashed: boolean;
  trashedAt: number | null;
  createdAt: number;
  updatedAt: number;
  reminder: NoteReminder | null;
  /** Optional 4-digit PIN lock hash/code stored locally */
  lockedPin?: string | null;
  /** Optional linked project ID */
  projectId?: string | null;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: NoteColorId;
  createdAt: number;
  updatedAt: number;
}

export type DiagramNodeShape =
  | 'rect'
  | 'rounded'
  | 'ellipse'
  | 'diamond'
  | 'triangle'
  | 'sticky'
  | 'text'
  | 'frame'
  | 'sticker'
  | 'image'
  | 'table'
  | 'code';

export interface DiagramNode {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  shape: DiagramNodeShape;
  color: NoteColorId;
  noteId?: string | null;
  /** Optional font size in px for text/sticky/table/code/sticker */
  fontSize?: number;
  /** Optional image data URL for 'image' shape */
  imageDataUrl?: string;
  /** Optional table rows for 'table' shape */
  tableData?: string[][];
  /** Optional explicit layer ordering */
  zIndex?: number;
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface DiagramStroke {
  id: string;
  points: Array<{ x: number; y: number }>;
  color: string;
  width: number;
  opacity?: number;
  highlighter?: boolean;
}

export interface DiagramComment {
  id: string;
  x: number;
  y: number;
  text: string;
  color: NoteColorId;
  resolved?: boolean;
  createdAt: number;
}

export interface Diagram {
  id: string;
  title: string;
  projectId?: string | null;
  layout: 'flow' | 'mindmap';
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  strokes?: DiagramStroke[];
  comments?: DiagramComment[];
  createdAt: number;
  updatedAt: number;
}

export type ThemePresetId =
  | 'classic'
  | 'ocean'
  | 'forest'
  | 'sunset'
  | 'lavender'
  | 'midnight'
  | 'custom';

export type WallpaperPresetId =
  | 'none'
  | 'dots'
  | 'grid'
  | 'aurora'
  | 'warm-glow'
  | 'ocean-wave'
  | 'forest-mist'
  | 'custom';

export type ViewMode =
  | 'grid'
  | 'list'
  | 'color-groups'
  | 'calendar'
  | 'reminders'
  | 'projects'
  | 'diagrams';
export type FolderFilter = 'notes' | 'archive' | 'trash';
export type SortOption = 'updated' | 'created' | 'color' | 'title' | 'reminder';
export type FontSizeOption = 'sm' | 'base' | 'lg';
export type QuickSaveMode = 'voice' | 'text' | 'both';
export type QuickReminderPreset =
  | 'none'
  | 'plus1h'
  | 'plus3h'
  | 'plus6h'
  | 'morning'
  | 'evening'
  | 'tomorrowSame';

export type AppLanguage = 'tr' | 'en' | 'de' | 'fr' | 'es';

export interface AppSettings {
  theme: 'light' | 'dark';
  language?: AppLanguage;
  viewMode: ViewMode;
  sortBy: SortOption;
  linedPaper: boolean;
  fontSize: FontSizeOption;
  moveCheckedToBottom: boolean;
  alarmTone: 'chime' | 'bell' | 'pulse';
  quickSaveMode: QuickSaveMode;
  quickDefaultColor: NoteColorId;
  quickDefaultCategory: string;
  quickDecisionSeconds: number;
  morningTime: string;
  eveningTime: string;
  quickPersistAlarm: boolean;
  autoGoogleSync: boolean;
  lastGoogleSyncAt: number | null;
  customCategories?: string[];
  githubRepo?: string;
  autoCheckUpdates?: boolean;
  autoTitleFromContent?: boolean;
  desktopWidgetEnabled?: boolean;
  desktopAutoStart?: boolean;
  themePreset?: ThemePresetId;
  customAccentColor?: string;
  customBgColor?: string;
  wallpaperPreset?: WallpaperPresetId;
  hasCustomWallpaper?: boolean;
  wallpaperOpacity?: number;
  wallpaperBlur?: number;
}

export interface DriveBackupFile {
  id: string;
  name: string;
  createdTime: string;
  modifiedTime: string;
  size?: string;
}

export interface BackupPayload {
  version: number;
  app: 'RenkNot';
  exportedAt: number;
  accountEmail?: string | null;
  notes: Note[];
  projects?: Project[];
  diagrams?: Diagram[];
  deletedNoteIds?: Record<string, number>;
  settings: AppSettings;
}
