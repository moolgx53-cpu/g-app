import { User, WalletTransaction } from '../types';

export const WEEKDAY_ORDER = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

export const getLocalISODate = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getMonthKey = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

export const isSameDayRecord = (recordDate: string | undefined | null, targetDate: Date): boolean => {
  if (!recordDate) return false;
  const iso = getLocalISODate(targetDate);
  if (recordDate === iso) return true;
  // Backward compatibility with legacy Arabic locale dates
  const arEg = targetDate.toLocaleDateString('ar-EG');
  return recordDate === arEg;
};

export const parseClassStartMinutes = (timeStr: string): number | null => {
  if (!timeStr) return null;
  try {
    const startPart = timeStr.split(' - ')[0].trim();
    const match = startPart.match(/^(\d{1,2})(?::(\d{1,2}))?\s*(ص|م|AM|PM|am|pm)?$/);
    if (!match) return null;

    let hours = Number(match[1]);
    const minutes = Number(match[2] ?? '0');
    const modifier = match[3]?.toUpperCase();

    if (isNaN(hours) || isNaN(minutes) || hours > 23 || minutes > 59) return null;

    if ((modifier === 'م' || modifier === 'PM') && hours < 12) {
      hours += 12;
    } else if ((modifier === 'ص' || modifier === 'AM') && hours === 12) {
      hours = 0;
    }

    return hours * 60 + minutes;
  } catch {
    return null;
  }
};

export const formatEgyptWhatsAppPhone = (phone: string): string => {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('20')) {
    return digits;
  }
  if (digits.startsWith('0')) {
    return '2' + digits;
  }
  if (digits.length === 10 && digits.startsWith('1')) {
    return '20' + digits;
  }
  return digits;
};

export const getAvatarFallback = (name?: string, bg = '8b5cf6'): string => {
  const encodedName = encodeURIComponent((name || 'User').trim());
  return `https://ui-avatars.com/api/?name=${encodedName}&background=${bg}&color=fff`;
};

export interface CoachSalarySummary {
  baseSalary: number;
  classFees: number;
  bonuses: number;
  deductions: number;
  netSalary: number;
  filteredTransactions: WalletTransaction[];
}

export const calculateCoachSalarySummary = (
  coach: User,
  transactions: WalletTransaction[],
  filterMonthKey: string = getMonthKey()
): CoachSalarySummary => {
  const filteredTransactions = transactions.filter((t) => {
    if (t.coachId !== coach.id) return false;
    if (!filterMonthKey) return true;
    const txDate = t.timestamp ? new Date(t.timestamp) : null;
    if (!txDate || isNaN(txDate.getTime())) return true;
    return getMonthKey(txDate) === filterMonthKey;
  });

  const baseSalary = coach.salary || 0;
  const classFees = filteredTransactions
    .filter((t) => t.type === 'CLASS_FEE')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const bonuses = filteredTransactions
    .filter((t) => t.type === 'BONUS')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const deductions = filteredTransactions
    .filter((t) => t.type === 'DEDUCTION')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  const netSalary = baseSalary + classFees + bonuses - deductions;

  return {
    baseSalary,
    classFees,
    bonuses,
    deductions,
    netSalary,
    filteredTransactions,
  };
};

export const estimateDocBytes = (obj: unknown): number => {
  try {
    const json = JSON.stringify(obj);
    return typeof Blob !== 'undefined' ? new Blob([json]).size : json.length * 2;
  } catch {
    return 0;
  }
};
