package com.clava.academy;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;
import androidx.core.content.FileProvider;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.json.JSONObject;

public final class AppUpdater {

    private static final String TAG = "AppUpdater";
    private static final String CAP_PREFS = "CapWebViewSettings";
    private static final String CAP_SERVER_PATH = "serverBasePath";

    private static final String KEY_OTA_CURRENT_VERSION = "ota_current_version";
    private static final String KEY_OTA_PENDING_VERSION = "ota_pending_version";
    private static final String KEY_OTA_PENDING_CONFIRMED = "ota_pending_confirmed";
    private static final String KEY_OTA_BOOT_ATTEMPTS = "ota_boot_attempts";
    private static final String KEY_OTA_PREV_PATH = "ota_prev_path";
    private static final String KEY_PENDING_APK_PATH = "pending_apk_path";

    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    private AppUpdater() {}

    public interface ProgressCallback {
        void onProgress(int percent, String status);
    }

    /**
     * Must run in MainActivity.onCreate() BEFORE super.onCreate() so Capacitor loads
     * the rolled-back bundle automatically if the previous OTA failed to boot.
     */
    public static void checkAndRollbackIfNeeded(Context context) {
        if (context == null) return;
        try {
            SharedPreferences prefs = context.getSharedPreferences(NotificationHelper.PREFS_NAME, Context.MODE_PRIVATE);
            String pendingVersion = prefs.getString(KEY_OTA_PENDING_VERSION, null);
            boolean confirmed = prefs.getBoolean(KEY_OTA_PENDING_CONFIRMED, true);
            int bootAttempts = prefs.getInt(KEY_OTA_BOOT_ATTEMPTS, 0);

            if (pendingVersion != null && !confirmed) {
                if (bootAttempts >= 1) {
                    String prevPath = prefs.getString(KEY_OTA_PREV_PATH, "");
                    Log.w(TAG, "Unconfirmed OTA (" + pendingVersion + ") failed to boot. Rolling back to: " + prevPath);
                    SharedPreferences capPrefs = context.getSharedPreferences(CAP_PREFS, Context.MODE_PRIVATE);
                    capPrefs.edit().putString(CAP_SERVER_PATH, prevPath).apply();

                    prefs.edit()
                            .remove(KEY_OTA_PENDING_VERSION)
                            .putBoolean(KEY_OTA_PENDING_CONFIRMED, true)
                            .putInt(KEY_OTA_BOOT_ATTEMPTS, 0)
                            .apply();
                } else {
                    prefs.edit().putInt(KEY_OTA_BOOT_ATTEMPTS, bootAttempts + 1).apply();
                }
            }
        } catch (Exception e) {
            Log.e(TAG, "Error checking OTA rollback state", e);
        }
    }

    public static void confirmOtaLoaded(Context context) {
        if (context == null) return;
        try {
            SharedPreferences prefs = context.getSharedPreferences(NotificationHelper.PREFS_NAME, Context.MODE_PRIVATE);
            String pendingVersion = prefs.getString(KEY_OTA_PENDING_VERSION, null);
            SharedPreferences.Editor editor = prefs.edit()
                    .putBoolean(KEY_OTA_PENDING_CONFIRMED, true)
                    .putInt(KEY_OTA_BOOT_ATTEMPTS, 0);
            if (pendingVersion != null && !pendingVersion.isEmpty()) {
                editor.putString(KEY_OTA_CURRENT_VERSION, pendingVersion);
                editor.remove(KEY_OTA_PENDING_VERSION);
            }
            editor.apply();
        } catch (Exception e) {
            Log.w(TAG, "Failed confirming OTA load", e);
        }
    }

    public static String getVersionInfoJson(Context context) {
        JSONObject obj = new JSONObject();
        try {
            String versionName = "1.0.0";
            long versionCode = 1L;
            if (context != null) {
                PackageInfo pInfo = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
                if (pInfo.versionName != null) {
                    versionName = pInfo.versionName;
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    versionCode = pInfo.getLongVersionCode();
                } else {
                    //noinspection deprecation
                    versionCode = pInfo.versionCode;
                }

                SharedPreferences capPrefs = context.getSharedPreferences(CAP_PREFS, Context.MODE_PRIVATE);
                String activePath = capPrefs.getString(CAP_SERVER_PATH, "");
                SharedPreferences prefs = context.getSharedPreferences(NotificationHelper.PREFS_NAME, Context.MODE_PRIVATE);
                String otaVersion = (activePath != null && !activePath.isEmpty())
                        ? prefs.getString(KEY_OTA_CURRENT_VERSION, versionName)
                        : versionName;

                obj.put("versionName", versionName);
                obj.put("versionCode", versionCode);
                obj.put("otaVersion", otaVersion);
            }
        } catch (Exception e) {
            Log.w(TAG, "Failed getting version info", e);
        }
        return obj.toString();
    }

    public static void downloadAndApplyOta(final MainActivity activity, final String zipUrl, final String version) {
        if (activity == null || zipUrl == null || zipUrl.trim().isEmpty()) return;

        EXECUTOR.execute(() -> {
            File zipFile = null;
            try {
                activity.dispatchUpdateProgress(2, "جاري الاتصال بسيرفر التحديثات...");
                String safeVersion = sanitizeVersionName(version);

                File downloadsDir = new File(activity.getFilesDir(), "ota_downloads");
                if (!downloadsDir.exists() && !downloadsDir.mkdirs()) {
                    throw new IOException("تعذر إنشاء مجلد التحميل");
                }
                zipFile = new File(downloadsDir, safeVersion + ".zip");
                if (zipFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    zipFile.delete();
                }

                downloadFileWithProgress(zipUrl, zipFile, 80, (pct, msg) -> activity.dispatchUpdateProgress(pct, msg));

                activity.dispatchUpdateProgress(82, "جاري فك ضغط التحديث...");
                File bundlesRoot = new File(activity.getFilesDir(), "ota_bundles");
                File targetDir = new File(bundlesRoot, safeVersion + "_" + System.currentTimeMillis());
                if (!targetDir.exists() && !targetDir.mkdirs()) {
                    throw new IOException("تعذر إنشاء مجلد التحديث");
                }

                unzipSafely(zipFile, targetDir);
                activity.dispatchUpdateProgress(94, "جاري التحقق من سلامة الملفات...");

                File bundleRoot = resolveWebRoot(targetDir);
                if (bundleRoot == null) {
                    deleteRecursively(targetDir);
                    throw new IOException("ملف التحديث لا يحتوي على index.html");
                }

                SharedPreferences capPrefs = activity.getSharedPreferences(CAP_PREFS, Context.MODE_PRIVATE);
                String prevPath = capPrefs.getString(CAP_SERVER_PATH, "");

                SharedPreferences clavaPrefs = activity.getSharedPreferences(NotificationHelper.PREFS_NAME, Context.MODE_PRIVATE);
                clavaPrefs.edit()
                        .putString(KEY_OTA_PREV_PATH, prevPath != null ? prevPath : "")
                        .putString(KEY_OTA_PENDING_VERSION, version != null ? version : safeVersion)
                        .putBoolean(KEY_OTA_PENDING_CONFIRMED, false)
                        .putInt(KEY_OTA_BOOT_ATTEMPTS, 0)
                        .apply();

                String newBasePath = bundleRoot.getAbsolutePath();
                capPrefs.edit().putString(CAP_SERVER_PATH, newBasePath).apply();

                cleanupOldBundles(bundlesRoot, targetDir.getName(), prevPath);
                if (zipFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    zipFile.delete();
                }

                activity.dispatchUpdateProgress(100, "تم التحديث! جاري إعادة التشغيل...");
                activity.runOnUiThread(() -> {
                    if (activity.getBridge() != null) {
                        activity.getBridge().setServerBasePath(newBasePath);
                    }
                });
            } catch (Exception e) {
                Log.e(TAG, "OTA update failed", e);
                if (zipFile != null && zipFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    zipFile.delete();
                }
                activity.dispatchUpdateError("فشل تحميل التحديث الداخلي: " + e.getMessage());
            }
        });
    }

    public static void downloadAndInstallApk(final MainActivity activity, final String apkUrl, final String version) {
        if (activity == null || apkUrl == null || apkUrl.trim().isEmpty()) return;

        EXECUTOR.execute(() -> {
            try {
                activity.dispatchUpdateProgress(2, "جاري الاتصال لتحميل ملف التحديث...");
                File updatesDir = new File(activity.getFilesDir(), "updates");
                if (!updatesDir.exists() && !updatesDir.mkdirs()) {
                    throw new IOException("تعذر إنشاء مجلد التحديثات");
                }

                File apkFile = new File(updatesDir, "oriana-update.apk");
                if (apkFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    apkFile.delete();
                }

                downloadFileWithProgress(apkUrl, apkFile, 98, (pct, msg) -> activity.dispatchUpdateProgress(pct, msg));

                activity.dispatchUpdateProgress(100, "اكتمل التحميل! جاري فتح نافذة التثبيت...");
                activity.runOnUiThread(() -> launchApkInstaller(activity, apkFile));
            } catch (Exception e) {
                Log.e(TAG, "APK update failed", e);
                activity.dispatchUpdateError("فشل تحميل ملف الـ APK: " + e.getMessage());
            }
        });
    }

    public static void resumePendingApkInstall(MainActivity activity) {
        if (activity == null) return;
        SharedPreferences prefs = activity.getSharedPreferences(NotificationHelper.PREFS_NAME, Context.MODE_PRIVATE);
        String pendingPath = prefs.getString(KEY_PENDING_APK_PATH, null);
        if (pendingPath == null || pendingPath.isEmpty()) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.getPackageManager().canRequestPackageInstalls()) {
            return;
        }

        prefs.edit().remove(KEY_PENDING_APK_PATH).apply();
        File apkFile = new File(pendingPath);
        if (apkFile.exists()) {
            launchApkInstaller(activity, apkFile);
        }
    }

    private static void launchApkInstaller(MainActivity activity, File apkFile) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.getPackageManager().canRequestPackageInstalls()) {
                SharedPreferences prefs = activity.getSharedPreferences(NotificationHelper.PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit().putString(KEY_PENDING_APK_PATH, apkFile.getAbsolutePath()).apply();

                activity.dispatchUpdateProgress(
                        100,
                        "يرجى تفعيل خيار «السماح من هذا المصدر» ثم الرجوع للتطبيق لإكمال التثبيت."
                );

                Intent permIntent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES)
                        .setData(Uri.parse("package:" + activity.getPackageName()));
                activity.startActivity(permIntent);
                return;
            }

            Uri apkUri = FileProvider.getUriForFile(
                    activity,
                    activity.getPackageName() + ".fileprovider",
                    apkFile
            );

            Intent installIntent = new Intent(Intent.ACTION_VIEW);
            installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
            installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(installIntent);
        } catch (Exception e) {
            Log.e(TAG, "Failed launching APK installer", e);
            activity.dispatchUpdateError("تعذر فتح مثبّت التحديث: " + e.getMessage());
        }
    }

    private static void downloadFileWithProgress(
            String urlStr,
            File destFile,
            int maxProgress,
            ProgressCallback callback
    ) throws IOException {
        HttpURLConnection conn = openConnectionFollowingRedirects(urlStr, 5);
        try {
            int status = conn.getResponseCode();
            if (status < 200 || status >= 300) {
                throw new IOException("HTTP " + status);
            }

            long totalBytes = conn.getContentLengthLong();
            try (InputStream in = new BufferedInputStream(conn.getInputStream());
                 FileOutputStream out = new FileOutputStream(destFile)) {
                byte[] buffer = new byte[16384];
                long downloaded = 0;
                int lastReported = -1;
                int read;
                while ((read = in.read(buffer)) != -1) {
                    out.write(buffer, 0, read);
                    downloaded += read;
                    if (totalBytes > 0) {
                        int pct = (int) Math.min(maxProgress, Math.max(5, (downloaded * maxProgress) / totalBytes));
                        if (pct != lastReported) {
                            lastReported = pct;
                            callback.onProgress(pct, "جاري تحميل التحديث... (" + pct + "%)");
                        }
                    } else if (lastReported < 15) {
                        lastReported = 15;
                        callback.onProgress(15, "جاري تحميل التحديث...");
                    }
                }
                out.flush();
            }
        } finally {
            conn.disconnect();
        }
    }

    private static HttpURLConnection openConnectionFollowingRedirects(String urlStr, int maxRedirects) throws IOException {
        String currentUrl = urlStr;
        for (int i = 0; i <= maxRedirects; i++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(currentUrl).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(20000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "OrianaApp-Updater");
            conn.connect();

            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                    || code == HttpURLConnection.HTTP_MOVED_TEMP
                    || code == HttpURLConnection.HTTP_SEE_OTHER
                    || code == 307
                    || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isEmpty()) {
                    throw new IOException("رابط إعادة التوجيه فارغ");
                }
                currentUrl = new URL(new URL(currentUrl), location).toString();
            } else {
                return conn;
            }
        }
        throw new IOException("تجاوز الحد الأقصى لإعادة التوجيه");
    }

    private static void unzipSafely(File zipFile, File targetDir) throws IOException {
        String canonicalDest = targetDir.getCanonicalPath();
        try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(zipFile)))) {
            byte[] buffer = new byte[16384];
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                String normalizedName = entry.getName().replace('\\', '/');
                File outFile = new File(targetDir, normalizedName);
                String canonicalOut = outFile.getCanonicalPath();
                if (!canonicalOut.startsWith(canonicalDest + File.separator)) {
                    throw new IOException("مسار ملف غير آمن داخل التحديث: " + normalizedName);
                }

                if (entry.isDirectory()) {
                    if (!outFile.exists() && !outFile.mkdirs()) {
                        throw new IOException("تعذر إنشاء مجلد: " + outFile.getName());
                    }
                } else {
                    File parent = outFile.getParentFile();
                    if (parent != null && !parent.exists() && !parent.mkdirs()) {
                        throw new IOException("تعذر إنشاء مجلد أب");
                    }
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        int len;
                        while ((len = zis.read(buffer)) > 0) {
                            fos.write(buffer, 0, len);
                        }
                    }
                }
                zis.closeEntry();
            }
        }
    }

    private static File resolveWebRoot(File extractedDir) {
        if (new File(extractedDir, "index.html").isFile()) {
            return extractedDir;
        }
        File distDir = new File(extractedDir, "dist");
        if (new File(distDir, "index.html").isFile()) {
            return distDir;
        }
        File[] children = extractedDir.listFiles();
        if (children != null) {
            for (File child : children) {
                if (child.isDirectory() && new File(child, "index.html").isFile()) {
                    return child;
                }
            }
        }
        return null;
    }

    private static void cleanupOldBundles(File bundlesRoot, String keepDirName, String prevPath) {
        File[] children = bundlesRoot.listFiles();
        if (children == null) return;
        for (File child : children) {
            if (!child.isDirectory()) continue;
            if (child.getName().equals(keepDirName)) continue;
            if (prevPath != null && !prevPath.isEmpty() && prevPath.startsWith(child.getAbsolutePath())) continue;
            deleteRecursively(child);
        }
    }

    private static void deleteRecursively(File file) {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) {
                for (File child : children) {
                    deleteRecursively(child);
                }
            }
        }
        //noinspection ResultOfMethodCallIgnored
        file.delete();
    }

    private static String sanitizeVersionName(String version) {
        if (version == null || version.trim().isEmpty()) return "ota";
        return version.trim().replaceAll("[^a-zA-Z0-9._-]", "_");
    }
}
