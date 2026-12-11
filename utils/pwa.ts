export const isAndroidNative = (): boolean => {
  return typeof window !== 'undefined' && Boolean(window.Android);
};

export const isIOS = (): boolean => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (isAndroidNative()) return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
};

export const isStandalonePWA = (): boolean => {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches)
  );
};

export const isIOSSafari = (): boolean => {
  if (!isIOS()) return false;
  const ua = navigator.userAgent || '';
  return (
    /Safari/i.test(ua) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS|FBAN|FBAV|Instagram|WhatsApp|Line/i.test(ua)
  );
};

export const canRequestWebPush = (): boolean => {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    !isAndroidNative() &&
    (!isIOS() || isStandalonePWA())
  );
};
