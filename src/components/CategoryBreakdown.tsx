import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { EXPENSE_CATEGORIES, formatINR } from '../constants';
import { AppTheme } from '../theme';
import { ExpenseCategory, Transaction } from '../types';

interface CategoryBreakdownProps {
  expenses: Transaction[];
  theme: AppTheme;
}

export function CategoryBreakdown({ expenses, theme }: CategoryBreakdownProps) {
  const total = expenses.reduce((sum, item) => sum + item.amount, 0);
  if (total === 0) return null;

  const totalsByCategory = expenses.reduce(
    (acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + item.amount;
      return acc;
    },
    {} as Record<ExpenseCategory, number>
  );

  const items = EXPENSE_CATEGORIES.map((cat) => ({
    ...cat,
    amount: totalsByCategory[cat.id] || 0,
  }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  return (
    <View style={[styles.container, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Text style={[styles.title, { color: theme.text }]}>Spending Breakdown</Text>
      {items.map((item) => {
        const pct = Math.round((item.amount / total) * 100);
        return (
          <View key={item.id} style={styles.row}>
            <View style={styles.rowTop}>
              <Text style={[styles.catName, { color: theme.textSecondary }]}>{item.label}</Text>
              <Text style={[styles.catAmount, { color: theme.text }]}>
                {formatINR(item.amount)} <Text style={[styles.pct, { color: theme.textMuted }]}>({pct}%)</Text>
              </Text>
            </View>
            <View style={[styles.track, { backgroundColor: theme.trackBg }]}>
              <View
                style={[
                  styles.fill,
                  { width: `${pct}%`, backgroundColor: item.color },
                ]}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 10,
  },
  row: {
    marginBottom: 9,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  catName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  catAmount: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  pct: {
    color: '#64748B',
    fontWeight: '500',
  },
  track: {
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
