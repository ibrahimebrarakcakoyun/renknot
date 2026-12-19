import { openExternalUrl } from './googleAuth';

export interface GitHubReleaseAsset {
  name: string;
  size: number;
  downloadUrl: string;
}

export interface UpdateCheckResult {
  repo: string;
  currentVersion: string;
  latestVersion: string;
  releaseName: string;
  releaseNotes: string;
  releasePageUrl: string;
  publishedAt: string;
  platform: 'android' | 'desktop' | 'web';
  isPortable: boolean;
  hasUpdate: boolean;
  apkAsset: GitHubReleaseAsset | null;
  exeSetupAsset: GitHubReleaseAsset | null;
  exePortableAsset: GitHubReleaseAsset | null;
  recommendedAsset: GitHubReleaseAsset | null;
}

export interface UpdateProgressState {
  status: 'idle' | 'downloading' | 'installing' | 'permission_required' | 'error';
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
  message?: string;
}

interface AndroidUpdaterBridge {
  getAppVersion?: () => string;
  downloadAndInstallApk?: (apkUrl: string, fileName: string) => void;
}

interface DesktopBridge {
  isDesktop?: boolean;
  getAppInfo?: () => Promise<{ version: string; isPortable: boolean; platform: string }>;
  downloadAndInstallUpdate?: (url: string, fileName: string) => Promise<boolean>;
  onUpdateProgress?: (cb: (data: UpdateProgressState) => void) => () => void;
}

export function getDefaultGitHubRepo(): string {
  return (import.meta.env.VITE_GITHUB_REPO || 'ibrahimebrarakcakoyun/renknot').trim();
}

export function normalizeGitHubRepo(input?: string): string {
  const raw = (input || '').trim() || getDefaultGitHubRepo();
  if (!raw) return '';
  const cleaned = raw
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length < 2) return '';
  return `${parts[0]}/${parts[1]}`;
}

export function detectRuntimePlatform(): 'android' | 'desktop' | 'web' {
  const win = window as unknown as {
    RenkNotAndroidUpdater?: AndroidUpdaterBridge;
    RenkNotAndroidSystem?: unknown;
    renknotDesktop?: DesktopBridge;
  };
  if (win.RenkNotAndroidUpdater || win.RenkNotAndroidSystem) return 'android';
  if (win.renknotDesktop?.isDesktop) return 'desktop';
  return 'web';
}

export async function getInstalledAppInfo(): Promise<{
  versionName: string;
  versionCode: number;
  platform: 'android' | 'desktop' | 'web';
  isPortable: boolean;
}> {
  const win = window as unknown as {
    RenkNotAndroidUpdater?: AndroidUpdaterBridge;
    renknotDesktop?: DesktopBridge;
  };

  if (win.RenkNotAndroidUpdater?.getAppVersion) {
    try {
      const parsed = JSON.parse(win.RenkNotAndroidUpdater.getAppVersion()) as {
        versionName?: string;
        versionCode?: number;
      };
      return {
        versionName:
          parsed.versionName ||
          import.meta.env.VITE_APP_VERSION ||
          __RENKNOT_APP_VERSION__ ||
          '1.2.0',
        versionCode: Number(parsed.versionCode) || 1,
        platform: 'android',
        isPortable: false,
      };
    } catch {
      return {
        versionName:
          import.meta.env.VITE_APP_VERSION || __RENKNOT_APP_VERSION__ || '1.2.0',
        versionCode: 1,
        platform: 'android',
        isPortable: false,
      };
    }
  }

  if (win.renknotDesktop?.isDesktop) {
    try {
      const info = await win.renknotDesktop.getAppInfo?.();
      return {
        versionName:
          info?.version ||
          import.meta.env.VITE_APP_VERSION ||
          __RENKNOT_APP_VERSION__ ||
          '1.2.0',
        versionCode: 1,
        platform: 'desktop',
        isPortable: Boolean(info?.isPortable),
      };
    } catch {
      return {
        versionName:
          import.meta.env.VITE_APP_VERSION || __RENKNOT_APP_VERSION__ || '1.2.0',
        versionCode: 1,
        platform: 'desktop',
        isPortable: false,
      };
    }
  }

  return {
    versionName:
      import.meta.env.VITE_APP_VERSION || __RENKNOT_APP_VERSION__ || '1.2.0',
    versionCode: 1,
    platform: detectRuntimePlatform(),
    isPortable: false,
  };
}

export function compareVersions(remoteVersion: string, localVersion: string): number {
  const clean = (v: string) =>
    v
      .trim()
      .replace(/^v/i, '')
      .split(/[-+]/)[0]
      .split('.')
      .map((n) => Number.parseInt(n, 10) || 0);

  const a = clean(remoteVersion);
  const b = clean(localVersion);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export async function checkForGitHubUpdate(repoInput?: string): Promise<UpdateCheckResult> {
  const repo = normalizeGitHubRepo(repoInput);
  if (!repo) {
    throw new Error('Güncelleme kaynağı henüz yapılandırılmamış.');
  }

  const installed = await getInstalledAppInfo();
  const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
    },
  });

  if (res.status === 404) {
    throw new Error('Henüz yayınlanmış bir güncelleme paketi bulunamadı.');
  }
  if (!res.ok) {
    throw new Error(`Güncelleme kontrolü şu anda yapılamıyor (HTTP ${res.status}).`);
  }

  const release = (await res.json()) as {
    tag_name?: string;
    name?: string;
    body?: string;
    html_url?: string;
    published_at?: string;
    assets?: Array<{
      name?: string;
      size?: number;
      browser_download_url?: string;
    }>;
  };

  const rawAssets: GitHubReleaseAsset[] = (release.assets ?? [])
    .filter((a) => a.name && a.browser_download_url)
    .map((a) => ({
      name: a.name!,
      size: Number(a.size) || 0,
      downloadUrl: a.browser_download_url!,
    }));

  const apkAsset =
    rawAssets.find((a) => a.name.toLowerCase().endsWith('.apk')) ?? null;

  const exeAssets = rawAssets.filter((a) => a.name.toLowerCase().endsWith('.exe'));
  const exeSetupAsset =
    exeAssets.find(
      (a) =>
        a.name.toLowerCase().includes('kurulum') ||
        a.name.toLowerCase().includes('setup')
    ) ??
    exeAssets[0] ??
    null;
  const exePortableAsset =
    exeAssets.find(
      (a) =>
        a.name.toLowerCase().includes('tasinabilir') ||
        a.name.toLowerCase().includes('portable')
    ) ?? null;

  const recommendedAsset =
    installed.platform === 'android'
      ? apkAsset
      : installed.platform === 'desktop'
      ? installed.isPortable
        ? exePortableAsset || exeSetupAsset
        : exeSetupAsset || exePortableAsset
      : null;

  const latestVersion = (release.tag_name || release.name || '').replace(/^v/i, '').trim();
  const hasUpdate =
    Boolean(latestVersion) && compareVersions(latestVersion, installed.versionName) > 0;

  const cleanReleaseNotes = (release.body || '')
    .replace(/https?:\/\/github\.com\/\S+/gi, '')
    .replace(/\*\*Full Changelog\*\*:.*$/gim, '')
    .trim();

  return {
    repo,
    currentVersion: installed.versionName,
    latestVersion: latestVersion || installed.versionName,
    releaseName: release.name || `v${latestVersion}`,
    releaseNotes: cleanReleaseNotes,
    releasePageUrl: release.html_url || `https://github.com/${repo}/releases`,
    publishedAt: release.published_at || '',
    platform: installed.platform,
    isPortable: installed.isPortable,
    hasUpdate,
    apkAsset,
    exeSetupAsset,
    exePortableAsset,
    recommendedAsset,
  };
}

export function subscribeUpdateProgress(
  callback: (progress: UpdateProgressState) => void
): () => void {
  const win = window as unknown as {
    __renknotUpdateProgress?: (jsonOrObj: string | UpdateProgressState) => void;
    renknotDesktop?: DesktopBridge;
  };

  const prevGlobal = win.__renknotUpdateProgress;
  win.__renknotUpdateProgress = (payload) => {
    try {
      const parsed =
        typeof payload === 'string'
          ? (JSON.parse(payload) as UpdateProgressState)
          : payload;
      callback(parsed);
    } catch {
      // ignore malformed payload
    }
  };

  const unsubDesktop = win.renknotDesktop?.onUpdateProgress?.(callback);

  return () => {
    if (prevGlobal) {
      win.__renknotUpdateProgress = prevGlobal;
    } else {
      delete win.__renknotUpdateProgress;
    }
    unsubDesktop?.();
  };
}

export async function startUpdateDownloadAndInstall(
  asset: GitHubReleaseAsset
): Promise<void> {
  const win = window as unknown as {
    RenkNotAndroidUpdater?: AndroidUpdaterBridge;
    renknotDesktop?: DesktopBridge;
  };

  if (win.RenkNotAndroidUpdater?.downloadAndInstallApk) {
    win.RenkNotAndroidUpdater.downloadAndInstallApk(asset.downloadUrl, asset.name);
    return;
  }

  if (win.renknotDesktop?.downloadAndInstallUpdate) {
    await win.renknotDesktop.downloadAndInstallUpdate(asset.downloadUrl, asset.name);
    return;
  }

  openExternalUrl(asset.downloadUrl);
}
