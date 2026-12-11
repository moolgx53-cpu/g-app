

export enum UserRole {
  ADMIN = 'ADMIN',
  PARENT = 'PARENT',
  COACH = 'COACH'
}

export type Level = 'المستوى البرونزي' | 'المستوى الفضي' | 'المستوى الذهبي';

export interface ChecklistItem {
  id: string;
  label: string;
  category: string;
}

export interface User {
  id: string;
  name: string;
  phone: string;
  password?: string;
  isTempPassword?: boolean;
  passwordUpdatedAt?: number;
  role: UserRole;
  avatar?: string;
  branch?: string;
  salary?: number | null; // Base Salary
  subscriptionPrice?: number | null;
  fcmToken?: string;
  platform?: 'web' | 'android';
  
  // Member Specific Fields
  subscriptionEndDate?: string;
  gallery?: string[]; // Array of image URLs
  pendingPaymentProof?: string | null; // Image URL of receipt
  feedbacks?: {
    date: string;
    rating: number;
    comment: string;
    type: 'COACH' | 'FACILITY';
  }[];
  
  // Student Fields embedded in User for simplicity in this architecture
  currentLevel?: Level;
  achievedSkills?: string[]; // IDs of checked checklist items
  points?: number;
  
  // Daily Challenge Tracking
  dailyChallengeStreak?: number; // Days completed this month
  lastChallengeDate?: string; // To prevent double clicking same day
  
  monthlyProgress?: Record<string, number>; // Track streaks per month

  badges?: Badge[];
  
  // Skill Progress Bars
  skills?: {
    name: string;
    progress: number;
    category: string;
  }[];

  // Added to support direct updates and UI display
  lastRating?: StudentRating | null;
}

export interface WalletTransaction {
  id: string;
  coachId: string;
  type: 'CLASS_FEE' | 'BONUS' | 'DEDUCTION';
  amount: number;
  reason: string; // e.g., "حصص اليوم", "مكافأة تميز", "تأخير"
  date: string;
  timestamp: number;
}

export interface Badge {
  id: string;
  name: string;
  icon: string;
  earnedDate?: string;
  description: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  date: string;
  target: 'ALL' | 'PARENT' | 'COACH' | 'ADMIN' | string; // Allow specific User ID
  isRead?: boolean; // Deprecated for broadcasts, used for single user logic
  readBy?: string[]; // Array of User IDs who read this notification
  readAt?: number;
  timestamp?: number;
  studentId?: string;
}

export interface StudentRating {
  stars: number;
  note: string;
  date: string;
  coachName: string;
}

export interface Student extends User {
  level: string; // Keep legacy string for backward compat, use currentLevel for logic
  attendanceRate: number;
  subscriptionStatus: 'active' | 'expired' | 'warning';
  medicalNotes?: string | null;
  height?: number;
  weight?: number;
  skills: {
    name: string;
    progress: number;
    category: string;
  }[];
  badges: Badge[];
  nextClass: string;
  lastRating?: StudentRating | null; // New field for coach feedback
}

export interface Product {
  id: string;
  name: string;
  price: number;
  image: string;
  category: string;
}

export interface AttendanceRecord {
  id: string;
  classId: string;
  className: string;
  coachId: string;
  branch?: string | null;
  date: string;
  timestamp: number;
  attendees: {
    studentId: string;
    studentName: string;
    status: 'present' | 'absent';
    rating?: number | null; // 1-5 Stars
    note?: string | null;   // Coach Note
  }[];
}

export interface ClassSession {
  id: string;
  title: string;
  time: string;
  coach: string;
  coachId?: string;
  branch: string;
  date: string; // "Saturday", "Sunday", etc.
  attendees?: Student[];
}

export interface Lead {
  id: string;
  name: string;
  phone: string;
  status: 'new' | 'contacted' | 'converted';
  interest: string;
}

export interface NavItem {
  id: string;
  label: string;
  icon: any;
}

// Add global window interface extension for Android Native Communication
declare global {
  interface Window {
    Android?: {
      requestBiometricAuth: () => void;
      getFCMToken?: () => void;
      showNotification?: (title: string, body: string, notifId?: string) => void;
      setUserContext?: (userId: string, role: string, branch: string) => void;
      clearUserContext?: () => void;
      areNotificationsEnabled?: () => boolean;
      openNotificationSettings?: () => void;
      isNotificationSoundEnabled?: () => boolean;
      openNotificationChannelSettings?: () => void;
      getAppVersionInfo?: () => string;
      confirmOtaLoaded?: () => void;
      startOtaUpdate?: (zipUrl: string, version: string) => void;
      startApkUpdate?: (apkUrl: string, version: string) => void;
    };
    onBiometricSuccess?: (phone?: string) => void;
    onBiometricError?: (message: string) => void;
    // New function to receive FCM Token from Native Android
    setAndroidToken?: (token: string) => void;
    onAppUpdateProgress?: (percent: number, status: string) => void;
    onAppUpdateError?: (message: string) => void;
  }
}