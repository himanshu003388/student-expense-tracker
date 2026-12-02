import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatDayLabel, formatINR } from '../constants';
import { AppTheme } from '../theme';
import { UdhaarDirection, UdhaarEntry } from '../types';

interface UdhaarSectionProps {
  entries: UdhaarEntry[];
  theme: AppTheme;
  onAdd: (direction: UdhaarDirection) => void;
  onEdit: (entry: UdhaarEntry) => void;
  onToggleSettle: (id: string) => void;
  onClearSettled: () => void;
}

export function UdhaarSection({
  entries,
  theme,
  onAdd,
  onEdit,
  onToggleSettle,
  onClearSettled,
}: UdhaarSectionProps) {
  const [showSettled, setShowSettled] = useState(false);

  const { pending, settled, toReceive, toPay } = useMemo(() => {
    const pendingList: UdhaarEntry[] = [];
    const settledList: UdhaarEntry[] = [];
    let receiveSum = 0;
    let paySum = 0;

    const sorted = [...entries].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt - a.createdAt;
    });

    for (const item of sorted) {
      if (item.settled) {
        settledList.push(item);
      } else {
        pendingList.push(item);
        if (item.direction === 'they_owe_me') receiveSum += item.amount;
        else paySum += item.amount;
      }
    }

    return {
      pending: pendingList,
      settled: settledList,
      toReceive: receiveSum,
      toPay: paySum,
    };
  }, [entries]);

  const net = toReceive - toPay;

  return (
    <View>
      <View
        style={[
          styles.summaryCard,
          {
            backgroundColor: theme.heroBg,
            borderColor: theme.border,
            borderWidth: theme.mode === 'dark' ? 1 : 0,
          },
        ]}
      >
        <Text style={[styles.summaryLabel, { color: theme.heroSubtext }]}>Net Pending Balance</Text>
        <Text
          style={[
            styles.netAmount,
            { color: theme.heroText },
            net > 0 ? styles.netPositive : net < 0 ? styles.netNegative : undefined,
          ]}
        >
          {net > 0 ? '+' : ''}
          {formatINR(net)}
        </Text>
        <Text style={[styles.netHint, { color: theme.heroSubtext }]}>
          {net > 0
            ? 'Friends owe you more overall'
            : net < 0
              ? 'You owe friends more overall'
              : 'All even right now'}
        </Text>

        <View style={[styles.splitRow, { backgroundColor: theme.heroInner }]}>
          <View style={styles.splitBox}>
            <Text style={styles.splitLabel}>To Receive</Text>
            <Text style={[styles.splitValue, { color: '#4ADE80' }]}>{formatINR(toReceive)}</Text>
          </View>
          <View style={[styles.divider, { backgroundColor: theme.heroDivider }]} />
          <View style={styles.splitBox}>
            <Text style={styles.splitLabel}>To Pay</Text>
            <Text style={[styles.splitValue, { color: '#FB7185' }]}>{formatINR(toPay)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.receiveBtn]}
          onPress={() => onAdd('they_owe_me')}
          activeOpacity={0.85}
        >
          <Ionicons name="arrow-down-circle-outline" size={19} color="#FFFFFF" />
          <Text style={styles.actionBtnText}>Friend Owes Me</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, styles.payBtn]}
          onPress={() => onAdd('i_owe')}
          activeOpacity={0.85}
        >
          <Ionicons name="arrow-up-circle-outline" size={19} color="#FFFFFF" />
          <Text style={styles.actionBtnText}>I Borrowed</Text>
        </TouchableOpacity>
      </View>

      <Text style={[styles.sectionHeader, { color: theme.textSecondary }]}>
        Pending ({pending.length})
      </Text>

      {pending.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Ionicons name="people-outline" size={36} color={theme.textMuted} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>No pending udhaar</Text>
          <Text style={[styles.emptySubtext, { color: theme.textMuted }]}>
            Track small splits, canteen IOUs, or borrowed cash with friends and settle with 1 tap.
          </Text>
        </View>
      ) : (
        pending.map((item) => {
          const isReceive = item.direction === 'they_owe_me';
          return (
            <TouchableOpacity
              key={item.id}
              style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
              onPress={() => onEdit(item)}
              activeOpacity={0.75}
            >
              <View
                style={[
                  styles.avatar,
                  { backgroundColor: isReceive ? '#DCFCE7' : '#FEE2E2' },
                ]}
              >
                <Text
                  style={[
                    styles.avatarText,
                    { color: isReceive ? '#15803D' : '#C2413B' },
                  ]}
                >
                  {item.person.slice(0, 1).toUpperCase()}
                </Text>
              </View>

              <View style={styles.info}>
                <Text style={[styles.personName, { color: theme.text }]} numberOfLines={1}>
                  {item.person}
                </Text>
                <Text style={[styles.meta, { color: theme.textMuted }]} numberOfLines={1}>
                  {isReceive ? 'Owes you' : 'You owe'} · {item.note} · {formatDayLabel(item.date)}
                </Text>
              </View>

              <View style={styles.rightCol}>
                <Text
                  style={[
                    styles.amount,
                    { color: isReceive ? '#22C55E' : '#F87171' },
                  ]}
                >
                  {formatINR(item.amount)}
                </Text>
                <TouchableOpacity
                  style={[styles.settleBtn, { backgroundColor: theme.chipBg }]}
                  onPress={() => onToggleSettle(item.id)}
                >
                  <Ionicons name="checkmark" size={13} color={theme.text} />
                  <Text style={[styles.settleBtnText, { color: theme.text }]}>Settle</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          );
        })
      )}

      {settled.length > 0 && (
        <View style={styles.settledWrap}>
          <View style={styles.settledBar}>
            <TouchableOpacity
              style={styles.settledToggle}
              onPress={() => setShowSettled((prev) => !prev)}
            >
              <Text style={[styles.settledToggleText, { color: theme.textSecondary }]}>
                {showSettled ? 'Hide' : 'Show'} Settled ({settled.length})
              </Text>
              <Ionicons
                name={showSettled ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={theme.textSecondary}
              />
            </TouchableOpacity>

            <TouchableOpacity onPress={onClearSettled}>
              <Text style={styles.clearText}>Clear Settled</Text>
            </TouchableOpacity>
          </View>

          {showSettled &&
            settled.map((item) => {
              const isReceive = item.direction === 'they_owe_me';
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.card,
                    styles.settledCard,
                    { backgroundColor: theme.card, borderColor: theme.border },
                  ]}
                  onPress={() => onEdit(item)}
                  activeOpacity={0.75}
                >
                  <View style={[styles.avatar, { backgroundColor: theme.chipBg }]}>
                    <Ionicons name="checkmark-done" size={18} color={theme.textMuted} />
                  </View>

                  <View style={styles.info}>
                    <Text
                      style={[
                        styles.personName,
                        styles.settledStrike,
                        { color: theme.textMuted },
                      ]}
                      numberOfLines={1}
                    >
                      {item.person}
                    </Text>
                    <Text style={[styles.meta, { color: theme.textMuted }]} numberOfLines={1}>
                      {isReceive ? 'Received' : 'Paid back'} · {item.note}
                    </Text>
                  </View>

                  <View style={styles.rightCol}>
                    <Text style={[styles.amount, { color: theme.textMuted }]}>
                      {formatINR(item.amount)}
                    </Text>
                    <TouchableOpacity
                      style={[styles.reopenBtn, { backgroundColor: theme.chipBg }]}
                      onPress={() => onToggleSettle(item.id)}
                    >
                      <Text style={[styles.reopenBtnText, { color: theme.textSecondary }]}>
                        Reopen
                      </Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
  },
  summaryLabel: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  netAmount: {
    color: '#F8FAFC',
    fontSize: 28,
    fontWeight: '800',
    marginTop: 2,
  },
  netPositive: {
    color: '#4ADE80',
  },
  netNegative: {
    color: '#FDBA74',
  },
  netHint: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 12,
    marginTop: 14,
  },
  splitBox: {
    flex: 1,
  },
  splitLabel: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '500',
  },
  splitValue: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 3,
  },
  divider: {
    width: 1,
    height: 28,
    backgroundColor: '#334155',
    marginHorizontal: 12,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 14,
  },
  receiveBtn: {
    backgroundColor: '#16A34A',
  },
  payBtn: {
    backgroundColor: '#DC584A',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 10,
  },
  emptySubtext: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  settledCard: {
    opacity: 0.78,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
  },
  info: {
    flex: 1,
  },
  personName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  settledStrike: {
    textDecorationLine: 'line-through',
    color: '#475569',
  },
  meta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  rightCol: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  amount: {
    fontSize: 15,
    fontWeight: '800',
  },
  settleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 5,
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  settleBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
  reopenBtn: {
    marginTop: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
  },
  reopenBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  settledWrap: {
    marginTop: 12,
  },
  settledBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  settledToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  settledToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  clearText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },
});
