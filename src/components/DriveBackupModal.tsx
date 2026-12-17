import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cloud,
  CloudUpload,
  Download,
  FileJson,
  LogOut,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { GoogleAccountUser } from '../lib/googleAuth';
import { AppSettings, BackupPayload, DriveBackupFile, Note } from '../types/note';
import {
  createDriveBackup,
  deleteDriveBackup,
  downloadDriveBackup,
  DriveAuthExpiredError,
  listDriveBackups,
  updateDriveBackup,
} from '../lib/driveBackup';
import { ConfirmDialog } from './ConfirmDialog';

interface DriveBackupModalProps {
  open: boolean;
  user: GoogleAccountUser | null;
  accessToken: string | null;
  notes: Note[];
  settings: AppSettings;
  isSigningIn: boolean;
  authNotice: string | null;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSwitchAccount: () => Promise<void>;
  onLogout: () => Promise<void>;
  onReAuthNeeded: () => void;
  onRestoreNotes: (restoredNotes: Note[], mode: 'replace' | 'merge') => void;
}

type PendingAction =
  | { type: 'create' }
  | { type: 'update'; file: DriveBackupFile }
  | { type: 'restore'; file: DriveBackupFile; mode: 'replace' | 'merge' }
  | { type: 'delete'; file: DriveBackupFile }
  | null;

export const DriveBackupModal: React.FC<DriveBackupModalProps> = ({
  open,
  user,
  accessToken,
  notes,
  settings,
  isSigningIn,
  authNotice,
  onClose,
  onSignIn,
  onSwitchAccount,
  onLogout,
  onReAuthNeeded,
  onRestoreNotes,
}) => {
  const [backups, setBackups] = useState<DriveBackupFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchBackups = useCallback(async () => {
    if (!accessToken) {
      setBackups([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const files = await listDriveBackups(accessToken);
      setBackups(files);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        onReAuthNeeded();
        return;
      }
      setError(err instanceof Error ? err.message : 'Google Drive yedekleri alınamadı.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, onReAuthNeeded]);

  useEffect(() => {
    if (open) {
      setStatusMessage(null);
      setError(null);
      if (accessToken) {
        fetchBackups();
      } else {
        setBackups([]);
      }
    }
  }, [open, accessToken, fetchBackups]);

  if (!open) return null;

  const isConnected = Boolean(user && accessToken);

  const buildPayload = (): BackupPayload => ({
    version: 1,
    app: 'RenkNot',
    exportedAt: Date.now(),
    accountEmail: user?.email ?? null,
    notes,
    settings,
  });

  const makeBackupFileName = () => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `RenkNot_Yedek_${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(
      d.getHours()
    )}-${pad(d.getMinutes())}.json`;
  };

  const executePendingAction = async () => {
    if (!pendingAction || !accessToken) return;
    setBusy(true);
    setError(null);
    setStatusMessage(null);

    try {
      if (pendingAction.type === 'create') {
        const created = await createDriveBackup(
          accessToken,
          buildPayload(),
          makeBackupFileName()
        );
        setBackups((prev) => [created, ...prev]);
        setStatusMessage(`Yeni yedek Google Drive’a kaydedildi: ${created.name}`);
      } else if (pendingAction.type === 'update') {
        const updated = await updateDriveBackup(
          accessToken,
          pendingAction.file.id,
          buildPayload(),
          makeBackupFileName()
        );
        setBackups((prev) =>
          prev.map((f) => (f.id === updated.id ? updated : f))
        );
        setStatusMessage(`Yedek güncellendi: ${updated.name}`);
      } else if (pendingAction.type === 'restore') {
        const payload = await downloadDriveBackup(accessToken, pendingAction.file.id);
        onRestoreNotes(payload.notes, pendingAction.mode);
        setStatusMessage(
          `${payload.notes.length} not "${pendingAction.file.name}" yedeğinden ${
            pendingAction.mode === 'replace' ? 'geri yüklendi' : 'mevcut notlarla birleştirildi'
          }.`
        );
      } else if (pendingAction.type === 'delete') {
        await deleteDriveBackup(accessToken, pendingAction.file.id);
        setBackups((prev) => prev.filter((f) => f.id !== pendingAction.file.id));
        setStatusMessage(`"${pendingAction.file.name}" Google Drive’dan silindi.`);
      }
      setPendingAction(null);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        setPendingAction(null);
        onReAuthNeeded();
        return;
      }
      setError(err instanceof Error ? err.message : 'İşlem başarısız oldu.');
    } finally {
      setBusy(false);
    }
  };

  const handleLocalExport = () => {
    const blob = new Blob([JSON.stringify(buildPayload(), null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = makeBackupFileName();
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Yerel JSON yedek dosyası indirildi.');
  };

  const handleLocalImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!parsed || !Array.isArray(parsed.notes)) {
        throw new Error('Geçersiz yedek dosyası.');
      }
      onRestoreNotes(parsed.notes, 'merge');
      setStatusMessage(`${parsed.notes.length} not yerel dosyadan içe aktarıldı.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dosya okunamadı.');
    } finally {
      e.target.value = '';
    }
  };

  const getConfirmProps = () => {
    if (!pendingAction) {
      return {
        open: false,
        title: '',
        description: '',
        confirmLabel: '',
        variant: 'primary' as const,
      };
    }
    if (pendingAction.type === 'create') {
      return {
        open: true,
        title: 'Google Drive’a Yeni Yedek Kaydedilsin mi?',
        description: `Seçili hesabınıza (${user?.email ?? 'Google'}) ait Google Drive alanına toplam ${notes.length} not ve hatırlatıcı ayarınız yeni bir yedek dosyası olarak kaydedilecektir.`,
        confirmLabel: 'Drive’a Yedekle',
        variant: 'primary' as const,
      };
    }
    if (pendingAction.type === 'update') {
      return {
        open: true,
        title: 'Mevcut Drive Yedeği Güncellensin mi?',
        description: `"${pendingAction.file.name}" dosyasının içeriği güncel ${notes.length} notunuz ile değiştirilecektir. Bu işlem önceki yedek verisinin üzerine yazar.`,
        confirmLabel: 'Üzerine Yaz',
        variant: 'primary' as const,
      };
    }
    if (pendingAction.type === 'restore') {
      return {
        open: true,
        title:
          pendingAction.mode === 'replace'
            ? 'Tüm Notlar Yedekten Geri Yüklensin mi?'
            : 'Yedekteki Notlar Mevcutlarla Birleştirilsin mi?',
        description:
          pendingAction.mode === 'replace'
            ? `"${pendingAction.file.name}" yedeği indirilecek ve cihazdaki mevcut notlarınızın tamamı bu yedekle değiştirilecektir.`
            : `"${pendingAction.file.name}" yedeğindeki notlar indirilecek ve mevcut notlarınıza eklenecektir (aynı ID’ye sahip notlarda daha yeni olan korunur).`,
        confirmLabel: pendingAction.mode === 'replace' ? 'Değiştir ve Yükle' : 'Birleştir',
        variant: pendingAction.mode === 'replace' ? ('danger' as const) : ('primary' as const),
      };
    }
    return {
      open: true,
      title: 'Google Drive Yedeği Silinsin mi?',
      description: `"${pendingAction.file.name}" dosyası Google Drive hesabınızdan kalıcı olarak silinecektir.`,
      confirmLabel: 'Drive’dan Sil',
      variant: 'danger' as const,
    };
  };

  const confirmProps = getConfirmProps();

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Google Drive Yedekleme"
      >
        <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-white dark:bg-[#171a21] border border-stone-200 dark:border-stone-800 shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                <Cloud className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-base text-stone-900 dark:text-stone-100">
                  Google Drive Yedekleme ve Hesap
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Notlarınızı, renkleri ve kalıcı hatırlatıcılarınızı buluta yedekleyin.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
              aria-label="Kapat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {!isConnected ? (
              <div className="p-5 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 space-y-4">
                <div className="space-y-1.5">
                  <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-100">
                    Google Drive Bulut Yedekleme (İsteğe Bağlı)
                  </h3>
                  <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                    Google hesabı bağlamadan da tüm notlarınızı, sesli notlarınızı ve kalıcı
                    hatırlatıcılarınızı cihazınızda kullanabilirsiniz. İsterseniz Google Drive’a
                    bulut yedeği almak için hesabınızı bağlayabilirsiniz.
                  </p>
                </div>

                {authNotice && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200 leading-relaxed break-words"
                  >
                    {authNotice}
                  </div>
                )}

                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="gsi-material-button w-full!"
                >
                  <div className="gsi-material-button-state"></div>
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        ></path>
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        ></path>
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        ></path>
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        ></path>
                        <path fill="none" d="M0 0h48v48H0z"></path>
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      {isSigningIn ? 'Google Hesabı Açılıyor...' : 'Sign in with Google'}
                    </span>
                    <span style={{ display: 'none' }}>Sign in with Google</span>
                  </div>
                </button>
              </div>
            ) : (
              <>
                {/* Active Google Account */}
                <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
                      <UserCheck className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        Yedekleme E-posta Hesabı
                      </p>
                      <p className="font-display font-semibold text-sm text-stone-900 dark:text-stone-100 truncate">
                        {user?.email || user?.displayName || 'Google Hesabı'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={onSwitchAccount}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
                    >
                      E-posta Değiştir
                    </button>
                    <button
                      type="button"
                      onClick={onLogout}
                      title="Google Bağlantısını Kes"
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold flex items-center gap-1 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Bağlantıyı Kes</span>
                    </button>
                  </div>
                </div>

                {/* Primary Backup CTA & Refresh */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setPendingAction({ type: 'create' })}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-sm font-semibold flex items-center gap-2 hover:opacity-90 transition-opacity"
                  >
                    <CloudUpload className="w-4 h-4" />
                    <span>Google Drive’a Şimdi Yedekle ({notes.length} not)</span>
                  </button>

                  <button
                    type="button"
                    onClick={fetchBackups}
                    disabled={loading}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-1.5 transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>Listeyi Yenile</span>
                  </button>
                </div>
              </>
            )}

            {statusMessage && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-xs text-emerald-800 dark:text-emerald-200">
                {statusMessage}
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-xs text-rose-800 dark:text-rose-200">
                {error}
              </div>
            )}

            {/* Real Drive Backups List */}
            {isConnected && (
              <div className="space-y-2.5">
                <h3 className="font-display font-semibold text-sm text-stone-800 dark:text-stone-200">
                  Google Drive’daki Yedekleriniz
                </h3>

                {loading ? (
                  <div className="space-y-2">
                    {[1, 2].map((i) => (
                      <div
                        key={i}
                        className="h-16 rounded-xl bg-stone-100 dark:bg-stone-800/60 animate-pulse"
                      />
                    ))}
                  </div>
                ) : backups.length === 0 ? (
                  <div className="p-6 rounded-xl border border-dashed border-stone-300 dark:border-stone-700 text-center text-sm text-stone-500 dark:text-stone-400">
                    Bu Google hesabında henüz oluşturulmuş bir RenkNot yedeği bulunamadı.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-200 dark:divide-stone-800 rounded-xl border border-stone-200 dark:border-stone-800 overflow-hidden">
                    {backups.map((file) => {
                      const modDate = new Date(file.modifiedTime).toLocaleString('tr-TR', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      const sizeKb = file.size
                        ? `${Math.max(1, Math.round(Number(file.size) / 1024))} KB`
                        : '';
                      return (
                        <div
                          key={file.id}
                          className="p-3.5 bg-white dark:bg-[#171a21] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-display font-semibold text-sm text-stone-900 dark:text-stone-100 truncate">
                              {file.name}
                            </p>
                            <p className="text-xs text-stone-500 dark:text-stone-400 font-mono tabular-nums mt-0.5">
                              {modDate}
                              {sizeKb ? ` · ${sizeKb}` : ''}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setPendingAction({ type: 'restore', file, mode: 'merge' })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-xs font-semibold text-stone-800 dark:text-stone-200 flex items-center gap-1"
                              title="Mevcut notlara ekle"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Birleştir</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setPendingAction({ type: 'restore', file, mode: 'replace' })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-xs font-semibold text-sky-700 dark:text-sky-300 flex items-center gap-1"
                              title="Cihazdaki tüm notları bu yedekle değiştir"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Geri Yükle</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setPendingAction({ type: 'update', file })}
                              className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-300"
                              title="Bu yedek dosyasını güncel notlarla güncelle"
                            >
                              Güncelle
                            </button>

                            <button
                              type="button"
                              onClick={() => setPendingAction({ type: 'delete', file })}
                              className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Drive’dan Sil"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Local JSON Export / Import */}
            <div className="pt-4 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                <FileJson className="w-4 h-4" />
                <span>Cihaz İçi Dosya Yedeği (İnternetsiz Çalışır)</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleLocalExport}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>JSON İndir</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>JSON Yükle</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleLocalImport}
                  className="hidden"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmProps.open}
        title={confirmProps.title}
        description={confirmProps.description}
        confirmLabel={confirmProps.confirmLabel}
        variant={confirmProps.variant}
        busy={busy}
        onConfirm={executePendingAction}
        onCancel={() => !busy && setPendingAction(null)}
      />
    </>
  );
};
