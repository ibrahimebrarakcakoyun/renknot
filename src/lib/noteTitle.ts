import { Note } from '../types/note';

const MAX_AUTO_TITLE_LEN = 64;

/**
 * Extracts a clean first-sentence title from raw text content.
 * Preserves decimal numbers (e.g. "12.30") and caps cleanly at word boundaries.
 */
export function extractFirstSentenceTitle(rawText: string): string {
  const normalized = (rawText || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return '';

  // Use the first non-empty line, stripping common list prefixes
  const firstLine =
    normalized
      .split('\n')
      .map((line) => line.replace(/^\s*(?:[-*•]+|\d+[.)])\s+/, '').trim())
      .find(Boolean) || '';

  if (!firstLine) return '';

  // Split at sentence-ending punctuation followed by whitespace or end of line
  const match = firstLine.match(/^(.+?[.!?])(?:\s|$)/);
  const candidate = (match ? match[1] : firstLine).replace(/[.]+$/, '').trim() || firstLine;

  if (candidate.length <= MAX_AUTO_TITLE_LEN) {
    return candidate;
  }

  const sliced = candidate.slice(0, MAX_AUTO_TITLE_LEN);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = lastSpace > 24 ? sliced.slice(0, lastSpace) : sliced;
  return `${trimmed.trim()}…`;
}

/**
 * Computes an automatic title for a note when its title is blank.
 */
export function getAutoTitleForNote(
  note: Pick<Note, 'type' | 'title' | 'content' | 'items'>
): string {
  if (note.title.trim()) {
    return note.title.trim();
  }
  if (note.type === 'checklist') {
    const firstItem = note.items.find((item) => item.text.trim().length > 0);
    return firstItem ? extractFirstSentenceTitle(firstItem.text) : '';
  }
  return extractFirstSentenceTitle(note.content);
}

/**
 * Returns a new Note with its title populated from the first sentence if blank
 * and autoTitleEnabled is true.
 */
export function applyAutoTitleIfNeeded(note: Note, autoTitleEnabled = true): Note {
  if (!autoTitleEnabled || note.title.trim()) {
    return note;
  }
  const auto = getAutoTitleForNote(note);
  if (!auto) return note;
  return { ...note, title: auto };
}
