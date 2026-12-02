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
  getTodayISO,
  getYesterdayISO,
  isValidISODate,
  shiftISODate,
} from '../constants';
import { AppTheme } from '../theme';
import { UdhaarDirection, UdhaarEntry } from '../types';

interface UdhaarModalProps {
  visible: boolean;
  initialDirection: UdhaarDirection;
  editingEntry: UdhaarEntry | null;
  theme: AppTheme;
  onClose: () => void;
  onSave: (payload: {
    direction: UdhaarDirection;
    person: string;
    amount: number;
    note: string;
    date: string;
  }) => void;
  onDelete?: (id: string) => void;
}

export function UdhaarModal({
  visible,
  initialDirection,
  editingEntry,
  theme,
  onClose,
  onSave,
  onDelete,
}: UdhaarModalProps) {
  const [direction, setDirection] = useState<UdhaarDirection>(initialDirection);
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setError('');
    if (editingEntry) {
      setDirection(editingEntry.direction);
      setPerson(editingEntry.person);
      setAmount(String(editingEntry.amount));
      setNote(editingEntry.note);
      setDate(editingEntry.date);
    } else {
      setDirection(initialDirection);
      setPerson('');
      setAmount('');
      setNote('');
      setDate(getTodayISO());
    }
  }, [visible, initialDirection, editingEntry]);

  const handleSave = () => {
    const cleanPerson = person.trim();
    if (!cleanPerson) {
      setError("Enter the friend's name.");
      return;
    }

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

    onSave({
      direction,
      person: cleanPerson,
      amount: Math.round(parsedAmount * 100) / 100,
      note: note.trim() || (direction === 'they_owe_me' ? 'Paid for them' : 'Borrowed'),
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
              {editingEntry ? 'Edit Udhaar' : 'Add Pending (Udhaar)'}
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={[styles.switchRow, { backgroundColor: theme.switchTrack }]}>
              <TouchableOpacity
                style={[styles.switchBtn, direction === 'they_owe_me' && styles.receiveActive]}
                onPress={() => setDirection('they_owe_me')}
              >
                <Text
                  style={[
                    styles.switchText,
                    { color: theme.textMuted },
                    direction === 'they_owe_me' && styles.switchTextActive,
                  ]}
                >
                  Friend Owes Me
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.switchBtn, direction === 'i_owe' && styles.payActive]}
                onPress={() => setDirection('i_owe')}
              >
                <Text
                  style={[
                    styles.switchText,
                    { color: theme.textMuted },
                    direction === 'i_owe' && styles.switchTextActive,
                  ]}
                >
                  I Borrowed
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Friend's Name</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.text },
              ]}
              placeholder="e.g. Rahul, Priya, Roommate"
              placeholderTextColor={theme.textMuted}
              value={person}
              onChangeText={setPerson}
              autoFocus={!editingEntry}
            />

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
            />

            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Note (optional)</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.text },
              ]}
              placeholder="e.g. Canteen bill, Auto split, Printout"
              placeholderTextColor={theme.textMuted}
              value={note}
              onChangeText={setNote}
            />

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
                {editingEntry ? 'Save Changes' : 'Save Pending Entry'}
              </Text>
            </TouchableOpacity>

            {editingEntry && onDelete && (
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => onDelete(editingEntry.id)}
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
  switchRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  switchBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  receiveActive: {
    backgroundColor: '#16A34A',
  },
  payActive: {
    backgroundColor: '#DC584A',
  },
  switchText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  switchTextActive: {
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
