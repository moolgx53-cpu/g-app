

import React, { useState, useRef } from 'react';
import { MOCK_STUDENT, LEVEL_CHECKLISTS, DAILY_CHALLENGES } from '../constants';
import { Trophy, Flame, CalendarClock, ChevronLeft, Star, QrCode, Activity, AlertCircle, Snowflake, X, Edit, CheckCircle, Camera, Eye, MessageSquareQuote, CheckCircle2, XCircle, Image as ImageIcon, CreditCard, Send, Download, Medal, PlayCircle, Dumbbell, Video } from 'lucide-react';
import { User, Student, AttendanceRecord, Level, AppNotification } from '../types';
import { isSameDayRecord, getAvatarFallback, estimateDocBytes } from '../utils/helpers';

interface HomeViewProps {
  user?: User;
  view?: string;
  attendanceRecords?: AttendanceRecord[];
  onUpdateUser?: (user: User, newPlainPassword?: string) => Promise<{ ok: boolean; error?: string }> | void;
  onCompleteChallenge?: (points: number, category: string) => void;
  onSendNotification?: (notification: AppNotification) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ user, view, attendanceRecords = [], onUpdateUser, onCompleteChallenge, onSendNotification }) => {
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewSource, setPreviewSource] = useState<'profile' | 'gallery' | null>(null);
  const [showChallengeModal, setShowChallengeModal] = useState(false);

  // --- DAILY CHALLENGE LOGIC ---
  const today = new Date();
  const dayIndex = today.getDay(); // 0 (Sun) - 6 (Sat)
  const monthKey = `${today.getMonth() + 1}-${today.getFullYear()}`;
  
  // Use user data mixed with Student Mock for fields not in User
  // Fix: Explicitly handle array fields to prevent spread undefined issues
  const studentData: Student = { 
      ...MOCK_STUDENT, 
      ...user, 
      id: user?.id || MOCK_STUDENT.id, 
      name: user?.name || MOCK_STUDENT.name, 
      avatar: user?.avatar,
      skills: user?.skills || MOCK_STUDENT.skills // Fallback if user skills undefined
  };
  
  // FIX: Only show rating if it exists on the REAL user object. Do not fallback to Mock data.
  const lastRating = (user as any)?.lastRating;

  const currentLevel: Level = (user as any)?.currentLevel || 'المستوى البرونزي';
  const achievedSkills = (user as any)?.achievedSkills || [];
  
  // Get Streak from Monthly Progress
  const streak = (user as any)?.monthlyProgress?.[monthKey] || 0;

  const levelChallenges = DAILY_CHALLENGES[currentLevel] || DAILY_CHALLENGES['المستوى البرونزي'];
  const todaysChallenge = levelChallenges[dayIndex % levelChallenges.length];
  const lastChallengeDate = (user as any)?.lastChallengeDate;
  const isChallengeDone = isSameDayRecord(lastChallengeDate, today);

  // Determine Next Level and Progress
  let nextLevel: Level | null = null;
  if (currentLevel === 'المستوى البرونزي') nextLevel = 'المستوى الفضي';
  else if (currentLevel === 'المستوى الفضي') nextLevel = 'المستوى الذهبي';

  const nextLevelRequirements = nextLevel ? LEVEL_CHECKLISTS[nextLevel] : [];
  const achievedNextLevelSkills = nextLevelRequirements.filter(skill => achievedSkills.includes(skill.id)).length;
  const totalNextLevelSkills = nextLevelRequirements.length;
  const progressPercent = totalNextLevelSkills > 0 ? Math.round((achievedNextLevelSkills / totalNextLevelSkills) * 100) : 100;

  // Level Styling
  const levelColors = {
      'المستوى البرونزي': 'from-orange-700 to-orange-900 border-orange-400',
      'المستوى الفضي': 'from-slate-500 to-slate-700 border-slate-300',
      'المستوى الذهبي': 'from-yellow-500 to-yellow-700 border-yellow-300',
  };
  const heroGradient = levelColors[currentLevel] || 'from-violet-900 to-fuchsia-900';

  // State for Feedback
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  // Settings State
  const [editUserTarget, setEditUserTarget] = useState<User | null>(null);
  const [editPasswordBuffer, setEditPasswordBuffer] = useState('');
  const [editSuccessMsg, setEditSuccessMsg] = useState('');
  const [editErrorMsg, setEditErrorMsg] = useState('');
  
  // Payment Proof State
  const [paymentProofBuffer, setPaymentProofBuffer] = useState<string | null>(null);
  const [isUploadingPayment, setIsUploadingPayment] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const paymentInputRef = useRef<HTMLInputElement>(null);

  // --- LOGIC: SUBSCRIPTION ---
  const subEndDate = user?.subscriptionEndDate ? new Date(user.subscriptionEndDate) : new Date(today.getFullYear(), today.getMonth() + 1, 0); // Default to end of month if not set
  const daysRemaining = Math.ceil((subEndDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const subStatus = daysRemaining < 0 ? 'منتهي' : daysRemaining <= 3 ? 'أوشك على الانتهاء' : 'نشط';

  // --- LOGIC: ATTENDANCE CALENDAR ---
  const myAttendance = attendanceRecords.flatMap(record => {
      const myRecord = record.attendees.find(a => a.studentId === user?.id);
      if (myRecord) return [{ date: record.date, status: myRecord.status }];
      return [];
  });
  const last7Days = Array.from({length: 7}, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return d;
  }).reverse();

  // --- HANDLERS ---
  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditErrorMsg('');
    if (!editUserTarget || !onUpdateUser) return;
    if (!editUserTarget.name.trim() || !editUserTarget.phone.trim()) {
      setEditErrorMsg('يرجى إدخال الاسم ورقم الهاتف.');
      return;
    }
    if (estimateDocBytes(editUserTarget) > 850_000) {
      setEditErrorMsg('حجم البيانات والصور كبير جداً. يرجى اختيار صورة أصغر.');
      return;
    }
    const res = await onUpdateUser(editUserTarget, editPasswordBuffer || undefined);
    if (res && !res.ok) {
      setEditErrorMsg(res.error || 'تعذر حفظ التعديلات.');
      return;
    }
    setEditSuccessMsg('تم حفظ التعديلات بنجاح! ✅');
    setTimeout(() => { setEditUserTarget(null); setEditSuccessMsg(''); setEditErrorMsg(''); setEditPasswordBuffer(''); }, 1500);
  };
  
  const handleCompleteTask = () => {
      if (!isChallengeDone && onCompleteChallenge) {
          onCompleteChallenge(todaysChallenge.points, todaysChallenge.category);
          setShowChallengeModal(false);
      }
  };

  const processImage = (file: File, callback: (dataUrl: string) => void) => {
    const reader = new FileReader(); reader.onload = (event) => { const img = new Image(); img.onload = () => { const canvas = document.createElement('canvas'); let width = img.width; let height = img.height; const MAX_WIDTH = 400; const MAX_HEIGHT = 400; if (width > height) { if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; } } else { if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; } } canvas.width = width; canvas.height = height; const ctx = canvas.getContext('2d'); if (ctx) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, width, height); ctx.drawImage(img, 0, 0, width, height); callback(canvas.toDataURL('image/jpeg', 0.6)); }}; img.src = event.target?.result as string; }; reader.readAsDataURL(file);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && editUserTarget) {
        processImage(e.target.files[0], (url) => setEditUserTarget({ ...editUserTarget, avatar: url }));
        if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePaymentProofUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          processImage(e.target.files[0], (url) => setPaymentProofBuffer(url));
          if (paymentInputRef.current) paymentInputRef.current.value = '';
      }
  };

  const submitPaymentProof = async () => {
      if (paymentProofBuffer && user && onUpdateUser) {
          const candidate = { ...user, pendingPaymentProof: paymentProofBuffer };
          if (estimateDocBytes(candidate) > 850_000) {
              alert('حجم صورة الإيصال مع بيانات الحساب يتجاوز الحد المسموح. يرجى اختيار صورة أصغر.');
              return;
          }
          await onUpdateUser(candidate);
          setIsUploadingPayment(false);
          setPaymentProofBuffer(null);
          setPaymentSuccess(true);
          setTimeout(() => setPaymentSuccess(false), 3000);
      }
  };

  const submitFeedback = () => {
      if (feedbackRating > 0 && user && onUpdateUser) {
          const newFeedback = { date: new Date().toLocaleDateString('ar-EG'), rating: feedbackRating, comment: feedbackText, type: 'COACH' as 'COACH' };
          const updatedFeedbacks = user.feedbacks ? [...user.feedbacks, newFeedback] : [newFeedback];
          onUpdateUser({ ...user, feedbacks: updatedFeedbacks });
          setFeedbackSent(true);
          
          // Send Notification to Admin
          if (onSendNotification) {
              onSendNotification({
                  id: `feed_${Date.now()}_${user.id}`,
                  title: 'تقييم تدريب جديد 📝',
                  message: `قام ${user.name} بإرسال تقييم للتدريب: ${feedbackRating} نجوم.`,
                  target: 'ADMIN',
                  date: new Date().toLocaleDateString('ar-EG'),
                  timestamp: Date.now(),
                  readBy: []
              });
          }
          
          setTimeout(() => { setFeedbackSent(false); setFeedbackRating(0); setFeedbackText(''); }, 3000);
      }
  };

  const handleDownloadImage = async (url: string) => {
      // 1. Try Web Share API (Best for Mobile Native feel - Android/iOS)
      if (navigator.share) {
          try {
              // Convert Data URI to Blob if needed, or fetch URL
              let blob;
              if (url.startsWith('data:')) {
                  const res = await fetch(url);
                  blob = await res.blob();
              } else {
                  const response = await fetch(url, { mode: 'cors' });
                  blob = await response.blob();
              }

              const file = new File([blob], `oriana_img_${Date.now()}.jpg`, { type: blob.type });
              const data = {
                  files: [file],
                  title: 'صورة من تطبيق ORIANA',
              };

              // Safe check for canShare
              if ((navigator as any).canShare && (navigator as any).canShare(data)) {
                  await navigator.share(data);
                  return; // Success, stop here
              }
          } catch (e) {
              console.log("Share API failed, falling back to legacy download", e);
          }
      }

      // 2. Legacy Download Link (Desktop / Non-sharing Browsers)
      try {
          let blobUrl = url;
          // If it's a remote URL, fetch blob to force download behavior
          if (!url.startsWith('data:') && !url.startsWith('blob:')) {
             const response = await fetch(url, { mode: 'cors' });
             const blob = await response.blob();
             blobUrl = window.URL.createObjectURL(blob);
          }

          const link = document.createElement('a');
          link.href = blobUrl;
          link.download = `oriana_img_${Date.now()}.jpg`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);

          // Cleanup
          if (blobUrl !== url) {
              setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100);
          }

      } catch (error) {
          console.error("Download failed:", error);
          // 3. Last Resort: Open in new tab (or system browser)
          window.open(url, '_blank');
      }
  };

  // --- MODALS ---
  const modalOverlayClass = "fixed inset-0 bg-black/75 flex items-center justify-center z-[100] p-4 backdrop-blur-sm";
  const modalContainerClass = "bg-white dark:bg-dark-800 rounded-[2rem] p-6 w-full max-w-sm animate-pop-in shadow-[0_0_50px_-12px_rgb(124,58,237,0.25)] border border-white/50 dark:border-dark-700";
  const inputClass = "w-full p-3 rounded-2xl border border-gray-100 dark:border-dark-700 bg-gray-50 dark:bg-dark-900 text-sm text-gray-800 dark:text-white focus:bg-white dark:focus:bg-dark-800 focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:focus:ring-violet-900 transition-all outline-none";
  const labelClass = "block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1.5 mr-1";

  const renderImagePreviewModal = () => (
    <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-[200] p-4 backdrop-blur-md" onClick={() => setPreviewImage(null)}>
        <div className="relative max-w-md w-full p-2 animate-pop-in flex items-center justify-center flex-col gap-4" onClick={e => e.stopPropagation()}>
            <div className="relative bg-white dark:bg-dark-800 rounded-2xl p-2 shadow-2xl">
                <img src={previewImage!} alt="Full Size" className="max-w-full max-h-[80vh] rounded-xl object-contain" />
                <button onClick={() => setPreviewImage(null)} className="absolute -top-3 -right-3 bg-white dark:bg-dark-700 text-gray-800 dark:text-white p-2 rounded-full shadow-lg hover:bg-gray-100 dark:hover:bg-dark-600 transition border border-gray-100 dark:border-gray-600">
                    <X size={20} />
                </button>
            </div>
            {previewSource === 'gallery' && (
                <button 
                    onClick={() => handleDownloadImage(previewImage!)}
                    className="bg-white dark:bg-dark-800 text-violet-700 dark:text-violet-400 px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg hover:scale-105 transition-transform"
                >
                    <Download size={20} /> حفظ / مشاركة الصورة
                </button>
            )}
        </div>
    </div>
  );

  const renderChallengeModal = () => (
    <div className={modalOverlayClass} onClick={() => setShowChallengeModal(false)}>
        <div className={modalContainerClass} onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-4">
                <div>
                   <h3 className="font-bold text-lg text-gray-800 dark:text-white">{todaysChallenge.title}</h3>
                   <span className="text-xs font-bold text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-900/30 px-2 py-0.5 rounded-lg">{todaysChallenge.category}</span>
                </div>
                <button onClick={() => setShowChallengeModal(false)}><X size={20} className="text-gray-400 dark:text-gray-500"/></button>
            </div>
            
            <div className="rounded-2xl overflow-hidden mb-4 border border-gray-100 dark:border-dark-700 shadow-sm relative bg-gray-50 dark:bg-dark-900 aspect-video flex items-center justify-center">
                {todaysChallenge.gifUrl ? (
                    <img src={todaysChallenge.gifUrl} alt={todaysChallenge.title} className="w-full h-full object-contain" />
                ) : (
                    <div className="text-center p-4">
                        <ImageIcon size={32} className="text-gray-300 dark:text-dark-600 mx-auto mb-2"/>
                        <p className="text-xs text-gray-400 dark:text-gray-500">صورة توضيحية</p>
                    </div>
                )}
            </div>
            
            <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed mb-6 font-medium border-l-4 border-violet-500 pl-3 bg-gray-50 dark:bg-dark-900 py-2 rounded-r-lg">
                {todaysChallenge.desc}
            </p>
            
            <button 
                onClick={() => setShowChallengeModal(false)} 
                className="w-full bg-gray-100 dark:bg-dark-700 text-gray-600 dark:text-gray-300 py-3 rounded-xl font-bold text-sm hover:bg-gray-200 dark:hover:bg-dark-600"
            >
                إغلاق
            </button>
        </div>
    </div>
  );

  const renderPaymentModal = () => (
      <div className={modalOverlayClass}>
          <div className={modalContainerClass}>
              <div className="flex justify-between items-center mb-4">
                  <h3 className="font-bold text-lg text-gray-800 dark:text-white">تجديد الاشتراك</h3>
                  <button onClick={() => { setIsUploadingPayment(false); setPaymentProofBuffer(null); }} className="text-gray-500 dark:text-gray-400"><X size={18} /></button>
              </div>
              <div className="space-y-4">
                  <div className="bg-orange-50 dark:bg-orange-900/20 p-3 rounded-xl border border-orange-100 dark:border-orange-800 text-orange-700 dark:text-orange-400 text-xs leading-relaxed">
                      يرجى تحويل مبلغ الاشتراك ({user?.subscriptionPrice} ج.م) ثم إرفاق صورة الإيصال هنا. سيتم مراجعة الطلب وتجديد الاشتراك.
                  </div>
                  
                  <div className="border-2 border-dashed border-gray-300 dark:border-dark-600 rounded-2xl p-6 text-center cursor-pointer hover:border-violet-500 hover:bg-violet-50 dark:hover:bg-violet-900/20 transition" onClick={() => paymentInputRef.current?.click()}>
                      {paymentProofBuffer ? (
                          <img src={paymentProofBuffer} className="w-full h-32 object-contain rounded-lg" />
                      ) : (
                          <div className="flex flex-col items-center gap-2 text-gray-400 dark:text-gray-500">
                              <Camera size={32} />
                              <span className="text-xs font-bold">اضغط لإرفاق صورة الإيصال</span>
                          </div>
                      )}
                  </div>
                  <input type="file" ref={paymentInputRef} onChange={handlePaymentProofUpload} accept="image/*" className="hidden" />

                  <button 
                    onClick={submitPaymentProof} 
                    disabled={!paymentProofBuffer}
                    className="w-full bg-violet-600 text-white py-3 rounded-xl font-bold disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-violet-200 dark:shadow-none"
                  >
                      إرسال الطلب
                  </button>
              </div>
          </div>
      </div>
  );

  const renderEditUserModal = () => {
    if (!editUserTarget) return null;
    const avatarSrc = editUserTarget.avatar || getAvatarFallback(editUserTarget.name);

    return (
        <div className={modalOverlayClass}>
            <div className={modalContainerClass}>
                <div className="flex justify-between items-center mb-4 border-b border-gray-100 dark:border-dark-700 pb-4">
                    <h3 className="font-bold text-lg text-gray-800 dark:text-white flex items-center gap-2">
                        <Edit size={20} className="text-violet-600 dark:text-violet-400"/>تعديل البيانات
                    </h3>
                    <button onClick={() => setEditUserTarget(null)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 bg-gray-50 dark:bg-dark-700 p-1 rounded-full"><X size={18}/></button>
                </div>
                {editSuccessMsg && <div className="bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 p-3 rounded-2xl mb-4 text-sm font-bold flex items-center justify-center gap-2 animate-fade-in border border-green-100 dark:border-green-800"><CheckCircle size={18} />{editSuccessMsg}</div>}
                {editErrorMsg && <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-3 rounded-2xl mb-4 text-xs font-bold text-center border border-red-100 dark:border-red-800">{editErrorMsg}</div>}
                <form onSubmit={handleSaveEditUser} className="space-y-4">
                     <div className="flex justify-center mb-4"><div className="relative"><div className="relative cursor-pointer group rounded-full overflow-hidden border-4 border-violet-50 dark:border-dark-700 w-24 h-24" onClick={()=>{setPreviewImage(editUserTarget.avatar||null); setPreviewSource('profile');}}><img src={avatarSrc} className="w-full h-full object-cover"/><div className="absolute inset-0 bg-black/10 flex items-center justify-center opacity-0 group-hover:opacity-100"><Eye className="text-white"/></div></div><button type="button" onClick={()=>fileInputRef.current?.click()} className="absolute bottom-0 right-0 bg-violet-600 text-white p-2 rounded-full border-2 border-white dark:border-dark-800 z-10"><Camera size={16}/></button></div><input type="file" ref={fileInputRef} onChange={handleAvatarChange} accept="image/*" className="hidden"/></div>
                    
                    <div><label className={labelClass}>الاسم</label><input type="text" value={editUserTarget.name} onChange={e => setEditUserTarget({...editUserTarget, name: e.target.value})} className={inputClass} /></div>
                    <div><label className={labelClass}>رقم الهاتف</label><input type="tel" value={editUserTarget.phone} onChange={e => setEditUserTarget({...editUserTarget, phone: e.target.value})} className={inputClass} dir="ltr" /></div>
                    <div><label className={labelClass}>كلمة المرور</label><input type="password" value={editPasswordBuffer} onChange={e => setEditPasswordBuffer(e.target.value)} placeholder="تغيير كلمة المرور (اختياري)" className={inputClass} dir="ltr" /></div>
                    <div className="pt-2 flex gap-3">
                        <button type="button" onClick={() => setEditUserTarget(null)} className="flex-1 bg-gray-100 dark:bg-dark-700 hover:bg-gray-200 dark:hover:bg-dark-600 text-gray-600 dark:text-gray-300 py-3.5 rounded-2xl font-bold text-sm transition-colors">إلغاء</button>
                        <button type="submit" className="flex-1 bg-violet-600 hover:bg-violet-700 text-white py-3.5 rounded-2xl font-bold text-sm shadow-lg shadow-violet-200 dark:shadow-none transition-all active:scale-95">حفظ التغييرات</button>
                    </div>
                </form>
            </div>
        </div>
    );
  };

  if (view === 'settings') {
      return (
          <>
            {previewImage && renderImagePreviewModal()}
            {editUserTarget && renderEditUserModal()}
            <div className="space-y-6">
              <div><h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">إعدادات الحساب ⚙️</h2></div>
              <div className="bg-white dark:bg-dark-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-dark-700 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                      <div className="relative group cursor-pointer" onClick={() => { setPreviewImage(user?.avatar || null); setPreviewSource('profile'); }}>
                          <img src={user?.avatar} alt="" className="w-12 h-12 rounded-full border-2 border-gray-100 dark:border-dark-600 object-cover group-hover:opacity-90 transition"/>
                          <div className="absolute inset-0 rounded-full bg-black/10 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                             <Eye size={14} className="text-white" />
                          </div>
                      </div>
                      <div>
                          <h3 className="font-bold text-gray-800 dark:text-white text-sm">{user?.name}</h3>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{user?.phone}</p>
                      </div>
                  </div>
                  <button onClick={() => user && setEditUserTarget({...user})} className="bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-300 px-4 py-2 rounded-xl font-bold text-xs border border-violet-100 dark:border-violet-900">تعديل بياناتي</button>
              </div>
            </div>
          </>
      );
  }

  // --- HOME VIEW ---
  return (
    <div className="space-y-6">
      
      {previewImage && renderImagePreviewModal()}
      {showChallengeModal && renderChallengeModal()}
      {isUploadingPayment && renderPaymentModal()}
      {editUserTarget && renderEditUserModal()}

      {/* Hero Card with Level Theme */}
      <div className={`bg-gradient-to-br ${heroGradient} rounded-2xl p-5 text-white shadow-xl relative overflow-hidden z-10 transition-colors duration-500`}>
        <div className="absolute top-0 right-0 w-40 h-40 bg-white opacity-10 rounded-full blur-2xl -translate-y-10 translate-x-10 animate-pulse"></div>
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-white opacity-5 rounded-full blur-xl translate-y-5 -translate-x-5"></div>
        
        <div className="flex items-center gap-4 relative z-10 mb-4">
          <div className="relative cursor-pointer group" onClick={() => { setPreviewImage(studentData.avatar || null); setPreviewSource('profile'); }}>
            <img 
              src={studentData.avatar || getAvatarFallback(studentData.name)} 
              alt="Profile" 
              className={`w-20 h-20 rounded-full object-cover border-4 border-white/30 group-hover:border-white transition-all`}
            />
            <div className={`absolute -bottom-2 left-1/2 transform -translate-x-1/2 bg-white ${currentLevel.includes('ذهبي') ? 'text-yellow-600' : currentLevel.includes('فضي') ? 'text-slate-600' : 'text-orange-700'} text-[10px] font-bold px-3 py-0.5 rounded-full shadow-lg whitespace-nowrap`}>
              {currentLevel}
            </div>
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold">{studentData.name}</h2>
            <p className="text-white/70 text-xs mb-3">رقم العضوية: {studentData.id}</p>
          </div>
        </div>

        {/* Level Progress Bar */}
        {nextLevel && (
            <div className="bg-black/20 rounded-xl p-3 backdrop-blur-sm border border-white/10">
                <div className="flex justify-between items-end mb-2">
                    <span className="text-xs font-bold text-white/90">الطريق إلى {nextLevel} 🚀</span>
                    <span className="text-[10px] text-white/70">{achievedNextLevelSkills} / {totalNextLevelSkills} مهارات</span>
                </div>
                <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-white rounded-full transition-all duration-1000" style={{width: `${progressPercent}%`}}></div>
                </div>
            </div>
        )}
      </div>

      {/* Subscription Status */}
      <div className={`p-5 rounded-2xl shadow-sm border dark:border-0 relative overflow-hidden ${
          subStatus === 'نشط' ? 'bg-gradient-to-r from-green-50 to-white border-green-100 dark:from-green-900/20 dark:to-dark-800' :
          subStatus === 'أوشك على الانتهاء' ? 'bg-gradient-to-r from-yellow-50 to-white border-yellow-100 dark:from-yellow-900/20 dark:to-dark-800' :
          'bg-gradient-to-r from-red-50 to-white border-red-100 dark:from-red-900/20 dark:to-dark-800'
      }`}>
          <div className="flex justify-between items-start relative z-10">
              <div>
                  <h3 className={`font-bold text-sm mb-1 ${subStatus==='نشط'?'text-green-700 dark:text-green-400':subStatus==='منتهي'?'text-red-700 dark:text-red-400':'text-yellow-700 dark:text-yellow-400'}`}>حالة الاشتراك</h3>
                  <p className="text-2xl font-bold text-gray-800 dark:text-white mb-1">{subStatus}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">ينتهي في: <span className="font-bold">{subEndDate.toLocaleDateString('ar-EG')}</span></p>
              </div>
              <div className={`p-2 rounded-xl ${subStatus==='نشط'?'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400':subStatus==='منتهي'?'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400':'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400'}`}>
                 <CreditCard size={24} />
              </div>
          </div>
          
          {subStatus !== 'نشط' && !user?.pendingPaymentProof && (
             <button onClick={() => setIsUploadingPayment(true)} className="mt-4 w-full bg-gray-900 dark:bg-dark-700 text-white py-2.5 rounded-xl text-sm font-bold shadow-md hover:bg-black dark:hover:bg-dark-600 transition flex items-center justify-center gap-2">
                 <Camera size={16} /> إرفاق إيصال تجديد الاشتراك
             </button>
          )}
          {user?.pendingPaymentProof && (
              <div className="mt-4 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-300 text-xs p-2 rounded-lg font-bold text-center border border-blue-100 dark:border-blue-800">
                  جاري مراجعة طلب التجديد...
              </div>
          )}
          {paymentSuccess && (
              <div className="mt-4 bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 text-xs p-2 rounded-lg font-bold text-center border border-green-100 dark:border-green-800 animate-fade-in">
                  تم إرسال الإيصال بنجاح!
              </div>
          )}
      </div>
      
      {/* DAILY CHALLENGE CARD */}
      <div className="bg-gradient-to-br from-indigo-900 to-blue-900 rounded-2xl p-5 text-white shadow-xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-32 h-32 bg-white opacity-5 rounded-full -translate-x-10 -translate-y-10"></div>
          <div className="relative z-10">
              <div className="flex justify-between items-center mb-4">
                  <div className="flex items-center gap-2">
                      <div className="bg-white/20 p-2 rounded-lg"><Dumbbell className="text-yellow-400" size={18}/></div>
                      <div>
                          <h3 className="font-bold text-lg">تحدي اليوم المنزلي 🔥</h3>
                          <p className="text-xs text-indigo-200">الاستمرارية هي سر النجاح</p>
                      </div>
                  </div>
                  <div className="bg-indigo-800 px-3 py-1 rounded-full text-[10px] font-bold border border-indigo-700">
                      يوم {streak}/30
                  </div>
              </div>
              
              <div className="bg-white/10 rounded-xl p-4 border border-white/10 backdrop-blur-sm mb-4">
                  <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-bold text-yellow-400 bg-yellow-400/10 px-2 py-0.5 rounded-md border border-yellow-400/20">{todaysChallenge.category}</span>
                      <span className="text-xs font-bold text-white opacity-70">+{todaysChallenge.points} نقطة</span>
                  </div>
                  <h4 className="font-bold text-lg mb-2">{todaysChallenge.title}</h4>
                  
                  {/* Tutorial Button */}
                  <button 
                    onClick={() => setShowChallengeModal(true)}
                    className="w-full mb-3 bg-white/20 hover:bg-white/30 text-white py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 border border-white/20 transition-colors"
                  >
                      <Video size={14} /> شاهد طريقة الأداء 
                  </button>

                  <p className="text-sm text-indigo-100 leading-relaxed mb-3">{todaysChallenge.desc}</p>
                  
                  {isChallengeDone ? (
                      <div className="bg-green-500/20 text-green-300 p-2 rounded-lg text-center text-xs font-bold border border-green-500/30 flex items-center justify-center gap-2">
                          <CheckCircle2 size={16} /> أحسنت! تم إنجاز التحدي
                      </div>
                  ) : (
                      <button onClick={handleCompleteTask} className="w-full bg-yellow-500 hover:bg-yellow-400 text-indigo-900 font-bold py-2.5 rounded-lg text-sm shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2">
                          <PlayCircle size={16} /> تم إنجاز التمرين
                      </button>
                  )}
              </div>
              
              {/* Monthly Streak Progress */}
              <div className="flex items-center gap-2 text-[10px] text-indigo-300 mb-1">
                  <span>التقدم الشهري:</span>
                  <span className="text-white font-bold">{Math.round((streak / 30) * 100)}%</span>
              </div>
              <div className="h-1.5 w-full bg-black/20 rounded-full overflow-hidden mb-2">
                   <div className="h-full bg-gradient-to-r from-green-400 to-emerald-500 rounded-full transition-all duration-1000" style={{width: `${(streak/30)*100}%`}}></div>
              </div>
              {streak >= 30 && <div className="text-center text-xs font-bold text-yellow-400 animate-pulse">🌟 مبروك! لقد حصلت على وسام الالتزام!</div>}
              
              <div className="bg-red-500/20 p-2 rounded-lg text-[10px] text-red-200 flex items-start gap-2 border border-red-500/20">
                  <AlertCircle size={14} className="mt-0.5 shrink-0"/>
                  <span>تنبيه هام: يرجى تنفيذ التمارين في مساحة آمنة خالية من الأثاث. سلامتك أولويتنا!</span>
              </div>
          </div>
      </div>

      {/* Attendance Calendar - PARENT MONITORING */}
      <div className="bg-white dark:bg-dark-800 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-dark-700">
          <h3 className="font-bold text-gray-800 dark:text-white mb-4 flex items-center gap-2"><CalendarClock size={18} className="text-violet-600 dark:text-violet-400"/> سجل الحضور والغياب</h3>
          <div className="flex justify-between items-center gap-1">
              {last7Days.map(dayDate => {
                  const dayKey = `${dayDate.getFullYear()}-${dayDate.getMonth() + 1}-${dayDate.getDate()}`;
                  const record = myAttendance.find(a => isSameDayRecord(a.date, dayDate));
                  const isPresent = record?.status === 'present';
                  const isAbsent = record?.status === 'absent';
                  
                  return (
                      <div key={dayKey} className="flex flex-col items-center gap-1">
                          <span className="text-[10px] text-gray-400 dark:text-gray-500">{dayDate.getDate()}/{dayDate.getMonth() + 1}</span>
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                              isPresent ? 'bg-green-100 border-green-200 text-green-600 dark:bg-green-900/30 dark:border-green-800 dark:text-green-400' :
                              isAbsent ? 'bg-red-100 border-red-200 text-red-600 dark:bg-red-900/30 dark:border-red-800 dark:text-red-400' :
                              'bg-gray-50 border-gray-100 text-gray-300 dark:bg-dark-700 dark:border-dark-600 dark:text-gray-600'
                          }`}>
                              {isPresent ? <CheckCircle2 size={16} /> : isAbsent ? <XCircle size={16} /> : <span className="text-xs">-</span>}
                          </div>
                      </div>
                  );
              })}
          </div>
          <div className="mt-4 flex gap-4 justify-center text-xs text-gray-500 dark:text-gray-400 font-bold">
              <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-green-500"></div> حاضر</span>
              <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-red-500"></div> غائب</span>
          </div>
      </div>

      {/* Private Gallery - EXCLUSIVE CONTENT */}
      <div className="bg-white dark:bg-dark-800 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-dark-700">
          <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-gray-800 dark:text-white flex items-center gap-2"><ImageIcon size={18} className="text-fuchsia-600 dark:text-fuchsia-400"/> معرض الصور الخاص</h3>
              {user?.gallery && user.gallery.length > 0 && <span className="bg-fuchsia-50 dark:bg-fuchsia-900/30 text-fuchsia-600 dark:text-fuchsia-400 px-2 py-0.5 rounded-lg text-[10px] font-bold">{user.gallery.length} صورة</span>}
          </div>
          
          {user?.gallery && user.gallery.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                  {user.gallery.map((img, idx) => (
                      <div key={idx} className="aspect-square rounded-xl overflow-hidden cursor-pointer hover:opacity-90 transition border border-gray-100 dark:border-dark-600" onClick={() => { setPreviewImage(img); setPreviewSource('gallery'); }}>
                          <img src={img} className="w-full h-full object-cover" loading="lazy" />
                      </div>
                  ))}
              </div>
          ) : (
              <div className="text-center py-8 bg-gray-50 dark:bg-dark-700 rounded-2xl border border-dashed border-gray-200 dark:border-dark-600">
                  <p className="text-xs text-gray-400 dark:text-gray-500 font-bold">سيقوم المدرب برفع صور التدريب هنا قريباً 📸</p>
              </div>
          )}
      </div>

      {/* Coach Feedback Section - MODIFIED: Shows actual rating or 'Coming Soon' */}
      <div className="bg-white dark:bg-dark-800 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-dark-700 relative overflow-hidden">
             <div className="absolute top-0 right-0 w-1 h-full bg-yellow-400"></div>
             <h3 className="font-bold text-gray-800 dark:text-white mb-3 flex items-center gap-2">
               <MessageSquareQuote size={18} className="text-violet-600 dark:text-violet-400" />
               تقييم الكابتن
             </h3>
             
             {lastRating ? (
                 <div className="flex items-start gap-3 animate-fade-in">
                     <div className="flex-1">
                         <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{lastRating.date} • {lastRating.coachName}</p>
                         <p className="text-sm font-bold text-gray-700 dark:text-gray-200 leading-relaxed">"{lastRating.note}"</p>
                         <div className="flex gap-1 mt-2">
                             {[...Array(5)].map((_, i) => (
                                 <Star key={i} size={14} className={`${i < lastRating.stars ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200 dark:text-dark-600'}`} />
                             ))}
                         </div>
                     </div>
                 </div>
             ) : (
                 <div className="text-center py-4 opacity-60">
                     <p className="text-xs text-gray-400 dark:text-gray-500 font-bold mb-1">لم يتم تسجيل تقييم بعد</p>
                     <p className="text-[10px] text-gray-400 dark:text-gray-500">سيقوم الكابتن بإضافة التقييم بعد انتهاء الحصة القادمة ⏳</p>
                 </div>
             )}
      </div>

      {/* Monthly Feedback - USER ENGAGEMENT */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-2xl p-5 border border-blue-100 dark:border-blue-900/30">
          <h3 className="font-bold text-gray-800 dark:text-white mb-2 text-sm">رأيك يهمنا! 💬 </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">كيف كان التدريب هذا الشهر؟</p>
          
          {!feedbackSent ? (
              <div className="space-y-3">
                  <div className="flex justify-center gap-2">
                      {[1, 2, 3, 4, 5].map(star => (
                          <button key={star} onClick={() => setFeedbackRating(star)}>
                              <Star size={24} className={`${star <= feedbackRating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300 dark:text-gray-600'}`} />
                          </button>
                      ))}
                  </div>
                  {feedbackRating > 0 && (
                      <div className="animate-fade-in">
                          <textarea 
                              value={feedbackText} 
                              onChange={e => setFeedbackText(e.target.value)} 
                              placeholder="اكتب ملاحظاتك هنا..." 
                              className="w-full p-3 rounded-xl border border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-700 text-gray-800 dark:text-white text-xs focus:outline-none focus:border-blue-400 min-h-[60px]"
                          />
                          <button onClick={submitFeedback} className="w-full mt-2 bg-blue-600 text-white py-2 rounded-xl text-xs font-bold shadow-md">إرسال التقييم</button>
                      </div>
                  )}
              </div>
          ) : (
              <div className="bg-white dark:bg-dark-800 p-3 rounded-xl text-center text-green-600 dark:text-green-400 font-bold text-xs animate-fade-in border border-green-100 dark:border-green-900/30">
                  شكراً لك! تم استلام تقييمك بنجاح.
              </div>
          )}
      </div>

    </div>
  );
};
