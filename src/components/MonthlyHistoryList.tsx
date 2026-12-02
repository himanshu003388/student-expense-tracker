import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatINR, formatMonthLabel, getCurrentMonthKey } from '../constants';
import { AppTheme } from '../theme';
import { Transaction } from '../types';

export interface MonthSummary {
  monthKey: string;
  spent: number;
  added: number;
  count: number;
}

interface MonthlyHistoryListProps {
  transactions: Transaction[];
  monthlyBudget: number;
  theme: AppTheme;
  onSelectMonth: (monthKey: string) => void;
}

export function MonthlyHistoryList({
  transactions,
  monthlyBudget,
  theme,
  onSelectMonth,
}: MonthlyHistoryListProps) {
  const currentMonthKey = getCurrentMonthKey();

  const months = useMemo<MonthSummary[]>(() => {
    const map = new Map<string, MonthSummary>();

    for (const tx of transactions) {
      const monthKey = tx.date.slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(monthKey)) continue;
      let entry = map.get(monthKey);
      if (!entry) {
        entry = { monthKey, spent: 0, added: 0, count: 0 };
        map.set(monthKey, entry);
      }
      entry.count += 1;
      if (tx.type === 'expense') entry.spent += tx.amount;
      else entry.added += tx.amount;
    }

    return Array.from(map.values()).sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [transactions]);

  if (months.length === 0) return null;

  return (
    <View style={styles.container}>
      <Text style={[styles.heading, { color: theme.text }]}>Month-by-Month History</Text>
      <Text style={[styles.subheading, { color: theme.textMuted }]}>
        Tap any month to inspect its daily expenses
      </Text>

      {months.map((item) => {
        const isCurrent = item.monthKey === currentMonthKey;
        const net = item.added - item.spent;
        const overBudget = monthlyBudget > 0 && item.spent > monthlyBudget;

        return (
          <TouchableOpacity
            key={item.monthKey}
            style={[
              styles.card,
              { backgroundColor: theme.card, borderColor: theme.border },
              isCurrent && {
                backgroundColor: theme.cardCurrentBg,
                borderColor: theme.cardCurrentBorder,
              },
            ]}
            onPress={() => onSelectMonth(item.monthKey)}
            activeOpacity={0.78}
          >
            <View style={styles.topRow}>
              <View style={styles.titleRow}>
                <Text style={[styles.monthTitle, { color: theme.text }]} numberOfLines={1}>
                  {formatMonthLabel(item.monthKey)}
                </Text>
                {isCurrent && (
                  <View style={[styles.currentBadge, { backgroundColor: theme.badgeBlueBg }]}>
                    <Text style={[styles.currentBadgeText, { color: theme.badgeBlueText }]}>
                      This Month
                    </Text>
                  </View>
                )}
              </View>
              <View style={styles.rightChevron}>
                <Text style={[styles.entryCount, { color: theme.textMuted }]}>
                  {item.count} {item.count === 1 ? 'entry' : 'entries'}
                </Text>
                <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
              </View>
            </View>

            <View style={[styles.metricsRow, { backgroundColor: theme.cardAlt }]}>
              <View style={styles.metricCol}>
                <Text style={[styles.metricLabel, { color: theme.textMuted }]}>Added</Text>
                <Text style={[styles.metricValue, { color: '#22C55E' }]}>
                  {formatINR(item.added)}
                </Text>
              </View>
              <View style={styles.metricCol}>
                <Text style={[styles.metricLabel, { color: theme.textMuted }]}>Spent</Text>
                <Text
                  style={[
                    styles.metricValue,
                    { color: overBudget ? '#F87171' : theme.text },
                  ]}
                >
                  {formatINR(item.spent)}
                </Text>
              </View>
              <View style={styles.metricCol}>
                <Text style={[styles.metricLabel, { color: theme.textMuted }]}>Net</Text>
                <Text
                  style={[
                    styles.metricValue,
                    { color: net >= 0 ? '#38BDF8' : '#F87171' },
                  ]}
                >
                  {net > 0 ? '+' : ''}
                  {formatINR(net)}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },
  heading: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    paddingHorizontal: 4,
  },
  subheading: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    marginBottom: 7,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  currentCard: {
    borderColor: '#93C5FD',
    backgroundColor: '#F8FAFF',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 7,
  },
  titleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginRight: 8,
  },
  monthTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  currentBadge: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  currentBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  rightChevron: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  entryCount: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  metricsRow: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 9,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  metricCol: {
    flex: 1,
  },
  metricLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
});
