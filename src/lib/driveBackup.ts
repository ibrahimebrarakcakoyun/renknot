import { AppSettings, BackupPayload, DriveBackupFile, Note } from '../types/note';
import { getAttachmentBlob } from './attachmentStore';

const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const BACKUP_APP_TAG = 'renknot-backup-v1';
export const AUTO_SYNC_FILENAME = 'RenkNot_Otomatik_Senkron.json';
const SYNC_TYPE_PRIMARY = 'auto-primary';

export class DriveAuthExpiredError extends Error {
  constructor() {
    super('Google oturum süresi doldu. Lütfen tekrar e-posta seçerek bağlanın.');
    this.name = 'DriveAuthExpiredError';
  }
}

async function ensureOk(res: Response): Promise<Response> {
  if (res.status === 401) {
    throw new DriveAuthExpiredError();
  }
  if (!res.ok) {
    let message = `Google Drive hatası (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) {
        message = errJson.error.message;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }
  return res;
}

interface RawDriveFile extends DriveBackupFile {
  appProperties?: Record<string, string>;
}

export async function listDriveBackups(accessToken: string): Promise<DriveBackupFile[]> {
  const q = encodeURIComponent(
    `trashed = false and appProperties has { key='app' and value='${BACKUP_APP_TAG}' }`
  );
  const fields = encodeURIComponent('files(id,name,createdTime,modifiedTime,size,appProperties)');
  const orderBy = encodeURIComponent('modifiedTime desc');

  const res = await fetch(
    `${DRIVE_FILES_API}?q=${q}&fields=${fields}&orderBy=${orderBy}&pageSize=50`,
    {
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  await ensureOk(res);
  const data = await res.json();
  return Array.isArray(data.files) ? data.files : [];
}

function buildMultipartBody(
  metadata: Record<string, unknown>,
  jsonContent: string
): { body: string; boundary: string } {
  const boundary = `renknot_boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonContent}\r\n` +
    `--${boundary}--`;
  return { body, boundary };
}

async function uploadAttachmentBlobToDrive(
  accessToken: string,
  attachmentId: string,
  fileName: string,
  mimeType: string,
  blob: Blob
): Promise<string> {
  const initRes = await fetch(`${DRIVE_UPLOAD_API}?uploadType=resumable&fields=id`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': mimeType || 'application/octet-stream',
      'X-Upload-Content-Length': String(blob.size),
    },
    body: JSON.stringify({
      name: `RenkNot_Ek_${attachmentId}_${fileName}`,
      mimeType: mimeType || 'application/octet-stream',
      appProperties: {
        app: BACKUP_APP_TAG,
        kind: 'attachment',
        attachmentId,
      },
    }),
  });
  await ensureOk(initRes);

  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('Google Drive ek yükleme bağlantısı alınamadı.');
  }

  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': mimeType || 'application/octet-stream',
    },
    body: blob,
  });
  await ensureOk(uploadRes);
  const uploaded = (await uploadRes.json()) as { id?: string };
  if (!uploaded?.id) {
    throw new Error('Google Drive ek kimliği alınamadı.');
  }
  return uploaded.id;
}

async function ensureLargeAttachmentsBackedUp(
  accessToken: string,
  notes: Note[]
): Promise<{ notes: Note[]; changed: boolean }> {
  let anyChanged = false;
  const updatedNotes: Note[] = [];

  for (const note of notes) {
    const atts = note.attachments;
    if (!atts || atts.length === 0) {
      updatedNotes.push(note);
      continue;
    }

    let noteChanged = false;
    const nextAtts = [];
    for (const att of atts) {
      if (att.storage === 'indexeddb' && !att.driveFileId) {
        const blob = await getAttachmentBlob(att.id);
        if (blob) {
          try {
            const driveFileId = await uploadAttachmentBlobToDrive(
              accessToken,
              att.id,
              att.name,
              att.mimeType,
              blob
            );
            nextAtts.push({ ...att, driveFileId, dataUrl: '' });
            noteChanged = true;
            anyChanged = true;
            continue;
          } catch (err) {
            if (err instanceof DriveAuthExpiredError) {
              throw err;
            }
            // Keep note syncing even if an attachment upload transiently fails
          }
        }
      }
      nextAtts.push(att);
    }

    updatedNotes.push(noteChanged ? { ...note, attachments: nextAtts } : note);
  }

  return { notes: updatedNotes, changed: anyChanged };
}

export async function createDriveBackup(
  accessToken: string,
  payload: BackupPayload,
  fileName: string,
  options?: { isAutoSync?: boolean }
): Promise<DriveBackupFile> {
  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    description: options?.isAutoSync
      ? `RenkNot otomatik senkron (${payload.notes.length} not)`
      : `RenkNot yedeği (${payload.notes.length} not)`,
    appProperties: {
      app: BACKUP_APP_TAG,
      noteCount: String(payload.notes.length),
      syncType: options?.isAutoSync ? SYNC_TYPE_PRIMARY : 'manual',
    },
  };

  const { body, boundary } = buildMultipartBody(metadata, JSON.stringify(payload, null, 2));

  const res = await fetch(
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,createdTime,modifiedTime,size,appProperties`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  await ensureOk(res);
  return res.json();
}

export async function updateDriveBackup(
  accessToken: string,
  fileId: string,
  payload: BackupPayload,
  newFileName?: string,
  options?: { isAutoSync?: boolean }
): Promise<DriveBackupFile> {
  const metadata: Record<string, unknown> = {
    mimeType: 'application/json',
    description: options?.isAutoSync
      ? `RenkNot otomatik senkron (${payload.notes.length} not)`
      : `RenkNot yedeği (${payload.notes.length} not)`,
    appProperties: {
      app: BACKUP_APP_TAG,
      noteCount: String(payload.notes.length),
      ...(options?.isAutoSync ? { syncType: SYNC_TYPE_PRIMARY } : {}),
    },
  };
  if (newFileName) {
    metadata.name = newFileName;
  }

  const { body, boundary } = buildMultipartBody(metadata, JSON.stringify(payload, null, 2));

  const res = await fetch(
    `${DRIVE_UPLOAD_API}/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id,name,createdTime,modifiedTime,size,appProperties`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  await ensureOk(res);
  return res.json();
}

export async function downloadDriveBackup(
  accessToken: string,
  fileId: string
): Promise<BackupPayload> {
  const res = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?alt=media`, {
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  await ensureOk(res);
  const data = await res.json();
  if (!data || !Array.isArray(data.notes)) {
    throw new Error('Geçersiz RenkNot yedek dosyası formatı.');
  }
  return data as BackupPayload;
}

export async function deleteDriveBackup(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  await ensureOk(res);
}

export function mergeNotesByUpdatedAt(
  localNotes: Note[],
  remoteNotes: Note[],
  localDeletedIds: Record<string, number> = {},
  remoteDeletedIds: Record<string, number> = {}
): {
  merged: Note[];
  mergedDeletedIds: Record<string, number>;
  localChanged: boolean;
  remoteChanged: boolean;
} {
  const mergedDeletedIds: Record<string, number> = { ...localDeletedIds };
  let remoteDeletedDiff = false;
  for (const [id, ts] of Object.entries(remoteDeletedIds)) {
    if (typeof ts === 'number' && (!mergedDeletedIds[id] || ts > mergedDeletedIds[id])) {
      mergedDeletedIds[id] = ts;
    }
  }
  for (const [id, ts] of Object.entries(localDeletedIds)) {
    if (!remoteDeletedIds[id] || ts > remoteDeletedIds[id]) {
      remoteDeletedDiff = true;
    }
  }

  const localMap = new Map<string, Note>();
  for (const n of localNotes) {
    localMap.set(n.id, n);
  }

  const remoteMap = new Map<string, Note>();
  for (const n of remoteNotes) {
    remoteMap.set(n.id, n);
  }

  const mergedMap = new Map<string, Note>();
  let localChanged = false;
  let remoteChanged = remoteDeletedDiff;

  for (const localNote of localNotes) {
    const remoteNote = remoteMap.get(localNote.id);
    const deletedAt = mergedDeletedIds[localNote.id] ?? 0;

    if (!remoteNote) {
      if (deletedAt >= localNote.updatedAt) {
        localChanged = true;
      } else {
        mergedMap.set(localNote.id, localNote);
        remoteChanged = true;
      }
    } else {
      const winner = remoteNote.updatedAt > localNote.updatedAt ? remoteNote : localNote;
      if (deletedAt >= winner.updatedAt) {
        localChanged = true;
        remoteChanged = true;
      } else {
        mergedMap.set(localNote.id, winner);
        if (remoteNote.updatedAt > localNote.updatedAt) {
          localChanged = true;
        } else if (localNote.updatedAt > remoteNote.updatedAt) {
          remoteChanged = true;
        }
      }
    }
  }

  for (const remoteNote of remoteNotes) {
    if (!localMap.has(remoteNote.id)) {
      const deletedAt = mergedDeletedIds[remoteNote.id] ?? 0;
      if (deletedAt >= remoteNote.updatedAt) {
        remoteChanged = true;
      } else {
        mergedMap.set(remoteNote.id, remoteNote);
        localChanged = true;
      }
    }
  }

  return {
    merged: Array.from(mergedMap.values()),
    mergedDeletedIds,
    localChanged,
    remoteChanged,
  };
}

export interface SyncWithDriveResult {
  mergedNotes: Note[];
  mergedDeletedIds: Record<string, number>;
  localChanged: boolean;
  remoteChanged: boolean;
  syncedAt: number;
  syncFile: DriveBackupFile;
  skippedDownload?: boolean;
}

export interface SyncWithDriveOptions {
  knownRemoteModifiedTime?: string | null;
  hasPendingLocalChanges?: boolean;
  forceDownload?: boolean;
  localDeletedIds?: Record<string, number>;
}

export async function syncNotesWithDrive(
  accessToken: string,
  localNotes: Note[],
  settings: AppSettings,
  accountEmail?: string | null,
  options: SyncWithDriveOptions = {}
): Promise<SyncWithDriveResult> {
  const {
    knownRemoteModifiedTime = null,
    hasPendingLocalChanges = false,
    forceDownload = false,
    localDeletedIds = {},
  } = options;

  const files = (await listDriveBackups(accessToken)) as RawDriveFile[];
  const primaryFile =
    files.find((f) => f.appProperties?.syncType === SYNC_TYPE_PRIMARY) ||
    files.find((f) => f.name === AUTO_SYNC_FILENAME) ||
    null;

  if (
    primaryFile &&
    !forceDownload &&
    !hasPendingLocalChanges &&
    knownRemoteModifiedTime &&
    primaryFile.modifiedTime === knownRemoteModifiedTime
  ) {
    return {
      mergedNotes: localNotes,
      mergedDeletedIds: localDeletedIds,
      localChanged: false,
      remoteChanged: false,
      syncedAt: Date.now(),
      syncFile: primaryFile,
      skippedDownload: true,
    };
  }

  const sourceToPull = primaryFile || files[0] || null;
  let remoteNotes: Note[] = [];
  let remoteDeletedIds: Record<string, number> = {};
  if (sourceToPull) {
    try {
      const payload = await downloadDriveBackup(accessToken, sourceToPull.id);
      remoteNotes = Array.isArray(payload.notes) ? payload.notes : [];
      if (payload.deletedNoteIds && typeof payload.deletedNoteIds === 'object') {
        remoteDeletedIds = payload.deletedNoteIds;
      }
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        throw err;
      }
      remoteNotes = [];
    }
  }

  const { merged, mergedDeletedIds, localChanged, remoteChanged } = mergeNotesByUpdatedAt(
    localNotes,
    remoteNotes,
    localDeletedIds,
    remoteDeletedIds
  );

  const attSync = await ensureLargeAttachmentsBackedUp(accessToken, merged);
  const finalMerged = attSync.notes;
  const finalLocalChanged = localChanged || attSync.changed;
  const finalRemoteChanged = remoteChanged || attSync.changed;

  const now = Date.now();
  const payloadToUpload: BackupPayload = {
    version: 1,
    app: 'RenkNot',
    exportedAt: now,
    accountEmail: accountEmail ?? null,
    notes: finalMerged,
    deletedNoteIds: mergedDeletedIds,
    settings,
  };

  let syncFile: DriveBackupFile;
  if (!primaryFile) {
    syncFile = await createDriveBackup(accessToken, payloadToUpload, AUTO_SYNC_FILENAME, {
      isAutoSync: true,
    });
  } else if (finalRemoteChanged || sourceToPull?.id !== primaryFile.id) {
    syncFile = await updateDriveBackup(
      accessToken,
      primaryFile.id,
      payloadToUpload,
      AUTO_SYNC_FILENAME,
      { isAutoSync: true }
    );
  } else {
    syncFile = primaryFile;
  }

  return {
    mergedNotes: finalMerged,
    mergedDeletedIds,
    localChanged: finalLocalChanged,
    remoteChanged: finalRemoteChanged || !primaryFile,
    syncedAt: now,
    syncFile,
  };
}

export async function pushAutoSyncToDrive(
  accessToken: string,
  localNotes: Note[],
  settings: AppSettings,
  accountEmail?: string | null,
  knownPrimaryFileId?: string | null,
  deletedNoteIds: Record<string, number> = {}
): Promise<{ syncedAt: number; syncFile: DriveBackupFile }> {
  let targetFileId = knownPrimaryFileId || null;

  if (!targetFileId) {
    const files = (await listDriveBackups(accessToken)) as RawDriveFile[];
    const primaryFile =
      files.find((f) => f.appProperties?.syncType === SYNC_TYPE_PRIMARY) ||
      files.find((f) => f.name === AUTO_SYNC_FILENAME) ||
      null;
    targetFileId = primaryFile?.id ?? null;
  }

  const attSync = await ensureLargeAttachmentsBackedUp(accessToken, localNotes);

  const now = Date.now();
  const payloadToUpload: BackupPayload = {
    version: 1,
    app: 'RenkNot',
    exportedAt: now,
    accountEmail: accountEmail ?? null,
    notes: attSync.notes,
    deletedNoteIds,
    settings,
  };

  const syncFile = targetFileId
    ? await updateDriveBackup(
        accessToken,
        targetFileId,
        payloadToUpload,
        AUTO_SYNC_FILENAME,
        { isAutoSync: true }
      )
    : await createDriveBackup(accessToken, payloadToUpload, AUTO_SYNC_FILENAME, {
        isAutoSync: true,
      });

  return { syncedAt: now, syncFile };
}
