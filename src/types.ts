import { ThemeMode } from './theme';

export type TransactionType = 'expense' | 'income';

export type ExpenseCategory =
  | 'food'
  | 'travel'
  | 'books'
  | 'hostel'
  | 'bills'
  | 'fun'
  | 'other';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  title: string;
  category: ExpenseCategory;
  date: string; // YYYY-MM-DD
  createdAt: number;
}

export type UdhaarDirection = 'they_owe_me' | 'i_owe';

export interface UdhaarEntry {
  id: string;
  direction: UdhaarDirection;
  person: string;
  amount: number;
  note: string;
  date: string; // YYYY-MM-DD
  settled: boolean;
  settledAt?: number;
  createdAt: number;
}

export interface AppData {
  transactions: Transaction[];
  monthlyBudget: number;
  udhaar: UdhaarEntry[];
  themeMode: ThemeMode;
}
