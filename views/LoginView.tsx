import React, { useState, useEffect, useRef } from 'react';
import { User } from '../types';
import { LogIn, Lock, Phone, Fingerprint } from 'lucide-react';

interface LoginViewProps {
  onLogin: (user: User) => void;
  onAuthenticate: (phone: string, password: string) => Promise<{ user?: User; error?: string }>;
  onBiometricAuthenticate: (userId: string, phone: string, enrolledAt: number) => Promise<{ user?: User; error?: string }>;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onLogin,
  onAuthenticate,
  onBiometricAuthenticate,
}) => {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const phoneInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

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

  return (
    <div className="fixed inset-0 h-screen w-screen flex flex-col items-center justify-center p-6 overflow-hidden bg-gradient-to-b from-[#1a0b2e] via-[#2e1065] to-[#4c1d95]">

      {/* Animated Galaxy Effects */}
      <div className="absolute inset-0 overflow-hidden z-0 pointer-events-none">
         <div className="absolute -top-[20%] -left-[20%] w-[70%] h-[70%] bg-violet-600 rounded-full blur-[120px] opacity-20 animate-pulse"></div>
         <div className="absolute top-[30%] -right-[20%] w-[60%] h-[60%] bg-fuchsia-600 rounded-full blur-[100px] opacity-20 animate-pulse delay-1000"></div>
         <div className="absolute -bottom-[10%] left-[20%] w-[50%] h-[50%] bg-indigo-600 rounded-full blur-[120px] opacity-30"></div>

         <div className="absolute top-10 left-10 w-1 h-1 bg-white rounded-full opacity-80 animate-twinkle"></div>
         <div className="absolute top-40 right-20 w-1.5 h-1.5 bg-white rounded-full opacity-60 animate-twinkle delay-700"></div>
         <div className="absolute bottom-20 left-1/3 w-1 h-1 bg-white rounded-full opacity-70 animate-twinkle delay-300"></div>
      </div>

      <div className="w-full max-w-sm relative z-10 flex flex-col max-h-screen">

        {/* Logo Section */}
        <div className="flex flex-col items-center mb-6 shrink-0">
          <div className="relative w-32 h-32 mb-4 group">
             <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-violet-500 to-fuchsia-500 blur-md opacity-40 group-hover:opacity-60 transition-opacity duration-500"></div>
             <div className="absolute -inset-1 rounded-full border border-white/20 border-t-white/50 animate-spin-slow"></div>
             <div className="relative w-full h-full rounded-full bg-white/10 backdrop-blur-md border border-white/20 shadow-2xl overflow-hidden flex items-center justify-center p-4">
                <img
                  src="/clava-logo.png"
                  alt="CLAVA Logo"
                  className="w-full h-full object-contain drop-shadow-lg transform group-hover:scale-105 transition-transform duration-500"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    e.currentTarget.parentElement!.innerHTML = '<div class="text-center"><span class="text-3xl font-bold text-white tracking-tighter">CL<br/>AVA</span></div>';
                  }}
                />
             </div>
          </div>
          <h1 className="text-2xl font-bold text-white mb-1 tracking-wide drop-shadow-lg font-['Cairo']">أكاديمية CLAVA</h1>
        </div>

        {/* Login Form */}
        <div className="bg-white/5 backdrop-blur-xl rounded-[30px] p-6 shadow-2xl border border-white/10 relative overflow-hidden shrink-0">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-purple-400 to-transparent opacity-50"></div>

          <form onSubmit={handleManualLogin} className="space-y-4 mt-2">
            <div className="space-y-1">
              <label className="text-xs text-purple-200 font-bold pr-2">رقم الهاتف</label>
              <div className="relative group">
                <div className="absolute right-4 top-3.5 text-purple-300 group-focus-within:text-white transition-colors"><Phone size={18} /></div>
                <input ref={phoneInputRef} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full bg-black/20 border border-white/10 rounded-2xl px-4 py-3 pr-11 text-right text-lg tracking-wider text-white placeholder-white/20 focus:outline-none focus:bg-black/40 focus:border-purple-500/50 transition-all" placeholder="01xxxxxxxxx" dir="ltr" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-purple-200 font-bold pr-2">كلمة المرور</label>
              <div className="relative group">
                <div className="absolute right-4 top-3.5 text-purple-300 group-focus-within:text-white transition-colors"><Lock size={18} /></div>
                <input ref={passwordInputRef} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-black/20 border border-white/10 rounded-2xl px-4 py-3 pr-11 text-right text-lg tracking-wider text-white placeholder-white/20 focus:outline-none focus:bg-black/40 focus:border-purple-500/50 transition-all" placeholder="••••••" dir="ltr" />
              </div>
            </div>

            {error && (
              <div className="bg-red-500/20 border border-red-500/30 p-2 rounded-xl flex items-center justify-center gap-2 animate-shake">
                 <div className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse"></div>
                 <span className="text-red-100 text-xs font-bold text-center">{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-gradient-to-r from-fuchsia-600 to-violet-600 hover:from-fuchsia-500 hover:to-violet-500 text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-purple-900/40 transition-all active:scale-95 flex items-center justify-center gap-3 group mt-2 border border-white/10 disabled:opacity-60"
            >
              <span className="text-lg">{isSubmitting ? 'جاري التحقق...' : 'دخول'}</span>
              {!isSubmitting && <LogIn size={20} className="group-hover:translate-x-[-2px] transition-transform" />}
            </button>

            {/* Fingerprint Button */}
            <div className="flex justify-center pt-2">
               <button
                  type="button"
                  onClick={handleFingerprintClick}
                  disabled={isSubmitting}
                  className="p-4 rounded-full bg-white/5 border border-white/10 text-violet-300 hover:text-white hover:bg-white/10 hover:border-white/30 transition-all active:scale-95 group shadow-lg disabled:opacity-50"
                  title="الدخول بالبصمة"
                >
                 <Fingerprint size={32} strokeWidth={1.5} className="group-hover:animate-pulse" />
               </button>
            </div>

          </form>
        </div>
        <p className="mt-6 text-center text-purple-200/20 text-[9px] font-semibold tracking-widest shrink-0">POWERED BY CLAVA SYSTEM V 2.1</p>
      </div>
    </div>
  );
};
