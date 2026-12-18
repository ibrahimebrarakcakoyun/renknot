import { AttachmentKind, NoteAttachment } from '../types/note';

export const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024; // 8 MB per file
const MAX_IMAGE_DIMENSION = 1600;
const AUTO_COMPRESS_IMAGE_THRESHOLD = 450 * 1024; // compress photos larger than 450 KB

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
    ['json', 'xml', 'html', 'css', 'js', 'jsx', 'ts', 'tsx', 'py', 'java', 'c', 'cpp', 'yml', 'yaml', 'sql', 'sh'].includes(ext)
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

function readFileAsDataUrl(file: Blob): Promise<string> {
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
    reader.readAsDataURL(file);
  });
}

async function compressImageIfNeeded(file: File): Promise<{
  dataUrl: string;
  mimeType: string;
  size: number;
}> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const mime = (file.type || 'image/jpeg').toLowerCase();

  // Keep SVG, GIF, or already compact photos untouched
  if (
    mime === 'image/svg+xml' ||
    mime === 'image/gif' ||
    file.size <= AUTO_COMPRESS_IMAGE_THRESHOLD
  ) {
    return {
      dataUrl: rawDataUrl,
      mimeType: file.type || 'image/png',
      size: file.size,
    };
  }

  return await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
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
        resolve({ dataUrl: rawDataUrl, mimeType: file.type || 'image/jpeg', size: file.size });
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      const outMime = mime === 'image/png' ? 'image/webp' : 'image/jpeg';
      const compressedUrl = canvas.toDataURL(outMime, 0.84);

      // Estimate decoded byte size
      const base64Part = compressedUrl.split(',')[1] || '';
      const estimatedBytes = Math.round((base64Part.length * 3) / 4);

      if (estimatedBytes < file.size) {
        resolve({ dataUrl: compressedUrl, mimeType: outMime, size: estimatedBytes });
      } else {
        resolve({ dataUrl: rawDataUrl, mimeType: file.type || 'image/jpeg', size: file.size });
      }
    };
    img.onerror = () => {
      resolve({ dataUrl: rawDataUrl, mimeType: file.type || 'image/jpeg', size: file.size });
    };
    img.src = rawDataUrl;
  });
}

export async function fileToNoteAttachment(file: File): Promise<NoteAttachment> {
  const kind = classifyAttachmentKind(file.type, file.name);

  if (kind === 'image') {
    if (file.size > 20 * 1024 * 1024) {
      throw new Error(`"${file.name}" fotoğrafı çok büyük (en fazla 20 MB).`);
    }
    const { dataUrl, mimeType, size } = await compressImageIfNeeded(file);
    return {
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: file.name || `fotograf_${Date.now()}.jpg`,
      mimeType,
      size,
      kind,
      dataUrl,
      addedAt: Date.now(),
    };
  }

  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new Error(
      `"${file.name}" (${formatFileSize(file.size)}) çok büyük. Tek dosya sınırı 8 MB'dır.`
    );
  }

  const dataUrl = await readFileAsDataUrl(file);
  return {
    id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: file.name || `dosya_${Date.now()}`,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    kind,
    dataUrl,
    addedAt: Date.now(),
  };
}

export function triggerAttachmentOpenOrDownload(attachment: NoteAttachment) {
  const sysBridge = (
    window as unknown as {
      RenkNotAndroidSystem?: {
        openAttachment?: (fileName: string, mimeType: string, dataUrl: string) => void;
      };
    }
  ).RenkNotAndroidSystem;

  if (sysBridge?.openAttachment) {
    try {
      sysBridge.openAttachment(attachment.name, attachment.mimeType, attachment.dataUrl);
      return;
    } catch {
      // fall through to browser download
    }
  }

  const a = document.createElement('a');
  a.href = attachment.dataUrl;
  a.download = attachment.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
