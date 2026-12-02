import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  EXPENSE_CATEGORIES,
  getTodayISO,
  getYesterdayISO,
  isValidISODate,
  shiftISODate,
} from '../constants';
import { AppTheme } from '../theme';
import { ExpenseCategory, Transaction, TransactionType } from '../types';

interface TransactionModalProps {
  visible: boolean;
  initialType: TransactionType;
  editingTransaction: Transaction | null;
  theme: AppTheme;
  onClose: () => void;
  onSave: (payload: {
    type: TransactionType;
    amount: number;
    title: string;
    category: ExpenseCategory;
    date: string;
  }) => void;
  onDelete?: (id: string) => void;
}

export function TransactionModal({
  visible,
  initialType,
  editingTransaction,
  theme,
  onClose,
  onSave,
  onDelete,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [date, setDate] = useState(getTodayISO());
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setError('');
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(String(editingTransaction.amount));
      setTitle(editingTransaction.title);
      setCategory(editingTransaction.category);
      setDate(editingTransaction.date);
    } else {
      setType(initialType);
      setAmount('');
      setTitle('');
      setCategory('food');
      setDate(getTodayISO());
    }
  }, [visible, initialType, editingTransaction]);

  const handleSave = () => {
    const parsedAmount = Number(amount.replace(/,/g, '').trim());
    if (
      !parsedAmount ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0 ||
      parsedAmount > 100000000
    ) {
      setError('Enter a valid amount between ₹1 and ₹10,00,00,000.');
      return;
    }

    const cleanDate = date.trim();
    if (!isValidISODate(cleanDate)) {
      setError('Enter a valid calendar date in YYYY-MM-DD format.');
      return;
    }

    const fallbackTitle =
      type === 'income'
        ? 'Pocket Money / Income'
        : EXPENSE_CATEGORIES.find((c) => c.id === category)?.label || 'Expense';

    onSave({
      type,
      amount: Math.round(parsedAmount * 100) / 100,
      title: title.trim() || fallbackTitle,
      category: type === 'income' ? 'other' : category,
      date: cleanDate,
    });
  };

  const today = getTodayISO();
  const yesterday = getYesterdayISO();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.overlay, { backgroundColor: theme.overlay }]}
      >
        <View style={[styles.sheet, { backgroundColor: theme.card }]}>
          <View style={styles.header}>
            <Text style={[styles.headerTitle, { color: theme.text }]}>
              {editingTransaction
                ? 'Edit Entry'
                : type === 'expense'
                  ? 'Add Daily Expense'
                  : 'Add Pocket Money / Income'}
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={[styles.typeSwitch, { backgroundColor: theme.switchTrack }]}>
              <TouchableOpacity
                style={[styles.typeBtn, type === 'income' && styles.typeBtnIncomeActive]}
                onPress={() => setType('income')}
              >
                <Text
                  style={[
                    styles.typeBtnText,
                    { color: theme.textMuted },
                    type === 'income' && styles.typeBtnTextActive,
                  ]}
                >
                  Add Money
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.typeBtn, type === 'expense' && styles.typeBtnExpenseActive]}
                onPress={() => setType('expense')}
              >
                <Text
                  style={[
                    styles.typeBtnText,
                    { color: theme.textMuted },
                    type === 'expense' && styles.typeBtnTextActive,
                  ]}
                >
                  Expense
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Amount (₹)</Text>
            <TextInput
              style={[
                styles.amountInput,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.text },
              ]}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={theme.textMuted}
              value={amount}
              onChangeText={setAmount}
              autoFocus={!editingTransaction}
            />

            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              {type === 'expense' ? 'What did you spend on?' : 'Source (e.g. Parents, Scholarship)'}
            </Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.text },
              ]}
              placeholder={
                type === 'expense' ? 'e.g. Canteen lunch, Auto, Xerox' : 'e.g. Monthly pocket money'
              }
              placeholderTextColor={theme.textMuted}
              value={title}
              onChangeText={setTitle}
            />

            {type === 'expense' && (
              <>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Category</Text>
                <View style={styles.categoryGrid}>
                  {EXPENSE_CATEGORIES.map((cat) => {
                    const selected = category === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[
                          styles.catChip,
                          { backgroundColor: theme.inputBg, borderColor: theme.border },
                          selected && { backgroundColor: cat.bg, borderColor: cat.color },
                        ]}
                        onPress={() => setCategory(cat.id)}
                      >
                        <Ionicons
                          name={cat.icon as keyof typeof Ionicons.glyphMap}
                          size={15}
                          color={selected ? cat.color : theme.textMuted}
                        />
                        <Text
                          style={[
                            styles.catChipText,
                            { color: theme.textSecondary },
                            selected && { color: cat.color, fontWeight: '700' },
                          ]}
                        >
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Date</Text>
            <View style={styles.dateQuickRow}>
              <TouchableOpacity
                style={[styles.dateChip, { backgroundColor: theme.chipBg }]}
                onPress={() => setDate(shiftISODate(date, -1))}
              >
                <Text style={[styles.dateChipText, { color: theme.textSecondary }]}>‹ Prev</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.dateChip,
                  { backgroundColor: theme.chipBg },
                  date === today && { backgroundColor: theme.chipActiveBg },
                ]}
                onPress={() => setDate(today)}
              >
                <Text
                  style={[
                    styles.dateChipText,
                    { color: theme.textSecondary },
                    date === today && { color: theme.chipActiveText },
                  ]}
                >
                  Today
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.dateChip,
                  { backgroundColor: theme.chipBg },
                  date === yesterday && { backgroundColor: theme.chipActiveBg },
                ]}
                onPress={() => setDate(yesterday)}
              >
                <Text
                  style={[
                    styles.dateChipText,
                    { color: theme.textSecondary },
                    date === yesterday && { color: theme.chipActiveText },
                  ]}
                >
                  Yesterday
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dateChip, { backgroundColor: theme.chipBg }]}
                onPress={() => setDate(shiftISODate(date, 1))}
              >
                <Text style={[styles.dateChipText, { color: theme.textSecondary }]}>Next ›</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.text },
              ]}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={theme.textMuted}
              value={date}
              onChangeText={setDate}
            />

            {!!error && <Text style={styles.errorText}>{error}</Text>}

            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveBtnText}>
                {editingTransaction ? 'Save Changes' : 'Save Entry'}
              </Text>
            </TouchableOpacity>

            {editingTransaction && onDelete && (
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => onDelete(editingTransaction.id)}
              >
                <Ionicons name="trash-outline" size={18} color="#DC2626" />
                <Text style={styles.deleteBtnText}>Delete Entry</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  typeSwitch: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  typeBtnExpenseActive: {
    backgroundColor: '#DF4A4A',
  },
  typeBtnIncomeActive: {
    backgroundColor: '#16A34A',
  },
  typeBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  typeBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
    marginTop: 6,
  },
  amountInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 8,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  catChipText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  dateQuickRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  dateChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
  },
  dateChipActive: {
    backgroundColor: '#0F172A',
  },
  dateChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  dateChipTextActive: {
    color: '#FFFFFF',
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
    marginBottom: 8,
  },
  saveBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  deleteBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    marginTop: 8,
  },
  deleteBtnText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '700',
  },
});
