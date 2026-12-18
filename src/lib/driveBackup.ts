import { AppSettings, BackupPayload, DriveBackupFile, Note } from '../types/note';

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
  remoteNotes: Note[]
): {
  merged: Note[];
  localChanged: boolean;
  remoteChanged: boolean;
} {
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
  let remoteChanged = false;

  for (const localNote of localNotes) {
    const remoteNote = remoteMap.get(localNote.id);
    if (!remoteNote) {
      mergedMap.set(localNote.id, localNote);
      remoteChanged = true;
    } else if (remoteNote.updatedAt > localNote.updatedAt) {
      mergedMap.set(localNote.id, remoteNote);
      localChanged = true;
    } else {
      mergedMap.set(localNote.id, localNote);
      if (localNote.updatedAt > remoteNote.updatedAt) {
        remoteChanged = true;
      }
    }
  }

  for (const remoteNote of remoteNotes) {
    if (!localMap.has(remoteNote.id)) {
      mergedMap.set(remoteNote.id, remoteNote);
      localChanged = true;
    }
  }

  return {
    merged: Array.from(mergedMap.values()),
    localChanged,
    remoteChanged,
  };
}

export interface SyncWithDriveResult {
  mergedNotes: Note[];
  localChanged: boolean;
  remoteChanged: boolean;
  syncedAt: number;
  syncFile: DriveBackupFile;
}

export async function syncNotesWithDrive(
  accessToken: string,
  localNotes: Note[],
  settings: AppSettings,
  accountEmail?: string | null
): Promise<SyncWithDriveResult> {
  const files = (await listDriveBackups(accessToken)) as RawDriveFile[];
  const primaryFile =
    files.find((f) => f.appProperties?.syncType === SYNC_TYPE_PRIMARY) ||
    files.find((f) => f.name === AUTO_SYNC_FILENAME) ||
    null;

  const sourceToPull = primaryFile || files[0] || null;
  let remoteNotes: Note[] = [];
  if (sourceToPull) {
    try {
      const payload = await downloadDriveBackup(accessToken, sourceToPull.id);
      remoteNotes = Array.isArray(payload.notes) ? payload.notes : [];
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        throw err;
      }
      remoteNotes = [];
    }
  }

  const { merged, localChanged, remoteChanged } = mergeNotesByUpdatedAt(
    localNotes,
    remoteNotes
  );

  const now = Date.now();
  const payloadToUpload: BackupPayload = {
    version: 1,
    app: 'RenkNot',
    exportedAt: now,
    accountEmail: accountEmail ?? null,
    notes: merged,
    settings,
  };

  let syncFile: DriveBackupFile;
  if (!primaryFile) {
    syncFile = await createDriveBackup(accessToken, payloadToUpload, AUTO_SYNC_FILENAME, {
      isAutoSync: true,
    });
  } else if (remoteChanged || sourceToPull?.id !== primaryFile.id) {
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
    mergedNotes: merged,
    localChanged,
    remoteChanged: remoteChanged || !primaryFile,
    syncedAt: now,
    syncFile,
  };
}

export async function pushAutoSyncToDrive(
  accessToken: string,
  localNotes: Note[],
  settings: AppSettings,
  accountEmail?: string | null,
  knownPrimaryFileId?: string | null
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

  const now = Date.now();
  const payloadToUpload: BackupPayload = {
    version: 1,
    app: 'RenkNot',
    exportedAt: now,
    accountEmail: accountEmail ?? null,
    notes: localNotes,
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
