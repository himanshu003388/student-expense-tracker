import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatINR, getDaysRemainingInMonth } from '../constants';
import { AppTheme } from '../theme';

interface SummaryCardProps {
  totalIncome: number;
  totalExpenses: number;
  todayExpenses: number;
  monthExpenses: number;
  monthlyBudget: number;
  theme: AppTheme;
  onEditBudget: () => void;
}

export function SummaryCard({
  totalIncome,
  totalExpenses,
  todayExpenses,
  monthExpenses,
  monthlyBudget,
  theme,
  onEditBudget,
}: SummaryCardProps) {
  const balance = totalIncome - totalExpenses;
  const budgetRatio = monthlyBudget > 0 ? Math.min(monthExpenses / monthlyBudget, 1) : 0;
  const isOverBudget = monthlyBudget > 0 && monthExpenses > monthlyBudget;
  const remainingBudget = monthlyBudget - monthExpenses;
  const daysLeft = getDaysRemainingInMonth();
  const safeDaily = remainingBudget > 0 ? Math.floor(remainingBudget / daysLeft) : 0;

  return (
    <View style={[styles.card, { backgroundColor: theme.heroBg, borderColor: theme.border, borderWidth: theme.mode === 'dark' ? 1 : 0 }]}>
      <View style={styles.topRow}>
        <View>
          <Text style={[styles.label, { color: theme.heroSubtext }]}>Overall Balance</Text>
          <Text style={[styles.balance, { color: theme.heroText }, balance < 0 && styles.negativeBalance]}>
            {formatINR(balance)}
          </Text>
        </View>
        <View style={[styles.todayPill, { backgroundColor: theme.heroInner }]}>
          <Text style={[styles.todayLabel, { color: theme.heroSubtext }]}>Today Spent</Text>
          <Text style={styles.todayValue}>{formatINR(todayExpenses)}</Text>
        </View>
      </View>

      <View style={[styles.statsRow, { backgroundColor: theme.heroInner }]}>
        <View style={styles.statBox}>
          <View style={styles.statHeader}>
            <Ionicons name="arrow-down-circle" size={16} color="#4ADE80" />
            <Text style={styles.statLabel}>Money Added</Text>
          </View>
          <Text style={styles.statValue}>{formatINR(totalIncome)}</Text>
        </View>

        <View style={[styles.divider, { backgroundColor: theme.heroDivider }]} />

        <View style={styles.statBox}>
          <View style={styles.statHeader}>
            <Ionicons name="arrow-up-circle" size={16} color="#FB7185" />
            <Text style={styles.statLabel}>Total Spent</Text>
          </View>
          <Text style={styles.statValue}>{formatINR(totalExpenses)}</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.budgetSection} onPress={onEditBudget} activeOpacity={0.8}>
        <View style={styles.budgetHeader}>
          <Text style={styles.budgetTitle}>This Month vs Budget</Text>
          <View style={styles.budgetEditRow}>
            <Text style={[styles.budgetNumbers, isOverBudget && styles.overBudgetText]}>
              {formatINR(monthExpenses)} / {formatINR(monthlyBudget)}
            </Text>
            <Ionicons name="pencil" size={12} color="#CBD5E1" style={{ marginLeft: 6 }} />
          </View>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.round(budgetRatio * 100)}%`,
                backgroundColor: isOverBudget ? '#FB7185' : '#38BDF8',
              },
            ]}
          />
        </View>
        {monthlyBudget > 0 && (
          <Text style={[styles.budgetSubNote, isOverBudget && styles.overBudgetText]}>
            {isOverBudget
              ? `Over budget by ${formatINR(Math.abs(remainingBudget))} this month`
              : `Safe spend: ${formatINR(safeDaily)}/day (${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left)`}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 4,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  label: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  balance: {
    color: '#F8FAFC',
    fontSize: 30,
    fontWeight: '800',
    marginTop: 2,
  },
  negativeBalance: {
    color: '#FDA4AF',
  },
  todayPill: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: 'flex-end',
  },
  todayLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
  },
  todayValue: {
    color: '#FDE047',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 12,
    marginTop: 14,
  },
  statBox: {
    flex: 1,
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statLabel: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '500',
  },
  statValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  divider: {
    width: 1,
    height: 30,
    backgroundColor: '#334155',
    marginHorizontal: 12,
  },
  budgetSection: {
    marginTop: 14,
  },
  budgetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  budgetTitle: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  budgetEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  budgetNumbers: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
  },
  overBudgetText: {
    color: '#FDA4AF',
  },
  progressTrack: {
    height: 7,
    backgroundColor: '#1E293B',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  budgetSubNote: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 6,
  },
});
