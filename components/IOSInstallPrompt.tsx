import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Check, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { isAndroidNative, isIOS, isIOSSafari, isStandalonePWA } from '../utils/pwa';

const DISMISS_STORAGE_KEY = 'oriana_ios_install_dismissed_at';
const DISMISS_TTL_MS = 3 * 24 * 60 * 60 * 1000;

export const IOSInstallPrompt: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [safariBrowser, setSafariBrowser] = useState(true);

  useEffect(() => {
    if (!isIOS() || isStandalonePWA() || isAndroidNative()) {
      return;
    }

    setSafariBrowser(isIOSSafari());

    try {
      const dismissedAt = Number(localStorage.getItem(DISMISS_STORAGE_KEY) || '0');
      if (dismissedAt && Date.now() - dismissedAt < DISMISS_TTL_MS) {
        return;
      }
    } catch {
      // ignore storage access issues
    }

    setVisible(true);
  }, []);

  if (!visible) return null;

  const handleDismiss = () => {
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // ignore
    }
    setShowModal(false);
    setVisible(false);
  };

  const handleCopyUrl = async () => {
    const url = window.location.href;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <>
      <div
        dir="rtl"
        className="fixed bottom-4 left-4 right-4 max-w-md mx-auto z-[180] bg-gradient-to-r from-[#2e1065]/95 via-[#3b0764]/95 to-[#4c1d95]/95 backdrop-blur-xl text-white rounded-2xl p-3.5 shadow-2xl border border-white/15 animate-pop-in"
      >
        <div className="flex items-center gap-3">
          <img
            src="/oriana-icon.png"
            alt="ORIANA"
            className="w-11 h-11 rounded-xl bg-white/10 p-1 object-contain border border-white/15 shrink-0"
          />
          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-bold text-white truncate">ثبّت تطبيق ORIANA على الآيفون</h4>
            <p className="text-[11px] text-purple-200/85 leading-snug mt-0.5">
              للعمل بشاشة كاملة وتفعيل الإشعارات
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="bg-gradient-to-r from-fuchsia-500 to-violet-500 hover:from-fuchsia-400 hover:to-violet-400 text-white text-[11px] font-bold px-3 py-2 rounded-xl shadow-md shrink-0 active:scale-95 transition"
          >
            طريقة التثبيت
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="إغلاق"
            className="text-purple-200/70 hover:text-white p-1 rounded-full hover:bg-white/10 transition shrink-0"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {showModal && (
        <div
          dir="rtl"
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[290] flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-dark-800 rounded-[2rem] p-6 shadow-2xl border border-violet-100 dark:border-dark-700 animate-pop-in relative text-right"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowModal(false)}
              aria-label="إغلاق"
              className="absolute top-4 left-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1.5 rounded-full bg-gray-100 dark:bg-dark-700 transition"
            >
              <X size={16} />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center shadow-lg shadow-violet-500/25 shrink-0">
                <Smartphone size={24} />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  تثبيت تطبيق ORIANA على الآيفون
                </h3>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  بدون App Store — في خطوات بسيطة
                </p>
              </div>
            </div>

            {safariBrowser ? (
              <div className="space-y-3 mb-5">
                <div className="flex items-start gap-3 bg-violet-50/70 dark:bg-dark-900 p-3 rounded-2xl border border-violet-100 dark:border-dark-700">
                  <div className="w-7 h-7 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Share size={15} />
                  </div>
                  <p className="text-xs text-gray-700 dark:text-gray-200 leading-relaxed">
                    <span className="font-bold">1. </span>
                    اضغط على زر <span className="font-bold text-violet-700 dark:text-violet-300">المشاركة</span> (المربع بسهم لأعلى) أسفل شاشة Safari.
                  </p>
                </div>

                <div className="flex items-start gap-3 bg-violet-50/70 dark:bg-dark-900 p-3 rounded-2xl border border-violet-100 dark:border-dark-700">
                  <div className="w-7 h-7 rounded-xl bg-fuchsia-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <PlusSquare size={15} />
                  </div>
                  <p className="text-xs text-gray-700 dark:text-gray-200 leading-relaxed">
                    <span className="font-bold">2. </span>
                    مرّر للأسفل واختر <span className="font-bold text-violet-700 dark:text-violet-300">إضافة إلى الشاشة الرئيسية (Add to Home Screen)</span>.
                  </p>
                </div>

                <div className="flex items-start gap-3 bg-violet-50/70 dark:bg-dark-900 p-3 rounded-2xl border border-violet-100 dark:border-dark-700">
                  <div className="w-7 h-7 rounded-xl bg-green-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <CheckCircle2 size={15} />
                  </div>
                  <p className="text-xs text-gray-700 dark:text-gray-200 leading-relaxed">
                    <span className="font-bold">3. </span>
                    اضغط <span className="font-bold text-green-700 dark:text-green-400">إضافة (Add)</span> — سيظهر تطبيق ORIANA على شاشتك الرئيسية كتطبيق مستقل.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3 mb-5">
                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-2xl p-3.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  أنت تفتح الرابط الآن من متصفح داخلي أو متصفح آخر. لتثبيت التطبيق وتفعيل الإشعارات على الآيفون، افتح الرابط في متصفح <span className="font-bold">Safari</span> أولاً، ثم اضغط زر <span className="font-bold">المشاركة ← إضافة إلى الشاشة الرئيسية</span>.
                </div>

                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="w-full flex items-center justify-center gap-2 bg-violet-50 dark:bg-violet-900/30 hover:bg-violet-100 dark:hover:bg-violet-900/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800 py-3 rounded-2xl text-xs font-bold transition active:scale-95"
                >
                  {copied ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
                  <span>{copied ? 'تم نسخ الرابط! افتحه في Safari' : 'نسخ رابط التطبيق'}</span>
                </button>
              </div>
            )}

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={handleDismiss}
                className="flex-1 bg-gray-100 dark:bg-dark-700 hover:bg-gray-200 dark:hover:bg-dark-600 text-gray-600 dark:text-gray-300 py-3 rounded-2xl text-xs font-bold transition"
              >
                تذكيري لاحقاً
              </button>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="flex-1 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white py-3 rounded-2xl text-xs font-bold shadow-lg shadow-violet-500/25 transition active:scale-95"
              >
                فهمت
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
