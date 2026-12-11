
import React, { useState, useEffect, useRef } from 'react';
import { Layout } from './components/Layout';
import { UpdateModal } from './components/UpdateModal';
import { IOSInstallPrompt } from './components/IOSInstallPrompt';
import { HomeView } from './views/HomeView';
import { ProgressView } from './views/ProgressView';
import { ScheduleView } from './views/ScheduleView';
import { LoginView } from './views/LoginView';
import { AdminDash } from './views/AdminDash';
import { CoachDash } from './views/CoachDash';
import { MOCK_USERS, BRANCHES, BADGE_DEFINITIONS, MOCK_STUDENT, GOOGLE_SHEETS_SCRIPT_URL } from './constants';
import { User, ClassSession, AppNotification, UserRole, AttendanceRecord, WalletTransaction, Badge } from './types';
import { db, messaging, firebase } from './firebaseConfig';
import { hashPassword, verifyPassword, stripSensitiveFields, isPasswordHashed } from './services/security';
import { getLocalISODate, isSameDayRecord, parseClassStartMinutes } from './utils/helpers';
import { playNotificationChime, unlockNotificationAudio } from './utils/sound';
import { checkForGitHubUpdate, getInstalledVersions, UpdateInfo } from './services/updateService';
import { canRequestWebPush, isAndroidNative, isIOS } from './utils/pwa';
import { AlertTriangle } from 'lucide-react';

// ============================================================================
// ⚠️ هام جداً: ضع مفتاح VAPID الخاص بك هنا لتفعيل الإشعارات
const FIREBASE_VAPID_KEY: string = "BL76xK9ZYcaxPmTLnEIx5xy5wDENMvw5ARXPePcXcpE16mmK3C6BShfhaDyroy2qgiC5wPAs1JnR7NSyJJx5FCc"; 
// ============================================================================

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState('home');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  
  // State
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [allClasses, setAllClasses] = useState<ClassSession[]>([]);
  
  // Notifications
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);
  const [localReadIds, setLocalReadIds] = useState<string[]>([]); 
  
  // Refs for tracking notification sound logic
  const prevNotificationIdsRef = useRef<Set<string>>(new Set());
  const isFirstLoadRef = useRef(true); 
  
  const [branches, setBranches] = useState<string[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  
  const [newPassword, setNewPassword] = useState('');
  const [showConfetti, setShowConfetti] = useState(false);
  
  const [feedbackTargetUser, setFeedbackTargetUser] = useState<User | null>(null);
  const [attendanceReportTarget, setAttendanceReportTarget] = useState<AttendanceRecord | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<UpdateInfo | null>(null);
  const [updateToast, setUpdateToast] = useState<string | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [webPushPermission, setWebPushPermission] = useState<'prompt' | 'granted' | 'denied' | 'unsupported'>('unsupported');

  const notifiedClassesRef = useRef<Set<string>>(new Set());

  // --- Confirm OTA Load & Automatic GitHub Update Check (Android Native Only) ---
  useEffect(() => {
    try {
      window.Android?.confirmOtaLoaded?.();
    } catch {
      // ignore on web
    }

    if (!isAndroidNative()) return;

    const timer = setTimeout(async () => {
      const res = await checkForGitHubUpdate();
      if (res.updateAvailable && res.update) {
        setAvailableUpdate(res.update);
      }
    }, 2500);

    return () => clearTimeout(timer);
  }, []);

  const showUpdateToastMessage = (msg: string) => {
    setUpdateToast(msg);
    setTimeout(() => setUpdateToast(null), 3500);
  };

  const handleManualCheckUpdate = async () => {
    if (isCheckingUpdate) return;
    setIsCheckingUpdate(true);
    try {
      if (!isAndroidNative()) {
        if ('serviceWorker' in navigator) {
          try {
            const reg = await navigator.serviceWorker.getRegistration();
            await reg?.update();
          } catch {
            // ignore SW update errors
          }
        }
        showUpdateToastMessage('أنت تستخدم أحدث إصدار من نسخة الويب ✅');
        return;
      }

      const res = await checkForGitHubUpdate();
      if (!res.configured) {
        showUpdateToastMessage('لم يتم ربط مستودع GitHub للتحديثات بعد.');
      } else if (res.error) {
        showUpdateToastMessage('تعذر الاتصال بخادم التحديثات. تحقق من الإنترنت.');
      } else if (res.updateAvailable && res.update) {
        setAvailableUpdate(res.update);
      } else {
        showUpdateToastMessage(`التطبيق محدّث على أحدث إصدار (v${res.currentVersion}) ✅`);
      }
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  // --- Initialize & Unlock Audio ---
  useEffect(() => {
     const unlockAudio = () => {
         unlockNotificationAudio().catch(() => {});
     };
     const handleVisibility = () => {
         if (!document.hidden) {
             unlockAudio();
         }
     };
     document.addEventListener('pointerdown', unlockAudio);
     document.addEventListener('click', unlockAudio);
     document.addEventListener('touchstart', unlockAudio);
     document.addEventListener('visibilitychange', handleVisibility);
     return () => {
         document.removeEventListener('pointerdown', unlockAudio);
         document.removeEventListener('click', unlockAudio);
         document.removeEventListener('touchstart', unlockAudio);
         document.removeEventListener('visibilitychange', handleVisibility);
     };
  }, []);

  // --- Dark Mode Logic ---
  useEffect(() => {
    try {
        const storedTheme = localStorage.getItem('theme');
        if (storedTheme === 'dark') {
          setIsDarkMode(true);
          document.documentElement.classList.add('dark');
        } else {
          setIsDarkMode(false);
          document.documentElement.classList.remove('dark');
        }
    } catch (e) { console.warn("Theme error", e); }
  }, []);

  const toggleTheme = () => {
    if (isDarkMode) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
      setIsDarkMode(false);
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
      setIsDarkMode(true);
    }
  };

  // --- Role-Scoped Real-time Sync (only active after login) ---
  useEffect(() => {
    if (!user?.id) {
      setAllUsers([]);
      setAllClasses([]);
      setNotifications([]);
      setNotificationsLoaded(false);
      setBranches([]);
      setTransactions([]);
      setAttendanceRecords([]);
      setLoading(false);
      return;
    }

    if (!db) {
      setGlobalError("Database not initialized");
      setLoading(false);
      return;
    }

    const unsubscribers: Array<() => void> = [];
    setLoading(true);

    try {
      // 1. Always keep current logged-in user synced in real time
      window.Android?.setUserContext?.(user.id, user.role, user.branch || '');
      unsubscribers.push(
        db.collection("users").doc(user.id).onSnapshot(
          (docSnap) => {
            if (docSnap.exists) {
              const freshUser = stripSensitiveFields({ id: docSnap.id, ...docSnap.data() } as User);
              setUser((prev) => (prev && prev.id === freshUser.id ? freshUser : prev));
            }
            setLoading(false);
          },
          (err) => {
            console.error("Current User Sync Error:", err.message);
            setGlobalError(err.message);
            setLoading(false);
          }
        )
      );

      // 2. Role-scoped users listener
      if (user.role === UserRole.ADMIN) {
        unsubscribers.push(
          db.collection("users").onSnapshot((snapshot) => {
            setAllUsers(snapshot.docs.map(doc => stripSensitiveFields({ id: doc.id, ...doc.data() } as User)));
          })
        );
      } else if (user.role === UserRole.COACH) {
        unsubscribers.push(
          db.collection("users").where("role", "==", UserRole.PARENT).onSnapshot((snapshot) => {
            setAllUsers(snapshot.docs.map(doc => stripSensitiveFields({ id: doc.id, ...doc.data() } as User)));
          })
        );
      } else {
        // Parent: only minimal public fields needed for leaderboard
        unsubscribers.push(
          db.collection("users").where("role", "==", UserRole.PARENT).onSnapshot((snapshot) => {
            setAllUsers(
              snapshot.docs.map(doc => {
                const d = doc.data();
                return {
                  id: doc.id,
                  name: d.name,
                  role: d.role,
                  avatar: d.avatar,
                  points: d.points || 0,
                } as User;
              })
            );
          })
        );
      }

      // 3. Classes listener (filtered by branch for Parents)
      const classesQuery =
        user.role === UserRole.PARENT && user.branch
          ? db.collection("classes").where("branch", "==", user.branch)
          : db.collection("classes");
      unsubscribers.push(
        classesQuery.onSnapshot((snapshot) => {
          setAllClasses(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ClassSession)));
        })
      );

      // 4. Notifications listener
      unsubscribers.push(
        db.collection("notifications").onSnapshot((snapshot) => {
          const notes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AppNotification));
          setNotifications(notes.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)));
          setNotificationsLoaded(true);
          if (user.role === UserRole.ADMIN) {
            cleanupExpiredNotifications(notes);
          }
        })
      );

      // 5. Role-specific branches, transactions, attendance
      if (user.role === UserRole.ADMIN) {
        unsubscribers.push(
          db.collection("branches").onSnapshot((snapshot) => {
            setBranches(snapshot.docs.map(doc => doc.data().name));
          })
        );
        unsubscribers.push(
          db.collection("transactions").onSnapshot((snapshot) => {
            setTransactions(
              snapshot.docs
                .map(doc => ({ id: doc.id, ...doc.data() } as WalletTransaction))
                .sort((a, b) => b.timestamp - a.timestamp)
            );
          })
        );
        unsubscribers.push(
          db.collection("attendance").onSnapshot((snapshot) => {
            setAttendanceRecords(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AttendanceRecord)));
          })
        );

        const seedDefaultBranches = async () => {
          try {
            const snapshot = await db.collection("branches").get();
            if (snapshot.size === 0 && BRANCHES) {
              BRANCHES.forEach(b => db.collection("branches").add({ name: b }));
            }
          } catch {
            console.warn("Branch seeding skipped (offline)");
          }
        };
        seedDefaultBranches();
      } else if (user.role === UserRole.COACH) {
        unsubscribers.push(
          db.collection("transactions").where("coachId", "==", user.id).onSnapshot((snapshot) => {
            setTransactions(
              snapshot.docs
                .map(doc => ({ id: doc.id, ...doc.data() } as WalletTransaction))
                .sort((a, b) => b.timestamp - a.timestamp)
            );
          })
        );
        unsubscribers.push(
          db.collection("attendance").where("coachId", "==", user.id).onSnapshot((snapshot) => {
            setAttendanceRecords(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AttendanceRecord)));
          })
        );
      } else {
        unsubscribers.push(
          db.collection("attendance").onSnapshot((snapshot) => {
            setAttendanceRecords(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AttendanceRecord)));
          })
        );
      }
    } catch (err: any) {
      setGlobalError(err.message);
      setLoading(false);
    }

    return () => {
      unsubscribers.forEach(unsub => {
        try { unsub(); } catch { /* ignore */ }
      });
    };
  }, [user?.id, user?.role, user?.branch]);

  const registerWebPushToken = async (userId: string) => {
    if (FIREBASE_VAPID_KEY === "ضع_مفتاح_VAPID_هنا") {
      console.warn("⚠️ إشعارات الويب: لم يتم وضع مفتاح VAPID");
      return;
    }
    if (!messaging) return;

    let serviceWorkerRegistration: ServiceWorkerRegistration | undefined;
    if ('serviceWorker' in navigator) {
      try {
        serviceWorkerRegistration = await navigator.serviceWorker.ready;
      } catch {
        // ignore SW ready failures
      }
    }

    const currentToken = await messaging.getToken({
      vapidKey: FIREBASE_VAPID_KEY,
      serviceWorkerRegistration,
    }).catch(err => console.log('An error occurred while retrieving token. ', err));

    if (currentToken) {
      await db.collection("users").doc(userId).set({
        fcmToken: currentToken,
        platform: isIOS() ? 'ios-pwa' : 'web',
      }, { merge: true });
    }
  };

  // --- NOTIFICATIONS SETUP (Web & Native Bridge) ---
  useEffect(() => {
    if (!user) return;

    const syncAndroidTokenToDB = async (token: string) => {
        try {
            console.log("Syncing Android Token to DB:", token);
            await db.collection("users").doc(user.id).set({ 
                fcmToken: token, 
                platform: 'android' 
            }, { merge: true });
        } catch(e) { console.error("Error syncing android token", e); }
    };

    // 1. Check for token saved in localStorage by index.html script (Native Bridge)
    const storedAndroidToken = localStorage.getItem('android_fcm_token');
    if (storedAndroidToken) {
        syncAndroidTokenToDB(storedAndroidToken);
    }

    // 2. Listen for token updates via custom DOM event & global callback
    const handleTokenEvent = () => {
      const latestToken = localStorage.getItem('android_fcm_token');
      if (latestToken) syncAndroidTokenToDB(latestToken);
    };
    window.addEventListener('android-token-received', handleTokenEvent);

    window.setAndroidToken = (token: string) => {
        localStorage.setItem('android_fcm_token', token);
        syncAndroidTokenToDB(token);
    };

    // 2.5 Active Pull: Request FCM token from Android Java wrapper immediately
    if (window.Android && typeof window.Android.getFCMToken === 'function') {
        try {
            window.Android.getFCMToken();
        } catch(e) { console.warn("Failed to request FCM token from Android", e); }
    }

    // 3. Fallback for Web Push (Only if no Android Token present)
    const setupWebNotifications = async () => {
        try {
            if (!storedAndroidToken && !window.Android) {
                if (!canRequestWebPush()) {
                    setWebPushPermission('unsupported');
                    return;
                }

                if (Notification.permission === 'granted') {
                    setWebPushPermission('granted');
                    await registerWebPushToken(user.id);
                    return;
                }

                if (Notification.permission === 'denied') {
                    setWebPushPermission('denied');
                    return;
                }

                // On iOS PWA, Safari requires Notification.requestPermission() inside a user tap gesture.
                if (isIOS()) {
                    setWebPushPermission('prompt');
                    return;
                }

                const permission = await Notification.requestPermission();
                if (permission === 'granted') {
                    setWebPushPermission('granted');
                    await registerWebPushToken(user.id);
                } else if (permission === 'denied') {
                    setWebPushPermission('denied');
                } else {
                    setWebPushPermission('prompt');
                }
            }
        } catch (error) { console.log('Unable to get permission to notify.', error); }
    };

    setupWebNotifications();

    return () => {
      window.removeEventListener('android-token-received', handleTokenEvent);
    };
  }, [user?.id]);

  const handleEnableWebPush = async () => {
    if (!user || !canRequestWebPush()) return;
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        await registerWebPushToken(user.id);
        setWebPushPermission('granted');
        showUpdateToastMessage('تم تفعيل الإشعارات بنجاح 🔔');
      } else if (permission === 'denied') {
        setWebPushPermission('denied');
        showUpdateToastMessage('تم رفض إذن الإشعارات — يمكنك تفعيله من إعدادات الجهاز.');
      }
    } catch (error) {
      console.log('Unable to request notification permission.', error);
    }
  };

  // Handle Web Foreground Messages
  useEffect(() => {
      if (!messaging) return;
      const unsubscribe = messaging.onMessage((payload) => {
          console.log('Message received in foreground: ', payload);
          // Android Native may send data-only payloads. 
          // We check for title/body in data if notification is missing, though onMessage triggers for both.
          const hasContent = payload.notification || payload.data;
          
          if (hasContent) {
              const title = payload.notification?.title || payload.data?.title || 'أكاديمية ORIANA';
              const body = payload.notification?.body || payload.data?.body || '';
              const notifId = payload.data?.notifId || '';
              if (window.Android?.showNotification && body) {
                  window.Android.showNotification(title, body, notifId);
                  const hasNativeChannelSound =
                      typeof window.Android.isNotificationSoundEnabled === 'function' &&
                      window.Android.isNotificationSoundEnabled();
                  if (!hasNativeChannelSound) {
                      playNotificationChime();
                  }
              } else {
                  playNotificationChime();
              }
          }
      });
      return () => unsubscribe();
  }, []);

  // --- Notification Sound & Alert Logic (In-App) ---
  useEffect(() => {
    if (!notificationsLoaded) return;

    if (isFirstLoadRef.current) {
        notifications.forEach(n => prevNotificationIdsRef.current.add(n.id));
        isFirstLoadRef.current = false;
        return;
    }

    const newNotifications = notifications.filter(n => !prevNotificationIdsRef.current.has(n.id));

    if (newNotifications.length > 0 && user) {
        const relevantNew = newNotifications.filter(n =>
            (n.target === 'ALL' ||
                n.target === user.role ||
                n.target === user.id ||
                (user.branch && n.target === user.branch)) &&
            !(n.readBy && n.readBy.includes(user.id))
        );

        if (relevantNew.length > 0) {
            if (window.Android?.showNotification) {
                relevantNew.forEach((n) => {
                    window.Android?.showNotification?.(n.title, n.message, n.id);
                });
                const hasNativeChannelSound =
                    typeof window.Android.isNotificationSoundEnabled === 'function' &&
                    window.Android.isNotificationSoundEnabled();
                if (!hasNativeChannelSound) {
                    playNotificationChime();
                }
            } else {
                playNotificationChime();
                if ('Notification' in window && Notification.permission === 'granted') {
                    relevantNew.forEach((n) => {
                        const notifOptions: NotificationOptions & { renotify?: boolean } = {
                            body: n.message,
                            icon: '/oriana-icon.png',
                            tag: n.id,
                            silent: false,
                            renotify: true
                        };
                        if (navigator.serviceWorker?.ready) {
                            navigator.serviceWorker.ready
                                .then((reg) => reg.showNotification(n.title, notifOptions))
                                .catch(() => {
                                    try { new Notification(n.title, notifOptions); } catch {}
                                });
                        } else {
                            try { new Notification(n.title, notifOptions); } catch {}
                        }
                    });
                }
            }
        }
    }
    notifications.forEach(n => prevNotificationIdsRef.current.add(n.id));

  }, [notifications, notificationsLoaded, user]);

  const cleanupExpiredNotifications = async (notes: AppNotification[]) => {
      if (!notes.length || user?.role !== UserRole.ADMIN) return;
      const now = Date.now();
      const expiryTime = 48 * 60 * 60 * 1000; // 48 hours
      const expiredNotes = notes.filter(note => {
        const ts = Number(note.timestamp);
        return !ts || isNaN(ts) || now - ts > expiryTime;
      });
      if (expiredNotes.length === 0) return;

      const CHUNK_SIZE = 450;
      for (let i = 0; i < expiredNotes.length; i += CHUNK_SIZE) {
        const chunk = expiredNotes.slice(i, i + CHUNK_SIZE);
        const batch = db.batch();
        chunk.forEach(note => {
          batch.delete(db.collection("notifications").doc(note.id));
        });
        try {
          await batch.commit();
        } catch (e) {
          console.warn("Cleanup batch failed", e);
        }
      }
  };

  useEffect(() => {
    if (!user || (user.role !== UserRole.ADMIN && user.role !== UserRole.COACH)) return;
    const interval = setInterval(() => checkUpcomingClasses(), 60000);
    return () => clearInterval(interval);
  }, [allClasses, user, notifications]);

  const checkUpcomingClasses = async () => {
      if (!user || (user.role !== UserRole.ADMIN && user.role !== UserRole.COACH) || allClasses.length === 0) return;

      const now = new Date();
      const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      const currentDayName = days[now.getDay()];
      const currentTimeInMinutes = now.getHours() * 60 + now.getMinutes();
      const dateIso = getLocalISODate(now);

      for (const session of allClasses) {
          if (session.date !== currentDayName) continue;

          try {
              const sessionTimeInMinutes = parseClassStartMinutes(session.time);
              if (sessionTimeInMinutes === null) continue;
              const diff = sessionTimeInMinutes - currentTimeInMinutes;

              if (diff > 10 && diff <= 15) {
                  const notifKey = `${session.id}_${dateIso}`;
                  const notifId = `remind_${session.id}_${dateIso}`;

                  if (notifiedClassesRef.current.has(notifKey) || notifications.some(n => n.id === notifId)) {
                      continue;
                  }
                  notifiedClassesRef.current.add(notifKey);

                  const notifDoc: AppNotification = {
                      id: notifId,
                      title: 'تذكير بموعد التمرين ⏰',
                      message: `تمرين ${session.title} يبدأ خلال 15 دقيقة في ${session.branch}.`,
                      target: session.branch,
                      date: dateIso,
                      timestamp: Date.now(),
                      readBy: []
                  };

                  const docRef = db.collection("notifications").doc(notifId);
                  let claimedByMe = false;
                  await db.runTransaction(async (tx) => {
                      const snap = await tx.get(docRef);
                      if (!snap.exists) {
                          tx.set(docRef, sanitizeData(notifDoc));
                          claimedByMe = true;
                      }
                  });

                  if (claimedByMe) {
                      await sendPushToTarget(notifDoc);
                  }
              }
          } catch (e) {
              console.error("Error parsing time for class", session.id, e);
          }
      }
  };

  const seedDatabase = async () => {
     try {
        const usersSnapshot = await db.collection("users").limit(1).get();
        if (!usersSnapshot.empty) return;

        const adminUser = MOCK_USERS?.find(u => u.role === UserRole.ADMIN);
        if (adminUser) {
             const fixedAdminId = 'admin_main_account';
             const adminRef = db.collection("users").doc(fixedAdminId);
             const hashedDefaultPassword = await hashPassword('123');

             await adminRef.set({
               ...adminUser,
               id: fixedAdminId,
               phone: '01128508959',
               password: hashedDefaultPassword,
               isTempPassword: true,
               role: UserRole.ADMIN
             });
             console.log("Database seeded with fixed Admin ID");
        }
     } catch(e: any) { console.error("Seeding error", e?.message || e); }
  };

  const authenticateUser = async (phone: string, password: string): Promise<{ user?: User; error?: string }> => {
    const cleanPhone = phone.trim();
    let snap = await db.collection("users").where("phone", "==", cleanPhone).limit(1).get();

    if (snap.empty) {
      const anyUserSnap = await db.collection("users").limit(1).get();
      if (anyUserSnap.empty) {
        await seedDatabase();
        snap = await db.collection("users").where("phone", "==", cleanPhone).limit(1).get();
      }
    }

    if (snap.empty) {
      return { error: 'رقم الهاتف غير مسجل.' };
    }

    const docSnap = snap.docs[0];
    const userData = { id: docSnap.id, ...docSnap.data() } as User;
    const { valid, needsMigration } = await verifyPassword(password, userData.password);

    if (!valid) {
      return { error: 'كلمة المرور غير صحيحة.' };
    }

    if (needsMigration) {
      try {
        const hashed = await hashPassword(password);
        await db.collection("users").doc(userData.id).update({ password: hashed });
      } catch (e) {
        console.warn("Legacy password migration failed:", e);
      }
    }

    return { user: stripSensitiveFields(userData) };
  };

  const authenticateBiometric = async (
    userId: string,
    phone: string,
    enrolledAt: number
  ): Promise<{ user?: User; error?: string }> => {
    const docSnap = await db.collection("users").doc(userId).get();
    if (!docSnap.exists) {
      return { error: 'لم يتم العثور على الحساب. يرجى تسجيل الدخول يدوياً.' };
    }

    const userData = { id: docSnap.id, ...docSnap.data() } as User;
    if (userData.phone !== phone.trim()) {
      return { error: 'فشل الدخول بالبصمة: بيانات الهاتف غير متطابقة.' };
    }

    if (userData.passwordUpdatedAt && userData.passwordUpdatedAt > enrolledAt) {
      return { error: 'فشل الدخول بالبصمة: تم تغيير كلمة المرور. يرجى تسجيل الدخول يدوياً.' };
    }

    return { user: stripSensitiveFields(userData) };
  };

  const handleLogin = (u: User) => {
    prevNotificationIdsRef.current = new Set();
    isFirstLoadRef.current = true;
    setNotificationsLoaded(false);
    setUser(stripSensitiveFields(u));
    if (u.role === UserRole.ADMIN) setActiveTab('admin_dash');
    else if (u.role === UserRole.COACH) setActiveTab('coach_dash');
    else setActiveTab('home');
  };
  const handleLogout = () => {
    window.Android?.clearUserContext?.();
    setUser(null);
    setActiveTab('home');
    setShowConfetti(false);
    prevNotificationIdsRef.current = new Set();
    isFirstLoadRef.current = true;
    setNotificationsLoaded(false);
  };

  const sanitizeData = (data: any): any => {
    if (data === null || data === undefined) return null;
    if (typeof data !== 'object') return data;
    if (data instanceof Date) return data.toISOString();
    if (data.nodeType || (data.nativeEvent && data.target)) return null;
    if (Array.isArray(data)) return data.map(item => sanitizeData(item)).filter(item => item !== undefined);

    const output: any = {};
    Object.keys(data).forEach(key => {
        const value = data[key];
        if (typeof value === 'function' || key.startsWith('_') || value === undefined) return;
        const cleanedValue = sanitizeData(value);
        if (cleanedValue !== undefined) output[key] = cleanedValue;
    });
    return output;
  };

  const handleUpdateUser = async (u: User, newPlainPassword?: string): Promise<{ ok: boolean; error?: string }> => {
    const cleanPhone = u.phone?.trim();
    if (cleanPhone) {
      const existingSnap = await db.collection("users").where("phone", "==", cleanPhone).get();
      const duplicate = existingSnap.docs.find(d => d.id !== u.id);
      if (duplicate) {
        return { ok: false, error: 'رقم الهاتف مسجل بالفعل لمستخدم آخر.' };
      }
      u = { ...u, phone: cleanPhone };
    }

    const cleanUser = sanitizeData(u);
    if (!cleanUser) return { ok: false, error: 'بيانات غير صالحة.' };

    if (newPlainPassword && newPlainPassword.trim().length > 0) {
      cleanUser.password = await hashPassword(newPlainPassword);
      cleanUser.passwordUpdatedAt = Date.now();
    } else if (cleanUser.password && !isPasswordHashed(cleanUser.password)) {
      cleanUser.password = await hashPassword(cleanUser.password);
      cleanUser.passwordUpdatedAt = Date.now();
    } else {
      delete cleanUser.password;
    }

    try {
      await db.collection("users").doc(u.id).update(cleanUser);
      if (user && user.id === u.id) {
        setUser(stripSensitiveFields(cleanUser));
      }
      return { ok: true };
    } catch (e: any) {
      console.error("User update failed", e?.message || "Unknown error");
      return { ok: false, error: 'فشل حفظ التعديلات.' };
    }
  };

  const handleForcePasswordChange = async (e: React.FormEvent) => {
      e.preventDefault();
      if (newPassword.length < 4 || !user) return;
      const res = await handleUpdateUser({ ...user, isTempPassword: false }, newPassword);
      if (res.ok) {
        setNewPassword('');
      }
  };

  const handleAddUser = async (u: User) => {
    const dataToSave = sanitizeData(u);
    if (dataToSave?.password && !isPasswordHashed(dataToSave.password)) {
      dataToSave.password = await hashPassword(dataToSave.password);
      dataToSave.passwordUpdatedAt = Date.now();
    }
    await db.collection("users").doc(u.id).set(dataToSave);
  };
  const handleDeleteUser = async (id: string) => await db.collection("users").doc(id).delete();
  const handleAddClass = async (c: ClassSession) => await db.collection("classes").doc(c.id).set(sanitizeData(c));
  const handleUpdateClass = async (c: ClassSession) => await db.collection("classes").doc(c.id).update(sanitizeData(c));
  const handleDeleteClass = async (id: string) => await db.collection("classes").doc(id).delete();
  
  const sendPushToTarget = async (n: AppNotification) => {
    const tokenSet = new Set<string>();

    try {
      if (n.target === 'ALL') {
        const snap = await db.collection("users").get();
        snap.docs.forEach(doc => {
          const t = doc.data()?.fcmToken;
          if (typeof t === 'string' && t.trim()) tokenSet.add(t.trim());
        });
      } else if (n.target === 'COACH' || n.target === 'PARENT' || n.target === 'ADMIN') {
        const snap = await db.collection("users").where("role", "in", [n.target, n.target.toLowerCase()]).get();
        snap.docs.forEach(doc => {
          const t = doc.data()?.fcmToken;
          if (typeof t === 'string' && t.trim()) tokenSet.add(t.trim());
        });
      } else {
        const singleDoc = await db.collection("users").doc(n.target).get();
        if (singleDoc.exists) {
          const t = singleDoc.data()?.fcmToken;
          if (typeof t === 'string' && t.trim()) tokenSet.add(t.trim());
        } else {
          const branchSnap = await db.collection("users").where("branch", "==", n.target).get();
          branchSnap.docs.forEach(doc => {
            const t = doc.data()?.fcmToken;
            if (typeof t === 'string' && t.trim()) tokenSet.add(t.trim());
          });
        }
      }
    } catch (err) {
      console.warn("Firestore token lookup fallback to memory:", err);
      allUsers.forEach(u => {
        if (!u.fcmToken) return;
        if (
          n.target === 'ALL' ||
          u.role === n.target ||
          u.id === n.target ||
          u.branch === n.target
        ) {
          tokenSet.add(u.fcmToken);
        }
      });
    }

    const targetTokens = Array.from(tokenSet);

    if (targetTokens.length > 0) {
      try {
        const payload = {
          action: "sendPushNotification",
          tokens: targetTokens,
          title: n.title,
          body: n.message,
          notifId: n.id,
          channelId: "clava_alerts_v3",
          sound: "clava_notification",
          priority: "high"
        };

        await fetch(GOOGLE_SHEETS_SCRIPT_URL, {
          method: "POST",
          mode: "no-cors",
          headers: {
            "Content-Type": "text/plain;charset=utf-8"
          },
          body: JSON.stringify(payload)
        });
        console.log("FCM Push sent via Apps Script Proxy");
      } catch (err) {
        console.error("Apps Script FCM Proxy Send Failed:", err);
      }
    }
  };

  const handleSendNotification = async (n: AppNotification) => {
    await db.collection("notifications").doc(n.id).set(sanitizeData({ ...n, readBy: [], timestamp: Date.now() }));
    await sendPushToTarget(n);
  };
  
  const handleMarkAsRead = async (notifId: string) => {
     setLocalReadIds(prev => [...prev, notifId]);
     if (user) {
        try {
          if (notifId.startsWith('att_report_')) {
              await db.collection("notifications").doc(notifId).delete();
          } else {
              await db.collection("notifications").doc(notifId).set({ 
                  readBy: firebase.firestore.FieldValue.arrayUnion(user.id) 
              }, { merge: true });
          }
        } catch (error) { console.error("DB Update failed", error); }
     }
  };

  const handleMarkAllAsRead = async (notificationIds: string[]) => {
      if (!user || notificationIds.length === 0) return;
      setLocalReadIds(prev => [...prev, ...notificationIds]);
      const batch = db.batch();
      notificationIds.forEach(id => {
          const ref = db.collection("notifications").doc(id);
          if (id.startsWith('att_report_')) {
              batch.delete(ref);
          } else {
              batch.set(ref, { readBy: firebase.firestore.FieldValue.arrayUnion(user.id) }, { merge: true });
          }
      });
      try { await batch.commit(); } catch (error) { console.error("Batch update failed", error); }
  };
  
  const handleNotificationClick = async (notif: AppNotification) => {
    handleMarkAsRead(notif.id);
    if (notif.id.startsWith('feed_')) {
       const parts = notif.id.split('_');
       if (parts.length >= 3) {
           const userId = parts.slice(2).join('_'); 
           const targetUser = allUsers.find(u => u.id === userId);
           if (targetUser) { setActiveTab('admin_dash'); setFeedbackTargetUser(targetUser); }
       }
    }
    else if (notif.id.startsWith('att_report_')) {
        const recordId = notif.id.replace('att_report_', '');
        let record = attendanceRecords.find(r => r.id === recordId);
        if (!record) {
            try {
                const docRef = db.collection("attendance").doc(recordId);
                const docSnap = await docRef.get();
                if (docSnap.exists) {
                    record = { id: docSnap.id, ...docSnap.data() } as AttendanceRecord;
                    setAttendanceRecords(prev => [...prev, record!]);
                }
            } catch (error) { console.error("Error fetching attendance record:", error); }
        }
        if (record) { setActiveTab('admin_dash'); setAttendanceReportTarget(record); } 
    }
  };

  const handleAddTransaction = async (t: WalletTransaction) => await db.collection("transactions").doc(t.id).set(sanitizeData(t));
  const handleSaveAttendance = async (r: AttendanceRecord) => await db.collection("attendance").doc(r.id).set(sanitizeData(r));
  
  const handleCompleteChallenge = async (points: number, category: string) => {
      if (!user) return;
      const today = new Date();
      const todayStr = getLocalISODate(today);
      const monthKey = `${today.getMonth() + 1}-${today.getFullYear()}`;
      
      if (isSameDayRecord(user.lastChallengeDate, today)) return;

      const currentMonthlyStreak = user.monthlyProgress?.[monthKey] || 0;
      const newStreak = currentMonthlyStreak + 1;
      const updatedMonthlyProgress = { ...(user.monthlyProgress || {}), [monthKey]: newStreak };
      const newPoints = (user.points || 0) + points;
      let currentSkills = user.skills && user.skills.length > 0 ? user.skills : MOCK_STUDENT.skills;
      let updatedSkills = currentSkills.map(s => ({ ...s }));
      updatedSkills = updatedSkills.map((s: any) => {
          if (s.category.includes(category) || category.includes(s.category) || s.name === category) {
              return { ...s, progress: Math.min(100, s.progress + 5) };
          }
          return s;
      });

      const updatedUserTemplate: User = { 
          ...user, monthlyProgress: updatedMonthlyProgress, dailyChallengeStreak: newStreak, 
          points: newPoints, lastChallengeDate: todayStr, badges: user.badges || [], skills: updatedSkills 
      };
      let updatedUser = sanitizeData(updatedUserTemplate);

      let badgeAwarded = false;
      for (const def of BADGE_DEFINITIONS) {
          if (newStreak === def.days) {
              const newBadge: Badge = {
                  id: `badge_${def.days}_${monthKey}_${Date.now()}`, name: def.name, icon: def.icon, description: def.desc, earnedDate: todayStr
              };
              updatedUser.badges = [...(updatedUser.badges || []), newBadge];
              badgeAwarded = true;
              const notif: AppNotification = {
                  id: `notif_badge_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
                  title: 'مبروك! إنجاز جديد 🏅',
                  message: `أحسنت! لقد حصلت على ${def.name} (${newStreak} يوم في شهر ${today.getMonth()+1}).`,
                  target: user.id, date: todayStr, timestamp: Date.now(),
              };
              await handleSendNotification(notif);
          }
      }

      if (badgeAwarded) { setShowConfetti(true); setTimeout(() => setShowConfetti(false), 5000); }
      await handleUpdateUser(updatedUser);
  };

  const handleAddBranch = async (n: string) => await db.collection("branches").add({ name: n });
  const handleDeleteBranch = async (name: string) => {
      try {
          const classesQuery = db.collection("classes").where("branch", "==", name);
          const classesSnapshot = await classesQuery.get();
          const batch = db.batch();
          classesSnapshot.docs.forEach(docSnap => batch.delete(docSnap.ref));
          
          const q = db.collection("branches").where("name", "==", name);
          const querySnapshot = await q.get();
          querySnapshot.docs.forEach((doc) => { batch.delete(doc.ref); });
          await batch.commit();
      } catch (error) { console.error("Error deleting branch", error); }
  };

  const getProcessedNotifications = () => {
    return notifications.map(note => ({
        ...note,
        isRead: (user && note.readBy && note.readBy.includes(user.id)) || localReadIds.includes(note.id) || (note.isRead === true) 
    }));
  };

  const renderContent = () => {
    if (globalError) return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-dark-900 p-10 text-center">
            <div className="bg-red-50 dark:bg-red-900/20 p-6 rounded-2xl border border-red-100 dark:border-red-900">
                <AlertTriangle size={40} className="text-red-500 mx-auto mb-4" />
                <h3 className="text-lg font-bold text-red-600 dark:text-red-400 mb-2">تعذر الاتصال بالخادم</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.</p>
                <button onClick={() => window.location.reload()} className="bg-red-600 text-white px-6 py-2 rounded-xl font-bold">تحديث الصفحة</button>
            </div>
            <p className="mt-8 text-xs text-gray-400">{typeof globalError === 'string' ? globalError : "Unknown Error"}</p>
        </div>
    );
    
    if (loading) return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-[#12071E] via-[#1E0C34] to-[#2D1148] text-white p-6">
        <img
          src="/oriana-logo-animated.webp"
          alt="ORIANA Academy"
          style={{
            maskImage: 'radial-gradient(ellipse 50% 50% at 50% 50%, #000 80%, transparent 99%)',
            WebkitMaskImage: 'radial-gradient(ellipse 50% 50% at 50% 50%, #000 80%, transparent 99%)',
          }}
          className="w-56 h-56 object-contain mb-3"
          onError={(e) => {
            const img = e.currentTarget;
            if (!img.dataset.fallbackApplied) {
              img.dataset.fallbackApplied = '1';
              img.src = '/oriana-logo-dark.png';
            }
          }}
        />
        <p className="text-sm font-bold text-purple-200/90 animate-pulse">جاري التحميل...</p>
      </div>
    );
    if (!user) return <LoginView onLogin={handleLogin} onAuthenticate={authenticateUser} onBiometricAuthenticate={authenticateBiometric} />;
    
    if (user.isTempPassword) {
        return (
            <div className="min-h-screen flex items-center justify-center p-6 bg-gray-50">
                <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-sm text-center">
                    <h2 className="text-xl font-bold mb-4">تغيير كلمة المرور</h2>
                    <form onSubmit={handleForcePasswordChange}>
                        <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full p-3 border rounded-lg mb-4 text-center" placeholder="كلمة المرور الجديدة"/>
                        <button type="submit" disabled={newPassword.length < 4} className="w-full bg-violet-600 text-white py-3 rounded-lg font-bold">تحديث</button>
                    </form>
                </div>
            </div>
        );
    }

    const commonProps = { 
        user, 
        notifications: getProcessedNotifications(), 
        activeTab, setActiveTab, onLogout: handleLogout, onMarkAsRead: handleMarkAsRead, isDarkMode, toggleTheme,
        onMarkAllAsRead: handleMarkAllAsRead,
        onNotificationClick: handleNotificationClick,
        onCheckUpdate: handleManualCheckUpdate,
        isCheckingUpdate,
        appVersion: getInstalledVersions().webVersion,
        showWebPushPrompt: webPushPermission === 'prompt',
        onEnableWebPush: handleEnableWebPush
    };
    
    return (
      <Layout {...commonProps}>
        {showConfetti && <div className="fixed inset-0 z-50 pointer-events-none text-6xl flex items-center justify-center">🎉</div>}
        {user.role === UserRole.PARENT && (
             activeTab === 'settings' ? <HomeView user={user} view="settings" onUpdateUser={handleUpdateUser} onSendNotification={handleSendNotification} /> :
             activeTab === 'schedule' ? <ScheduleView schedule={allClasses} user={user} /> :
             activeTab === 'progress' ? <ProgressView user={user} allUsers={allUsers} /> :
             <HomeView user={user} attendanceRecords={attendanceRecords} onUpdateUser={handleUpdateUser} onCompleteChallenge={handleCompleteChallenge} onSendNotification={handleSendNotification} />
        )}
        {user.role === UserRole.COACH && <CoachDash schedule={allClasses} user={user} allUsers={allUsers} transactions={transactions} view={activeTab} onUpdateUser={handleUpdateUser} onSaveAttendance={handleSaveAttendance} onSendNotification={handleSendNotification} />}
        {user.role === UserRole.ADMIN && <AdminDash activeTab={activeTab} currentUser={user} allUsers={allUsers} notifications={notifications} classes={allClasses} branches={branches} transactions={transactions} attendanceRecords={attendanceRecords} onUpdateUser={handleUpdateUser} onAddUser={handleAddUser} onDeleteUser={handleDeleteUser} onSendNotification={handleSendNotification} onAddClass={handleAddClass} onUpdateClass={handleUpdateClass} onDeleteClass={handleDeleteClass} onAddBranch={handleAddBranch} onDeleteBranch={handleDeleteBranch} onAddTransaction={handleAddTransaction} onNavigate={setActiveTab} feedbackTarget={feedbackTargetUser} onCloseFeedback={() => setFeedbackTargetUser(null)} attendanceReportTarget={attendanceReportTarget} onCloseAttendanceReport={() => setAttendanceReportTarget(null)} />}
      </Layout>
    );
  }

  return (
    <>
      {availableUpdate && (
        <UpdateModal update={availableUpdate} onClose={() => setAvailableUpdate(null)} />
      )}
      {updateToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[250] bg-gray-900/95 text-white text-xs font-bold px-4 py-2.5 rounded-2xl shadow-xl border border-white/10 animate-fade-in whitespace-nowrap">
          {updateToast}
        </div>
      )}
      {renderContent()}
      <IOSInstallPrompt />
    </>
  );
}
