import { ExpenseCategory } from './types';

export interface CategoryMeta {
  id: ExpenseCategory;
  label: string;
  icon: string;
  color: string;
  bg: string;
}

export const EXPENSE_CATEGORIES: CategoryMeta[] = [
  { id: 'food', label: 'Food & Mess', icon: 'fast-food-outline', color: '#EA580C', bg: '#FFEDD5' },
  { id: 'travel', label: 'Travel', icon: 'bus-outline', color: '#0284C7', bg: '#E0F2FE' },
  { id: 'books', label: 'Books & Print', icon: 'book-outline', color: '#7C3AED', bg: '#EDE9FE' },
  { id: 'hostel', label: 'Hostel / Rent', icon: 'bed-outline', color: '#0D9488', bg: '#CCFBF1' },
  { id: 'bills', label: 'Recharge & Bills', icon: 'phone-portrait-outline', color: '#DB2777', bg: '#FCE7F3' },
  { id: 'fun', label: 'Fun & Hangout', icon: 'cafe-outline', color: '#D97706', bg: '#FEF3C7' },
  { id: 'other', label: 'Other', icon: 'ellipsis-horizontal-circle-outline', color: '#475569', bg: '#F1F5F9' },
];

export const CATEGORY_MAP: Record<ExpenseCategory, CategoryMeta> = EXPENSE_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ExpenseCategory, CategoryMeta>
);

export function formatINR(amount: number): string {
  const isNegative = amount < 0;
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${isNegative ? '-' : ''}₹${formatted}`;
}

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO(): string {
  return toISODate(new Date());
}

export function getYesterdayISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toISODate(d);
}

export function isValidISODate(isoDate: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function shiftISODate(isoDate: string, deltaDays: number): string {
  const base = isValidISODate(isoDate) ? isoDate : getTodayISO();
  const [y, m, d] = base.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return toISODate(dt);
}

export function formatDayLabel(isoDate: string): string {
  const today = getTodayISO();
  if (isoDate === today) return 'Today';
  const yesterday = getYesterdayISO();
  if (isoDate === yesterday) return 'Yesterday';

  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: isoDate.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
  });
}

export function isWithinLastDays(isoDate: string, days: number): boolean {
  if (!isValidISODate(isoDate)) return false;
  const [y, m, d] = isoDate.split('-').map(Number);
  const targetUTC = Date.UTC(y, m - 1, d);
  const now = new Date();
  const todayUTC = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = (todayUTC - targetUTC) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays < days;
}

export function getCurrentMonthKey(): string {
  return getTodayISO().slice(0, 7);
}

export function isCurrentMonth(isoDate: string): boolean {
  return isoDate.slice(0, 7) === getCurrentMonthKey();
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return getCurrentMonthKey();
  const dt = new Date(y, m - 1 + deltaMonths, 1);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatMonthLabel(monthKey: string, short = false): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString('en-IN', {
    month: short ? 'short' : 'long',
    year: 'numeric',
  });
}

export function getDaysRemainingInMonth(): number {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return Math.max(1, lastDay - now.getDate() + 1);
}
