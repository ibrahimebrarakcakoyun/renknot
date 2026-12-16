import { BackupPayload, DriveBackupFile } from '../types/note';

const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const BACKUP_APP_TAG = 'renknot-backup-v1';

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

export async function listDriveBackups(accessToken: string): Promise<DriveBackupFile[]> {
  const q = encodeURIComponent(
    `trashed = false and appProperties has { key='app' and value='${BACKUP_APP_TAG}' }`
  );
  const fields = encodeURIComponent('files(id,name,createdTime,modifiedTime,size)');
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
  fileName: string
): Promise<DriveBackupFile> {
  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    description: `RenkNot yedeği (${payload.notes.length} not)`,
    appProperties: {
      app: BACKUP_APP_TAG,
      noteCount: String(payload.notes.length),
    },
  };

  const { body, boundary } = buildMultipartBody(metadata, JSON.stringify(payload, null, 2));

  const res = await fetch(
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,createdTime,modifiedTime,size`,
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
  newFileName?: string
): Promise<DriveBackupFile> {
  const metadata: Record<string, unknown> = {
    mimeType: 'application/json',
    description: `RenkNot yedeği (${payload.notes.length} not)`,
    appProperties: {
      app: BACKUP_APP_TAG,
      noteCount: String(payload.notes.length),
    },
  };
  if (newFileName) {
    metadata.name = newFileName;
  }

  const { body, boundary } = buildMultipartBody(metadata, JSON.stringify(payload, null, 2));

  const res = await fetch(
    `${DRIVE_UPLOAD_API}/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id,name,createdTime,modifiedTime,size`,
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
