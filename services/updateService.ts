import { APP_NATIVE_VERSION_CODE, APP_VERSION, GITHUB_UPDATE_REPO } from '../constants';

export type UpdateMode = 'ota' | 'apk' | 'web';

export interface InstalledVersionInfo {
  webVersion: string;
  nativeVersionName: string;
  nativeVersionCode: number;
  isAndroidNative: boolean;
}

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  mode: UpdateMode;
  downloadUrl: string;
  assetSizeBytes: number;
  releaseNotes: string;
  releaseUrl: string;
  isMandatory: boolean;
}

export interface UpdateCheckResult {
  configured: boolean;
  updateAvailable: boolean;
  currentVersion: string;
  update?: UpdateInfo;
  error?: string;
}

const normalizeVersion = (v: string): string => (v || '0.0.0').trim().replace(/^v/i, '').split('-')[0];

export const compareSemver = (a: string, b: string): number => {
  const pa = normalizeVersion(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = normalizeVersion(b).split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
};

export const getInstalledVersions = (): InstalledVersionInfo => {
  const isAndroidNative = Boolean(window.Android && typeof window.Android.getAppVersionInfo === 'function');
  if (isAndroidNative) {
    try {
      const raw = window.Android!.getAppVersionInfo!();
      const parsed = JSON.parse(raw || '{}');
      const nativeVersionName = String(parsed.versionName || APP_VERSION);
      const nativeVersionCode = Number(parsed.versionCode || APP_NATIVE_VERSION_CODE);
      const otaVersion = String(parsed.otaVersion || nativeVersionName);
      // Use the higher of APP_VERSION (compiled into current JS bundle) and reported OTA version
      const webVersion = compareSemver(APP_VERSION, otaVersion) >= 0 ? APP_VERSION : otaVersion;
      return {
        webVersion,
        nativeVersionName,
        nativeVersionCode,
        isAndroidNative: true,
      };
    } catch {
      // Fallback below
    }
  }

  return {
    webVersion: APP_VERSION,
    nativeVersionName: APP_VERSION,
    nativeVersionCode: APP_NATIVE_VERSION_CODE,
    isAndroidNative: Boolean(window.Android),
  };
};

export const formatBytesArabic = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const cleanReleaseNotes = (body: string): string => {
  return (body || '')
    .replace(/\[FORCE_UPDATE\]/gi, '')
    .replace(/\[APK_REQUIRED\]/gi, '')
    .replace(/\[MIN_NATIVE:\s*\d+\]/gi, '')
    .trim();
};

export const checkForGitHubUpdate = async (repo: string = GITHUB_UPDATE_REPO): Promise<UpdateCheckResult> => {
  const installed = getInstalledVersions();
  const cleanRepo = (repo || '').trim();

  if (!cleanRepo || cleanRepo.includes('YOUR_GITHUB_USERNAME') || !cleanRepo.includes('/')) {
    return {
      configured: false,
      updateAvailable: false,
      currentVersion: installed.webVersion,
    };
  }

  try {
    const response = await fetch(`https://api.github.com/repos/${cleanRepo}/releases/latest`, {
      headers: {
        Accept: 'application/vnd.github+json',
      },
      cache: 'no-store',
    });

    if (response.status === 404) {
      return {
        configured: true,
        updateAvailable: false,
        currentVersion: installed.webVersion,
      };
    }

    if (!response.ok) {
      throw new Error(`GitHub API HTTP ${response.status}`);
    }

    const release = await response.json();
    const rawTag = String(release.tag_name || '').trim();
    const latestVersion = normalizeVersion(rawTag);
    if (!latestVersion) {
      return {
        configured: true,
        updateAvailable: false,
        currentVersion: installed.webVersion,
      };
    }

    const isNewer = compareSemver(latestVersion, installed.webVersion) > 0;
    if (!isNewer) {
      return {
        configured: true,
        updateAvailable: false,
        currentVersion: installed.webVersion,
      };
    }

    const rawBody = String(release.body || '');
    const isMandatory = /\[FORCE_UPDATE\]/i.test(rawBody);
    const apkFlag = /\[APK_REQUIRED\]/i.test(rawBody) || /-apk$/i.test(rawTag) || /-native$/i.test(rawTag);
    const minNativeMatch = rawBody.match(/\[MIN_NATIVE:\s*(\d+)\]/i);
    const minNativeCode = minNativeMatch ? parseInt(minNativeMatch[1], 10) : 0;
    const requiresNativeApk = apkFlag || (minNativeCode > 0 && installed.nativeVersionCode < minNativeCode);

    const assets: Array<{ name?: string; browser_download_url?: string; size?: number }> = Array.isArray(release.assets)
      ? release.assets
      : [];

    const otaAsset =
      assets.find((a) => (a.name || '').toLowerCase() === 'oriana-web-bundle.zip') ||
      assets.find((a) => (a.name || '').toLowerCase() === 'clava-web-bundle.zip') ||
      assets.find((a) => (a.name || '').toLowerCase().endsWith('.zip'));
    const apkAsset = assets.find((a) => (a.name || '').toLowerCase().endsWith('.apk'));

    let mode: UpdateMode = 'web';
    let downloadUrl = String(release.html_url || '');
    let assetSizeBytes = 0;

    if (installed.isAndroidNative) {
      if (requiresNativeApk && apkAsset?.browser_download_url) {
        mode = 'apk';
        downloadUrl = apkAsset.browser_download_url;
        assetSizeBytes = Number(apkAsset.size || 0);
      } else if (otaAsset?.browser_download_url && !requiresNativeApk) {
        mode = 'ota';
        downloadUrl = otaAsset.browser_download_url;
        assetSizeBytes = Number(otaAsset.size || 0);
      } else if (apkAsset?.browser_download_url) {
        mode = 'apk';
        downloadUrl = apkAsset.browser_download_url;
        assetSizeBytes = Number(apkAsset.size || 0);
      } else {
        mode = 'web';
      }
    } else {
      mode = 'web';
      if (apkAsset?.browser_download_url) {
        downloadUrl = apkAsset.browser_download_url;
        assetSizeBytes = Number(apkAsset.size || 0);
      }
    }

    return {
      configured: true,
      updateAvailable: true,
      currentVersion: installed.webVersion,
      update: {
        currentVersion: installed.webVersion,
        latestVersion,
        mode,
        downloadUrl,
        assetSizeBytes,
        releaseNotes: cleanReleaseNotes(rawBody) || 'تحسينات في الأداء وإصلاح بعض الأخطاء.',
        releaseUrl: String(release.html_url || `https://github.com/${cleanRepo}/releases/latest`),
        isMandatory,
      },
    };
  } catch (err: any) {
    return {
      configured: true,
      updateAvailable: false,
      currentVersion: installed.webVersion,
      error: err?.message || 'تعذر التحقق من التحديثات',
    };
  }
};
