import React, { useState, useEffect, useRef } from 'react';
import { User } from '../types';
import { LogIn, Lock, Phone, Fingerprint, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { isAndroidNative, isIOS } from '../utils/pwa';

interface LoginViewProps {
  onLogin: (user: User) => void;
  onAuthenticate: (phone: string, password: string) => Promise<{ user?: User; error?: string }>;
  onBiometricAuthenticate: (userId: string, phone: string, enrolledAt: number) => Promise<{ user?: User; error?: string }>;
}

const EMBERS = [
  { top: '16%', left: '18%', size: 'w-1.5 h-1.5', color: 'bg-[#FED852]', duration: '7.5s', delay: '0s' },
  { top: '24%', right: '16%', size: 'w-1 h-1', color: 'bg-[#FB840A]', duration: '9s', delay: '1.2s' },
  { top: '42%', left: '12%', size: 'w-1 h-1', color: 'bg-[#F06548]', duration: '8.5s', delay: '2.1s' },
  { top: '68%', right: '14%', size: 'w-1.5 h-1.5', color: 'bg-[#FAC230]', duration: '10.5s', delay: '0.8s' },
  { bottom: '18%', left: '24%', size: 'w-1 h-1', color: 'bg-[#C54370]', duration: '9.5s', delay: '1.7s' },
  { top: '12%', right: '32%', size: 'w-1 h-1', color: 'bg-[#FED852]', duration: '11s', delay: '2.8s' },
];

export const LoginView: React.FC<LoginViewProps> = ({
  onLogin,
  onAuthenticate,
  onBiometricAuthenticate,
}) => {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [logoMode, setLogoMode] = useState<'video' | 'webp' | 'png' | 'text'>(() =>
    isIOS() ? 'webp' : 'video'
  );

  const phoneInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.classList.add('login-no-scroll');
    document.body.classList.add('login-no-scroll');
    return () => {
      document.documentElement.classList.remove('login-no-scroll');
      document.body.classList.remove('login-no-scroll');
    };
  }, []);

  useEffect(() => {
    // Purge any legacy plaintext password stored by older versions
    localStorage.removeItem('saved_password');

    const savedPhone = localStorage.getItem('saved_phone');
    if (savedPhone) setPhone(savedPhone);

    window.onBiometricSuccess = async () => {
      const storedPhone = localStorage.getItem('saved_phone');
      const storedUserId = localStorage.getItem('biometric_user_id');
      const enrolledAt = Number(localStorage.getItem('biometric_enrolled_at') || '0');

      if (!storedPhone || !storedUserId || !enrolledAt) {
        setError('يجب تسجيل الدخول بكلمة المرور مرة واحدة على الأقل لتفعيل البصمة.');
        return;
      }

      setIsSubmitting(true);
      setError('');
      try {
        const result = await onBiometricAuthenticate(storedUserId, storedPhone, enrolledAt);
        if (result.user) {
          onLogin(result.user);
        } else {
          setError(result.error || 'فشل الدخول بالبصمة: ربما تغيرت كلمة المرور. سجل دخول يدوياً.');
        }
      } catch {
        setError('حدث خطأ أثناء التحقق من البصمة.');
      } finally {
        setIsSubmitting(false);
      }
    };

    window.onBiometricError = (message: string) => {
      if (message) setError(message);
    };

    return () => {
      window.onBiometricSuccess = undefined;
      window.onBiometricError = undefined;
    };
  }, [onBiometricAuthenticate, onLogin]);

  const handleManualLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim() || !password) {
      setError('يرجى إدخال رقم الهاتف وكلمة المرور.');
      return;
    }

    setIsSubmitting(true);
    setError('');
    try {
      const cleanPhone = phone.trim();
      const result = await onAuthenticate(cleanPhone, password);
      if (result.user) {
        localStorage.setItem('saved_phone', cleanPhone);
        localStorage.setItem('biometric_user_id', result.user.id);
        localStorage.setItem('biometric_enrolled_at', String(Date.now()));
        onLogin(result.user);
      } else {
        setError(result.error || 'بيانات الدخول غير صحيحة.');
      }
    } catch {
      setError('تعذر الاتصال بالخادم. يرجى المحاولة مرة أخرى.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFingerprintClick = () => {
    const storedPhone = localStorage.getItem('saved_phone');
    const storedUserId = localStorage.getItem('biometric_user_id');
    const enrolledAt = localStorage.getItem('biometric_enrolled_at');

    if (!storedPhone || !storedUserId || !enrolledAt) {
      setError('يرجى تسجيل الدخول بكلمة المرور أولاً لتفعيل البصمة.');
      return;
    }

    if (window.Android && window.Android.requestBiometricAuth) {
      setError('');
      window.Android.requestBiometricAuth();
    } else {
      alert('خاصية البصمة تعمل فقط داخل تطبيق الأندرويد.');
    }
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    card.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  return (
    <div className="login-screen-lock bg-[#12071E] text-white">
      {/* Oriana Sunset Dawn Atmospheric Background */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-gradient-to-b from-[#12071E] via-[#1E0C34] to-[#2D1148]">
        {/* Ambient Plum & Coral Orbs */}
        <div className="absolute bottom-[-12%] -right-[15%] w-[65%] h-[55%] bg-[#79377F] rounded-full blur-[120px] opacity-25" />
        <div className="absolute bottom-[5%] -left-[18%] w-[55%] h-[45%] bg-[#F06548] rounded-full blur-[125px] opacity-15" />

        {/* Delicate Horizon Arc Echoing the Oriana Mark */}
        <svg
          viewBox="0 0 1440 240"
          preserveAspectRatio="none"
          className="absolute top-[31%] left-0 w-full h-44 opacity-30"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="orianaHorizonStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#4F2765" stopOpacity="0" />
              <stop offset="20%" stopColor="#942D74" stopOpacity="0.65" />
              <stop offset="38%" stopColor="#F06548" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#FED852" stopOpacity="0.95" />
              <stop offset="62%" stopColor="#F06548" stopOpacity="0.85" />
              <stop offset="80%" stopColor="#942D74" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#4F2765" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0,190 Q720,40 1440,190"
            fill="none"
            stroke="url(#orianaHorizonStroke)"
            strokeWidth="2"
          />
        </svg>

        {/* Floating Golden & Coral Embers */}
        {EMBERS.map((ember, idx) => (
          <span
            key={idx}
            className={`absolute rounded-full ${ember.size} ${ember.color} animate-float-ember shadow-[0_0_8px_currentColor]`}
            style={
              {
                top: ember.top,
                bottom: ember.bottom,
                left: ember.left,
                right: ember.right,
                animationDelay: ember.delay,
                '--ember-duration': ember.duration,
              } as React.CSSProperties
            }
          />
        ))}

        {/* Subtle Film Grain to Smooth Gradients */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.035]" aria-hidden="true">
          <filter id="orianaNoiseFilter">
            <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
          </filter>
          <rect width="100%" height="100%" filter="url(#orianaNoiseFilter)" />
        </svg>
      </div>

      {/* Main Centered Content */}
      <div className="login-safe-container relative z-10 h-full w-full flex flex-col items-center justify-center px-5">
        <div className="w-full max-w-[390px] flex flex-col items-center">
          {/* Hero Animated Logo (Brand Name Already Inside the Logo) */}
          <div className="login-hero-logo relative mb-1.5 -mt-1 flex items-center justify-center group select-none shrink-0">
            {logoMode === 'video' && (
              <video
                src="/oriana-logo-animated.webm"
                poster="/oriana-logo-dark.png"
                autoPlay
                loop
                muted
                playsInline
                aria-label="ORIANA Academy Logo"
                style={{
                  maskImage: 'radial-gradient(ellipse 50% 50% at 50% 50%, #000 80%, transparent 99%)',
                  WebkitMaskImage: 'radial-gradient(ellipse 50% 50% at 50% 50%, #000 80%, transparent 99%)',
                }}
                className="relative w-full h-full object-contain transform group-hover:scale-[1.03] transition-transform duration-500"
                onError={() => setLogoMode('webp')}
              />
            )}

            {logoMode === 'webp' && (
              <img
                src="/oriana-logo-animated.webp"
                alt="ORIANA Academy Logo"
                style={{
                  maskImage: 'radial-gradient(ellipse 50% 50% at 50% 50%, #000 80%, transparent 99%)',
                  WebkitMaskImage: 'radial-gradient(ellipse 50% 50% at 50% 50%, #000 80%, transparent 99%)',
                }}
                className="relative w-full h-full object-contain transform group-hover:scale-[1.03] transition-transform duration-500"
                onError={() => setLogoMode('png')}
              />
            )}

            {logoMode === 'png' && (
              <img
                src="/oriana-logo-dark.png"
                alt="ORIANA Academy Logo"
                style={{
                  maskImage: 'radial-gradient(ellipse 50% 50% at 50% 50%, #000 80%, transparent 99%)',
                  WebkitMaskImage: 'radial-gradient(ellipse 50% 50% at 50% 50%, #000 80%, transparent 99%)',
                }}
                className="relative w-full h-full object-contain transform group-hover:scale-[1.03] transition-transform duration-500"
                onError={() => setLogoMode('text')}
              />
            )}

            {logoMode === 'text' && (
              <div className="relative text-center">
                <span className="text-3xl font-extrabold tracking-[0.2em] bg-gradient-to-r from-[#FED852] via-[#FB840A] to-[#F06548] bg-clip-text text-transparent">
                  ORIANA
                </span>
              </div>
            )}
          </div>

          {/* Liquid Obsidian Glass Login Card */}
          <div className="w-full p-[1px] rounded-[28px] bg-gradient-to-b from-[#FED852]/35 via-[#F06548]/22 to-[#79377F]/35 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.7)] animate-card-rise">
            <div
              ref={cardRef}
              onPointerMove={handleCardPointerMove}
              className="oriana-spotlight-card relative w-full bg-[#160A26]/80 backdrop-blur-2xl rounded-[27px] p-5 sm:p-6 overflow-hidden"
            >
              {/* Top Specular Sunset Highlight */}
              <div className="absolute top-0 inset-x-8 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#FED852]/70 to-transparent opacity-80 pointer-events-none" />

              {/* Clean Micro-Header */}
              <div className="relative z-10 text-center mb-3.5 sm:mb-4">
                <h2 className="text-lg font-extrabold text-white tracking-tight">تسجيل الدخول</h2>
                <p className="login-header-subtitle text-xs text-[#E8C5D8]/70 mt-0.5">بوابة اللاعبين والمدربين والإدارة</p>
              </div>

              <form onSubmit={handleManualLogin} className="relative z-10 space-y-3 sm:space-y-3.5">
                {/* Phone Input */}
                <div className="space-y-1.5">
                  <label htmlFor="login-phone" className="block text-xs font-bold text-[#F3D2E3]/85 pr-1">
                    رقم الهاتف
                  </label>
                  <div className="relative group">
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[#C593B4] group-focus-within:text-[#FED852] transition-colors pointer-events-none">
                      <Phone size={18} />
                    </div>
                    <input
                      id="login-phone"
                      ref={phoneInputRef}
                      name="username"
                      type="tel"
                      inputMode="tel"
                      autoComplete="username"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full bg-[#0C0416]/70 border border-white/10 rounded-2xl py-3 pr-11 pl-4 text-right text-base sm:text-lg tracking-wider text-white placeholder-white/25 focus:outline-none focus:bg-[#0C0416]/90 focus:border-[#FB840A]/75 focus:ring-4 focus:ring-[#FB840A]/15 transition-all"
                      placeholder="01xxxxxxxxx"
                      dir="ltr"
                    />
                  </div>
                </div>

                {/* Password Input with Show/Hide Toggle */}
                <div className="space-y-1.5">
                  <label htmlFor="login-password" className="block text-xs font-bold text-[#F3D2E3]/85 pr-1">
                    كلمة المرور
                  </label>
                  <div className="relative group">
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[#C593B4] group-focus-within:text-[#FED852] transition-colors pointer-events-none">
                      <Lock size={18} />
                    </div>
                    <input
                      id="login-password"
                      ref={passwordInputRef}
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-[#0C0416]/70 border border-white/10 rounded-2xl py-3 pr-11 pl-11 text-right text-base sm:text-lg tracking-wider text-white placeholder-white/25 focus:outline-none focus:bg-[#0C0416]/90 focus:border-[#FB840A]/75 focus:ring-4 focus:ring-[#FB840A]/15 transition-all"
                      placeholder="••••••"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#C593B4]/80 hover:text-[#FED852] hover:bg-white/5 transition-colors"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                {/* Error Pill */}
                {error && (
                  <div className="bg-[#F06548]/15 border border-[#F06548]/40 px-3 py-2 rounded-2xl flex items-center justify-center gap-2 animate-shake">
                    <AlertCircle size={15} className="text-[#FED852] shrink-0" />
                    <span className="text-[#FFE4DF] text-xs font-bold text-center leading-relaxed">{error}</span>
                  </div>
                )}

                {/* Oriana Sunset CTA Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="relative w-full overflow-hidden rounded-2xl py-3 font-bold text-white bg-gradient-to-l from-[#FB840A] via-[#F06548] to-[#942D74] shadow-[0_12px_28px_-6px_rgba(240,101,72,0.5)] hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 group mt-1 border border-[#FED852]/25 disabled:opacity-60 disabled:hover:translate-y-0"
                >
                  {!isSubmitting && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-shimmer-sweep"
                    />
                  )}
                  {isSubmitting ? (
                    <>
                      <Loader2 size={19} className="animate-spin relative z-10" />
                      <span className="text-base sm:text-lg relative z-10">جاري التحقق...</span>
                    </>
                  ) : (
                    <>
                      <span className="text-base sm:text-lg relative z-10">دخول</span>
                      <LogIn size={19} className="relative z-10 group-hover:-translate-x-0.5 transition-transform" />
                    </>
                  )}
                </button>

                {/* Android Native Biometric Login */}
                {isAndroidNative() && Boolean(window.Android?.requestBiometricAuth) && (
                  <div className="pt-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-white/10" />
                      <span className="text-[11px] font-semibold text-[#E8C5D8]/55">أو الدخول بالبصمة</span>
                      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-white/10" />
                    </div>
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={handleFingerprintClick}
                        disabled={isSubmitting}
                        className="p-2.5 rounded-full bg-white/[0.04] border border-white/15 text-[#F3D2E3] hover:text-[#FED852] hover:bg-[#FB840A]/10 hover:border-[#FED852]/50 transition-all active:scale-95 group shadow-[0_8px_24px_rgba(0,0,0,0.35)] disabled:opacity-50"
                        title="الدخول بالبصمة"
                        aria-label="الدخول بالبصمة"
                      >
                        <Fingerprint size={26} strokeWidth={1.6} className="group-hover:scale-105 transition-transform" />
                      </button>
                    </div>
                  </div>
                )}
              </form>
            </div>
          </div>

          {/* Minimal Brand Footer */}
          <p className="login-footer mt-3.5 sm:mt-4 text-center text-[#E8C5D8]/30 text-[10px] font-semibold tracking-[0.22em] shrink-0">
            POWERED BY ORIANA SYSTEM • V 2.1
          </p>
        </div>
      </div>
    </div>
  );
};
