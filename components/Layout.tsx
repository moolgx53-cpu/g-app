

import React, { useState, useEffect } from 'react';
import { Home, BarChart2, Calendar, ClipboardList, ShieldCheck, UserPlus, Users, Table2, Megaphone, DollarSign, Settings, Bell, LogOut, Sun, Moon, X, Check, CheckCheck, RefreshCw } from 'lucide-react';
import { NavItem, UserRole, User, AppNotification } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (id: string) => void;
  user: User;
  notifications?: AppNotification[];
  onLogout: () => void;
  onMarkAsRead?: (id: string) => void;
  onMarkAllAsRead?: (ids: string[]) => void;
  onNotificationClick?: (notification: AppNotification) => void; // New Prop
  isDarkMode: boolean;
  toggleTheme: () => void;
  onCheckUpdate?: () => void;
  isCheckingUpdate?: boolean;
  appVersion?: string;
  showWebPushPrompt?: boolean;
  onEnableWebPush?: () => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, activeTab, setActiveTab, user, notifications = [], onLogout, onMarkAsRead, onMarkAllAsRead, onNotificationClick, isDarkMode, toggleTheme, onCheckUpdate, isCheckingUpdate, appVersion, showWebPushPrompt, onEnableWebPush }) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [androidNotifsDisabled, setAndroidNotifsDisabled] = useState(false);
  const [androidSoundMuted, setAndroidSoundMuted] = useState(false);
  const [webPushBannerDismissed, setWebPushBannerDismissed] = useState(false);

  useEffect(() => {
    const checkPermission = () => {
      if (window.Android && typeof window.Android.areNotificationsEnabled === 'function') {
        try {
          const disabled = !window.Android.areNotificationsEnabled();
          setAndroidNotifsDisabled(disabled);
          if (!disabled && typeof window.Android.isNotificationSoundEnabled === 'function') {
            setAndroidSoundMuted(!window.Android.isNotificationSoundEnabled());
          } else {
            setAndroidSoundMuted(false);
          }
        } catch {
          setAndroidNotifsDisabled(false);
          setAndroidSoundMuted(false);
        }
      }
    };
    checkPermission();
    const handleVisibility = () => {
      if (!document.hidden) checkPermission();
    };
    window.addEventListener('focus', checkPermission);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', checkPermission);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // تصفية الإشعارات
  // Added support for targeting notifications to a specific branch (e.g. "فرع الكارما")
  const myNotifications = notifications.filter(n => 
    n.target === 'ALL' || n.target === user.role || n.target === user.id || (user.branch && n.target === user.branch)
  );
  
  // حساب غير المقروء
  const unreadCount = myNotifications.filter(n => !n.isRead).length;

  const handleMarkAll = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (onMarkAllAsRead && unreadCount > 0) {
          const unreadIds = myNotifications.filter(n => !n.isRead).map(n => n.id);
          onMarkAllAsRead(unreadIds);
      }
  };

  // القوائم
  const parentNav: NavItem[] = [
    { id: 'home', label: 'الرئيسية', icon: Home },
    { id: 'progress', label: 'المستوى', icon: BarChart2 },
    { id: 'schedule', label: 'الجدول', icon: Calendar },
  ];

  const coachNav: NavItem[] = [
    { id: 'coach_dash', label: 'مهامي', icon: ClipboardList },
    { id: 'schedule', label: 'حصصي', icon: Calendar },
    { id: 'wallet', label: 'محفظتي', icon: DollarSign },
  ];

  const adminNav: NavItem[] = [
    { id: 'admin_dash', label: 'الرئيسية', icon: ShieldCheck },
    { id: 'members', label: 'الأعضاء', icon: UserPlus },
    { id: 'staff', label: 'الموظفين', icon: Users },
    { id: 'schedules', label: 'الجداول', icon: Table2 },
    { id: 'broadcast', label: 'تنبيهات', icon: Megaphone },
  ];

  const navItems = user.role === UserRole.PARENT ? parentNav : (user.role === UserRole.COACH ? coachNav : adminNav);

  const getRoleLabel = () => {
    if (user.role === UserRole.PARENT) return 'بوابة اللاعب';
    if (user.role === UserRole.COACH) return 'بوابة المدرب';
    return 'بوابة الإدارة العليا';
  };

  const renderImagePreviewModal = () => (
    <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-[200] p-4 backdrop-blur-md" onClick={() => setPreviewImage(null)}>
        <div className="relative max-w-md w-full p-2 animate-pop-in flex items-center justify-center" onClick={e => e.stopPropagation()}>
            <div className="relative bg-white dark:bg-dark-800 rounded-2xl p-2 shadow-2xl">
                <img src={previewImage!} alt="Full Size" className="max-w-full max-h-[80vh] rounded-xl object-contain" />
                <button onClick={() => setPreviewImage(null)} className="absolute -top-3 -right-3 bg-white dark:bg-dark-700 text-gray-800 dark:text-white p-2 rounded-full shadow-lg hover:bg-gray-100 dark:hover:bg-dark-600 transition border border-gray-100 dark:border-gray-600">
                    <X size={20} />
                </button>
            </div>
        </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-dark-900 flex flex-col max-w-md mx-auto shadow-2xl overflow-hidden relative border-x border-gray-200 dark:border-dark-800 transition-colors duration-300">
      
      {previewImage && renderImagePreviewModal()}

      {/* Header Container */}
      <header className="bg-gradient-to-r from-violet-900 to-fuchsia-900 text-white p-4 pt-safe rounded-b-3xl shadow-lg z-50 sticky top-0 relative">
        <div className="flex justify-between items-center mb-2">
          {/* User Info */}
          <div className="flex items-center gap-3">
            <div className="relative cursor-pointer group" onClick={() => setPreviewImage(user.avatar || null)}>
                <img src={user.avatar} alt={user.name} className="w-11 h-11 rounded-full border-2 border-violet-300 p-0.5 bg-violet-900 object-cover" />
                <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-400 border-2 border-violet-900 rounded-full"></span>
            </div>
            <div>
              <h1 className="text-sm font-bold text-white">{user.name}</h1>
              <p className="text-violet-200 text-[10px] opacity-90 bg-white/10 px-2 py-0.5 rounded-full inline-block border border-white/10">
                {getRoleLabel()}
              </p>
            </div>
          </div>
          
          {/* Actions */}
          <div className="flex gap-2 items-center">
            <button onClick={toggleTheme} className="p-2 rounded-full transition-all text-white bg-white/10 hover:bg-white/20">
                {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button onClick={() => setActiveTab('settings')} className={`p-2 rounded-full transition-all text-white ${activeTab === 'settings' ? 'bg-white/20 shadow-inner' : 'bg-white/10 hover:bg-white/20'}`}>
                <Settings size={18} />
            </button>

            {/* Notification Bell Button */}
            <button 
                onClick={(e) => {
                    e.stopPropagation();
                    setShowNotifications(!showNotifications);
                }}
                className={`p-2 rounded-full transition-all text-white relative ${showNotifications ? 'bg-white/20 ring-2 ring-white/30' : 'bg-white/10 hover:bg-white/20'}`}
            >
                <Bell size={18} />
                {unreadCount > 0 && (
                    <span className="absolute top-0 right-0 w-4 h-4 bg-red-500 rounded-full border-2 border-violet-900 text-[9px] flex items-center justify-center font-bold animate-pulse">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            <button onClick={onLogout} className="bg-white/10 hover:bg-red-500/80 p-2 rounded-full transition-all text-white">
                <LogOut size={18} />
            </button>
          </div>
        </div>

        {/* --- Notification Dropdown --- */}
        {showNotifications && (
            <div 
                className="absolute top-[100%] mt-2 left-4 right-4 z-[100] bg-white dark:bg-dark-800 rounded-xl shadow-2xl text-gray-800 dark:text-white overflow-hidden animate-fade-in border border-gray-100 dark:border-dark-700 ring-1 ring-black/5"
                onClick={(e) => e.stopPropagation()} 
            >
                <div className="p-3 border-b border-gray-100 dark:border-dark-700 bg-gray-50 dark:bg-dark-900 flex justify-between items-center">
                    <div className="flex items-center gap-2">
                        <Bell size={14} className="text-violet-600 dark:text-violet-400" />
                        <h3 className="font-bold text-sm text-gray-700 dark:text-gray-300">الإشعارات</h3>
                        {unreadCount > 0 && <span className="bg-red-500 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">{unreadCount} جديد</span>}
                    </div>
                    
                    <div className="flex gap-2">
                         {unreadCount > 0 && (
                             <button onClick={handleMarkAll} className="flex items-center gap-1 text-[10px] bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-300 px-2 py-1 rounded-lg hover:bg-violet-200 dark:hover:bg-violet-900/50 transition">
                                <CheckCheck size={12} /> تحديد الكل
                             </button>
                         )}
                         <button onClick={() => setShowNotifications(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-1 hover:bg-gray-200 dark:hover:bg-dark-700 rounded-full transition"><X size={16} /></button>
                    </div>
                </div>
                
                <div className="max-h-[60vh] overflow-y-auto custom-scrollbar">
                    {myNotifications.length > 0 ? (
                        myNotifications.map(note => {
                          const isRead = note.isRead === true; 
                          
                          // Determine if this is an "interactive" notification that should close the menu and open a modal
                          // feed_ = Feedback, att_report_ = Attendance Report
                          const isActionable = note.id.startsWith('feed_') || note.id.startsWith('att_report_');

                          return (
                            <div 
                              key={note.id} 
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isActionable && onNotificationClick) {
                                    // If it's a report/feedback, CLOSE the menu and open modal
                                    onNotificationClick(note);
                                    setShowNotifications(false);
                                } else if (!isRead && onMarkAsRead) {
                                    // If it's just marking as read, KEEP the menu open for efficiency
                                    onMarkAsRead(note.id);
                                }
                              }}
                              className={`
                                p-4 border-b border-gray-50 dark:border-dark-700 last:border-0 transition-all cursor-pointer relative group
                                ${!isRead 
                                    ? 'bg-violet-50 dark:bg-violet-900/40 border-l-4 border-l-violet-600' 
                                    : 'bg-white dark:bg-dark-800 opacity-80 hover:opacity-100'
                                }
                              `}
                            >
                                <div className="flex justify-between items-start mb-1.5 gap-3">
                                  <div className="flex items-center gap-2.5">
                                     {!isRead && (
                                         <div className="w-2.5 h-2.5 rounded-full bg-red-600 shadow-sm shadow-red-500/50 animate-pulse shrink-0"></div>
                                     )}
                                     <h4 className={`text-sm ${!isRead ? 'font-bold text-gray-900 dark:text-white' : 'font-normal text-gray-500 dark:text-gray-400'}`}>
                                       {note.title}
                                     </h4>
                                  </div>
                                  <span className="text-[10px] text-gray-400 dark:text-gray-500 whitespace-nowrap font-mono">{note.date}</span>
                                </div>
                                <p className={`text-xs leading-relaxed pr-5 ${!isRead ? 'text-gray-800 dark:text-gray-200 font-medium' : 'text-gray-400 dark:text-gray-500'}`}>
                                  {note.message}
                                </p>
                                {/* علامة تأكيد القراءة */}
                                {isRead && <div className="absolute bottom-2 left-2"><Check size={14} className="text-green-500 opacity-50 group-hover:opacity-100 transition-opacity" /></div>}
                                {isActionable && <div className="absolute top-2 left-2 w-2 h-2 rounded-full bg-blue-400 animate-ping opacity-50"></div>}
                            </div>
                          );
                        })
                    ) : (
                        <div className="py-12 text-center text-gray-400 dark:text-gray-500 flex flex-col items-center gap-3">
                            <div className="w-12 h-12 bg-gray-100 dark:bg-dark-700 rounded-full flex items-center justify-center mb-1">
                                <Bell size={20} className="opacity-40" />
                            </div>
                            <p className="text-sm font-medium">لا توجد إشعارات جديدة</p>
                        </div>
                    )}
                </div>

                {onCheckUpdate && (
                  <div className="p-2.5 border-t border-gray-100 dark:border-dark-700 bg-gray-50 dark:bg-dark-900 flex items-center justify-between">
                    <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500" dir="ltr">
                      v{appVersion || '1.0.0'}
                    </span>
                    <button
                      type="button"
                      disabled={isCheckingUpdate}
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowNotifications(false);
                        onCheckUpdate();
                      }}
                      className="flex items-center gap-1.5 text-[11px] font-bold text-violet-600 dark:text-violet-400 hover:underline disabled:opacity-50"
                    >
                      <RefreshCw size={12} className={isCheckingUpdate ? 'animate-spin' : ''} />
                      <span>{isCheckingUpdate ? 'جاري الفحص...' : 'التحقق من التحديثات'}</span>
                    </button>
                  </div>
                )}
            </div>
        )}

      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto pb-24 p-4 no-scrollbar" onClick={() => setShowNotifications(false)}>
        {androidNotifsDisabled && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              window.Android?.openNotificationSettings?.();
            }}
            className="w-full mb-4 bg-amber-50 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 rounded-2xl p-3 text-xs font-bold flex items-center justify-center gap-2 shadow-sm hover:bg-amber-100 dark:hover:bg-amber-900/50 transition"
          >
            <span>🔔 إشعارات الهاتف متوقفة لهذا التطبيق — اضغط هنا لتفعيل الإشعارات وصوت الرنين</span>
          </button>
        )}
        {!androidNotifsDisabled && androidSoundMuted && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              window.Android?.openNotificationChannelSettings?.();
            }}
            className="w-full mb-4 bg-amber-50 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 rounded-2xl p-3 text-xs font-bold flex items-center justify-center gap-2 shadow-sm hover:bg-amber-100 dark:hover:bg-amber-900/50 transition"
          >
            <span>🔇 صوت نغمة الإشعارات متوقف من إعدادات الهاتف — اضغط هنا لتفعيل الصوت</span>
          </button>
        )}
        {showWebPushPrompt && onEnableWebPush && !webPushBannerDismissed && (
          <div className="w-full mb-4 bg-violet-50 dark:bg-violet-900/30 border border-violet-200 dark:border-violet-700 text-violet-900 dark:text-violet-100 rounded-2xl p-2.5 flex items-center gap-2 shadow-sm">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEnableWebPush();
              }}
              className="flex-1 text-xs font-bold text-right hover:opacity-85 transition"
            >
              <span>🔔 فعّل إشعارات الأكاديمية لتصلك تنبيهات الحصص والرسائل — اضغط للتفعيل</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setWebPushBannerDismissed(true);
              }}
              aria-label="إغلاق"
              className="text-violet-500 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-800/40 p-1 rounded-full transition shrink-0"
            >
              <X size={14} />
            </button>
          </div>
        )}
        {children}
      </main>

      {/* Bottom Nav */}
      <nav className="bg-white dark:bg-dark-800 border-t border-gray-100 dark:border-dark-700 fixed bottom-0 w-full max-w-md z-20 pb-safe transition-colors">
        <div className="flex justify-around items-center p-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center p-2 rounded-2xl transition-all duration-300 ${
                  isActive ? 'text-violet-700 dark:text-violet-400 -translate-y-2 bg-violet-50 dark:bg-violet-900/30 shadow-sm' : 'text-gray-400 dark:text-gray-500'
                }`}
              >
                <Icon size={24} strokeWidth={isActive ? 2.5 : 2} />
                <span className={`text-[10px] mt-1 font-bold ${isActive ? 'opacity-100' : 'opacity-0 h-0 overflow-hidden'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};