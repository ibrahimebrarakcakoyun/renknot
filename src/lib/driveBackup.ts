import { AppSettings, BackupPayload, Diagram, DriveBackupFile, Note, Project } from '../types/note';
import { getAttachmentBlob } from './attachmentStore';

const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const BACKUP_APP_TAG = 'renknot-backup-v1';
const BACKUP_FOLDER_KIND = 'backup-folder';
const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';
export const BACKUP_FOLDER_NAME = 'RenkNot Yedekleri';
export const AUTO_SYNC_FILENAME = 'RenkNot_Otomatik_Senkron.json';
const SYNC_TYPE_PRIMARY = 'auto-primary';

let cachedFolderRef: { token: string; folderId: string } | null = null;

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
  mimeType?: string;
  parents?: string[];
  appProperties?: Record<string, string>;
}

export async function ensureBackupFolder(accessToken: string): Promise<string> {
  if (cachedFolderRef && cachedFolderRef.token === accessToken && cachedFolderRef.folderId) {
    return cachedFolderRef.folderId;
  }

  const escapedName = BACKUP_FOLDER_NAME.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `trashed = false and mimeType = '${FOLDER_MIME_TYPE}' and (appProperties has { key='app' and value='${BACKUP_APP_TAG}' } or name = '${escapedName}')`
  );
  const fields = encodeURIComponent('files(id,name,createdTime,appProperties)');
  const orderBy = encodeURIComponent('createdTime asc');

  const searchRes = await fetch(
    `${DRIVE_FILES_API}?q=${q}&fields=${fields}&orderBy=${orderBy}&pageSize=10`,
    {
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  await ensureOk(searchRes);
  const searchData = await searchRes.json();
  const candidates: RawDriveFile[] = Array.isArray(searchData.files) ? searchData.files : [];

  const existing =
    candidates.find((f) => f.appProperties?.kind === BACKUP_FOLDER_KIND) ||
    candidates.find((f) => f.appProperties?.app === BACKUP_APP_TAG) ||
    candidates.find((f) => f.name === BACKUP_FOLDER_NAME) ||
    null;

  if (existing?.id) {
    cachedFolderRef = { token: accessToken, folderId: existing.id };
    return existing.id;
  }

  const createRes = await fetch(`${DRIVE_FILES_API}?fields=id`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify({
      name: BACKUP_FOLDER_NAME,
      mimeType: FOLDER_MIME_TYPE,
      description: 'RenkNot yedekleri ve dosya ekleri',
      appProperties: {
        app: BACKUP_APP_TAG,
        kind: BACKUP_FOLDER_KIND,
      },
    }),
  });
  await ensureOk(createRes);
  const created = (await createRes.json()) as { id?: string };
  if (!created?.id) {
    throw new Error('Google Drive yedekleme klasörü oluşturulamadı.');
  }

  cachedFolderRef = { token: accessToken, folderId: created.id };
  return created.id;
}

async function moveFileIntoFolder(
  accessToken: string,
  file: RawDriveFile,
  folderId: string
): Promise<RawDriveFile | null> {
  if (!file.id || file.id === folderId) return null;
  if (file.parents?.includes(folderId)) return null;

  const removeParents = (file.parents ?? []).filter((p) => p !== folderId).join(',');
  const params = new URLSearchParams({
    addParents: folderId,
    fields: 'id,name,createdTime,modifiedTime,size,mimeType,parents,appProperties',
  });
  if (removeParents) {
    params.set('removeParents', removeParents);
  }

  const res = await fetch(
    `${DRIVE_FILES_API}/${encodeURIComponent(file.id)}?${params.toString()}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  await ensureOk(res);
  return (await res.json()) as RawDriveFile;
}

async function organizeFilesInBackupFolder(
  accessToken: string,
  files: RawDriveFile[],
  folderId: string
): Promise<RawDriveFile[]> {
  const result: RawDriveFile[] = [];
  for (const file of files) {
    if (file.parents?.includes(folderId)) {
      result.push(file);
      continue;
    }
    try {
      const moved = await moveFileIntoFolder(accessToken, file, folderId);
      result.push(moved ?? file);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        throw err;
      }
      // Keep syncing even if a single legacy file cannot be moved
      result.push(file);
    }
  }
  return result;
}

async function listAllAppDriveFiles(accessToken: string): Promise<RawDriveFile[]> {
  const q = encodeURIComponent(
    `trashed = false and mimeType != '${FOLDER_MIME_TYPE}' and appProperties has { key='app' and value='${BACKUP_APP_TAG}' }`
  );
  const fields = encodeURIComponent(
    'files(id,name,createdTime,modifiedTime,size,mimeType,parents,appProperties)'
  );
  const orderBy = encodeURIComponent('modifiedTime desc');

  const res = await fetch(
    `${DRIVE_FILES_API}?q=${q}&fields=${fields}&orderBy=${orderBy}&pageSize=100`,
    {
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  await ensureOk(res);
  const data = await res.json();
  const raw: RawDriveFile[] = Array.isArray(data.files) ? data.files : [];
  return raw.filter(
    (f) => f.mimeType !== FOLDER_MIME_TYPE && f.appProperties?.kind !== BACKUP_FOLDER_KIND
  );
}

export async function listDriveBackups(accessToken: string): Promise<DriveBackupFile[]> {
  const all = await listAllAppDriveFiles(accessToken);
  return all.filter((f) => f.appProperties?.kind !== 'attachment');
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
  blob: Blob,
  folderId?: string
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
      ...(folderId ? { parents: [folderId] } : {}),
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
  notes: Note[],
  folderId?: string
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
              blob,
              folderId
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
  options?: { isAutoSync?: boolean; folderId?: string }
): Promise<DriveBackupFile> {
  const folderId = options?.folderId ?? (await ensureBackupFolder(accessToken));
  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    parents: [folderId],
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
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,createdTime,modifiedTime,size,parents,appProperties`,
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
    `${DRIVE_UPLOAD_API}/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id,name,createdTime,modifiedTime,size,parents,appProperties`,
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

function mergeByUpdatedAt<T extends { id: string; updatedAt: number }>(
  localItems: T[],
  remoteItems: T[]
): { merged: T[]; localChanged: boolean; remoteChanged: boolean } {
  const localMap = new Map<string, T>();
  for (const item of localItems) localMap.set(item.id, item);
  const remoteMap = new Map<string, T>();
  for (const item of remoteItems) remoteMap.set(item.id, item);

  const merged: T[] = [];
  let localChanged = false;
  let remoteChanged = false;

  for (const localItem of localItems) {
    const remoteItem = remoteMap.get(localItem.id);
    if (!remoteItem) {
      merged.push(localItem);
      remoteChanged = true;
    } else if (remoteItem.updatedAt > localItem.updatedAt) {
      merged.push(remoteItem);
      localChanged = true;
    } else {
      merged.push(localItem);
      if (localItem.updatedAt > remoteItem.updatedAt) remoteChanged = true;
    }
  }
  for (const remoteItem of remoteItems) {
    if (!localMap.has(remoteItem.id)) {
      merged.push(remoteItem);
      localChanged = true;
    }
  }
  return { merged, localChanged, remoteChanged };
}

export interface SyncWithDriveResult {
  mergedNotes: Note[];
  mergedProjects?: Project[];
  mergedDiagrams?: Diagram[];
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
  localProjects?: Project[];
  localDiagrams?: Diagram[];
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
    localProjects = [],
    localDiagrams = [],
  } = options;

  const folderId = await ensureBackupFolder(accessToken);
  const rawAllFiles = await listAllAppDriveFiles(accessToken);
  const allFiles = await organizeFilesInBackupFolder(accessToken, rawAllFiles, folderId);
  const files = allFiles.filter((f) => f.appProperties?.kind !== 'attachment');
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
      mergedProjects: localProjects,
      mergedDiagrams: localDiagrams,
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
  let remoteProjects: Project[] = [];
  let remoteDiagrams: Diagram[] = [];
  let remoteDeletedIds: Record<string, number> = {};
  if (sourceToPull) {
    try {
      const payload = await downloadDriveBackup(accessToken, sourceToPull.id);
      remoteNotes = Array.isArray(payload.notes) ? payload.notes : [];
      remoteProjects = Array.isArray(payload.projects) ? payload.projects : [];
      remoteDiagrams = Array.isArray(payload.diagrams) ? payload.diagrams : [];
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

  const projMerge = mergeByUpdatedAt(localProjects, remoteProjects);
  const diagMerge = mergeByUpdatedAt(localDiagrams, remoteDiagrams);

  const attSync = await ensureLargeAttachmentsBackedUp(accessToken, merged, folderId);
  const finalMerged = attSync.notes;
  const finalLocalChanged =
    localChanged || attSync.changed || projMerge.localChanged || diagMerge.localChanged;
  const finalRemoteChanged =
    remoteChanged || attSync.changed || projMerge.remoteChanged || diagMerge.remoteChanged;

  const now = Date.now();
  const payloadToUpload: BackupPayload = {
    version: 1,
    app: 'RenkNot',
    exportedAt: now,
    accountEmail: accountEmail ?? null,
    notes: finalMerged,
    projects: projMerge.merged,
    diagrams: diagMerge.merged,
    deletedNoteIds: mergedDeletedIds,
    settings,
  };

  let syncFile: DriveBackupFile;
  if (!primaryFile) {
    syncFile = await createDriveBackup(accessToken, payloadToUpload, AUTO_SYNC_FILENAME, {
      isAutoSync: true,
      folderId,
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
    mergedProjects: projMerge.merged,
    mergedDiagrams: diagMerge.merged,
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
  deletedNoteIds: Record<string, number> = {},
  localProjects: Project[] = [],
  localDiagrams: Diagram[] = []
): Promise<{ syncedAt: number; syncFile: DriveBackupFile }> {
  const folderId = await ensureBackupFolder(accessToken);
  let targetFileId = knownPrimaryFileId || null;

  const rawAllFiles = await listAllAppDriveFiles(accessToken);
  const allFiles = await organizeFilesInBackupFolder(accessToken, rawAllFiles, folderId);

  if (!targetFileId) {
    const files = allFiles.filter((f) => f.appProperties?.kind !== 'attachment');
    const primaryFile =
      files.find((f) => f.appProperties?.syncType === SYNC_TYPE_PRIMARY) ||
      files.find((f) => f.name === AUTO_SYNC_FILENAME) ||
      null;
    targetFileId = primaryFile?.id ?? null;
  }

  const attSync = await ensureLargeAttachmentsBackedUp(accessToken, localNotes, folderId);

  const now = Date.now();
  const payloadToUpload: BackupPayload = {
    version: 1,
    app: 'RenkNot',
    exportedAt: now,
    accountEmail: accountEmail ?? null,
    notes: attSync.notes,
    projects: localProjects,
    diagrams: localDiagrams,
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
        folderId,
      });

  return { syncedAt: now, syncFile };
}
