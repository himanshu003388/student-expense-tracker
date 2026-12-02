export type ThemeMode = 'light' | 'dark';

export interface AppTheme {
  mode: ThemeMode;
  bg: string;
  card: string;
  cardAlt: string;
  cardCurrentBg: string;
  cardCurrentBorder: string;
  heroBg: string;
  heroInner: string;
  heroDivider: string;
  heroText: string;
  heroSubtext: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  inputBg: string;
  inputBorder: string;
  pillBg: string;
  chipBg: string;
  chipActiveBg: string;
  chipActiveText: string;
  switchTrack: string;
  switchActiveBg: string;
  trackBg: string;
  badgeBlueBg: string;
  badgeBlueText: string;
  badgeGreenBg: string;
  badgeGreenText: string;
  overlay: string;
}

export const LIGHT_THEME: AppTheme = {
  mode: 'light',
  bg: '#F8FAFC',
  card: '#FFFFFF',
  cardAlt: '#F8FAFC',
  cardCurrentBg: '#F8FAFF',
  cardCurrentBorder: '#93C5FD',
  heroBg: '#0F172A',
  heroInner: '#1E293B',
  heroDivider: '#334155',
  heroText: '#F8FAFC',
  heroSubtext: '#94A3B8',
  text: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#64748B',
  border: '#E2E8F0',
  inputBg: '#F8FAFC',
  inputBorder: '#CBD5E1',
  pillBg: '#E2E8F0',
  chipBg: '#F1F5F9',
  chipActiveBg: '#0F172A',
  chipActiveText: '#FFFFFF',
  switchTrack: '#E2E8F0',
  switchActiveBg: '#FFFFFF',
  trackBg: '#F1F5F9',
  badgeBlueBg: '#DBEAFE',
  badgeBlueText: '#1D4ED8',
  badgeGreenBg: '#DCFCE7',
  badgeGreenText: '#15803D',
  overlay: 'rgba(15, 23, 42, 0.5)',
};

export const DARK_THEME: AppTheme = {
  mode: 'dark',
  bg: '#0B1120',
  card: '#131C31',
  cardAlt: '#1A2540',
  cardCurrentBg: '#172544',
  cardCurrentBorder: '#3B82F6',
  heroBg: '#162033',
  heroInner: '#1E293B',
  heroDivider: '#334155',
  heroText: '#F8FAFC',
  heroSubtext: '#94A3B8',
  text: '#F1F5F9',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  border: '#23314D',
  inputBg: '#1A2540',
  inputBorder: '#334155',
  pillBg: '#1E293B',
  chipBg: '#1E293B',
  chipActiveBg: '#3B82F6',
  chipActiveText: '#FFFFFF',
  switchTrack: '#1E293B',
  switchActiveBg: '#0F172A',
  trackBg: '#1E293B',
  badgeBlueBg: '#1E3A5F',
  badgeBlueText: '#93C5FD',
  badgeGreenBg: '#143828',
  badgeGreenText: '#6EE7B7',
  overlay: 'rgba(2, 6, 23, 0.72)',
};
