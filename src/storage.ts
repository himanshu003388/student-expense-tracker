import AsyncStorage from '@react-native-async-storage/async-storage';
import { getTodayISO, isValidISODate } from './constants';
import { AppData, ExpenseCategory, Transaction, UdhaarEntry } from './types';

const STORAGE_KEY = '@student_money_tracker_v1';

const VALID_CATEGORIES = new Set<ExpenseCategory>([
  'food',
  'travel',
  'books',
  'hostel',
  'bills',
  'fun',
  'other',
]);

const DEFAULT_DATA: AppData = {
  transactions: [],
  monthlyBudget: 8000,
  udhaar: [],
  themeMode: 'light',
};

export function sanitizeAppData(rawInput: unknown): AppData {
  if (!rawInput || typeof rawInput !== 'object') return DEFAULT_DATA;
  const parsed = rawInput as Partial<AppData>;
  const fallbackDate = getTodayISO();

  const transactions: Transaction[] = Array.isArray(parsed.transactions)
    ? parsed.transactions
        .filter(
          (item): item is Transaction =>
            Boolean(item) &&
            typeof item.id === 'string' &&
            typeof item.amount === 'number' &&
            Number.isFinite(item.amount) &&
            item.amount > 0 &&
            typeof item.date === 'string'
        )
        .map((item) => ({
          id: item.id,
          type: item.type === 'income' ? 'income' : 'expense',
          amount: Math.round(item.amount * 100) / 100,
          title: typeof item.title === 'string' && item.title.trim() ? item.title : 'Entry',
          category: VALID_CATEGORIES.has(item.category) ? item.category : 'other',
          date: isValidISODate(item.date) ? item.date : fallbackDate,
          createdAt:
            typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
              ? item.createdAt
              : Date.now(),
        }))
    : [];

  const udhaar: UdhaarEntry[] = Array.isArray(parsed.udhaar)
    ? parsed.udhaar
        .filter(
          (item): item is UdhaarEntry =>
            Boolean(item) &&
            typeof item.id === 'string' &&
            typeof item.person === 'string' &&
            item.person.trim().length > 0 &&
            typeof item.amount === 'number' &&
            Number.isFinite(item.amount) &&
            item.amount > 0
        )
        .map((item) => ({
          id: item.id,
          direction: item.direction === 'i_owe' ? 'i_owe' : 'they_owe_me',
          person: item.person.trim(),
          amount: Math.round(item.amount * 100) / 100,
          note: typeof item.note === 'string' ? item.note : '',
          date: typeof item.date === 'string' && isValidISODate(item.date) ? item.date : fallbackDate,
          settled: Boolean(item.settled),
          settledAt:
            typeof item.settledAt === 'number' && Number.isFinite(item.settledAt)
              ? item.settledAt
              : undefined,
          createdAt:
            typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
              ? item.createdAt
              : Date.now(),
        }))
    : [];

  return {
    transactions,
    monthlyBudget:
      typeof parsed.monthlyBudget === 'number' &&
      Number.isFinite(parsed.monthlyBudget) &&
      parsed.monthlyBudget > 0
        ? Math.round(parsed.monthlyBudget)
        : 8000,
    udhaar,
    themeMode: parsed.themeMode === 'dark' ? 'dark' : 'light',
  };
}

export async function loadAppData(): Promise<AppData> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DATA;
    return sanitizeAppData(JSON.parse(raw));
  } catch {
    return DEFAULT_DATA;
  }
}

export async function saveAppData(data: AppData): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
