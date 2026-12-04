

import React, { useState, useRef, useEffect } from 'react';
import { GROUP_STUDENTS, LEVEL_CHECKLISTS } from '../constants';
import { CalendarCheck, Check, AlertTriangle, Clock, Wallet, FileWarning, ChevronDown, Star, Edit, X, CheckCircle, Camera, Eye, Users, UserCheck, UserX, ClipboardList, Bell, Calendar, TrendingUp, TrendingDown, DollarSign, MapPin, ChevronLeft, ChevronRight, Activity, Medal, Trophy } from 'lucide-react';
import { Student, ClassSession, User, UserRole, AttendanceRecord, WalletTransaction, Level, AppNotification } from '../types';
import { CustomSelect } from '../components/CustomSelect';
import { sendRowsSequentiallyToGoogleSheet } from '../services/googleSheets';
import { WEEKDAY_ORDER, getLocalISODate, getMonthKey, parseClassStartMinutes, calculateCoachSalarySummary, getAvatarFallback } from '../utils/helpers';

interface CoachDashProps {
    schedule?: ClassSession[];
    user?: User;
    allUsers?: User[];
    transactions?: WalletTransaction[];
    view?: string;
    onUpdateUser?: (user: User, newPlainPassword?: string) => Promise<{ ok: boolean; error?: string }> | void;
    onSaveAttendance?: (record: AttendanceRecord) => Promise<void>;
    onSendNotification?: (notification: AppNotification) => void;
}

export const CoachDash: React.FC<CoachDashProps> = ({ schedule = [], user, allUsers = [], transactions = [], view, onUpdateUser, onSaveAttendance, onSendNotification }) => {
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<Record<string, boolean>>({});
  const [ratings, setRatings] = useState<Record<string, { stars: number, note: string }>>({});
  const [hasSaved, setHasSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  // Settings State
  const [editUserTarget, setEditUserTarget] = useState<User | null>(null);
  const [editPasswordBuffer, setEditPasswordBuffer] = useState('');
  const [editSuccessMsg, setEditSuccessMsg] = useState('');
  const [editErrorMsg, setEditErrorMsg] = useState('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Level Assessment State
  const [assessmentTarget, setAssessmentTarget] = useState<User | null>(null);
  const [assessmentChecklist, setAssessmentChecklist] = useState<string[]>([]);
  const [showCelebration, setShowCelebration] = useState(false);

  // Filter schedule
  const mySchedule = schedule.filter(s => s.coachId === user?.id || s.coach === user?.name);
  const getCurrentDayName = () => ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][new Date().getDay()];
  const currentDayName = getCurrentDayName();
  const todaysClasses = mySchedule.filter(s => s.date === currentDayName);

  // --- FILTER TRANSACTIONS FOR THIS COACH ONLY ---
  const myTransactions = transactions.filter(t => t.coachId === user?.id);

  useEffect(() => {
      if (mySchedule.length > 0 && !selectedClassId) {
          if (todaysClasses.length > 0) setSelectedClassId(todaysClasses[0].id);
          else setSelectedClassId(mySchedule[0].id);
      }
  }, [mySchedule, todaysClasses, selectedClassId]);

  const selectedSession = mySchedule.find(s => s.id === selectedClassId);
  
  const getBranchStudents = (): Student[] => {
      if (!selectedSession) return [];
      const branchStudentsFromDB = allUsers.filter(u => u.role === UserRole.PARENT && u.branch === selectedSession.branch);
      return branchStudentsFromDB.map(u => ({
          id: u.id, name: u.name, level: 'عام', points: 0, attendanceRate: 100,
          subscriptionStatus: 'active', medicalNotes: null, skills: [], badges: [], nextClass: '', ...u 
      }));
  };

  const currentStudents = getBranchStudents();

  // Fix: Ensure attendance state is initialized for all students to avoid negative absent count
  useEffect(() => {
      if (currentStudents.length > 0) {
          const initialStatus: Record<string, boolean> = {};
          currentStudents.forEach(s => { 
              // Initialize as PRESENT by default (true) or whatever previous state was
              if (attendance[s.id] === undefined) initialStatus[s.id] = true; 
          });
          setAttendance(prev => ({ ...prev, ...initialStatus }));
      }
      setHasSaved(false);
  }, [selectedClassId, currentStudents.length]); 

  const handleToggleAttendance = (studentId: string, status: boolean) => {
    setAttendance(prev => ({ ...prev, [studentId]: status })); setHasSaved(false);
  };

  const handleRatingChange = (studentId: string, stars: number) => setRatings(prev => ({ ...prev, [studentId]: { stars, note: prev[studentId]?.note || '' } }));
  const handleNoteChange = (studentId: string, note: string) => setRatings(prev => ({ ...prev, [studentId]: { stars: prev[studentId]?.stars || 0, note } }));

  const handleSubmitAttendance = async () => {
      if (!selectedSession || !user || !onSaveAttendance) return;
      setIsSaving(true);

      const isoToday = getLocalISODate();
      const attendeesList = currentStudents.map(s => ({
          studentId: s.id,
          studentName: s.name,
          status: attendance[s.id] ? 'present' : 'absent' as 'present' | 'absent',
          rating: ratings[s.id]?.stars || null, 
          note: ratings[s.id]?.note || null 
      }));
      
      const recordId = `att_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      const record: AttendanceRecord = {
          id: recordId,
          classId: selectedSession.id,
          className: selectedSession.title,
          coachId: user.id,
          branch: selectedSession.branch || null,
          date: isoToday,
          timestamp: Date.now(),
          attendees: attendeesList
      };

      await onSaveAttendance(record);

      // --- Log sequentially to Google Sheets to avoid appendRow race conditions ---
      const sheetRows = attendeesList.map(student => ([
          record.date,
          selectedSession.title,
          selectedSession.branch,
          user.name,
          student.studentName,
          student.status === 'present' ? 'حاضر' : 'غائب',
          student.rating || '',
          student.note || ''
      ]));
      sendRowsSequentiallyToGoogleSheet('Attendance', sheetRows).catch(err => console.error('Sheets sync error:', err));

      // UPDATE USERS & NOTIFICATIONS
      if (onSendNotification) {
          const presentCount = attendeesList.filter(a => a.status === 'present').length;
          const absentCount = attendeesList.filter(a => a.status === 'absent').length;
          
          onSendNotification({
              id: `att_report_${recordId}`,
              title: `تقرير حضور جديد 📝`,
              message: `قام كابتن ${user.name} بتسجيل الحضور لمجموعة "${selectedSession.title}".\n✅ حضور: ${presentCount}\n❌ غياب: ${absentCount}\n📍 الفرع: ${selectedSession.branch}`,
              target: 'ADMIN',
              date: isoToday,
              timestamp: Date.now(),
              readBy: []
          });
      }

      for (const attendee of attendeesList) {
          if (attendee.rating && attendee.rating > 0) {
              const studentUser = allUsers.find(u => u.id === attendee.studentId);
              if (studentUser) {
                  const newRating = {
                      stars: attendee.rating,
                      note: attendee.note || '',
                      date: isoToday,
                      coachName: user.name
                  };
                  
                  const updatedStudent = { ...studentUser, lastRating: newRating };
                  if (onUpdateUser) await onUpdateUser(updatedStudent);

                  if (onSendNotification) {
                      onSendNotification({
                          id: `rate_${Date.now()}_${attendee.studentId}_${Math.random().toString(36).substr(2, 5)}`,
                          title: 'تقييم جديد من الكابتن 🌟',
                          message: `قام كابتن ${user.name} بتقييم أدائك اليوم: ${attendee.rating} نجوم. ${attendee.note ? `"${attendee.note}"` : ''}`,
                          date: isoToday,
                          target: attendee.studentId,
                          timestamp: Date.now(),
                          readBy: []
                      });
                  }
              }
          }
      }

      setIsSaving(false);
      setHasSaved(true);
      setTimeout(() => setHasSaved(false), 3000);
  };

  // --- ASSESSMENT LOGIC ---
  const openAssessmentModal = (student: User) => {
      setAssessmentTarget(student);
      setAssessmentChecklist(student.achievedSkills || []);
      setShowCelebration(false);
  };

  const toggleSkill = (skillId: string) => {
      if (assessmentChecklist.includes(skillId)) {
          setAssessmentChecklist(prev => prev.filter(id => id !== skillId));
      } else {
          setAssessmentChecklist(prev => [...prev, skillId]);
      }
  };

  const submitAssessment = () => {
      if (!assessmentTarget || !onUpdateUser) return;
      
      const currentLevel: Level = assessmentTarget.currentLevel || 'المستوى البرونزي';
      let nextLevel: Level | null = null;
      if (currentLevel === 'المستوى البرونزي') nextLevel = 'المستوى الفضي';
      else if (currentLevel === 'المستوى الفضي') nextLevel = 'المستوى الذهبي';

      if (!nextLevel) { // Already Gold
          onUpdateUser({ ...assessmentTarget, achievedSkills: assessmentChecklist });
          setAssessmentTarget(null);
          return;
      }

      const requirements = LEVEL_CHECKLISTS[nextLevel];
      const passedCount = requirements.filter(r => assessmentChecklist.includes(r.id)).length;
      const percentage = (passedCount / requirements.length) * 100;

      if (percentage >= 80) {
          // Promote!
          onUpdateUser({ ...assessmentTarget, currentLevel: nextLevel, achievedSkills: assessmentChecklist });
          setShowCelebration(true);
      } else {
          // Just save progress
          onUpdateUser({ ...assessmentTarget, achievedSkills: assessmentChecklist });
          setAssessmentTarget(null);
      }
  };

  const closeAssessmentModal = () => {
      setAssessmentTarget(null);
      setShowCelebration(false);
  };

  // Monthly Finance Calc (consistent across Coach & Admin, includes CLASS_FEE)
  const currentMonthKey = getMonthKey();
  const salarySummary = user
    ? calculateCoachSalarySummary(user, transactions, currentMonthKey)
    : { baseSalary: 0, classFees: 0, bonuses: 0, deductions: 0, netSalary: 0, filteredTransactions: myTransactions };
  const totalBonuses = salarySummary.bonuses;
  const totalDeductions = salarySummary.deductions;
  const totalClassFees = salarySummary.classFees;
  const currentSalary = salarySummary.netSalary;
  const monthlyTransactions = salarySummary.filteredTransactions;

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditErrorMsg('');
    if (!editUserTarget || !onUpdateUser) return;
    if (!editUserTarget.name.trim() || !editUserTarget.phone.trim()) {
      setEditErrorMsg('يرجى إدخال الاسم ورقم الهاتف.');
      return;
    }
    const res = await onUpdateUser(editUserTarget, editPasswordBuffer || undefined);
    if (res && !res.ok) {
      setEditErrorMsg(res.error || 'تعذر حفظ البيانات.');
      return;
    }
    setEditSuccessMsg('تم الحفظ!');
    setTimeout(() => { setEditUserTarget(null); setEditSuccessMsg(''); setEditErrorMsg(''); setEditPasswordBuffer(''); }, 1500);
  };
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => { if (e.target.files && e.target.files[0] && editUserTarget) { const reader = new FileReader(); reader.onload = (event) => { const img = new Image(); img.onload = () => { const canvas = document.createElement('canvas'); let width = img.width; let height = img.height; const MAX_WIDTH = 300; const MAX_HEIGHT = 300; if (width > height) { if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; } } else { if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; } } canvas.width = width; canvas.height = height; const ctx = canvas.getContext('2d'); if (ctx) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, width, height); ctx.drawImage(img, 0, 0, width, height); setEditUserTarget({ ...editUserTarget, avatar: canvas.toDataURL('image/jpeg', 0.6) }); }}; img.src = event.target?.result as string; }; reader.readAsDataURL(e.target.files[0]); if (fileInputRef.current) fileInputRef.current.value = ''; }};

  const modalOverlayClass = "fixed inset-0 bg-black/75 flex items-center justify-center z-[100] p-4 backdrop-blur-sm";
  const modalContainerClass = "bg-white dark:bg-dark-800 rounded-[2rem] p-6 w-full max-w-sm animate-pop-in shadow-[0_0_50px_-12px_rgb(124,58,237,0.25)] border border-white/50 dark:border-dark-700";
  const inputClass = "w-full p-3 rounded-2xl border border-gray-100 dark:border-dark-700 bg-gray-50 dark:bg-dark-900 text-sm text-gray-800 dark:text-white focus:bg-white dark:focus:bg-dark-800 focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:focus:ring-violet-900 transition-all outline-none";
  const labelClass = "block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1.5 mr-1";

  const renderImagePreviewModal = () => ( <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-[200] p-4 backdrop-blur-md" onClick={() => setPreviewImage(null)}> <div className="relative max-w-md w-full p-2 animate-pop-in" onClick={e => e.stopPropagation()}> <div className="bg-white dark:bg-dark-800 rounded-2xl p-2 shadow-2xl"> <img src={previewImage!} className="max-w-full max-h-[80vh] rounded-xl object-contain mx-auto" /> <button onClick={() => setPreviewImage(null)} className="absolute -top-3 -right-3 bg-white dark:bg-dark-700 text-gray-800 dark:text-white p-2 rounded-full shadow-lg"><X size={20}/></button> </div> </div> </div> );
  const renderEditUserModal = () => { 
    if (!editUserTarget) return null; 
    const avatarSrc = editUserTarget.avatar || getAvatarFallback(editUserTarget.name, '10B981');
    return ( 
        <div className={modalOverlayClass}>
            <div className={modalContainerClass}>
                <div className="flex justify-between items-center mb-4">
                    <h3 className="font-bold text-lg flex items-center gap-2 text-gray-800 dark:text-white"><Edit size={20} className="text-violet-600 dark:text-violet-400"/>تعديل البيانات</h3>
                    <button onClick={()=>setEditUserTarget(null)} className="text-gray-400"><X size={18}/></button>
                </div>
                {editSuccessMsg&&<div className="bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 p-2 rounded-lg text-sm mb-2">{editSuccessMsg}</div>}
                {editErrorMsg&&<div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-2 rounded-lg text-xs font-bold mb-2">{editErrorMsg}</div>}
                <form onSubmit={handleSaveEditUser} className="space-y-4">
                    <div className="flex justify-center mb-4">
                        <div className="relative">
                            <div className="relative cursor-pointer group rounded-full overflow-hidden border-4 border-violet-50 dark:border-dark-700 w-24 h-24" onClick={()=>setPreviewImage(editUserTarget.avatar||null)}>
                                <img src={avatarSrc} className="w-full h-full object-cover"/>
                                <div className="absolute inset-0 bg-black/10 flex items-center justify-center opacity-0 group-hover:opacity-100"><Eye className="text-white"/></div>
                            </div>
                            <button type="button" onClick={()=>fileInputRef.current?.click()} className="absolute bottom-0 right-0 bg-violet-600 text-white p-2 rounded-full border-2 border-white dark:border-dark-800 z-10"><Camera size={16}/></button>
                        </div>
                        <input type="file" ref={fileInputRef} onChange={handleAvatarChange} accept="image/*" className="hidden"/>
                    </div>
                    <div><label className={labelClass}>الاسم</label><input value={editUserTarget.name} onChange={e=>setEditUserTarget({...editUserTarget,name:e.target.value})} className={inputClass}/></div>
                    <div><label className={labelClass}>الهاتف</label><input value={editUserTarget.phone} onChange={e=>setEditUserTarget({...editUserTarget,phone:e.target.value})} className={inputClass}/></div>
                    <div><label className={labelClass}>الرقم السري</label><input type="password" value={editPasswordBuffer} onChange={e=>setEditPasswordBuffer(e.target.value)} className={inputClass} placeholder="****"/></div>
                    <button type="submit" className="w-full bg-violet-600 text-white py-3 rounded-xl font-bold">حفظ</button>
                </form>
            </div>
        </div>
    ); 
  };

  const renderAssessmentModal = () => {
      if (!assessmentTarget) return null;
      
      const currentLevel: Level = assessmentTarget.currentLevel || 'المستوى البرونزي';
      let nextLevel: Level | null = null;
      if (currentLevel === 'المستوى البرونزي') nextLevel = 'المستوى الفضي';
      else if (currentLevel === 'المستوى الفضي') nextLevel = 'المستوى الذهبي';
      else nextLevel = 'المستوى الذهبي'; // Cap at Gold for now

      const requirements = LEVEL_CHECKLISTS[nextLevel];
      const passedCount = requirements.filter(r => assessmentChecklist.includes(r.id)).length;
      const progress = Math.round((passedCount / requirements.length) * 100);

      // Celebration View
      if (showCelebration) {
          return (
             <div className={modalOverlayClass} onClick={closeAssessmentModal}>
                 <div className="bg-white dark:bg-dark-800 rounded-[2rem] p-8 w-full max-w-sm animate-pop-in text-center relative overflow-hidden" onClick={e => e.stopPropagation()}>
                     <div className="absolute inset-0 bg-gradient-to-br from-yellow-400/20 to-orange-400/20 animate-pulse pointer-events-none"></div>
                     <div className="relative z-10">
                        {/* Confetti (Simplified CSS) */}
                        <div className="mb-4 text-6xl animate-bounce">🎉</div>
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">مبروك!</h2>
                        <p className="text-gray-600 dark:text-gray-300 mb-6">البطل {assessmentTarget.name} ارتقى إلى {nextLevel} بنجاح!</p>
                        <div className="flex justify-center mb-6">
                            <div className="w-24 h-24 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full flex items-center justify-center text-white shadow-xl border-4 border-white dark:border-dark-800">
                                <Trophy size={40} />
                            </div>
                        </div>
                        <button onClick={closeAssessmentModal} className="w-full bg-violet-600 text-white py-3 rounded-xl font-bold shadow-lg hover:bg-violet-700 transition-colors pointer-events-auto z-50 relative">رائع!</button>
                     </div>
                 </div>
             </div>
          );
      }

      return (
          <div className={modalOverlayClass}>
              <div className={`${modalContainerClass} max-h-[80vh] flex flex-col`}>
                  <div className="flex justify-between items-center mb-4 border-b border-gray-100 dark:border-dark-700 pb-4">
                      <div>
                          <h3 className="font-bold text-lg text-gray-800 dark:text-white">اختبار المستوى</h3>
                          <p className="text-xs text-gray-500 dark:text-gray-400">للطالب: {assessmentTarget.name}</p>
                      </div>
                      <button onClick={() => setAssessmentTarget(null)} className="text-gray-400"><X size={18}/></button>
                  </div>

                  <div className="bg-violet-50 dark:bg-violet-900/20 p-3 rounded-xl mb-4 border border-violet-100 dark:border-violet-800 flex justify-between items-center">
                      <div>
                          <p className="text-xs font-bold text-violet-600 dark:text-violet-300">
                              {currentLevel === 'المستوى الذهبي' ? 'المستوى الحالي (الأعلى)' : 'المستوى المستهدف'}
                          </p>
                          <p className="font-bold text-gray-800 dark:text-white">{nextLevel}</p>
                      </div>
                      <div className="text-right">
                          <p className="text-xs font-bold text-gray-400 dark:text-gray-500">النتيجة الحالية</p>
                          <p className={`font-bold text-lg ${progress >= 80 ? 'text-green-600 dark:text-green-400' : 'text-gray-600 dark:text-gray-300'}`}>{progress}%</p>
                      </div>
                  </div>

                  <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 mb-4">
                      {requirements.map(req => {
                          const isChecked = assessmentChecklist.includes(req.id);
                          return (
                              <div key={req.id} onClick={() => toggleSkill(req.id)} className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex items-start gap-3 ${isChecked ? 'border-green-500 bg-green-50 dark:bg-green-900/20 dark:border-green-600' : 'border-gray-100 dark:border-dark-700 bg-gray-50 dark:bg-dark-900 hover:bg-gray-100 dark:hover:bg-dark-800'}`}>
                                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 ${isChecked ? 'bg-green-500 border-green-500 text-white' : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-dark-800'}`}>
                                      {isChecked && <Check size={12} strokeWidth={4} />}
                                  </div>
                                  <div>
                                      <p className={`text-sm font-bold ${isChecked ? 'text-gray-800 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>{req.label}</p>
                                      <span className="text-[10px] bg-white dark:bg-dark-800 px-2 py-0.5 rounded text-gray-400 dark:text-gray-500 border border-gray-100 dark:border-dark-700">{req.category}</span>
                                  </div>
                              </div>
                          );
                      })}
                  </div>

                  <button onClick={submitAssessment} className={`w-full py-4 rounded-xl font-bold shadow-lg text-white transition-all ${currentLevel !== 'المستوى الذهبي' && progress >= 80 ? 'bg-green-500 hover:bg-green-600' : 'bg-gray-800 hover:bg-gray-900 dark:bg-dark-600 dark:hover:bg-dark-500'}`}>
                      {currentLevel === 'المستوى الذهبي' ? 'حفظ مهارات المستوى الذهبي 🏆' : progress >= 80 ? `ترقية إلى ${nextLevel} 🚀` : 'حفظ التقدم'}
                  </button>
              </div>
          </div>
      );
  };

  const renderAttendanceList = () => {
    if (!selectedSession) return <div className="text-center py-12 text-gray-400 text-sm">اختر حصة لبدء التحضير</div>;
    if (currentStudents.length === 0) return <div className="text-center py-12 text-gray-400 text-sm">لا يوجد لاعبين في هذا الفرع</div>;

    const totalStudents = currentStudents.length;
    const presentCount = currentStudents.filter(s => attendance[s.id]).length;
    const absentCount = totalStudents - presentCount;

    return (
      <div className="space-y-5 animate-fade-in">
        <div className="grid grid-cols-3 gap-3">
            <div className="bg-white dark:bg-dark-800 p-3 rounded-2xl border border-gray-100 dark:border-dark-700 shadow-sm text-center">
                <p className="text-[10px] text-gray-400 dark:text-gray-500 font-bold">إجمالي</p><span className="text-xl font-bold text-gray-800 dark:text-white">{totalStudents}</span>
            </div>
            <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-2xl border border-green-100 dark:border-green-800 shadow-sm text-center">
                <p className="text-[10px] text-green-600 dark:text-green-400 font-bold">حضور</p><span className="text-xl font-bold text-green-700 dark:text-green-400">{presentCount}</span>
            </div>
            <div className="bg-red-50 dark:bg-red-900/20 p-3 rounded-2xl border border-red-100 dark:border-red-800 shadow-sm text-center">
                <p className="text-[10px] text-red-500 dark:text-red-400 font-bold">غياب</p><span className="text-xl font-bold text-red-600 dark:text-red-400">{absentCount}</span>
            </div>
        </div>

        <div className="space-y-4">
        {currentStudents.map(student => {
          const isPresent = attendance[student.id];
          const avatarUrl = student.avatar || getAvatarFallback(student.name);
          const currentRating = ratings[student.id] || { stars: 0, note: '' };
          const levelColor = student.currentLevel?.includes('ذهبي') ? 'text-yellow-600 bg-yellow-50 dark:bg-yellow-900/30 dark:text-yellow-400' : student.currentLevel?.includes('فضي') ? 'text-slate-600 bg-slate-50 dark:bg-slate-700 dark:text-slate-300' : 'text-orange-600 bg-orange-50 dark:bg-orange-900/30 dark:text-orange-400';

          return (
          <div key={student.id} className={`p-4 rounded-3xl border-2 transition-all duration-300 ${isPresent ? 'bg-white dark:bg-dark-800 border-white dark:border-dark-800 shadow-sm' : 'bg-red-50 dark:bg-red-900/10 border-red-50 dark:border-red-900/20 opacity-90'}`}>
            <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="relative">
                      <img src={avatarUrl} className="w-14 h-14 rounded-2xl object-cover bg-gray-100 dark:bg-dark-700" />
                      {student.medicalNotes && <div className="absolute -top-1 -right-1 bg-red-50 text-red-500 p-0.5 rounded-full border border-red-100"><FileWarning size={12}/></div>}
                  </div>
                  <div>
                    <p className={`font-bold text-base ${isPresent ? 'text-gray-800 dark:text-white' : 'text-red-800 dark:text-red-400 line-through decoration-red-300'}`}>{student.name}</p>
                    <div className="flex gap-2 mt-1">
                       <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold ${levelColor}`}>{student.currentLevel || 'برونزي'}</span>
                    </div>
                  </div>
                </div>
                
                <div className="flex bg-gray-100 dark:bg-dark-700 p-1 rounded-2xl">
                   <button onClick={() => handleToggleAttendance(student.id, false)} className={`p-3 rounded-xl transition-all ${!isPresent ? 'bg-white dark:bg-dark-600 text-red-500 shadow-sm' : 'text-gray-400 dark:text-gray-500 hover:text-red-400'}`}><X size={20} strokeWidth={3} /></button>
                   <button onClick={() => handleToggleAttendance(student.id, true)} className={`p-3 rounded-xl transition-all ${isPresent ? 'bg-white dark:bg-dark-600 text-green-500 shadow-sm' : 'text-gray-400 dark:text-gray-500 hover:text-green-500'}`}><Check size={20} strokeWidth={3} /></button>
                </div>
            </div>

            {isPresent && (
                <div className="bg-gray-50 dark:bg-dark-900 rounded-2xl p-3 animate-fade-in border border-gray-100 dark:border-dark-700">
                    <div className="flex justify-between items-center mb-2">
                         {/* Assessment Button */}
                         <button onClick={() => openAssessmentModal(student)} className="flex items-center gap-1 text-[10px] bg-violet-600 text-white px-2 py-1 rounded-lg font-bold shadow-md hover:scale-105 transition-transform">
                             <Medal size={12} /> اختبار المستوى
                         </button>

                        <div className="flex gap-1">{[1, 2, 3, 4, 5].map(star => (<button key={star} onClick={() => handleRatingChange(student.id, star)}><Star size={18} className={`${star <= currentRating.stars ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200 dark:text-dark-600 hover:text-yellow-200'}`} /></button>))}</div>
                    </div>
                    <input type="text" placeholder="ملاحظة (اختياري)..." value={currentRating.note || ''} onChange={(e) => handleNoteChange(student.id, e.target.value)} className="w-full bg-white dark:bg-dark-800 border border-gray-100 dark:border-dark-700 rounded-xl px-3 py-2 text-xs text-gray-800 dark:text-white focus:outline-none focus:border-violet-300 transition-colors"/>
                </div>
            )}
          </div>
        )})}
        </div>

        <div className="sticky bottom-4 z-20">
             {hasSaved ? (
                 <div className="w-full bg-green-500 text-white py-4 rounded-2xl font-bold shadow-xl flex items-center justify-center gap-2 animate-pop-in border border-green-400"><CheckCircle size={24} /> تم الحفظ بنجاح</div>
             ) : (
                <button onClick={handleSubmitAttendance} disabled={isSaving} className="w-full bg-violet-600 text-white py-4 rounded-2xl font-bold shadow-xl shadow-violet-200 dark:shadow-none hover:scale-[1.02] transition-all active:scale-95 disabled:opacity-70 flex items-center justify-center gap-3">
                    {isSaving ? 'جاري الحفظ...' : `تأكيد وإرسال التقرير (${presentCount}/${totalStudents})`}
                    {!isSaving && <Bell size={18} className="animate-pulse" />}
                </button>
             )}
        </div>
      </div>
    );
  };

  const renderWallet = () => (
      <div className="space-y-6 animate-fade-in pb-12">
          {/* Top Card: Due Salary */}
          <div className="bg-gradient-to-r from-gray-900 to-gray-800 dark:from-black dark:to-gray-900 rounded-[2rem] p-6 text-white shadow-2xl relative overflow-hidden h-48 flex flex-col justify-between border border-gray-700">
             <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-5 rounded-full blur-3xl -translate-y-20 translate-x-20"></div>
             <div className="flex justify-between items-start relative z-10">
                 <div><p className="text-gray-400 text-xs font-bold mb-1">الرصيد المستحق الدفع</p><h3 className="text-3xl font-bold tracking-tight">{currentSalary} <span className="text-sm font-normal text-gray-400">ج.م</span></h3></div>
                 <div className="bg-white/10 p-2 rounded-xl backdrop-blur-md"><Wallet size={24} className="text-yellow-400"/></div>
             </div>
             <div className="relative z-10">
                 <div className="flex gap-4 text-xs font-mono text-gray-400 mb-2"><span>****</span><span>****</span><span>****</span><span>{user?.phone.slice(-4)}</span></div>
                 <p className="text-xs text-gray-400 font-bold uppercase">{user?.name}</p>
             </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
              <div className="bg-white dark:bg-dark-800 p-4 rounded-2xl border border-gray-100 dark:border-dark-700 shadow-sm"><p className="text-xs text-gray-400 dark:text-gray-500 font-bold mb-1">الراتب الأساسي</p><p className="font-bold text-gray-800 dark:text-white">{user?.salary || 0} ج.م</p></div>
              <div className="bg-white dark:bg-dark-800 p-4 rounded-2xl border border-gray-100 dark:border-dark-700 shadow-sm"><p className="text-xs text-gray-400 dark:text-gray-500 font-bold mb-1">المكافآت ({currentMonthKey})</p><p className="font-bold text-green-600 dark:text-green-400">+{totalBonuses} ج.م</p></div>
              <div className="bg-white dark:bg-dark-800 p-4 rounded-2xl border border-gray-100 dark:border-dark-700 shadow-sm"><p className="text-xs text-gray-400 dark:text-gray-500 font-bold mb-1">الخصومات ({currentMonthKey})</p><p className="font-bold text-red-500 dark:text-red-400">-{totalDeductions} ج.م</p></div>
              {totalClassFees > 0 && (
                <div className="bg-white dark:bg-dark-800 p-4 rounded-2xl border border-gray-100 dark:border-dark-700 shadow-sm"><p className="text-xs text-gray-400 dark:text-gray-500 font-bold mb-1">بدل الحصص ({currentMonthKey})</p><p className="font-bold text-blue-600 dark:text-blue-400">+{totalClassFees} ج.م</p></div>
              )}
          </div>

          <div className="bg-white dark:bg-dark-800 rounded-[2rem] shadow-sm border border-gray-100 dark:border-dark-700 overflow-hidden">
             <div className="p-5 border-b border-gray-50 dark:border-dark-700 flex justify-between items-center"><h3 className="font-bold text-gray-800 dark:text-white text-sm">سجل المعاملات ({currentMonthKey})</h3></div>
             <div className="max-h-96 overflow-y-auto custom-scrollbar">
                 {monthlyTransactions.length > 0 ? monthlyTransactions.map(t => (
                     <div key={t.id} className="flex justify-between items-center p-4 border-b border-gray-50 dark:border-dark-700 last:border-0 hover:bg-gray-50 dark:hover:bg-dark-700 transition-colors">
                         <div className="flex items-center gap-4">
                             <div className={`w-10 h-10 rounded-full flex items-center justify-center ${t.type === 'CLASS_FEE' ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-500 dark:text-blue-400' : t.type === 'BONUS' ? 'bg-green-50 dark:bg-green-900/20 text-green-500 dark:text-green-400' : 'bg-red-50 dark:bg-red-900/20 text-red-500 dark:text-red-400'}`}>
                                 {t.type === 'CLASS_FEE' ? <ClipboardList size={16}/> : t.type === 'BONUS' ? <TrendingUp size={16}/> : <TrendingDown size={16}/>}
                             </div>
                             <div><p className="font-bold text-sm text-gray-800 dark:text-white">{t.reason}</p><p className="text-[10px] text-gray-400 dark:text-gray-500">{t.date}</p></div>
                         </div>
                         <span className={`font-bold text-sm ${t.type === 'DEDUCTION' ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>{t.type === 'DEDUCTION' ? '-' : '+'}{t.amount}</span>
                     </div>
                 )) : <div className="p-10 text-center text-gray-300 dark:text-gray-600 text-xs flex flex-col items-center gap-2"><Activity size={24}/>لا توجد معاملات</div>}
             </div>
          </div>
      </div>
  );

  const renderSchedule = () => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const sortedSchedule = [...mySchedule].sort((a, b) => {
      const idxA = WEEKDAY_ORDER.indexOf(a.date);
      const idxB = WEEKDAY_ORDER.indexOf(b.date);
      return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
    });
    
    return (
      <div className="space-y-6 animate-fade-in pb-12">
          {/* Day Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">
               {WEEKDAY_ORDER.map(day => {
                   const count = mySchedule.filter(s => s.date === day).length;
                   const isToday = day === currentDayName;
                   return (
                       <div key={day} className={`min-w-[70px] p-3 rounded-2xl flex flex-col items-center gap-1 border transition-all ${isToday ? 'bg-violet-600 text-white border-violet-600 shadow-lg shadow-violet-200 dark:shadow-none' : 'bg-white dark:bg-dark-800 text-gray-400 dark:text-gray-500 border-gray-100 dark:border-dark-700'}`}>
                           <span className="text-[10px] font-bold opacity-80">{day}</span>
                           <span className="text-lg font-bold">{count}</span>
                       </div>
                   )
               })}
          </div>
          
          {/* Schedule List */}
          <div className="space-y-4">
              {sortedSchedule.map(cls => {
                  let isUpcoming = true; 
                  if (cls.date === currentDayName) {
                      const startMin = parseClassStartMinutes(cls.time);
                      if (startMin !== null && startMin < currentMinutes) isUpcoming = false; 
                  }
                  
                  return (
                  <div key={cls.id} className="relative pl-6 group">
                      <div className={`absolute right-0 top-0 bottom-0 w-1 rounded-full ${isUpcoming ? 'bg-green-500' : 'bg-gray-300 dark:bg-dark-600'}`}></div>
                      <div className={`absolute right-[-5px] top-6 w-3 h-3 border-2 border-white dark:border-dark-900 rounded-full ${isUpcoming ? 'bg-green-500' : 'bg-gray-300 dark:bg-dark-600'}`}></div>
                      
                      <div className="bg-white dark:bg-dark-800 p-5 rounded-3xl border border-gray-100 dark:border-dark-700 shadow-sm mr-4 group-hover:border-violet-100 dark:group-hover:border-violet-900/30 transition-colors">
                          <div className="flex justify-between items-start mb-2">
                              <span className={`text-[10px] font-bold px-2 py-1 rounded-lg ${isUpcoming ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400' : 'bg-gray-100 dark:bg-dark-700 text-gray-500 dark:text-gray-400'}`}>{cls.date}</span>
                              <span className="text-gray-400 dark:text-gray-500 text-xs flex items-center gap-1"><Clock size={12}/> {cls.time}</span>
                          </div>
                          <h3 className="font-bold text-gray-800 dark:text-white text-base mb-1">{cls.title}</h3>
                          <p className="text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1"><MapPin size={12}/> {cls.branch}</p>
                      </div>
                  </div>
              )})}
              {mySchedule.length === 0 && <div className="text-center py-12 text-gray-400 dark:text-gray-500">لا توجد حصص</div>}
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
              <div className="bg-white dark:bg-dark-800 p-6 rounded-[2rem] border border-gray-100 dark:border-dark-700 shadow-sm text-center">
                    <div className="relative inline-block mb-3">
                        <img src={user?.avatar} className="w-24 h-24 rounded-full bg-gray-100 dark:bg-dark-700 border-4 border-gray-50 dark:border-dark-900 object-cover" alt=""/>
                        <button onClick={()=>user && setEditUserTarget({...user})} className="absolute bottom-0 right-0 bg-violet-600 text-white p-2 rounded-full border-2 border-white dark:border-dark-800"><Edit size={14}/></button>
                    </div>
                    <h3 className="font-bold text-xl text-gray-800 dark:text-white">{user?.name}</h3>
                    <p className="text-sm text-gray-400 dark:text-gray-500 mb-4">{user?.phone}</p>
                    <div className="bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-4 py-2 rounded-xl text-sm font-bold inline-block">بوابة المدرب 🏃</div>
              </div>
            </div>
          </>
      );
  }

  if (view === 'schedule') return renderSchedule();
  if (view === 'wallet') return renderWallet();

  // Tasks View (Default)
  return (
    <div className="space-y-6 pb-20">
      {assessmentTarget && renderAssessmentModal()}
      {/* Hero Section */}
      <div className="bg-gradient-to-br from-violet-900 via-indigo-900 to-purple-900 rounded-[2rem] p-6 text-white shadow-xl relative overflow-hidden">
         <div className="absolute top-0 right-0 w-40 h-40 bg-white opacity-5 rounded-full blur-3xl -translate-y-10 translate-x-10"></div>
         <p className="text-violet-200 text-xs font-bold mb-1 relative z-10">الحصة الحالية</p>
         {selectedSession ? (
             <div className="relative z-10">
                 <h2 className="text-2xl font-bold mb-2">{selectedSession.title}</h2>
                 <div className="flex items-center gap-3 text-sm text-violet-100">
                     <span className="bg-white/10 px-2 py-1 rounded-lg flex items-center gap-1"><Clock size={14}/> {selectedSession.time.split(' - ')[0]}</span>
                     <span className="bg-white/10 px-2 py-1 rounded-lg flex items-center gap-1"><MapPin size={14}/> {selectedSession.branch}</span>
                 </div>
             </div>
         ) : (
             <div className="relative z-10 py-4"><p className="text-lg font-bold opacity-80">لا توجد حصة الآن</p></div>
         )}
      </div>

      <div className="bg-white dark:bg-dark-800 p-4 rounded-3xl shadow-sm border border-gray-100 dark:border-dark-700">
          <label className="text-xs font-bold text-gray-400 dark:text-gray-500 mb-2 block ml-1">تغيير الحصة</label>
          <CustomSelect 
              value={selectedClassId || ''} onChange={setSelectedClassId} 
              options={mySchedule.map(s => ({ value: s.id, label: `${s.title} (${s.date})` }))} 
              placeholder="اختر الحصة..." icon={Clock}
          />
      </div>

      {renderAttendanceList()}
    </div>
  );
};