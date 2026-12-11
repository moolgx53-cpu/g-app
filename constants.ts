import { Student, Product, ClassSession, Lead, User, UserRole, AppNotification, WalletTransaction, ChecklistItem, Level, Badge } from './types';

// ============================================================================
// ⚙️ إعدادات الإصدار والتحديثات الداخلية عبر GitHub Releases
export const APP_VERSION = "2.0.1";
export const APP_NATIVE_VERSION_CODE = 2;
// عدّل السطر التالي إلى اسم حسابك والمستودع على GitHub مثل: "username/oriana-app"
export const GITHUB_UPDATE_REPO = "moolgx53-cpu/g-app";

// ⚠️ ضع رابط Google Apps Script هنا
// (الرابط الذي حصلت عليه بعد عمل Deploy للكود في جوجل شيت)
export const GOOGLE_SHEETS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzNDSwyNmPYJ-dxPRnigecGINzoVdgTOO6HI-ORZmEC36aGVIqQJUE8d5zJQetIj_iIvw/exec"; 
// ============================================================================

// --- MOCK DATA ---
export const MOCK_STUDENT: Student = {
  id: 'st_12345',
  name: 'أحمد محمد',
  phone: '01000000000',
  role: UserRole.PARENT,
  level: 'المستوى البرونزي',
  currentLevel: 'المستوى البرونزي',
  points: 1450,
  attendanceRate: 85,
  subscriptionStatus: 'active',
  nextClass: 'السبت - 4:00 م',
  skills: [
    { name: 'اللياقة', progress: 75, category: 'اللياقة' },
    { name: 'المرونة', progress: 60, category: 'المرونة' },
    { name: 'الثبات', progress: 80, category: 'الثبات' },
    { name: 'التعامل مع الأدوات', progress: 50, category: 'التعامل مع الأدوات' },
  ],
  badges: [
    { id: 'b1', name: 'ملتزم', icon: '🔥', description: 'حضور كامل لمدة أسبوع' },
    { id: 'b2', name: 'نشيط', icon: '⚡', description: 'أداء ممتاز في الإحماء' }
  ]
};

export const MOCK_USERS: User[] = [
  { id: 'admin_1', name: 'Admin User', phone: '01128508959', role: UserRole.ADMIN, avatar: 'https://ui-avatars.com/api/?name=Admin', isTempPassword: true },
  { id: 'coach_1', name: 'كابتن علي', phone: '01010101010', role: UserRole.COACH, avatar: 'https://ui-avatars.com/api/?name=Ali', salary: 5000 },
  { id: 'parent_1', name: 'أحمد محمد', phone: '01234567890', role: UserRole.PARENT, avatar: 'https://ui-avatars.com/api/?name=Ahmed', subscriptionPrice: 300, currentLevel: 'المستوى البرونزي' },
];

export const SCHEDULE: ClassSession[] = [
  { id: 'c1', title: 'جمباز عام - مستوى 1', time: '04:00 م - 05:00 م', coach: 'كابتن علي', branch: 'فرع الكارما', date: 'السبت' },
  { id: 'c2', title: 'فتنس أطفال', time: '05:00 م - 06:00 م', coach: 'كابتن سارة', branch: 'فرع الكارما', date: 'الأحد' },
  { id: 'c3', title: 'جمباز متقدم', time: '06:00 م - 07:00 م', coach: 'كابتن خالد', branch: 'فرع الكارما', date: 'الاثنين' },
];

export const MOCK_NOTIFICATIONS: AppNotification[] = [
  { id: 'n1', title: 'تذكير بالاشتراك', message: 'اشتراك شهر مارس ينتهي قريباً.', date: '2023-10-25', target: 'PARENT', isRead: false },
  { id: 'n2', title: 'تغيير موعد', message: 'تم تأجيل حصة السبت إلى الساعة 6 مساءً.', date: '2023-10-24', target: 'ALL', isRead: true },
];

export const PRODUCTS: Product[] = [
  { id: 'p1', name: 'تيشيرت الأكاديمية', price: 150, image: 'https://placehold.co/200x200?text=T-Shirt', category: 'ملابس' },
  { id: 'p2', name: 'زجاجة مياه رياضية', price: 80, image: 'https://placehold.co/200x200?text=Bottle', category: 'أدوات' },
];

export const MOCK_TRANSACTIONS: WalletTransaction[] = [];

export const BRANCHES = ['فرع الكارما', 'فرع الشيخ زايد', 'فرع أكتوبر'];

export const BADGE_DEFINITIONS: { name: string; icon: string; desc: string; days: number }[] = [
    { name: 'بداية قوية', icon: '🥉', desc: 'حضور 7 أيام متتالية', days: 7 },
    { name: 'التزام حديدي', icon: '🥈', desc: 'حضور 14 يوم متتالي', days: 14 },
    { name: 'بطل الأكاديمية', icon: '🥇', desc: 'حضور 25 يوم متتالي', days: 25 },
];

export const DAILY_CHALLENGES: Record<string, { title: string, desc: string, points: number, category: string, gifUrl?: string }[]> = {
    'المستوى البرونزي': [
        { title: 'تمرين الضغط (Push-ups)', desc: 'قم بعمل 3 مجموعات، كل مجموعة 5 عدات. ركز على استقامة الظهر.', points: 10, category: 'اللياقة' },
        { title: 'إطالة الفراشة', desc: 'اجلس واثنِ ركبتيك وحاول لمس الأرض بهما لمدة 30 ثانية.', points: 15, category: 'المرونة' },
        { title: 'الوقوف على رجل واحدة', desc: 'حاول الثبات على الرجل اليمنى 10 ثواني، ثم اليسرى.', points: 10, category: 'الثبات' },
        { title: 'القفز في المكان', desc: 'اقفز 20 مرة متتالية مع رفع اليدين.', points: 10, category: 'اللياقة' },
        { title: 'تمرين البطن', desc: 'نام على ظهرك وقم برفع جذعك 10 مرات.', points: 15, category: 'اللياقة' },
        { title: 'لمس الأصابع', desc: 'قف مستقيماً وحاول لمس أصابع قدميك دون ثني الركبة.', points: 20, category: 'المرونة' },
        { title: 'المشي على خط مستقيم', desc: 'تخيل خطاً على الأرض وامشِ عليه باتزان تام.', points: 10, category: 'الثبات' },
    ],
    'المستوى الفضي': [
        { title: 'البلانك (Plank)', desc: 'اثبت في وضع البلانك لمدة 30 ثانية.', points: 20, category: 'الثبات' },
        { title: 'فتح الحوض', desc: 'حاول فتح الحوض لأقصى درجة ممكنة لمدة 45 ثانية.', points: 25, category: 'المرونة' },
        { title: 'تمرين العقلة', desc: 'تعلق في العقلة لمدة 15 ثانية (بمساعدة ولي الأمر).', points: 30, category: 'اللياقة' },
    ],
    'المستوى الذهبي': [
        { title: 'الوقوف على اليدين', desc: 'حاول الوقوف على اليدين بمساعدة الحائط لمدة 10 ثواني.', points: 50, category: 'الثبات' },
        { title: 'كوبري (Bridge)', desc: 'اعمل وضع الكوبري واثبت لمدة 15 ثانية.', points: 40, category: 'المرونة' },
    ]
};

export const LEVEL_CHECKLISTS: Record<string, ChecklistItem[]> = {
    'المستوى الفضي': [
        { id: 's1', label: 'الوقوف على رجل واحدة 10 ثواني', category: 'الثبات' },
        { id: 's2', label: 'القفز تجاوز حاجز صغير', category: 'اللياقة' },
        { id: 's3', label: 'لمس أصابع القدم', category: 'المرونة' },
        { id: 's4', label: 'الدحرجة الأمامية', category: 'المهارة' },
    ],
    'المستوى الذهبي': [
        { id: 'g1', label: 'الوقوف على اليدين (سند)', category: 'الثبات' },
        { id: 'g2', label: 'فتح حوض كامل', category: 'المرونة' },
        { id: 'g3', label: 'العجلة (Cartwheel)', category: 'المهارة' },
        { id: 'g4', label: 'تسلق الحبل', category: 'اللياقة' },
    ]
};

export const GROUP_STUDENTS: Student[] = [];