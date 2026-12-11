

import React, { useState, useRef } from 'react';
import { Users, DollarSign, UserPlus, Shield, Edit, Trash, UserCheck, AlertTriangle, Send, CheckCircle, Calendar, X, Wallet, MapPin, Plus, Clock, Camera, Eye, Megaphone, Settings, Banknote, TrendingUp, TrendingDown, Search, PhoneCall, ChevronRight, FileText, Share2, MessageCircle, CalendarCheck, XCircle, CheckCircle2, Image as ImageIcon, MessageSquareQuote, Star, ClipboardList } from 'lucide-react';
import { UserRole, User, AppNotification, ClassSession, WalletTransaction, AttendanceRecord } from '../types';
import { CustomSelect } from '../components/CustomSelect';
import { sendToGoogleSheet } from '../services/googleSheets';
import {
  WEEKDAY_ORDER,
  getLocalISODate,
  getMonthKey,
  parseClassStartMinutes,
  formatEgyptWhatsAppPhone,
  calculateCoachSalarySummary,
  getAvatarFallback,
  estimateDocBytes,
} from '../utils/helpers';

interface AdminDashProps {
  activeTab?: string;
  currentUser?: User;
  allUsers?: User[]; 
  notifications?: AppNotification[];
  classes?: ClassSession[];
  branches?: string[];
  transactions?: WalletTransaction[];
  attendanceRecords?: AttendanceRecord[];
  onUpdateUser?: (user: User, newPlainPassword?: string) => Promise<{ ok: boolean; error?: string }> | void;
  onAddUser?: (user: User) => void;
  onDeleteUser?: (id: string) => void;
  onSendNotification?: (notification: AppNotification) => void;
  onAddClass?: (newClass: ClassSession) => void;
  onUpdateClass?: (updatedClass: ClassSession) => void;
  onDeleteClass?: (id: string) => void;
  onAddBranch?: (name: string) => void;
  onDeleteBranch?: (name: string) => void;
  onAddTransaction?: (trans: WalletTransaction) => void;
  onNavigate?: (tab: string) => void;
  
  // Feedback Props
  feedbackTarget?: User | null;
  onCloseFeedback?: () => void;
  
  // Attendance Report Props
  attendanceReportTarget?: AttendanceRecord | null;
  onCloseAttendanceReport?: () => void;
}

export const AdminDash: React.FC<AdminDashProps> = ({ 
  activeTab = 'admin_dash', 
  currentUser, 
  allUsers = [], 
  notifications = [],
  classes = [],
  branches = [],
  transactions = [],
  attendanceRecords = [],
  onUpdateUser,
  onAddUser,
  onDeleteUser,
  onSendNotification,
  onAddClass,
  onUpdateClass,
  onDeleteClass,
  onAddBranch,
  onDeleteBranch,
  onAddTransaction,
  onNavigate,
  feedbackTarget,
  onCloseFeedback,
  attendanceReportTarget,
  onCloseAttendanceReport
}) => {
  
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [newUserRole, setNewUserRole] = useState<UserRole>(UserRole.COACH);
  const [newUserName, setNewUserName] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserBranch, setNewUserBranch] = useState('');
  const [newUserPrice, setNewUserPrice] = useState<number | string>('');

  const [deleteTarget, setDeleteTarget] = useState<{id: string, name: string} | null>(null);
  const [deleteClassTarget, setDeleteClassTarget] = useState<{id: string, title: string} | null>(null);
  const [deleteBranchTarget, setDeleteBranchTarget] = useState<string | null>(null);

  const [editUserTarget, setEditUserTarget] = useState<User | null>(null);
  const [financeTarget, setFinanceTarget] = useState<User | null>(null);
  const [editPasswordBuffer, setEditPasswordBuffer] = useState(''); 
  const [editSuccessMsg, setEditSuccessMsg] = useState('');
  const [editErrorMsg, setEditErrorMsg] = useState('');
  const [addUserError, setAddUserError] = useState('');
  const [classFormError, setClassFormError] = useState('');
  const [hasNewGalleryImages, setHasNewGalleryImages] = useState(false);
  const [viewScheduleTarget, setViewScheduleTarget] = useState<User | null>(null);
  const [viewAttendanceTarget, setViewAttendanceTarget] = useState<User | null>(null);
  const [showSalaryReport, setShowSalaryReport] = useState(false);

  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifTarget, setNotifTarget] = useState<'ALL' | 'PARENT' | 'COACH'>('ALL');
  const [showSuccessMsg, setShowSuccessMsg] = useState(false);
  const [notifError, setNotifError] = useState('');
  const [scheduleFilterBranch, setScheduleFilterBranch] = useState('الكل');
  const [scheduleFilterCoach, setScheduleFilterCoach] = useState('الكل');
  const [isEditingClass, setIsEditingClass] = useState<ClassSession | null>(null);
  const [isAddingClass, setIsAddingClass] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [showBranchManager, setShowBranchManager] = useState(false);
  const [classFormTitle, setClassFormTitle] = useState('');
  const [classFormCoachId, setClassFormCoachId] = useState('');
  const [classFormBranch, setClassFormBranch] = useState('');
  const [classFormTime, setClassFormTime] = useState('');
  const [classFormDate, setClassFormDate] = useState('السبت');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Finance Modal State
  const [transType, setTransType] = useState<'BONUS' | 'DEDUCTION'>('BONUS');
  const [transAmount, setTransAmount] = useState('');
  const [transReason, setTransReason] = useState('');
  
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [uploadAvatarBuffer, setUploadAvatarBuffer] = useState<string | null>(null);
  const [uploadGalleryBuffer, setUploadGalleryBuffer] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const addUserInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const generateRandomCode = () => Math.floor(100000 + Math.random() * 900000).toString();
  const generateUniqueId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  // Calculations
  const totalMembers = allUsers.filter(u => u.role === UserRole.PARENT).length;
  const totalCoaches = allUsers.filter(u => u.role === UserRole.COACH).length;
  const totalSubscriptions = allUsers.filter(u => u.role === UserRole.PARENT).reduce((sum, u) => sum + (u.subscriptionPrice || 0), 0);
  
  const currentMonthKey = getMonthKey();
  const calculateCoachSalary = (coach: User) => {
      return calculateCoachSalarySummary(coach, transactions, currentMonthKey).netSalary;
  };
  const totalSalaries = allUsers.filter(u => u.role === UserRole.COACH).reduce((sum, u) => sum + calculateCoachSalary(u), 0);

  const getCurrentDayName = () => ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][new Date().getDay()];
  const todaysClasses = classes.filter(c => c.date === getCurrentDayName());

  // Create Unique Branches Set for Dropdowns and Lists
  const uniqueBranchNames = Array.from(new Set(branches.map(b => b.trim()))).filter(Boolean);
  const uniqueBranches = uniqueBranchNames.map(b => ({value:b, label:b}));

  const resetAddUserForm = () => {
    setIsAddingUser(false); setNewUserName(''); setNewUserPhone(''); setNewUserBranch(''); setNewUserPrice(''); setUploadAvatarBuffer(null); setAddUserError('');
  };

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    setAddUserError('');
    const cleanName = newUserName.trim();
    const cleanPhone = newUserPhone.trim();
    if (!cleanName || !cleanPhone) {
      setAddUserError('يرجى إدخال الاسم ورقم الهاتف.');
      return;
    }

    if (allUsers.some(u => u.phone.trim() === cleanPhone)) {
      setAddUserError('رقم الهاتف مسجل بالفعل لمستخدم آخر.');
      return;
    }
    
    const tempPassword = generateRandomCode();
    const isMember = newUserRole === UserRole.PARENT;

    // FIX: Initialize skills and level for members to prevent app crash
    const initialSkills = isMember ? [
        { name: 'اللياقة', progress: 0, category: 'اللياقة' },
        { name: 'المرونة', progress: 0, category: 'المرونة' },
        { name: 'الثبات', progress: 0, category: 'الثبات' },
        { name: 'التعامل مع الأدوات', progress: 0, category: 'التعامل مع الأدوات' },
    ] : undefined;

    const bgHex = newUserRole === UserRole.ADMIN ? '8b5cf6' : newUserRole === UserRole.COACH ? '10B981' : 'F59E0B';

    const newUser: User = {
      id: generateUniqueId('u'),
      name: cleanName,
      phone: cleanPhone,
      password: tempPassword,
      isTempPassword: true, 
      role: newUserRole,
      salary: newUserRole === UserRole.COACH ? (Number(newUserPrice) || 0) : null, 
      subscriptionPrice: newUserRole === UserRole.PARENT ? (Number(newUserPrice) || 0) : null,
      branch: isMember ? newUserBranch : undefined,
      avatar: uploadAvatarBuffer || getAvatarFallback(cleanName, bgHex),
      subscriptionEndDate: isMember ? new Date(new Date().setDate(new Date().getDate() + 30)).toISOString().split('T')[0] : undefined, // Default 1 month
      
      // Member specific initializations
      currentLevel: isMember ? 'المستوى البرونزي' : undefined,
      points: isMember ? 0 : undefined,
      skills: initialSkills,
      achievedSkills: [],
      badges: []
    };
    
    if (onAddUser) {
        onAddUser(newUser);

        // --- Log to Google Sheets ---
        sendToGoogleSheet('Users', [
            newUser.id,
            newUser.name,
            newUser.phone,
            newUser.role,
            newUser.branch || '-',
            newUser.subscriptionPrice || newUser.salary || 0,
            new Date().toLocaleString('ar-EG')
        ]);

        // Send In-App Welcome Notification
        if (onSendNotification) {
            const roleGreeting = isMember ? 'بطل' : newUserRole === UserRole.ADMIN ? 'أدمن' : 'كابتن';
            onSendNotification({
                id: generateUniqueId(`welcome_${newUser.id}`),
                title: 'مرحباً بك في ORIANA! 👋',
                message: `أهلاً بك يا ${roleGreeting} ${cleanName} في العائلة! نتمنى لك رحلة موفقة معنا.`,
                target: newUser.id,
                date: getLocalISODate(),
                timestamp: Date.now(),
                readBy: []
            });
        }

        // WhatsApp Logic
        const waPhone = formatEgyptWhatsAppPhone(cleanPhone);
        
        let message = "";
        if (isMember) {
            message = `👋 أهلاً بك يا بطل ${cleanName} في أكاديمية ORIANA!\n\n📱 لقد تم إنشاء حسابك بنجاح على التطبيق.\n\n🔑 *بيانات الدخول:*\nرقم الهاتف: ${cleanPhone}\nكلمة المرور المؤقتة: ${tempPassword}\n\nرابط التطبيق: https://fluffy-gecko-ff31c9.netlify.app/\n\nنتمنى لك رحلة رياضية ممتعة! 🤸‍♂️✨`;
        } else if (newUserRole === UserRole.ADMIN) {
            message = `👋 مرحباً ${cleanName}!\n\nتم تفعيل حساب الإدارة الخاص بك في نظام أكاديمية ORIANA للجمباز.\n\n🔑 *بيانات الدخول:*\nرقم الهاتف: ${cleanPhone}\nكلمة المرور المؤقتة: ${tempPassword}\n\nرابط التطبيق: https://fluffy-gecko-ff31c9.netlify.app/\n\nبالتوفيق! 🛡️`;
        } else {
            message = `👋 مرحباً كابتن ${cleanName}!\n\nيسعدنا انضمامك لفريق ORIANA للجمباز.\n\n📱 تم تفعيل حساب المدرب الخاص بك.\n\n🔑 *بيانات الدخول:*\nرقم الهاتف: ${cleanPhone}\nكلمة المرور المؤقتة: ${tempPassword}\n\nرابط التطبيق: https://fluffy-gecko-ff31c9.netlify.app/\n\nبالتوفيق في مهامك! 💪`;
        }

        window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`, '_blank');
        resetAddUserForm();
    }
  };

  const handleSubmitFinance = (e: React.FormEvent) => {
      e.preventDefault();
      if (financeTarget && onAddTransaction && transAmount && transReason) {
          const transaction: WalletTransaction = {
              id: generateUniqueId('tx_manual'),
              coachId: financeTarget.id,
              type: transType,
              amount: Number(transAmount),
              reason: transReason,
              date: getLocalISODate(),
              timestamp: Date.now()
          };
          onAddTransaction(transaction);

          // --- Log to Google Sheets ---
          sendToGoogleSheet('Transactions', [
              transaction.id,
              financeTarget.name,
              transaction.type,
              transaction.amount,
              transaction.reason,
              transaction.date
          ]);

          setFinanceTarget(null); setTransAmount(''); setTransReason('');
      }
  };

  const handleSubmitNotification = (e: React.FormEvent) => {
    e.preventDefault();
    setNotifError('');
    if(!notifTitle.trim() || !notifMessage.trim()) { setNotifError('يرجى ملء جميع الحقول'); return; }
    if (onSendNotification) {
        onSendNotification({
            id: generateUniqueId('n'), 
            title: notifTitle, 
            message: notifMessage, 
            target: notifTarget, 
            date: getLocalISODate(),
            timestamp: Date.now(),
            readBy: []
        });
        setNotifTitle(''); setNotifMessage(''); setShowSuccessMsg(true); setTimeout(() => setShowSuccessMsg(false), 3000);
    }
  };

  const prepareClassForm = (session?: ClassSession) => {
      setClassFormError('');
      if (session) {
          setClassFormTitle(session.title); const coach = allUsers.find(u => u.name === session.coach); setClassFormCoachId(coach ? coach.id : session.coachId || ''); setClassFormBranch(session.branch); setClassFormTime(session.time); setClassFormDate(session.date); setIsEditingClass(session);
      } else {
          setClassFormTitle(''); setClassFormCoachId(''); setClassFormBranch(uniqueBranches[0]?.value || ''); setClassFormTime(''); setClassFormDate('السبت'); setIsEditingClass(null);
      }
      setIsAddingClass(true);
  };

  const handleSaveClass = (e: React.FormEvent) => {
      e.preventDefault();
      setClassFormError('');
      if (!classFormTitle.trim() || !classFormCoachId || !classFormBranch) {
          setClassFormError('يرجى إدخال اسم الحصة واختيار المدرب والفرع.');
          return;
      }
      if (parseClassStartMinutes(classFormTime) === null) {
          setClassFormError('صيغة الوقت غير صحيحة. مثال: 04:00 م - 05:00 م');
          return;
      }
      const selectedCoachUser = allUsers.find(u => u.id === classFormCoachId);
      const coachName = selectedCoachUser ? selectedCoachUser.name : 'غير محدد';
      const classData: ClassSession = {
          id: isEditingClass ? isEditingClass.id : generateUniqueId('c'),
          title: classFormTitle.trim(), coach: coachName, coachId: classFormCoachId, branch: classFormBranch, time: classFormTime.trim(), date: classFormDate, attendees: isEditingClass ? isEditingClass.attendees : []
      };
      if (isEditingClass && onUpdateClass) onUpdateClass(classData); else if (onAddClass) {
          onAddClass(classData);
          // --- Log to Google Sheets ---
          sendToGoogleSheet('Classes', [
              classData.id,
              classData.title,
              classData.coach,
              classData.branch,
              classData.date,
              classData.time
          ]);
      }
      setIsAddingClass(false); setIsEditingClass(null);
  };

  const handleConfirmDeleteClass = () => { if (deleteClassTarget && onDeleteClass) { onDeleteClass(deleteClassTarget.id); setDeleteClassTarget(null); }};
  
  const handleAddBranchSubmit = (e: React.FormEvent) => { e.preventDefault(); if (newBranchName && onAddBranch) { onAddBranch(newBranchName); setNewBranchName(''); }};
  
  const handleDeleteBranchSubmit = (name: string) => { 
      setDeleteBranchTarget(name);
  };

  const confirmDelete = () => { if (deleteTarget && onDeleteUser) { onDeleteUser(deleteTarget.id); setDeleteTarget(null); }};
  const openEditModal = (user: User) => { setEditUserTarget({...user}); setEditPasswordBuffer(''); setEditSuccessMsg(''); setEditErrorMsg(''); setHasNewGalleryImages(false); };
  
  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditErrorMsg('');
    if (!editUserTarget || !onUpdateUser) return;
    const cleanName = editUserTarget.name.trim();
    const cleanPhone = editUserTarget.phone.trim();
    if (!cleanName || !cleanPhone) {
      setEditErrorMsg('يرجى إدخال الاسم ورقم الهاتف.');
      return;
    }
    if (allUsers.some(u => u.id !== editUserTarget.id && u.phone.trim() === cleanPhone)) {
      setEditErrorMsg('رقم الهاتف مسجل بالفعل لمستخدم آخر.');
      return;
    }
    const updatedTarget = { ...editUserTarget, name: cleanName, phone: cleanPhone };
    if (estimateDocBytes(updatedTarget) > 850_000) {
      setEditErrorMsg('حجم البيانات والصور يتجاوز الحد الأقصى المسموح (1MB). يرجى حذف بعض الصور.');
      return;
    }

    const res = await onUpdateUser(updatedTarget, editPasswordBuffer || undefined);
    if (res && !res.ok) {
      setEditErrorMsg(res.error || 'تعذر حفظ التعديلات.');
      return;
    }

    if (hasNewGalleryImages && onSendNotification) {
      onSendNotification({
        id: generateUniqueId('gal_notif'),
        title: 'صور جديدة 📸',
        message: 'قام المدرب بإضافة صور جديدة إلى معرضك الخاص!',
        target: editUserTarget.id,
        date: getLocalISODate(),
        timestamp: Date.now(),
        readBy: []
      });
    }

    setEditSuccessMsg('تم حفظ التعديلات!');
    setTimeout(() => { setEditUserTarget(null); setEditSuccessMsg(''); setEditErrorMsg(''); setEditPasswordBuffer(''); setHasNewGalleryImages(false); }, 1500);
  };

  const processImage = (file: File, type: 'avatar' | 'gallery', callback: (dataUrl: string) => void) => {
        const reader = new FileReader(); 
        reader.onload = (event) => { 
            const img = new Image(); 
            img.onload = () => { 
                const canvas = document.createElement('canvas'); 
                let width = img.width; 
                let height = img.height; 
                
                const MAX_WIDTH = type === 'gallery' ? 640 : 300; 
                const MAX_HEIGHT = type === 'gallery' ? 640 : 300; 
                
                if (width > height) { 
                    if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; } 
                } else { 
                    if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; } 
                } 
                
                canvas.width = width; 
                canvas.height = height; 
                const ctx = canvas.getContext('2d'); 
                if (ctx) { 
                    ctx.fillStyle = '#FFFFFF'; 
                    ctx.fillRect(0, 0, width, height); 
                    ctx.drawImage(img, 0, 0, width, height); 
                    const quality = type === 'gallery' ? 0.65 : 0.6;
                    callback(canvas.toDataURL('image/jpeg', quality)); 
                }
            }; 
            img.src = event.target?.result as string; 
        }; 
        reader.readAsDataURL(file);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => { if (e.target.files && e.target.files[0] && editUserTarget) { processImage(e.target.files[0], 'avatar', (url) => setEditUserTarget({ ...editUserTarget, avatar: url })); if (fileInputRef.current) fileInputRef.current.value = ''; }};
  const handleNewUserAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => { if (e.target.files && e.target.files[0]) { processImage(e.target.files[0], 'avatar', (url) => setUploadAvatarBuffer(url)); if (addUserInputRef.current) addUserInputRef.current.value = ''; }};

  const handleGalleryUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0] && editUserTarget) {
          setEditErrorMsg('');
          processImage(e.target.files[0], 'gallery', (url) => {
              const newGallery = editUserTarget.gallery ? [...editUserTarget.gallery, url] : [url];
              const candidate = { ...editUserTarget, gallery: newGallery };
              if (estimateDocBytes(candidate) > 850_000) {
                  setEditErrorMsg('حجم الصور تجاوز الحد الأقصى المسموح للملف (1MB). يرجى حذف بعض الصور القديمة أولاً.');
                  return;
              }
              setEditUserTarget(candidate);
              setHasNewGalleryImages(true);
          });
          if (galleryInputRef.current) galleryInputRef.current.value = '';
      }
  };
  
  const handleRenewSubscription = () => {
      if (editUserTarget) {
          const today = new Date();
          const nextMonth = new Date(today.setMonth(today.getMonth() + 1)).toISOString().split('T')[0];
          setEditUserTarget({ ...editUserTarget, subscriptionEndDate: nextMonth, pendingPaymentProof: null });
      }
  };

  // --- Dark Mode Classes ---
  const modalOverlayClass = "fixed inset-0 bg-black/75 flex items-center justify-center z-[100] p-4 backdrop-blur-sm";
  const modalContainerClass = "bg-white dark:bg-dark-800 rounded-[2rem] p-6 w-full max-w-sm animate-pop-in shadow-[0_0_50px_-12px_rgb(124,58,237,0.25)] border border-white/50 dark:border-dark-700";
  const inputClass = "w-full p-3 rounded-2xl border border-gray-100 dark:border-dark-700 bg-gray-50 dark:bg-dark-900 text-sm text-gray-800 dark:text-white focus:bg-white dark:focus:bg-dark-800 focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:focus:ring-violet-900 transition-all outline-none";
  const labelClass = "block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1.5 mr-1";

  // --- Modals Render ---
  
  const renderAttendanceReportModal = () => {
      if (!attendanceReportTarget || !onCloseAttendanceReport) return null;
      
      const attendees = attendanceReportTarget.attendees || [];
      const presentList = attendees.filter(a => a.status === 'present');
      const absentList = attendees.filter(a => a.status === 'absent');
      const coachName = allUsers.find(u => u.id === attendanceReportTarget.coachId)?.name || 'كابتن';

      return (
          <div className={modalOverlayClass} onClick={onCloseAttendanceReport}>
              <div className={`${modalContainerClass} max-w-md`} onClick={e => e.stopPropagation()}>
                  <div className="flex justify-between items-center mb-4 border-b border-gray-100 dark:border-dark-700 pb-4">
                      <div>
                          <h3 className="font-bold text-lg text-gray-800 dark:text-white flex items-center gap-2">
                              <ClipboardList size={20} className="text-violet-600 dark:text-violet-400"/>
                              تقرير الحصة
                          </h3>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{attendanceReportTarget.className} • {attendanceReportTarget.date}</p>
                      </div>
                      <button onClick={onCloseAttendanceReport} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                          <X size={18}/>
                      </button>
                  </div>

                  <div className="bg-gray-50 dark:bg-dark-900 p-3 rounded-xl mb-4 text-xs font-medium text-gray-600 dark:text-gray-300 flex justify-between">
                       <span>كابتن المجموعة: <span className="font-bold text-violet-600 dark:text-violet-400">{coachName}</span></span>
                       <span>الفرع: <span className="font-bold">{attendanceReportTarget.branch || 'غير محدد'}</span></span>
                  </div>
                  
                  <div className="flex gap-4 mb-4 text-center">
                      <div className="flex-1 bg-green-50 dark:bg-green-900/20 p-2 rounded-xl border border-green-100 dark:border-green-800">
                          <span className="block text-xl font-bold text-green-700 dark:text-green-400">{presentList.length}</span>
                          <span className="text-[10px] text-green-600 dark:text-green-500 font-bold">حضور</span>
                      </div>
                      <div className="flex-1 bg-red-50 dark:bg-red-900/20 p-2 rounded-xl border border-red-100 dark:border-red-800">
                          <span className="block text-xl font-bold text-red-600 dark:text-red-400">{absentList.length}</span>
                          <span className="text-[10px] text-red-500 dark:text-red-400 font-bold">غياب</span>
                      </div>
                  </div>

                  <div className="max-h-[50vh] overflow-y-auto custom-scrollbar space-y-4">
                      {/* Present List */}
                      {presentList.length > 0 && (
                          <div>
                              <h4 className="text-xs font-bold text-green-600 dark:text-green-400 mb-2 flex items-center gap-1"><CheckCircle2 size={12}/> الحضور</h4>
                              <div className="space-y-2">
                                  {presentList.map((s, idx) => (
                                      <div key={idx} className="flex justify-between items-center bg-gray-50 dark:bg-dark-900 p-2 rounded-lg border border-gray-100 dark:border-dark-700">
                                          <span className="text-sm text-gray-700 dark:text-gray-300">{s.studentName}</span>
                                          {s.rating && <div className="flex items-center gap-1 bg-yellow-100 dark:bg-yellow-900/30 px-1.5 py-0.5 rounded text-[10px] font-bold text-yellow-700 dark:text-yellow-400"><Star size={10} className="fill-yellow-500 text-yellow-500"/>{s.rating}</div>}
                                      </div>
                                  ))}
                              </div>
                          </div>
                      )}

                      {/* Absent List */}
                      {absentList.length > 0 && (
                          <div>
                              <h4 className="text-xs font-bold text-red-500 dark:text-red-400 mb-2 flex items-center gap-1"><XCircle size={12}/> الغياب</h4>
                              <div className="space-y-2">
                                  {absentList.map((s, idx) => (
                                      <div key={idx} className="flex justify-between items-center bg-red-50 dark:bg-red-900/10 p-2 rounded-lg border border-red-100 dark:border-red-900/20">
                                          <span className="text-sm text-gray-700 dark:text-gray-300 opacity-80">{s.studentName}</span>
                                      </div>
                                  ))}
                              </div>
                          </div>
                      )}
                      
                      {attendees.length === 0 && (
                          <div className="text-center py-4 text-gray-400 dark:text-gray-500 text-xs">
                              لا توجد بيانات حضور مسجلة
                          </div>
                      )}
                  </div>
              </div>
          </div>
      );
  };

  const renderFeedbackViewModal = () => {
    if (!feedbackTarget || !onCloseFeedback) return null;
    
    // Sort feedbacks new to old
    const feedbacks = feedbackTarget.feedbacks ? [...feedbackTarget.feedbacks].reverse() : [];

    return (
        <div className={modalOverlayClass} onClick={onCloseFeedback}>
            <div className={modalContainerClass} onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-4 border-b border-gray-100 dark:border-dark-700 pb-4">
                    <h3 className="font-bold text-lg text-gray-800 dark:text-white flex items-center gap-2">
                        <MessageSquareQuote size={20} className="text-violet-600 dark:text-violet-400"/>
                        تقييمات {feedbackTarget.name}
                    </h3>
                    <button onClick={onCloseFeedback} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                        <X size={18}/>
                    </button>
                </div>
                
                <div className="max-h-[60vh] overflow-y-auto custom-scrollbar space-y-3">
                    {feedbacks.length > 0 ? (
                        feedbacks.map((fb, idx) => (
                            <div key={idx} className="bg-gray-50 dark:bg-dark-900 p-4 rounded-2xl border border-gray-100 dark:border-dark-700">
                                <div className="flex justify-between items-start mb-2">
                                    <div className="flex gap-1">
                                        {[...Array(5)].map((_, i) => (
                                            <Star key={i} size={14} className={`${i < fb.rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200 dark:text-dark-600'}`} />
                                        ))}
                                    </div>
                                    <span className="text-[10px] text-gray-400 dark:text-gray-500 font-mono">{fb.date}</span>
                                </div>
                                <p className="text-sm text-gray-700 dark:text-gray-300 font-medium leading-relaxed">
                                    {fb.comment || "لا يوجد تعليق"}
                                </p>
                            </div>
                        ))
                    ) : (
                        <div className="text-center py-8 text-gray-400 dark:text-gray-500">
                            لا توجد تقييمات سابقة
                        </div>
                    )}
                </div>
                
                <button 
                    onClick={onCloseFeedback} 
                    className="w-full mt-4 bg-gray-100 dark:bg-dark-700 text-gray-600 dark:text-gray-300 py-3 rounded-xl font-bold text-sm hover:bg-gray-200 dark:hover:bg-dark-600"
                >
                    إغلاق
                </button>
            </div>
        </div>
    );
  };

  const renderDeleteBranchConfirmModal = () => (
    <div className={modalOverlayClass} onClick={() => setDeleteBranchTarget(null)}>
        <div className={modalContainerClass} onClick={e => e.stopPropagation()}>
            <div className="text-center mb-4">
                <div className="w-14 h-14 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-3 text-red-500 dark:text-red-400">
                    <AlertTriangle size={28} />
                </div>
                <h3 className="font-bold text-xl text-gray-800 dark:text-white">حذف الفرع؟</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                    هل أنت متأكد من حذف فرع <span className="font-bold text-red-600 dark:text-red-400">"{deleteBranchTarget}"</span>؟
                    <br/>
                    سيؤدي هذا لحذف أي جداول مرتبطة به.
                </p>
            </div>
            <div className="flex gap-3">
                <button onClick={() => setDeleteBranchTarget(null)} className="flex-1 bg-gray-100 dark:bg-dark-700 text-gray-600 dark:text-gray-300 py-3 rounded-xl font-bold text-sm hover:bg-gray-200 dark:hover:bg-dark-600 transition">إلغاء</button>
                <button onClick={() => {
                    if (deleteBranchTarget && onDeleteBranch) {
                        onDeleteBranch(deleteBranchTarget);
                        setDeleteBranchTarget(null);
                    }
                }} className="flex-1 bg-red-600 text-white py-3 rounded-xl font-bold text-sm shadow-lg shadow-red-200 dark:shadow-none hover:bg-red-700 transition">تأكيد الحذف</button>
            </div>
        </div>
    </div>
  );

  const renderImagePreviewModal = () => ( 
    <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-[200] p-4 backdrop-blur-md" onClick={() => setPreviewImage(null)}> 
        <div className="relative max-w-md w-full p-2 animate-pop-in" onClick={e => e.stopPropagation()}> 
            <div className="bg-white dark:bg-dark-800 rounded-2xl p-2 shadow-2xl"> 
                <img src={previewImage!} className="max-w-full max-h-[80vh] rounded-xl object-contain mx-auto" /> 
                <button onClick={() => setPreviewImage(null)} className="absolute -top-3 -right-3 bg-white dark:bg-dark-700 text-gray-800 dark:text-white p-2 rounded-full shadow-lg"><X size={20}/></button> 
            </div> 
        </div> 
    </div> 
  );
  
  const renderAddUserModal = () => ( 
      <div className={modalOverlayClass}>
          <div className={`${modalContainerClass} overflow-visible`}> 
            <div className="text-center mb-6">
                <div className="w-12 h-12 bg-violet-100 dark:bg-violet-900/50 rounded-2xl flex items-center justify-center text-violet-600 dark:text-violet-400 mx-auto mb-3 shadow-inner">{newUserRole===UserRole.ADMIN?<Shield size={24}/>:newUserRole===UserRole.COACH?<UserCheck size={24}/>:<UserPlus size={24}/>}</div>
                <h3 className="font-bold text-xl text-gray-800 dark:text-white">{newUserRole===UserRole.ADMIN?'إضافة مسؤول':newUserRole===UserRole.COACH?'إضافة مدرب':'إضافة عضو'}</h3>
            </div>
            <form onSubmit={handleAddUser} className="space-y-4">
                <div className="flex justify-center mb-2">
                    <div className="relative">
                        <div className="w-20 h-20 rounded-full bg-gray-100 dark:bg-dark-900 border-2 border-dashed border-gray-300 dark:border-dark-600 flex items-center justify-center overflow-hidden cursor-pointer hover:border-violet-400 dark:hover:border-violet-600 transition" onClick={()=>addUserInputRef.current?.click()}>
                            {uploadAvatarBuffer?<img src={uploadAvatarBuffer} className="w-full h-full object-cover"/>:<Camera size={20} className="text-gray-400 dark:text-gray-500"/>}
                        </div>
                        <input type="file" ref={addUserInputRef} onChange={handleNewUserAvatarChange} accept="image/*" className="hidden"/>
                    </div>
                </div>
                <div><input type="text" placeholder="الاسم" value={newUserName} onChange={e=>setNewUserName(e.target.value)} className={inputClass}/></div>
                <div><input type="tel" placeholder="الهاتف" value={newUserPhone} onChange={e=>setNewUserPhone(e.target.value)} className={inputClass} dir="ltr"/></div>
                {addUserError && <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-2.5 rounded-xl text-xs font-bold text-center border border-red-100 dark:border-red-800">{addUserError}</div>}
                
                {newUserRole===UserRole.PARENT&& (
                    <div className="animate-fade-in relative z-50"> 
                        <CustomSelect value={newUserBranch} onChange={setNewUserBranch} options={[{value:'',label:'اختر الفرع'},...uniqueBranches]} placeholder="الفرع" icon={MapPin}/>
                    </div>
                )}
                
                {(newUserRole===UserRole.COACH||newUserRole===UserRole.PARENT)&& (
                    <div className="animate-fade-in relative z-10">
                        <div className="relative">
                            <input type="number" placeholder={newUserRole===UserRole.COACH?'الراتب':'الاشتراك'} value={newUserPrice} onChange={e=>setNewUserPrice(e.target.value)} className={inputClass}/>
                            <span className="absolute left-3 top-3.5 text-xs text-gray-400 dark:text-gray-500 font-bold">ج.م</span>
                        </div>
                    </div>
                )}
                <div className="flex gap-3 mt-6 relative z-0">
                    <button type="button" onClick={resetAddUserForm} className="flex-1 bg-gray-100 dark:bg-dark-700 text-gray-600 dark:text-gray-300 py-3.5 rounded-2xl font-bold text-sm">إلغاء</button>
                    <button type="submit" className="flex-1 bg-violet-600 text-white py-3.5 rounded-2xl font-bold text-sm shadow-lg shadow-violet-200 dark:shadow-none">حفظ</button>
                </div>
            </form>
          </div>
      </div> 
  );

  const renderFinanceModal = () => ( <div className={modalOverlayClass}><div className={modalContainerClass}><div className="text-center mb-6"><div className="w-12 h-12 bg-yellow-100 dark:bg-yellow-900/50 rounded-2xl flex items-center justify-center text-yellow-600 dark:text-yellow-400 mx-auto mb-3"><Wallet size={24}/></div><h3 className="font-bold text-lg text-gray-800 dark:text-white">إدارة المستحقات</h3><p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{financeTarget?.name}</p></div><form onSubmit={handleSubmitFinance} className="space-y-3"><div className="flex gap-2 mb-4"><button type="button" onClick={()=>setTransType('BONUS')} className={`flex-1 py-2 rounded-xl text-xs font-bold border ${transType==='BONUS'?'bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400':'bg-white dark:bg-dark-700 border-gray-100 dark:border-dark-600 dark:text-gray-300'}`}>مكافأة</button><button type="button" onClick={()=>setTransType('DEDUCTION')} className={`flex-1 py-2 rounded-xl text-xs font-bold border ${transType==='DEDUCTION'?'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400':'bg-white dark:bg-dark-700 border-gray-100 dark:border-dark-600 dark:text-gray-300'}`}>خصم</button></div><div><input type="number" value={transAmount} onChange={e=>setTransAmount(e.target.value)} className={inputClass} placeholder="المبلغ"/></div><div><input type="text" value={transReason} onChange={e=>setTransReason(e.target.value)} className={inputClass} placeholder="السبب"/></div><div className="flex gap-3 mt-4"><button type="button" onClick={()=>setFinanceTarget(null)} className="flex-1 bg-gray-100 dark:bg-dark-700 py-3 rounded-xl font-bold text-sm text-gray-600 dark:text-gray-300">إلغاء</button><button type="submit" className="flex-1 bg-violet-600 text-white py-3 rounded-xl font-bold text-sm">تنفيذ</button></div></form></div></div> );
  const renderDeleteConfirmModal = () => ( <div className={modalOverlayClass}><div className={modalContainerClass}><h3 className="font-bold text-xl text-center mb-4 text-gray-800 dark:text-white">حذف المستخدم؟</h3><div className="flex gap-3"><button onClick={()=>setDeleteTarget(null)} className="flex-1 bg-gray-100 dark:bg-dark-700 py-3 rounded-xl font-bold text-sm text-gray-600 dark:text-gray-300">إلغاء</button><button onClick={confirmDelete} className="flex-1 bg-red-600 text-white py-3 rounded-xl font-bold text-sm">حذف</button></div></div></div> );
  const renderDeleteClassConfirmModal = () => ( <div className={modalOverlayClass}><div className={modalContainerClass}><h3 className="font-bold text-xl text-center mb-4 text-gray-800 dark:text-white">حذف الحصة؟</h3><div className="flex gap-3"><button onClick={()=>setDeleteClassTarget(null)} className="flex-1 bg-gray-100 dark:bg-dark-700 py-3 rounded-xl font-bold text-sm text-gray-600 dark:text-gray-300">إلغاء</button><button onClick={handleConfirmDeleteClass} className="flex-1 bg-red-600 text-white py-3 rounded-xl font-bold text-sm">حذف</button></div></div></div> );
  const renderClassModal = () => ( <div className={modalOverlayClass}><div className={modalContainerClass}><h3 className="font-bold text-lg mb-4 text-gray-800 dark:text-white">{isEditingClass?'تعديل':'إضافة'} حصة</h3>{classFormError && <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-2.5 rounded-xl text-xs font-bold text-center mb-3 border border-red-100 dark:border-red-800">{classFormError}</div>}<form onSubmit={handleSaveClass} className="space-y-3"><div><label className={labelClass}>الاسم</label><input value={classFormTitle} onChange={e=>setClassFormTitle(e.target.value)} className={inputClass} required/></div><div><label className={labelClass}>المدرب</label><CustomSelect value={classFormCoachId} onChange={setClassFormCoachId} options={allUsers.filter(u=>u.role===UserRole.COACH).map(u=>({value:u.id, label:u.name}))}/></div><div><label className={labelClass}>الفرع</label><CustomSelect value={classFormBranch} onChange={setClassFormBranch} options={uniqueBranches}/></div><div className="flex gap-2"><div className="flex-1"><label className={labelClass}>اليوم</label><CustomSelect value={classFormDate} onChange={setClassFormDate} options={WEEKDAY_ORDER.map(d=>({value:d,label:d}))}/></div><div className="flex-1"><label className={labelClass}>الوقت</label><input value={classFormTime} onChange={e=>setClassFormTime(e.target.value)} placeholder="04:00 م - 05:00 م" className={inputClass} required/></div></div><div className="flex gap-3 mt-4"><button type="button" onClick={()=>{setIsAddingClass(false);setIsEditingClass(null);setClassFormError('');}} className="flex-1 bg-gray-100 dark:bg-dark-700 py-3 rounded-xl font-bold text-sm text-gray-600 dark:text-gray-300">إلغاء</button><button type="submit" className="flex-1 bg-violet-600 text-white py-3 rounded-xl font-bold text-sm">حفظ</button></div></form></div></div> );
  
  const renderEditUserModal = () => { 
      if(!editUserTarget) return null; 
      const isMember = editUserTarget.role === UserRole.PARENT;
      const handleDeleteImage = (index: number) => {
          const newGallery = editUserTarget.gallery ? editUserTarget.gallery.filter((_, i) => i !== index) : [];
          setEditUserTarget({...editUserTarget, gallery: newGallery});
      };
      return (
      <div className={modalOverlayClass}>
          <div className={`${modalContainerClass} max-h-[80vh] overflow-y-auto custom-scrollbar`}>
              <div className="flex justify-between items-center mb-4"><h3 className="font-bold text-lg flex items-center gap-2 text-gray-800 dark:text-white"><Edit size={20} className="text-violet-600 dark:text-violet-400"/>{isMember ? 'إدارة العضو' : 'تعديل البيانات'}</h3><button onClick={()=>{setEditUserTarget(null);setHasNewGalleryImages(false);setEditErrorMsg('');}} className="text-gray-400"><X size={18}/></button></div>
              {editSuccessMsg&&<div className="bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 p-2 rounded-lg text-sm mb-2">{editSuccessMsg}</div>}
              {editErrorMsg&&<div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-2 rounded-lg text-xs font-bold mb-2">{editErrorMsg}</div>}
              <form onSubmit={handleSaveEditUser} className="space-y-4">
                  <div className="flex justify-center mb-4"><div className="relative"><div className="relative cursor-pointer group rounded-full overflow-hidden border-4 border-violet-50 dark:border-dark-700 w-24 h-24" onClick={()=>setPreviewImage(editUserTarget.avatar||null)}><img src={editUserTarget.avatar||getAvatarFallback(editUserTarget.name)} className="w-full h-full object-cover"/><div className="absolute inset-0 bg-black/10 flex items-center justify-center opacity-0 group-hover:opacity-100"><Eye className="text-white"/></div></div><button type="button" onClick={()=>fileInputRef.current?.click()} className="absolute bottom-0 right-0 bg-violet-600 text-white p-2 rounded-full border-2 border-white dark:border-dark-800 z-10"><Camera size={16}/></button></div><input type="file" ref={fileInputRef} onChange={handleAvatarChange} accept="image/*" className="hidden"/></div>
                  <div><label className={labelClass}>الاسم</label><input value={editUserTarget.name} onChange={e=>setEditUserTarget({...editUserTarget,name:e.target.value})} className={inputClass}/></div>
                  <div><label className={labelClass}>الهاتف</label><input value={editUserTarget.phone} onChange={e=>setEditUserTarget({...editUserTarget,phone:e.target.value})} className={inputClass}/></div>
                  <div><label className={labelClass}>الرقم السري</label><input type="password" value={editPasswordBuffer} onChange={e=>setEditPasswordBuffer(e.target.value)} className={inputClass} placeholder="****"/></div>
                  {(isMember||editUserTarget.role===UserRole.COACH)&&<div className="animate-fade-in"><label className={labelClass}>{isMember?'الاشتراك':'الراتب'}</label><input type="number" value={isMember?editUserTarget.subscriptionPrice||0:editUserTarget.salary||0} onChange={e=>{const val=Number(e.target.value);setEditUserTarget({...editUserTarget, [isMember?'subscriptionPrice':'salary']:val})}} className={inputClass}/></div>}
                  {isMember && (
                      <div className="space-y-4 pt-4 border-t border-gray-100 dark:border-dark-700">
                          {editUserTarget.pendingPaymentProof ? (
                              <div className="bg-orange-50 dark:bg-orange-900/20 p-3 rounded-xl border border-orange-100 dark:border-orange-800">
                                  <p className="text-xs font-bold text-orange-700 dark:text-orange-400 mb-2">📸 إيصال دفع قيد المراجعة</p>
                                  <img src={editUserTarget.pendingPaymentProof} className="w-full h-24 object-contain mb-2 rounded bg-white dark:bg-dark-900 border cursor-pointer" onClick={() => setPreviewImage(editUserTarget.pendingPaymentProof!)} />
                                  <button type="button" onClick={handleRenewSubscription} className="w-full bg-green-500 text-white py-2 rounded-lg text-xs font-bold">قبول وتجديد الاشتراك شهر</button>
                              </div>
                          ) : (
                              <div>
                                  <label className={labelClass}>تاريخ انتهاء الاشتراك</label>
                                  <input type="date" value={editUserTarget.subscriptionEndDate || ''} onChange={e => setEditUserTarget({...editUserTarget, subscriptionEndDate: e.target.value})} className={inputClass} />
                              </div>
                          )}
                          <div>
                              <label className={labelClass}>معرض الصور الخاص (يظهر للعضو فقط)</label>
                              <div className="flex flex-wrap gap-2 mb-2">
                                  {editUserTarget.gallery?.map((img, idx) => (
                                      <div key={idx} className="relative group">
                                          <img src={img} className="w-12 h-12 rounded object-cover cursor-pointer border dark:border-dark-600" onClick={() => setPreviewImage(img)} />
                                          <button type="button" onClick={() => handleDeleteImage(idx)} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition shadow-sm"><X size={10} /></button>
                                      </div>
                                  ))}
                              </div>
                              <button type="button" onClick={() => galleryInputRef.current?.click()} className="bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-300 px-3 py-2 rounded-xl text-xs font-bold w-full flex items-center justify-center gap-2 border border-violet-100 dark:border-violet-900"><ImageIcon size={14}/> رفع صورة جديدة</button>
                              <input type="file" ref={galleryInputRef} onChange={handleGalleryUpload} accept="image/*" className="hidden"/>
                          </div>
                      </div>
                  )}
                  <button type="submit" className="w-full bg-violet-600 text-white py-3 rounded-xl font-bold">حفظ</button>
              </form>
          </div>
      </div>
  );};

  const renderCoachScheduleModal = () => {
    if (!viewScheduleTarget) return null;
    const coachClasses = classes.filter(c => c.coachId === viewScheduleTarget.id || c.coach === viewScheduleTarget.name);
    return (
        <div className={modalOverlayClass} onClick={() => setViewScheduleTarget(null)}>
            <div className={modalContainerClass} onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-4 border-b border-gray-100 dark:border-dark-700 pb-4">
                    <h3 className="font-bold text-lg text-gray-800 dark:text-white flex items-center gap-2"><Calendar className="text-violet-600 dark:text-violet-400" size={20}/> جدول {viewScheduleTarget.name}</h3>
                    <button onClick={() => setViewScheduleTarget(null)} className="text-gray-400"><X size={18}/></button>
                </div>
                <div className="space-y-3 max-h-[60vh] overflow-y-auto custom-scrollbar">
                    {coachClasses.length > 0 ? coachClasses.map(c => (
                        <div key={c.id} className="bg-gray-50 dark:bg-dark-900 p-3 rounded-2xl border border-gray-100 dark:border-dark-700">
                             <div className="flex justify-between items-start mb-1"><h4 className="font-bold text-sm text-gray-800 dark:text-white">{c.title}</h4><span className="text-[10px] bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 px-2 py-0.5 rounded text-gray-500 dark:text-gray-400">{c.date}</span></div>
                             <div className="flex gap-3 text-xs text-gray-400 dark:text-gray-500"><span className="flex items-center gap-1"><Clock size={12}/> {c.time}</span><span className="flex items-center gap-1"><MapPin size={12}/> {c.branch}</span></div>
                        </div>
                    )) : <div className="text-center py-8 text-gray-400 dark:text-gray-500 text-sm flex flex-col items-center gap-2"><Calendar size={24} className="opacity-20"/>لا توجد حصص مسجلة</div>}
                </div>
            </div>
        </div>
    );
  };

  const renderAttendanceHistoryModal = () => {
    if (!viewAttendanceTarget) return null;
    const studentRecords = attendanceRecords.flatMap(record => {
        const studentInfo = record.attendees.find(a => a.studentId === viewAttendanceTarget.id);
        if (!studentInfo) return [];
        return [{ id: record.id, date: record.date, className: record.className, coachName: allUsers.find(u => u.id === record.coachId)?.name || 'كابتن', status: studentInfo.status, timestamp: record.timestamp }];
    }).sort((a,b) => b.timestamp - a.timestamp);
    const totalStats = studentRecords.length;
    const presentStats = studentRecords.filter(r => r.status === 'present').length;
    const absentStats = studentRecords.filter(r => r.status === 'absent').length;
    const attendanceRate = totalStats > 0 ? Math.round((presentStats / totalStats) * 100) : 0;
    return (
        <div className={modalOverlayClass} onClick={() => setViewAttendanceTarget(null)}>
            <div className={modalContainerClass} onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-4 border-b border-gray-100 dark:border-dark-700 pb-4"><h3 className="font-bold text-lg text-gray-800 dark:text-white flex items-center gap-2"><CalendarCheck className="text-violet-600 dark:text-violet-400" size={20}/> سجل الحضور: {viewAttendanceTarget.name}</h3><button onClick={() => setViewAttendanceTarget(null)} className="text-gray-400"><X size={18}/></button></div>
                <div className="grid grid-cols-3 gap-2 mb-4">
                     <div className="bg-gray-50 dark:bg-dark-900 p-2 rounded-xl text-center border border-gray-100 dark:border-dark-700"><span className="block text-[10px] text-gray-400 dark:text-gray-500 font-bold">نسبة الحضور</span><span className={`text-lg font-bold ${attendanceRate >= 80 ? 'text-green-600 dark:text-green-400' : attendanceRate >= 50 ? 'text-yellow-600 dark:text-yellow-400' : 'text-red-600 dark:text-red-400'}`}>{attendanceRate}%</span></div>
                     <div className="bg-green-50 dark:bg-green-900/20 p-2 rounded-xl text-center border border-green-100 dark:border-green-800"><span className="block text-[10px] text-green-600 dark:text-green-400 font-bold">حضور</span><span className="text-lg font-bold text-green-700 dark:text-green-400">{presentStats}</span></div>
                     <div className="bg-red-50 dark:bg-red-900/20 p-2 rounded-xl text-center border border-red-100 dark:border-red-800"><span className="block text-[10px] text-red-500 dark:text-red-400 font-bold">غياب</span><span className="text-lg font-bold text-red-600 dark:text-red-400">{absentStats}</span></div>
                </div>
                <div className="space-y-3 max-h-[50vh] overflow-y-auto custom-scrollbar">
                    {studentRecords.length > 0 ? studentRecords.map(record => (
                        <div key={record.id} className="flex justify-between items-center p-3 bg-white dark:bg-dark-900 border border-gray-100 dark:border-dark-700 rounded-2xl shadow-sm">
                            <div><h4 className="font-bold text-xs text-gray-800 dark:text-white mb-1">{record.className}</h4><div className="flex items-center gap-2 text-[10px] text-gray-400 dark:text-gray-500"><span>{record.date}</span><span>•</span><span>{record.coachName}</span></div></div>
                            <div className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 ${record.status === 'present' ? 'bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400' : 'bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400'}`}>{record.status === 'present' ? <CheckCircle2 size={12}/> : <XCircle size={12}/>}{record.status === 'present' ? 'حاضر' : 'غائب'}</div>
                        </div>
                    )) : <div className="text-center py-8 text-gray-400 dark:text-gray-500 text-sm flex flex-col items-center gap-2"><CalendarCheck size={24} className="opacity-20"/>لا يوجد سجل حضور حتى الآن</div>}
                </div>
            </div>
        </div>
    );
  };

  const renderSalaryReportModal = () => {
      if (!showSalaryReport) return null;
      const coaches = allUsers.filter(u => u.role === UserRole.COACH);
      const getMonthlyClassCount = (coachId: string) =>
          attendanceRecords.filter(r => {
              if (r.coachId !== coachId) return false;
              if (!r.timestamp) return true;
              return getMonthKey(new Date(r.timestamp)) === currentMonthKey;
          }).length;
      const generateCoachReport = (coach: User) => {
          const summary = calculateCoachSalarySummary(coach, transactions, currentMonthKey);
          const classCount = getMonthlyClassCount(coach.id);
          let reportText = `*📄 تقرير راتب كابتن ${coach.name} (${currentMonthKey}) - أكاديمية ORIANA*\n\n`;
          reportText += `👤 *الراتب الأساسي:* ${summary.baseSalary} ج.م\n`;
          if (summary.classFees > 0) reportText += `🏋️ *بدل الحصص:* ${summary.classFees} ج.م\n`;
          reportText += `📅 *عدد الحصص المنجزة:* ${classCount}\n`;
          reportText += `🎁 *المكافآت:* ${summary.bonuses} ج.م\n`;
          reportText += `⚠️ *الخصومات:* ${summary.deductions} ج.م\n`;
          reportText += `----------------------------\n`;
          reportText += `💰 *صافي المستحق:* ${summary.netSalary} ج.م\n`;
          return reportText;
      };
      const shareCoachReport = (coach: User) => { const report = generateCoachReport(coach); const waPhone = formatEgyptWhatsAppPhone(coach.phone); window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(report)}`, '_blank'); };
      const shareFullReport = () => { let reportText = `*📄 تقرير الرواتب المجمع (${currentMonthKey}) - أكاديمية ORIANA*\n\n`; coaches.forEach(coach => { reportText += generateCoachReport(coach) + "\n\n"; }); window.open(`https://wa.me/?text=${encodeURIComponent(reportText)}`, '_blank'); };
      return (
        <div className={modalOverlayClass} onClick={() => setShowSalaryReport(false)}>
            <div className="bg-white dark:bg-dark-800 rounded-[2rem] p-6 w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col animate-pop-in shadow-[0_0_50px_-12px_rgb(124,58,237,0.25)] border border-white/50 dark:border-dark-700" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-6">
                    <div><h3 className="font-bold text-xl text-gray-800 dark:text-white flex items-center gap-2"><Banknote className="text-violet-600 dark:text-violet-400" size={24}/> تقرير الرواتب والحصص ({currentMonthKey})</h3><p className="text-xs text-gray-500 dark:text-gray-400 mt-1">تقرير تفصيلي عن مستحقات المدربين</p></div>
                    <button onClick={() => setShowSalaryReport(false)} className="bg-gray-100 dark:bg-dark-700 p-2 rounded-full hover:bg-gray-200 dark:hover:bg-dark-600 text-gray-500 dark:text-gray-400"><X size={20}/></button>
                </div>
                <div className="flex-1 overflow-x-auto custom-scrollbar">
                    <table className="w-full text-right border-collapse">
                        <thead className="bg-gray-50 dark:bg-dark-900 text-gray-500 dark:text-gray-400 text-xs font-bold sticky top-0"><tr><th className="p-4 rounded-r-xl">المدرب</th><th className="p-4">الراتب الأساسي</th><th className="p-4">بدل الحصص</th><th className="p-4">عدد الحصص</th><th className="p-4 text-green-600 dark:text-green-400">المكافآت</th><th className="p-4 text-red-500 dark:text-red-400">الخصومات</th><th className="p-4 text-violet-700 dark:text-violet-400">صافي الراتب</th><th className="p-4 rounded-l-xl">إجراء</th></tr></thead>
                        <tbody className="text-sm font-medium text-gray-700 dark:text-gray-300">
                            {coaches.map(coach => {
                                const summary = calculateCoachSalarySummary(coach, transactions, currentMonthKey);
                                const classCount = getMonthlyClassCount(coach.id);
                                return (
                                    <tr key={coach.id} className="border-b border-gray-50 dark:border-dark-700 hover:bg-violet-50/30 dark:hover:bg-violet-900/10 transition-colors">
                                        <td className="p-4 flex items-center gap-3"><img src={coach.avatar || getAvatarFallback(coach.name, '10B981')} className="w-8 h-8 rounded-full bg-gray-100 dark:bg-dark-700" />{coach.name}</td>
                                        <td className="p-4">{summary.baseSalary} ج.م</td><td className="p-4 text-blue-600 dark:text-blue-400">+{summary.classFees}</td><td className="p-4 font-bold">{classCount}</td><td className="p-4 text-green-600 dark:text-green-400">+{summary.bonuses}</td><td className="p-4 text-red-500 dark:text-red-400">-{summary.deductions}</td><td className="p-4 font-bold text-violet-700 dark:text-violet-400 text-base">{summary.netSalary} ج.م</td>
                                        <td className="p-4"><button onClick={() => shareCoachReport(coach)} className="p-2 bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-xl hover:bg-green-200 dark:hover:bg-green-900/50 transition" title="إرسال التقرير للكابتن"><Share2 size={16}/></button></td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
                <div className="mt-4 pt-4 border-t border-gray-100 dark:border-dark-700 flex justify-between items-center text-xs text-gray-500 dark:text-gray-400 font-bold"><span>عدد المدربين: {coaches.length}</span><button onClick={shareFullReport} className="flex items-center gap-2 bg-gray-100 dark:bg-dark-700 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-xl hover:bg-gray-200 dark:hover:bg-dark-600 transition"><Share2 size={16}/> مشاركة التقرير المجمع</button></div>
            </div>
        </div>
      );
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'admin_dash':
        return (
          <div className="space-y-6 animate-fade-in pb-10">
             <div className="grid grid-cols-2 gap-3">
                <div className="bg-white dark:bg-dark-800 p-4 rounded-3xl shadow-sm border border-gray-100 dark:border-dark-700 flex flex-col justify-between h-32 relative overflow-hidden group">
                    <div className="absolute -right-4 -top-4 w-16 h-16 bg-blue-50 dark:bg-blue-900/30 rounded-full group-hover:scale-150 transition-transform duration-500"></div><div className="relative z-10 bg-blue-100 dark:bg-blue-900/50 w-10 h-10 rounded-2xl flex items-center justify-center text-blue-600 dark:text-blue-400 mb-2"><Users size={20}/></div><div><p className="text-gray-400 dark:text-gray-500 text-xs font-bold">الأعضاء</p><h3 className="text-2xl font-bold text-gray-800 dark:text-white">{totalMembers}</h3></div>
                </div>
                <div className="bg-white dark:bg-dark-800 p-4 rounded-3xl shadow-sm border border-gray-100 dark:border-dark-700 flex flex-col justify-between h-32 relative overflow-hidden group">
                    <div className="absolute -right-4 -top-4 w-16 h-16 bg-violet-50 dark:bg-violet-900/30 rounded-full group-hover:scale-150 transition-transform duration-500"></div><div className="relative z-10 bg-violet-100 dark:bg-violet-900/50 w-10 h-10 rounded-2xl flex items-center justify-center text-violet-600 dark:text-violet-400 mb-2"><UserCheck size={20}/></div><div><p className="text-gray-400 dark:text-gray-500 text-xs font-bold">الكباتن</p><h3 className="text-2xl font-bold text-gray-800 dark:text-white">{totalCoaches}</h3></div>
                </div>
                <div className="bg-white dark:bg-dark-800 p-4 rounded-3xl shadow-sm border border-gray-100 dark:border-dark-700 flex flex-col justify-between h-32 relative overflow-hidden group">
                    <div className="absolute -right-4 -top-4 w-16 h-16 bg-green-50 dark:bg-green-900/30 rounded-full group-hover:scale-150 transition-transform duration-500"></div><div className="relative z-10 bg-green-100 dark:bg-green-900/50 w-10 h-10 rounded-2xl flex items-center justify-center text-green-600 dark:text-green-400 mb-2"><TrendingUp size={20}/></div><div><p className="text-gray-400 dark:text-gray-500 text-xs font-bold">إجمالي الدخل</p><h3 className="text-xl font-bold text-gray-800 dark:text-white">{totalSubscriptions.toLocaleString()}</h3></div>
                </div>
                <div className="bg-white dark:bg-dark-800 p-4 rounded-3xl shadow-sm border border-gray-100 dark:border-dark-700 flex flex-col justify-between h-32 relative overflow-hidden group">
                    <div className="absolute -right-4 -top-4 w-16 h-16 bg-yellow-50 dark:bg-yellow-900/30 rounded-full group-hover:scale-150 transition-transform duration-500"></div><div className="relative z-10 bg-yellow-100 dark:bg-yellow-900/50 w-10 h-10 rounded-2xl flex items-center justify-center text-yellow-600 dark:text-yellow-400 mb-2"><Wallet size={20}/></div><div><p className="text-gray-400 dark:text-gray-500 text-xs font-bold">الرواتب</p><h3 className="text-xl font-bold text-gray-800 dark:text-white">{totalSalaries.toLocaleString()}</h3></div>
                </div>
             </div>
             <div className="bg-gradient-to-br from-indigo-900 to-violet-900 rounded-[2rem] p-6 text-white shadow-xl relative overflow-hidden">
                 <div className="absolute top-0 right-0 w-40 h-40 bg-white opacity-5 rounded-full blur-3xl -translate-y-10 translate-x-10"></div>
                 <h3 className="font-bold text-lg mb-6 flex items-center gap-2 relative z-10"><Banknote className="text-yellow-400"/> صافي الربح الشهري</h3>
                 <div className="flex items-center justify-between relative z-10">
                     <div className="flex flex-col"><span className="text-indigo-200 text-xs font-bold mb-1">الرصيد المتاح</span><span className="text-3xl font-bold tracking-tight">{(totalSubscriptions - totalSalaries).toLocaleString()} <span className="text-sm font-normal">ج.م</span></span></div>
                     <div className="bg-white/10 p-3 rounded-2xl backdrop-blur-sm border border-white/10"><TrendingUp className="text-green-400" size={24} /></div>
                 </div>
             </div>
             <div>
                <div className="flex justify-between items-end mb-3 px-1"><h3 className="font-bold text-gray-800 dark:text-white text-lg">حصص اليوم</h3><button onClick={()=>onNavigate && onNavigate('schedules')} className="text-violet-600 dark:text-violet-400 text-xs font-bold">عرض الجدول</button></div>
                <div className="bg-white dark:bg-dark-800 rounded-3xl p-2 shadow-sm border border-gray-100 dark:border-dark-700">
                    {todaysClasses.length > 0 ? todaysClasses.map(c => (
                        <div key={c.id} className="flex items-center gap-3 p-3 border-b border-gray-50 dark:border-dark-700 last:border-0">
                            <div className="bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400 font-bold text-xs p-3 rounded-2xl text-center min-w-[60px]">{c.time.split(' - ')[0]}</div>
                            <div><h4 className="font-bold text-sm text-gray-800 dark:text-white">{c.title}</h4><p className="text-xs text-gray-400 dark:text-gray-500">{c.coach} • {c.branch}</p></div>
                        </div>
                    )) : <div className="text-center py-6 text-gray-400 dark:text-gray-500 text-xs">لا توجد حصص اليوم</div>}
                </div>
             </div>
          </div>
        );

      case 'members':
      case 'staff':
        const isStaff = activeTab === 'staff';
        const targetRole = isStaff ? UserRole.COACH : UserRole.PARENT;
        const usersList = allUsers.filter(u => u.role === targetRole).filter(u => u.name.includes(searchTerm) || u.phone.includes(searchTerm));
        return (
          <div className="space-y-4 animate-fade-in pb-12">
             <div className="bg-white dark:bg-dark-800 p-4 rounded-3xl shadow-sm border border-gray-100 dark:border-dark-700 sticky top-0 z-20">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-gray-800 dark:text-white">{isStaff ? 'إدارة الفريق' : 'قائمة الأعضاء'}</h3>
                    {isStaff && <button onClick={() => setShowSalaryReport(true)} className="bg-gray-100 dark:bg-dark-700 hover:bg-gray-200 dark:hover:bg-dark-600 text-gray-700 dark:text-gray-300 p-3 rounded-2xl transition-colors" title="تقرير الرواتب"><FileText size={20}/></button>}
                    <button onClick={() => { setIsAddingUser(true); setNewUserRole(targetRole); }} className="bg-violet-600 text-white p-3 rounded-2xl shadow-lg shadow-violet-200 dark:shadow-none hover:scale-105 transition-transform"><Plus size={20}/></button>
                </div>
                <div className="relative"><input type="text" placeholder="بحث بالاسم أو الهاتف..." value={searchTerm} onChange={e=>setSearchTerm(e.target.value)} className="w-full bg-gray-50 dark:bg-dark-900 border border-gray-100 dark:border-dark-700 rounded-2xl py-3 px-4 pl-10 text-sm text-gray-800 dark:text-white focus:bg-white dark:focus:bg-dark-800 focus:border-violet-200 dark:focus:border-violet-800 outline-none transition-colors"/><Search className="absolute left-3 top-3.5 text-gray-400 dark:text-gray-500" size={18} /></div>
             </div>
             <div className="space-y-3">
                {usersList.map(user => {
                    const salary = isStaff ? calculateCoachSalary(user) : 0;
                    const waPhone = formatEgyptWhatsAppPhone(user.phone);
                    return (
                    <div key={user.id} className="bg-white dark:bg-dark-800 p-4 rounded-3xl shadow-sm border border-gray-100 dark:border-dark-700 group hover:border-violet-100 dark:hover:border-violet-900/50 transition-colors">
                        <div className="flex items-start justify-between">
                            <div className="flex items-center gap-4">
                                <div className="relative cursor-pointer" onClick={() => setPreviewImage(user.avatar || null)}>
                                    <img src={user.avatar || getAvatarFallback(user.name)} className="w-14 h-14 rounded-2xl bg-gray-100 dark:bg-dark-700 object-cover border border-gray-100 dark:border-dark-700 group-hover:scale-105 transition-transform" />
                                    {user.pendingPaymentProof && <div className="absolute -top-1 -right-1 w-4 h-4 bg-orange-500 border-2 border-white dark:border-dark-800 rounded-full animate-pulse"></div>}
                                </div>
                                <div>
                                    <h4 className="font-bold text-gray-800 dark:text-white text-base">{user.name}</h4><p className="text-xs text-gray-400 dark:text-gray-500 font-medium mb-1">{user.phone}</p>
                                    {isStaff ? <div className="bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-2 py-0.5 rounded-lg text-[10px] font-bold inline-block">مستحق: {salary} ج.م</div> : <div className="flex gap-1"><div className="bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400 px-2 py-0.5 rounded-lg text-[10px] font-bold inline-block">{user.branch}</div>{user.pendingPaymentProof && <div className="bg-orange-50 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 px-2 py-0.5 rounded-lg text-[10px] font-bold inline-block">طلب تجديد</div>}</div>}
                                </div>
                            </div>
                            <div className="flex flex-col gap-2">
                                 <div className="flex gap-2">
                                    <a href={`https://wa.me/${waPhone}`} target="_blank" rel="noreferrer" className="p-2 text-green-500 dark:text-green-400 bg-green-50 dark:bg-green-900/30 rounded-xl hover:bg-green-100 dark:hover:bg-green-900/50 transition"><MessageCircle size={16}/></a>
                                    <button onClick={() => openEditModal(user)} className="p-2 text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-dark-700 rounded-xl hover:bg-gray-100 dark:hover:bg-dark-600 transition relative"><Edit size={16}/>{user.pendingPaymentProof && <span className="absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-full border-2 border-white dark:border-dark-800"></span>}</button>
                                 </div>
                                 <div className="flex gap-2">
                                     {isStaff ? ( <> <button onClick={() => setViewScheduleTarget(user)} className="p-2 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition"><Calendar size={16}/></button> <button onClick={() => setFinanceTarget(user)} className="p-2 text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 rounded-xl hover:bg-green-100 dark:hover:bg-green-900/50 transition"><Wallet size={16}/></button> </>) : ( <button onClick={() => setViewAttendanceTarget(user)} className="p-2 text-blue-500 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-900/50 transition"><CalendarCheck size={16}/></button> )}
                                     <button onClick={(e) => { e.stopPropagation(); setDeleteTarget(user); }} className="p-2 text-red-400 dark:text-red-400 bg-red-50 dark:bg-red-900/30 rounded-xl hover:bg-red-100 dark:hover:bg-red-900/50 transition"><Trash size={16}/></button>
                                 </div>
                            </div>
                        </div>
                    </div>
                )})}
             </div>
          </div>
        );

      case 'schedules':
        const filteredClasses = classes.filter(c => {
            const branchMatch = scheduleFilterBranch === 'الكل' || c.branch === scheduleFilterBranch;
            const coachMatch = scheduleFilterCoach === 'الكل' || c.coach === scheduleFilterCoach;
            return branchMatch && coachMatch;
        });
        const days = WEEKDAY_ORDER;
        return (
            <div className="space-y-4 animate-fade-in pb-12">
                 <div className="bg-white dark:bg-dark-800 p-5 rounded-[2rem] shadow-sm border border-gray-100 dark:border-dark-700 relative z-20">
                     <div className="flex justify-between items-center mb-4"><h2 className="text-2xl font-bold text-gray-800 dark:text-white">إدارة الجداول</h2><button onClick={() => prepareClassForm()} className="bg-violet-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-md hover:bg-violet-700 transition">إضافة حصة</button></div>
                     <div className="grid grid-cols-2 gap-3 relative z-30">
                         <div className="relative"><label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 block mb-1">تصفية بالفرع</label><CustomSelect value={scheduleFilterBranch} onChange={setScheduleFilterBranch} options={[{value:'الكل', label:'كل الفروع'}, ...uniqueBranches]} icon={MapPin} /></div>
                         <div className="relative"><label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 block mb-1">تصفية بالمدرب</label><CustomSelect value={scheduleFilterCoach} onChange={setScheduleFilterCoach} options={[{value:'الكل', label:'كل المدربين'}, ...allUsers.filter(u=>u.role===UserRole.COACH).map(u=>({value:u.name, label:u.name}))]} icon={Clock} /></div>
                     </div>
                     <div className="mt-4 pt-4 border-t border-gray-100 dark:border-dark-700 relative z-10">
                        <button onClick={() => setShowBranchManager(!showBranchManager)} className="text-violet-600 dark:text-violet-400 text-xs font-bold flex items-center gap-1 hover:underline mb-3"><Settings size={12}/> إدارة الفروع</button>
                        {showBranchManager && (
                            <div className="animate-fade-in space-y-3 bg-violet-50/50 dark:bg-violet-900/20 p-3 rounded-xl border border-violet-100 dark:border-violet-900/30">
                                <form onSubmit={handleAddBranchSubmit} className="flex gap-2"><input type="text" value={newBranchName} onChange={e=>setNewBranchName(e.target.value)} placeholder="اسم الفرع الجديد" className="flex-1 bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-violet-300 text-gray-800 dark:text-white"/><button type="submit" className="bg-violet-600 text-white px-3 rounded-xl font-bold text-xs shadow-sm">إضافة</button></form>
                                <div className="flex flex-wrap gap-2">
                                    {uniqueBranchNames.length > 0 ? uniqueBranchNames.map(b => (
                                        <div key={b} className="bg-white dark:bg-dark-800 text-gray-700 dark:text-gray-300 pl-3 pr-1 py-1.5 rounded-lg text-xs flex items-center gap-2 border border-gray-200 dark:border-dark-600 shadow-sm group hover:border-violet-200 dark:hover:border-violet-700 transition-all">
                                            <span className="font-bold">{b}</span>
                                            <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setDeleteBranchTarget(b); }} className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-red-50 dark:hover:bg-red-900/30 text-gray-400 hover:text-red-500 transition-colors cursor-pointer" title="حذف الفرع"><X size={14}/></button>
                                        </div>
                                    )) : <span className="text-xs text-gray-400 dark:text-gray-500">لا توجد فروع مضافة</span>}
                                </div>
                            </div>
                        )}
                     </div>
                 </div>
                 
                 <div className="space-y-6 relative z-0">
                     {days.map(day => {
                         const dayClasses = filteredClasses.filter(c => c.date === day);
                         if (dayClasses.length === 0) return null;
                         return (
                             <div key={day} className="relative pl-4">
                                 <div className="sticky top-0 bg-gray-50 dark:bg-dark-900 z-10 py-2 mb-2 flex items-center gap-2"><div className="w-3 h-3 bg-violet-600 rounded-full"></div><h3 className="font-bold text-gray-500 dark:text-gray-400 text-sm">{day}</h3></div>
                                 <div className="space-y-3 border-r-2 border-violet-100 dark:border-violet-900/30 pr-4 mr-1.5">
                                     {dayClasses.map(cls => (
                                         <div key={cls.id} className="bg-white dark:bg-dark-800 p-4 rounded-2xl border border-gray-100 dark:border-dark-700 shadow-sm relative group hover:border-violet-200 dark:hover:border-violet-800 transition-colors">
                                             <div className="flex justify-between items-start">
                                                 <div>
                                                     <div className="flex items-center gap-2 mb-1"><span className="bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400 text-[10px] font-bold px-2 py-0.5 rounded-md">{cls.time}</span><span className="text-[10px] text-gray-400 dark:text-gray-500 border border-gray-100 dark:border-dark-600 px-2 py-0.5 rounded-md">{cls.branch}</span></div>
                                                     <h4 className="font-bold text-gray-800 dark:text-white text-sm">{cls.title}</h4><p className="text-xs text-gray-400 dark:text-gray-500 mt-1 flex items-center gap-1"><UserCheck size={10}/> {cls.coach}</p>
                                                 </div>
                                                 <div className="flex gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                                     <button onClick={() => prepareClassForm(cls)} className="p-1.5 bg-gray-50 dark:bg-dark-700 text-gray-500 dark:text-gray-400 rounded-lg hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition"><Edit size={14}/></button>
                                                     <button onClick={() => setDeleteClassTarget(cls)} className="p-1.5 bg-gray-50 dark:bg-dark-700 text-gray-500 dark:text-gray-400 rounded-lg hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition"><Trash size={14}/></button>
                                                 </div>
                                             </div>
                                         </div>
                                     ))}
                                 </div>
                             </div>
                         )
                     })}
                 </div>
            </div>
        );

      case 'broadcast':
         return (
             <div className="space-y-6 animate-fade-in">
                  <div className="text-center py-4"><div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-3 text-red-500 dark:text-red-400 animate-pulse"><Megaphone size={32}/></div><h2 className="text-2xl font-bold text-gray-900 dark:text-white">مركز التنبيهات</h2><p className="text-gray-500 dark:text-gray-400 text-sm">أرسل إشعارات فورية لجميع المستخدمين</p></div>
                  {showSuccessMsg && <div className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 p-4 rounded-2xl text-center font-bold animate-pop-in">تم الإرسال بنجاح! 🚀</div>}
                  {notifError && <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-3 rounded-2xl text-sm text-center font-bold border border-red-100 dark:border-red-800">{notifError}</div>}
                  <form onSubmit={handleSubmitNotification} className="bg-white dark:bg-dark-800 p-6 rounded-[2rem] border border-gray-100 dark:border-dark-700 shadow-sm space-y-4">
                      <div className="space-y-1"><label className={labelClass}>عنوان الرسالة</label><input type="text" value={notifTitle} onChange={e => setNotifTitle(e.target.value)} className={inputClass} placeholder="مثال: تنبيه هام بخصوص مواعيد رمضان" /></div>
                      <div className="space-y-1"><label className={labelClass}>نص الرسالة</label><textarea value={notifMessage} onChange={e => setNotifMessage(e.target.value)} className={`${inputClass} min-h-[120px] resize-none`} placeholder="اكتب رسالتك هنا..." /></div>
                      <div className="space-y-2"><label className={labelClass}>توجيه إلى</label><div className="flex bg-gray-50 dark:bg-dark-900 p-1 rounded-2xl border border-gray-100 dark:border-dark-700">{[{id:'ALL',label:'الجميع'},{id:'PARENT',label:'الأعضاء'},{id:'COACH',label:'الكباتن'}].map(opt=>(<button key={opt.id} type="button" onClick={()=>setNotifTarget(opt.id as any)} className={`flex-1 py-3 rounded-xl text-xs font-bold transition-all ${notifTarget===opt.id?'bg-white dark:bg-dark-800 text-violet-600 dark:text-violet-400 shadow-sm':'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'}`}>{opt.label}</button>))}</div></div>
                      <button type="submit" className="w-full bg-violet-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-violet-200 dark:shadow-none flex items-center justify-center gap-2 hover:bg-violet-700 transition-colors"><Send size={18} /> إرسال الإشعار</button>
                  </form>
             </div>
         );

      case 'settings':
         if (!currentUser) return null;
         return (
             <div className="space-y-6 animate-fade-in">
                <div className="bg-white dark:bg-dark-800 p-6 rounded-[2rem] border border-gray-100 dark:border-dark-700 shadow-sm text-center">
                    <div className="relative inline-block mb-3"><img src={currentUser.avatar} className="w-24 h-24 rounded-full bg-gray-100 dark:bg-dark-700 border-4 border-gray-50 dark:border-dark-900 object-cover" alt=""/><button onClick={()=>openEditModal(currentUser)} className="absolute bottom-0 right-0 bg-violet-600 text-white p-2 rounded-full border-2 border-white dark:border-dark-800"><Edit size={14}/></button></div>
                    <h3 className="font-bold text-xl text-gray-800 dark:text-white">{currentUser.name}</h3><p className="text-sm text-gray-400 dark:text-gray-500 mb-4">{currentUser.phone}</p><div className="bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400 px-4 py-2 rounded-xl text-sm font-bold inline-block">بوابة الإدارة العليا 🛡️</div>
                </div>
                <div className="bg-white dark:bg-dark-800 p-5 rounded-[2rem] border border-gray-100 dark:border-dark-700 shadow-sm">
                    <h3 className="font-bold text-gray-800 dark:text-white mb-4 flex items-center gap-2"><Shield size={18} className="text-violet-600 dark:text-violet-400"/> المسؤولين</h3>
                    <div className="space-y-3">
                      {allUsers.filter(u => u.role === UserRole.ADMIN).map(admin => (
                        <div key={admin.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-dark-900 rounded-2xl border border-gray-100 dark:border-dark-700">
                           <div className="flex items-center gap-3">
                              <img src={admin.avatar} className="w-10 h-10 rounded-full bg-white dark:bg-dark-800 object-cover" alt=""/>
                              <div>
                                  <h4 className="font-bold text-sm text-gray-800 dark:text-white">{admin.name}</h4>
                                  <p className="text-xs text-gray-400 dark:text-gray-500">{admin.phone}</p>
                              </div>
                           </div>
                           {(currentUser.id === 'admin_main_account' || currentUser.phone === '01128508959') && admin.id !== currentUser.id && admin.id !== 'admin_main_account' && (
                              <button 
                                  onClick={() => setDeleteTarget(admin)}
                                  className="p-2 text-red-500 hover:text-red-700 bg-red-50 dark:bg-red-900/20 rounded-xl transition-colors"
                                  title="حذف المسؤول"
                              >
                                  <Trash size={16} />
                              </button>
                           )}
                        </div>
                      ))}
                    </div>
                    <button onClick={() => { setIsAddingUser(true); setNewUserRole(UserRole.ADMIN); }} className="w-full mt-4 bg-gray-50 dark:bg-dark-900 hover:bg-gray-100 dark:hover:bg-dark-800 text-gray-600 dark:text-gray-300 py-3 rounded-xl font-bold text-sm transition-colors border border-gray-100 dark:border-dark-700 border-dashed flex items-center justify-center gap-2"><Plus size={16}/> إضافة مسؤول جديد</button>
                </div>
             </div>
         );

      default: return null;
    }
  };

  return (
    <>
        {isAddingUser && renderAddUserModal()}
        {deleteTarget && renderDeleteConfirmModal()}
        {deleteClassTarget && renderDeleteClassConfirmModal()}
        {deleteBranchTarget && renderDeleteBranchConfirmModal()}
        {editUserTarget && renderEditUserModal()}
        {financeTarget && renderFinanceModal()}
        {viewScheduleTarget && renderCoachScheduleModal()}
        {viewAttendanceTarget && renderAttendanceHistoryModal()}
        {showSalaryReport && renderSalaryReportModal()}
        {feedbackTarget && renderFeedbackViewModal()}
        {attendanceReportTarget && renderAttendanceReportModal()}
        {(isAddingClass || isEditingClass) && renderClassModal()}
        {previewImage && renderImagePreviewModal()}
        {renderTabContent()}
    </>
  );
};