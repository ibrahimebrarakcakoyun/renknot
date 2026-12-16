import { NoteColorId } from '../types/note';

export interface NoteColorTheme {
  id: NoteColorId;
  name: string;
  shortName: string;
  swatch: string;
  /** ColorNote classic top header strip */
  headerLight: string;
  headerDark: string;
  /** Inner card & editor surface background */
  surfaceLight: string;
  surfaceDark: string;
  /** Subtle hairline border */
  borderLight: string;
  borderDark: string;
  /** Primary & muted text inside card */
  textLight: string;
  textDark: string;
  mutedLight: string;
  mutedDark: string;
  /** Accent ring / active pill indicator */
  ringClass: string;
}

export const NOTE_COLORS: NoteColorTheme[] = [
  {
    id: 'yellow',
    name: 'Güneş Sarısı',
    shortName: 'Sarı',
    swatch: '#FACC15',
    headerLight: 'bg-amber-300 text-amber-950',
    headerDark: 'dark:bg-amber-500/85 dark:text-amber-950',
    surfaceLight: 'bg-[#FFF9D6]',
    surfaceDark: 'dark:bg-[#272112]',
    borderLight: 'border-amber-200/90',
    borderDark: 'dark:border-amber-500/30',
    textLight: 'text-stone-900',
    textDark: 'dark:text-amber-50',
    mutedLight: 'text-amber-900/65',
    mutedDark: 'dark:text-amber-200/70',
    ringClass: 'ring-amber-400',
  },
  {
    id: 'orange',
    name: 'Mandarin Turuncu',
    shortName: 'Turuncu',
    swatch: '#FB923C',
    headerLight: 'bg-orange-300 text-orange-950',
    headerDark: 'dark:bg-orange-500/85 dark:text-orange-950',
    surfaceLight: 'bg-[#FFEDE0]',
    surfaceDark: 'dark:bg-[#2A1B12]',
    borderLight: 'border-orange-200/90',
    borderDark: 'dark:border-orange-500/30',
    textLight: 'text-stone-900',
    textDark: 'dark:text-orange-50',
    mutedLight: 'text-orange-900/65',
    mutedDark: 'dark:text-orange-200/70',
    ringClass: 'ring-orange-400',
  },
  {
    id: 'red',
    name: 'Mercan Kırmızısı',
    shortName: 'Kırmızı',
    swatch: '#F87171',
    headerLight: 'bg-rose-300 text-rose-950',
    headerDark: 'dark:bg-rose-500/85 dark:text-white',
    surfaceLight: 'bg-[#FFE4E6]',
    surfaceDark: 'dark:bg-[#2B1519]',
    borderLight: 'border-rose-200/90',
    borderDark: 'dark:border-rose-500/30',
    textLight: 'text-stone-900',
    textDark: 'dark:text-rose-50',
    mutedLight: 'text-rose-900/65',
    mutedDark: 'dark:text-rose-200/70',
    ringClass: 'ring-rose-400',
  },
  {
    id: 'pink',
    name: 'Gül Pembesi',
    shortName: 'Pembe',
    swatch: '#F472B6',
    headerLight: 'bg-pink-300 text-pink-950',
    headerDark: 'dark:bg-pink-500/80 dark:text-white',
    surfaceLight: 'bg-[#FCE7F3]',
    surfaceDark: 'dark:bg-[#291623]',
    borderLight: 'border-pink-200/90',
    borderDark: 'dark:border-pink-500/30',
    textLight: 'text-stone-900',
    textDark: 'dark:text-pink-50',
    mutedLight: 'text-pink-900/65',
    mutedDark: 'dark:text-pink-200/70',
    ringClass: 'ring-pink-400',
  },
  {
    id: 'purple',
    name: 'Lavanta Moru',
    shortName: 'Mor',
    swatch: '#A78BFA',
    headerLight: 'bg-violet-300 text-violet-950',
    headerDark: 'dark:bg-violet-500/80 dark:text-white',
    surfaceLight: 'bg-[#EFE9FF]',
    surfaceDark: 'dark:bg-[#1F1830]',
    borderLight: 'border-violet-200/90',
    borderDark: 'dark:border-violet-500/30',
    textLight: 'text-stone-900',
    textDark: 'dark:text-violet-50',
    mutedLight: 'text-violet-900/65',
    mutedDark: 'dark:text-violet-200/70',
    ringClass: 'ring-violet-400',
  },
  {
    id: 'blue',
    name: 'Gökyüzü Mavisi',
    shortName: 'Mavi',
    swatch: '#60A5FA',
    headerLight: 'bg-sky-300 text-sky-950',
    headerDark: 'dark:bg-sky-500/80 dark:text-slate-950',
    surfaceLight: 'bg-[#E0F2FE]',
    surfaceDark: 'dark:bg-[#112233]',
    borderLight: 'border-sky-200/90',
    borderDark: 'dark:border-sky-500/30',
    textLight: 'text-stone-900',
    textDark: 'dark:text-sky-50',
    mutedLight: 'text-sky-900/65',
    mutedDark: 'dark:text-sky-200/70',
    ringClass: 'ring-sky-400',
  },
  {
    id: 'teal',
    name: 'Turkuaz',
    shortName: 'Turkuaz',
    swatch: '#2DD4BF',
    headerLight: 'bg-teal-300 text-teal-950',
    headerDark: 'dark:bg-teal-500/80 dark:text-slate-950',
    surfaceLight: 'bg-[#DDFBF6]',
    surfaceDark: 'dark:bg-[#0F2625]',
    borderLight: 'border-teal-200/90',
    borderDark: 'dark:border-teal-500/30',
    textLight: 'text-stone-900',
    textDark: 'dark:text-teal-50',
    mutedLight: 'text-teal-900/65',
    mutedDark: 'dark:text-teal-200/70',
    ringClass: 'ring-teal-400',
  },
  {
    id: 'green',
    name: 'Nane Yeşili',
    shortName: 'Yeşil',
    swatch: '#4ADE80',
    headerLight: 'bg-emerald-300 text-emerald-950',
    headerDark: 'dark:bg-emerald-500/80 dark:text-slate-950',
    surfaceLight: 'bg-[#DCFCE7]',
    surfaceDark: 'dark:bg-[#11271B]',
    borderLight: 'border-emerald-200/90',
    borderDark: 'dark:border-emerald-500/30',
    textLight: 'text-stone-900',
    textDark: 'dark:text-emerald-50',
    mutedLight: 'text-emerald-900/65',
    mutedDark: 'dark:text-emerald-200/70',
    ringClass: 'ring-emerald-400',
  },
  {
    id: 'gray',
    name: 'Taş Grisi',
    shortName: 'Gri',
    swatch: '#94A3B8',
    headerLight: 'bg-stone-300 text-stone-900',
    headerDark: 'dark:bg-stone-600 dark:text-stone-100',
    surfaceLight: 'bg-[#F3F2EF]',
    surfaceDark: 'dark:bg-[#1E2025]',
    borderLight: 'border-stone-300/80',
    borderDark: 'dark:border-stone-700',
    textLight: 'text-stone-900',
    textDark: 'dark:text-stone-100',
    mutedLight: 'text-stone-600',
    mutedDark: 'dark:text-stone-400',
    ringClass: 'ring-stone-400',
  },
];

export const NOTE_COLOR_MAP: Record<NoteColorId, NoteColorTheme> = NOTE_COLORS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<NoteColorId, NoteColorTheme>
);

export function getNoteColorTheme(colorId: NoteColorId): NoteColorTheme {
  return NOTE_COLOR_MAP[colorId] ?? NOTE_COLORS[0];
}
