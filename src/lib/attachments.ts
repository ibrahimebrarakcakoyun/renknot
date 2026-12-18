import { AttachmentKind, NoteAttachment } from '../types/note';
import {
  getAttachmentBlob,
  saveAttachmentBlob,
  streamBlobAsBase64Chunks,
} from './attachmentStore';

export const MAX_ATTACHMENT_BYTES = 200 * 1024 * 1024; // 200 MB per file
const INLINE_STORAGE_THRESHOLD = 256 * 1024; // <= 256 KB stays inline; larger goes to IndexedDB
const MAX_IMAGE_DIMENSION = 1600;
const AUTO_COMPRESS_IMAGE_THRESHOLD = 450 * 1024;
const THUMB_MAX_DIMENSION = 360;

export function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx < 0 || idx === fileName.length - 1) return '';
  return fileName.slice(idx + 1).toLowerCase();
}

export function classifyAttachmentKind(mimeType: string, fileName: string): AttachmentKind {
  const mime = (mimeType || '').toLowerCase();
  const ext = getFileExtension(fileName);

  if (
    mime.startsWith('image/') ||
    ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'heic', 'heif', 'avif', 'ico'].includes(ext)
  ) {
    return 'image';
  }
  if (
    mime.startsWith('video/') ||
    ['mp4', 'webm', 'mov', 'mkv', 'avi', 'm4v', '3gp'].includes(ext)
  ) {
    return 'video';
  }
  if (
    mime.startsWith('audio/') ||
    ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus'].includes(ext)
  ) {
    return 'audio';
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return 'pdf';
  }
  if (
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    mime === 'text/csv' ||
    ['xls', 'xlsx', 'csv', 'ods', 'numbers', 'tsv'].includes(ext)
  ) {
    return 'spreadsheet';
  }
  if (
    mime.includes('presentation') ||
    mime.includes('powerpoint') ||
    ['ppt', 'pptx', 'odp', 'key'].includes(ext)
  ) {
    return 'presentation';
  }
  if (
    mime.includes('wordprocessing') ||
    mime.includes('msword') ||
    mime === 'text/plain' ||
    mime === 'application/rtf' ||
    ['doc', 'docx', 'txt', 'rtf', 'odt', 'pages', 'md'].includes(ext)
  ) {
    return 'document';
  }
  if (
    mime.includes('zip') ||
    mime.includes('compressed') ||
    mime.includes('archive') ||
    ['zip', 'rar', '7z', 'tar', 'gz', 'bz2'].includes(ext)
  ) {
    return 'archive';
  }
  if (
    mime.includes('json') ||
    mime.includes('javascript') ||
    mime.includes('typescript') ||
    mime.includes('xml') ||
    mime.includes('html') ||
    [
      'json',
      'xml',
      'html',
      'css',
      'js',
      'jsx',
      'ts',
      'tsx',
      'py',
      'java',
      'c',
      'cpp',
      'yml',
      'yaml',
      'sql',
      'sh',
    ].includes(ext)
  ) {
    return 'code';
  }
  return 'file';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getAttachmentKindLabel(kind: AttachmentKind, fileName: string): string {
  const ext = getFileExtension(fileName).toUpperCase();
  switch (kind) {
    case 'image':
      return ext || 'FOTO';
    case 'video':
      return ext || 'VİDEO';
    case 'audio':
      return ext || 'SES';
    case 'pdf':
      return 'PDF';
    case 'document':
      return ext || 'BELGE';
    case 'spreadsheet':
      return ext || 'TABLO';
    case 'presentation':
      return ext || 'SUNUM';
    case 'archive':
      return ext || 'ARŞİV';
    case 'code':
      return ext || 'KOD';
    default:
      return ext || 'DOSYA';
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Dosya okunamadı.'));
      }
    };
    reader.onerror = () => reject(new Error('Dosya okuma hatası oluştu.'));
    reader.readAsDataURL(blob);
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

async function processImageFile(file: File): Promise<{
  blob: Blob;
  mimeType: string;
  thumbnailDataUrl?: string;
}> {
  const mime = (file.type || 'image/jpeg').toLowerCase();
  const fallback = {
    blob: file,
    mimeType: file.type || 'image/png',
  };

  if (mime === 'image/svg+xml' || mime === 'image/gif' || file.size > 30 * 1024 * 1024) {
    return fallback;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Görsel çözümlenemedi.'));
      el.src = objectUrl;
    });

    // Build compact thumbnail for card & grid previews
    let thumbnailDataUrl: string | undefined;
    try {
      const tScale = Math.min(1, THUMB_MAX_DIMENSION / Math.max(img.width, img.height, 1));
      const tw = Math.max(1, Math.round(img.width * tScale));
      const th = Math.max(1, Math.round(img.height * tScale));
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = tw;
      thumbCanvas.height = th;
      const tCtx = thumbCanvas.getContext('2d');
      if (tCtx) {
        tCtx.drawImage(img, 0, 0, tw, th);
        thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);
      }
    } catch {
      thumbnailDataUrl = undefined;
    }

    if (file.size <= AUTO_COMPRESS_IMAGE_THRESHOLD) {
      return {
        blob: file,
        mimeType: file.type || 'image/jpeg',
        thumbnailDataUrl,
      };
    }

    let { width, height } = img;
    if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
      const scale = Math.min(MAX_IMAGE_DIMENSION / width, MAX_IMAGE_DIMENSION / height);
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { ...fallback, thumbnailDataUrl };
    }

    ctx.drawImage(img, 0, 0, width, height);
    const outMime = mime === 'image/png' ? 'image/webp' : 'image/jpeg';
    const compressedBlob = await canvasToBlob(canvas, outMime, 0.84);

    if (compressedBlob && compressedBlob.size < file.size) {
      return {
        blob: compressedBlob,
        mimeType: outMime,
        thumbnailDataUrl,
      };
    }

    return { ...fallback, thumbnailDataUrl };
  } catch {
    return fallback;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function fileToNoteAttachment(file: File): Promise<NoteAttachment> {
  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new Error(
      `"${file.name}" (${formatFileSize(file.size)}) çok büyük. Tek dosya sınırı 200 MB'dır.`
    );
  }

  const id = `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const kind = classifyAttachmentKind(file.type, file.name);
  const safeName =
    file.name || (kind === 'image' ? `fotograf_${Date.now()}.jpg` : `dosya_${Date.now()}`);

  let finalBlob: Blob = file;
  let finalMime = file.type || 'application/octet-stream';
  let thumbnailDataUrl: string | undefined;

  if (kind === 'image') {
    const processed = await processImageFile(file);
    finalBlob = processed.blob;
    finalMime = processed.mimeType;
    thumbnailDataUrl = processed.thumbnailDataUrl;
  }

  if (finalBlob.size <= INLINE_STORAGE_THRESHOLD) {
    const dataUrl = await blobToDataUrl(finalBlob);
    return {
      id,
      name: safeName,
      mimeType: finalMime,
      size: finalBlob.size,
      kind,
      dataUrl,
      thumbnailDataUrl,
      storage: 'inline',
      addedAt: Date.now(),
    };
  }

  await saveAttachmentBlob(id, finalBlob);

  return {
    id,
    name: safeName,
    mimeType: finalMime,
    size: finalBlob.size,
    kind,
    dataUrl: '',
    thumbnailDataUrl,
    storage: 'indexeddb',
    addedAt: Date.now(),
  };
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const header = parts[0] || '';
  const body = parts[1] || '';
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binary = atob(body);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function resolveAttachmentBlob(
  attachment: NoteAttachment,
  accessToken?: string | null
): Promise<Blob | null> {
  if (attachment.dataUrl) {
    return dataUrlToBlob(attachment.dataUrl);
  }

  const localBlob = await getAttachmentBlob(attachment.id);
  if (localBlob) {
    return localBlob;
  }

  if (attachment.driveFileId && accessToken) {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(attachment.driveFileId)}?alt=media`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );
    if (res.ok) {
      const remoteBlob = await res.blob();
      await saveAttachmentBlob(attachment.id, remoteBlob);
      return remoteBlob;
    }
  }

  return null;
}

export async function resolveAttachmentObjectUrl(
  attachment: NoteAttachment,
  accessToken?: string | null
): Promise<{ url: string; revoke: boolean } | null> {
  if (attachment.dataUrl) {
    return { url: attachment.dataUrl, revoke: false };
  }
  const blob = await resolveAttachmentBlob(attachment, accessToken);
  if (!blob) return null;
  return {
    url: URL.createObjectURL(blob),
    revoke: true,
  };
}

export async function triggerAttachmentOpenOrDownload(
  attachment: NoteAttachment,
  accessToken?: string | null
): Promise<void> {
  const blob = await resolveAttachmentBlob(attachment, accessToken);
  if (!blob) {
    throw new Error(
      `"${attachment.name}" bu cihazda bulunamadı. Başka bir cihazdan eklendiyse Google hesabınızı bağlayıp tekrar deneyin.`
    );
  }

  const sysBridge = (
    window as unknown as {
      RenkNotAndroidSystem?: {
        openAttachment?: (fileName: string, mimeType: string, dataUrl: string) => void;
        beginAttachmentWrite?: (fileName: string) => string;
        appendAttachmentChunk?: (handle: string, base64Chunk: string) => boolean;
        finishAttachmentOpen?: (handle: string, fileName: string, mimeType: string) => void;
      };
    }
  ).RenkNotAndroidSystem;

  if (
    sysBridge?.beginAttachmentWrite &&
    sysBridge?.appendAttachmentChunk &&
    sysBridge?.finishAttachmentOpen
  ) {
    const handle = sysBridge.beginAttachmentWrite(attachment.name);
    if (handle) {
      await streamBlobAsBase64Chunks(blob, (chunk) => {
        sysBridge.appendAttachmentChunk?.(handle, chunk);
      });
      sysBridge.finishAttachmentOpen(handle, attachment.name, attachment.mimeType);
      return;
    }
  }

  if (sysBridge?.openAttachment && blob.size <= 3 * 1024 * 1024) {
    try {
      const dataUrl = await blobToDataUrl(blob);
      sysBridge.openAttachment(attachment.name, attachment.mimeType, dataUrl);
      return;
    } catch {
      // fall through to anchor download
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = attachment.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}
