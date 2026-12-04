import React, { useEffect, useState } from 'react';
import { Download, Sparkles, RefreshCw, AlertTriangle, Package, Zap, X } from 'lucide-react';
import { UpdateInfo, formatBytesArabic } from '../services/updateService';

interface UpdateModalProps {
  update: UpdateInfo;
  onClose: () => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({ update, onClose }) => {
  const [isUpdating, setIsUpdating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    window.onAppUpdateProgress = (pct: number, status: string) => {
      setIsUpdating(true);
      setErrorMsg('');
      setProgress(Math.max(0, Math.min(100, pct)));
      if (status) setStatusText(status);
    };

    window.onAppUpdateError = (message: string) => {
      setIsUpdating(false);
      setErrorMsg(message || 'تعذر إتمام التحديث. يرجى المحاولة مرة أخرى.');
    };

    return () => {
      window.onAppUpdateProgress = undefined;
      window.onAppUpdateError = undefined;
    };
  }, []);

  const handleStartUpdate = () => {
    setErrorMsg('');

    if (update.mode === 'ota' && window.Android?.startOtaUpdate) {
      setIsUpdating(true);
      setProgress(2);
      setStatusText('جاري بدء التحديث الداخلي...');
      window.Android.startOtaUpdate(update.downloadUrl, update.latestVersion);
      return;
    }

    if (update.mode === 'apk' && window.Android?.startApkUpdate) {
      setIsUpdating(true);
      setProgress(2);
      setStatusText('جاري تحميل نسخة التطبيق الجديدة...');
      window.Android.startApkUpdate(update.downloadUrl, update.latestVersion);
      return;
    }

    // Web browser fallback
    if (update.downloadUrl) {
      window.open(update.downloadUrl, '_blank');
    } else {
      window.location.reload();
    }
  };

  const sizeLabel = formatBytesArabic(update.assetSizeBytes);

  return (
    <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-[300] p-4 backdrop-blur-sm">
      <div className="bg-white dark:bg-dark-800 rounded-[2rem] p-6 w-full max-w-sm animate-pop-in shadow-2xl border border-violet-100 dark:border-dark-700 relative overflow-hidden">
        {!update.isMandatory && !isUpdating && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 left-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1.5 rounded-full bg-gray-100 dark:bg-dark-700 transition"
            aria-label="إغلاق"
          >
            <X size={16} />
          </button>
        )}

        {/* Top Hero Icon */}
        <div className="flex flex-col items-center text-center mb-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center shadow-lg shadow-violet-500/30 mb-3">
            {update.mode === 'ota' ? <Zap size={30} /> : <Package size={30} />}
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border border-violet-100 dark:border-violet-800 mb-2">
            <Sparkles size={12} />
            {update.mode === 'ota'
              ? 'تحديث داخلي سريع (OTA)'
              : update.mode === 'apk'
              ? 'تحديث كامل للتطبيق (APK)'
              : 'إصدار جديد متاح'}
          </span>
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">تحديث جديد متاح 🎉</h3>
          <div className="flex items-center justify-center gap-2 mt-2 text-xs font-bold text-gray-500 dark:text-gray-400">
            <span className="bg-gray-100 dark:bg-dark-700 px-2.5 py-0.5 rounded-lg" dir="ltr">
              v{update.currentVersion}
            </span>
            <span>←</span>
            <span className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-2.5 py-0.5 rounded-lg" dir="ltr">
              v{update.latestVersion}
            </span>
            {sizeLabel && (
              <span className="text-[10px] text-gray-400 dark:text-gray-500" dir="ltr">
                ({sizeLabel})
              </span>
            )}
          </div>
        </div>

        {/* Release Notes */}
        <div className="bg-gray-50 dark:bg-dark-900 rounded-2xl p-3.5 mb-5 border border-gray-100 dark:border-dark-700 max-h-36 overflow-y-auto custom-scrollbar">
          <p className="text-[11px] font-bold text-gray-400 dark:text-gray-500 mb-1">ما الجديد في هذا التحديث:</p>
          <p className="text-xs text-gray-700 dark:text-gray-200 leading-relaxed whitespace-pre-line">
            {update.releaseNotes}
          </p>
        </div>

        {/* Download Progress */}
        {isUpdating && (
          <div className="mb-4 space-y-2 animate-fade-in">
            <div className="flex justify-between items-center text-xs font-bold">
              <span className="text-violet-700 dark:text-violet-300">{statusText || 'جاري التحديث...'}</span>
              <span className="text-gray-600 dark:text-gray-300 font-mono">{progress}%</span>
            </div>
            <div className="w-full h-2.5 bg-gray-100 dark:bg-dark-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-violet-600 to-fuchsia-600 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Error Box */}
        {errorMsg && (
          <div className="mb-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 p-3 rounded-xl text-xs font-bold flex items-start gap-2">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-2.5">
          {!update.isMandatory && !isUpdating && (
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-gray-100 dark:bg-dark-700 hover:bg-gray-200 dark:hover:bg-dark-600 text-gray-600 dark:text-gray-300 py-3.5 rounded-2xl font-bold text-sm transition"
            >
              لاحقاً
            </button>
          )}
          <button
            type="button"
            disabled={isUpdating}
            onClick={handleStartUpdate}
            className="flex-[2] bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white py-3.5 rounded-2xl font-bold text-sm shadow-lg shadow-violet-500/30 transition active:scale-95 disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {isUpdating ? (
              <>
                <RefreshCw size={16} className="animate-spin" />
                <span>جاري التحديث...</span>
              </>
            ) : (
              <>
                <Download size={16} />
                <span>{errorMsg ? 'إعادة المحاولة' : 'تحديث الآن'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
