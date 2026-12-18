const DB_NAME = 'renknot_attachments_v1';
const DB_VERSION = 1;
const STORE_NAME = 'blobs';

function openAttachmentDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Bu cihazda IndexedDB depolama desteği bulunamadı.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error || new Error('Ek dosya veritabanı açılamadı.'));
  });
}

export async function saveAttachmentBlob(id: string, blob: Blob): Promise<void> {
  const db = await openAttachmentDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(blob, id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      const err = tx.error;
      db.close();
      reject(err || new Error('Dosya cihaz depolamasına kaydedilemedi.'));
    };
  });
}

export async function getAttachmentBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openAttachmentDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        const res = req.result;
        resolve(res instanceof Blob ? res : null);
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function deleteAttachmentBlob(id: string): Promise<void> {
  try {
    const db = await openAttachmentDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // ignore cleanup failures
  }
}

export async function deleteAttachmentBlobs(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    const db = await openAttachmentDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const id of ids) {
        store.delete(id);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // ignore cleanup failures
  }
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const step = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, Math.min(i + step, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Streams a Blob in 3-byte-aligned base64 chunks (384 KB raw -> 512 KB base64)
 * so Android WebView can write 200 MB files without JNI OOM crashes.
 */
export async function streamBlobAsBase64Chunks(
  blob: Blob,
  onChunk: (base64Chunk: string) => void,
  chunkBytes = 384 * 1024
): Promise<void> {
  const alignedSize = Math.max(3, chunkBytes - (chunkBytes % 3));
  for (let offset = 0; offset < blob.size; offset += alignedSize) {
    const slice = blob.slice(offset, Math.min(offset + alignedSize, blob.size));
    const buffer = await slice.arrayBuffer();
    const base64 = uint8ArrayToBase64(new Uint8Array(buffer));
    onChunk(base64);
  }
}
