import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SummaryCard } from './src/components/SummaryCard';
import { CategoryBreakdown } from './src/components/CategoryBreakdown';
import { CloudBackupModal } from './src/components/CloudBackupModal';
import { MonthlyHistoryList } from './src/components/MonthlyHistoryList';
import { TransactionModal } from './src/components/TransactionModal';
import { UdhaarModal } from './src/components/UdhaarModal';
import { UdhaarSection } from './src/components/UdhaarSection';
import {
  downloadDriveBackup,
  ensureFreshAccessToken,
  loadGoogleAuth,
  mergeAppData,
  saveGoogleAuth,
  StoredGoogleAuth,
  uploadDriveBackup,
} from './src/cloudSync';
import {
  CATEGORY_MAP,
  formatDayLabel,
  formatINR,
  formatMonthLabel,
  getCurrentMonthKey,
  getTodayISO,
  isCurrentMonth,
  isWithinLastDays,
  shiftMonthKey,
} from './src/constants';
import { loadAppData, saveAppData } from './src/storage';
import { DARK_THEME, LIGHT_THEME } from './src/theme';
import {
  AppData,
  ExpenseCategory,
  Transaction,
  TransactionType,
  UdhaarDirection,
  UdhaarEntry,
} from './src/types';

type MainTab = 'expenses' | 'udhaar';
type PeriodFilter = 'today' | 'week' | 'month' | 'all';

const PERIOD_TABS: { key: PeriodFilter; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: '7 Days' },
  { key: 'month', label: 'Month' },
  { key: 'all', label: 'History' },
];

export default function App() {
  const currentMonthKey = getCurrentMonthKey();

  const [data, setData] = useState<AppData>({
    transactions: [],
    monthlyBudget: 8000,
    udhaar: [],
    themeMode: 'light',
  });
  const [loaded, setLoaded] = useState(false);
  const [mainTab, setMainTab] = useState<MainTab>('expenses');
  const mainTabRef = useRef<MainTab>(mainTab);
  mainTabRef.current = mainTab;
  const { width: screenWidth } = useWindowDimensions();
  const pagerRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [period, setPeriod] = useState<PeriodFilter>('month');
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [searchQuery, setSearchQuery] = useState('');

  const theme = data.themeMode === 'dark' ? DARK_THEME : LIGHT_THEME;

  const [txModalVisible, setTxModalVisible] = useState(false);
  const [txInitialType, setTxInitialType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const [udhaarModalVisible, setUdhaarModalVisible] = useState(false);
  const [udhaarDirection, setUdhaarDirection] = useState<UdhaarDirection>('they_owe_me');
  const [editingUdhaar, setEditingUdhaar] = useState<UdhaarEntry | null>(null);

  const [budgetModalVisible, setBudgetModalVisible] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');

  const [cloudModalVisible, setCloudModalVisible] = useState(false);
  const [googleAuth, setGoogleAuth] = useState<StoredGoogleAuth | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dataRef = useRef<AppData>(data);
  dataRef.current = data;
  const authRef = useRef<StoredGoogleAuth | null>(googleAuth);
  authRef.current = googleAuth;

  const switchMainTab = useCallback(
    (tab: MainTab) => {
      setMainTab(tab);
      pagerRef.current?.scrollTo({
        x: tab === 'udhaar' ? screenWidth : 0,
        animated: true,
      });
    },
    [screenWidth]
  );

  const handlePagerScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (screenWidth <= 0) return;
      const page = Math.round(e.nativeEvent.contentOffset.x / screenWidth);
      setMainTab(page === 1 ? 'udhaar' : 'expenses');
    },
    [screenWidth]
  );

  useEffect(() => {
    pagerRef.current?.scrollTo({
      x: mainTabRef.current === 'udhaar' ? screenWidth : 0,
      animated: false,
    });
  }, [screenWidth]);

  useEffect(() => {
    Promise.all([loadAppData(), loadGoogleAuth()]).then(([stored, auth]) => {
      setData(stored);
      setGoogleAuth(auth);
      setLoaded(true);
    });
    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, []);

  const syncToDriveNow = useCallback(
    async (targetData: AppData, activeAuth: StoredGoogleAuth) => {
      setSyncing(true);
      setSyncError('');
      try {
        const { accessToken, updatedAuth } = await ensureFreshAccessToken(activeAuth);
        const { syncedAt } = await uploadDriveBackup(accessToken, targetData);
        const nextAuth: StoredGoogleAuth = { ...updatedAuth, lastSyncedAt: syncedAt };
        setGoogleAuth(nextAuth);
        await saveGoogleAuth(nextAuth);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Sync failed';
        if (msg === 'SESSION_EXPIRED') {
          setSyncError('Google session expired. Tap Continue with Google to reconnect.');
          setGoogleAuth(null);
          await saveGoogleAuth(null);
        } else {
          setSyncError(msg);
        }
      } finally {
        setSyncing(false);
      }
    },
    []
  );

  const persist = useCallback(
    (next: AppData, skipCloudDebounce = false) => {
      dataRef.current = next;
      setData(next);
      saveAppData(next).catch(() => {
        Alert.alert('Save Error', 'Could not save data to phone storage. Please try again.');
      });

      if (!skipCloudDebounce && authRef.current) {
        if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
        syncTimerRef.current = setTimeout(() => {
          if (authRef.current) {
            syncToDriveNow(dataRef.current, authRef.current);
          }
        }, 1800);
      }
    },
    [syncToDriveNow]
  );

  const todayISO = getTodayISO();

  const overallStats = useMemo(() => {
    let totalIncome = 0;
    let totalExpenses = 0;
    let todayExpenses = 0;
    let monthExpenses = 0;

    for (const tx of data.transactions) {
      if (tx.type === 'income') {
        totalIncome += tx.amount;
      } else {
        totalExpenses += tx.amount;
        if (tx.date === todayISO) todayExpenses += tx.amount;
        if (isCurrentMonth(tx.date)) monthExpenses += tx.amount;
      }
    }

    return { totalIncome, totalExpenses, todayExpenses, monthExpenses };
  }, [data.transactions, todayISO]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = data.transactions.filter((tx) => {
      if (period === 'today' && tx.date !== todayISO) return false;
      if (period === 'week' && !isWithinLastDays(tx.date, 7)) return false;
      if (period === 'month' && tx.date.slice(0, 7) !== selectedMonth) return false;
      if (q) {
        const catLabel = (CATEGORY_MAP[tx.category]?.label || '').toLowerCase();
        const matchTitle = tx.title.toLowerCase().includes(q);
        const matchCat = catLabel.includes(q);
        if (!matchTitle && !matchCat) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt - a.createdAt;
    });
  }, [data.transactions, period, selectedMonth, searchQuery, todayISO]);

  const filteredExpenses = useMemo(
    () => filteredTransactions.filter((t) => t.type === 'expense'),
    [filteredTransactions]
  );

  const periodTotals = useMemo(() => {
    let spent = 0;
    let added = 0;
    for (const tx of filteredTransactions) {
      if (tx.type === 'expense') spent += tx.amount;
      else added += tx.amount;
    }
    return { spent, added };
  }, [filteredTransactions]);

  const groupedByDay = useMemo(() => {
    const groups: { date: string; daySpent: number; items: Transaction[] }[] = [];
    const map = new Map<string, { date: string; daySpent: number; items: Transaction[] }>();

    for (const tx of filteredTransactions) {
      let group = map.get(tx.date);
      if (!group) {
        group = { date: tx.date, daySpent: 0, items: [] };
        map.set(tx.date, group);
        groups.push(group);
      }
      group.items.push(tx);
      if (tx.type === 'expense') {
        group.daySpent += tx.amount;
      }
    }

    return groups;
  }, [filteredTransactions]);

  const openAddModal = (type: TransactionType) => {
    if (!loaded) return;
    setEditingTx(null);
    setTxInitialType(type);
    setTxModalVisible(true);
  };

  const openEditModal = (tx: Transaction) => {
    if (!loaded) return;
    setEditingTx(tx);
    setTxInitialType(tx.type);
    setTxModalVisible(true);
  };

  const handleSaveTransaction = (payload: {
    type: TransactionType;
    amount: number;
    title: string;
    category: ExpenseCategory;
    date: string;
  }) => {
    if (editingTx) {
      const updated = data.transactions.map((item) =>
        item.id === editingTx.id ? { ...item, ...payload } : item
      );
      persist({ ...data, transactions: updated });
    } else {
      const newTx: Transaction = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
        ...payload,
      };
      persist({ ...data, transactions: [newTx, ...data.transactions] });
    }
    setTxModalVisible(false);
    setEditingTx(null);
  };

  const handleDeleteTransaction = (id: string) => {
    Alert.alert('Delete Entry?', 'This will remove the entry from your calculations.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          persist({
            ...data,
            transactions: data.transactions.filter((item) => item.id !== id),
          });
          setTxModalVisible(false);
          setEditingTx(null);
        },
      },
    ]);
  };

  const openBudgetModal = () => {
    if (!loaded) return;
    setBudgetInput(String(data.monthlyBudget));
    setBudgetModalVisible(true);
  };

  const saveBudget = () => {
    const parsed = Number(budgetInput.replace(/,/g, '').trim());
    if (!parsed || !Number.isFinite(parsed) || parsed <= 0 || parsed > 100000000) {
      Alert.alert('Invalid Budget', 'Please enter a valid monthly budget amount.');
      return;
    }
    persist({ ...data, monthlyBudget: Math.round(parsed) });
    setBudgetModalVisible(false);
  };

  const pendingUdhaarCount = useMemo(
    () => data.udhaar.filter((u) => !u.settled).length,
    [data.udhaar]
  );

  const openAddUdhaar = (direction: UdhaarDirection) => {
    if (!loaded) return;
    setEditingUdhaar(null);
    setUdhaarDirection(direction);
    setUdhaarModalVisible(true);
  };

  const openEditUdhaar = (entry: UdhaarEntry) => {
    if (!loaded) return;
    setEditingUdhaar(entry);
    setUdhaarDirection(entry.direction);
    setUdhaarModalVisible(true);
  };

  const handleSaveUdhaar = (payload: {
    direction: UdhaarDirection;
    person: string;
    amount: number;
    note: string;
    date: string;
  }) => {
    if (editingUdhaar) {
      const updated = data.udhaar.map((item) =>
        item.id === editingUdhaar.id ? { ...item, ...payload } : item
      );
      persist({ ...data, udhaar: updated });
    } else {
      const newEntry: UdhaarEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        settled: false,
        createdAt: Date.now(),
        ...payload,
      };
      persist({ ...data, udhaar: [newEntry, ...data.udhaar] });
    }
    setUdhaarModalVisible(false);
    setEditingUdhaar(null);
  };

  const handleDeleteUdhaar = (id: string) => {
    Alert.alert('Delete Udhaar?', 'Remove this pending entry?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          persist({
            ...data,
            udhaar: data.udhaar.filter((item) => item.id !== id),
          });
          setUdhaarModalVisible(false);
          setEditingUdhaar(null);
        },
      },
    ]);
  };

  const handleToggleSettleUdhaar = (id: string) => {
    const updated = data.udhaar.map((item) =>
      item.id === id
        ? {
            ...item,
            settled: !item.settled,
            settledAt: !item.settled ? Date.now() : undefined,
          }
        : item
    );
    persist({ ...data, udhaar: updated });
  };

  const handleShareSummary = async () => {
    const label =
      period === 'today'
        ? `Today (${todayISO})`
        : period === 'week'
          ? 'Last 7 Days'
          : period === 'month'
            ? formatMonthLabel(selectedMonth)
            : 'All Time History';

    const lines = [
      `CampusKhata Summary — ${label}`,
      `Overall Balance: ${formatINR(overallStats.totalIncome - overallStats.totalExpenses)}`,
      `Period Added: ${formatINR(periodTotals.added)}`,
      `Period Spent: ${formatINR(periodTotals.spent)}`,
    ];

    if (pendingUdhaarCount > 0) {
      const pendingItems = data.udhaar.filter((u) => !u.settled);
      const toReceive = pendingItems
        .filter((u) => u.direction === 'they_owe_me')
        .reduce((s, u) => s + u.amount, 0);
      const toPay = pendingItems
        .filter((u) => u.direction === 'i_owe')
        .reduce((s, u) => s + u.amount, 0);
      lines.push(`Udhaar Pending — To Receive: ${formatINR(toReceive)}, To Pay: ${formatINR(toPay)}`);
    }

    if (filteredTransactions.length > 0) {
      lines.push('', 'Entries:');
      for (const tx of filteredTransactions.slice(0, 50)) {
        const sign = tx.type === 'income' ? '+' : '-';
        lines.push(`${tx.date} | ${sign}${formatINR(tx.amount)} | ${tx.title}`);
      }
      if (filteredTransactions.length > 50) {
        lines.push(`...and ${filteredTransactions.length - 50} more entries`);
      }
    }

    try {
      await Share.share({ message: lines.join('\n') });
    } catch {
      Alert.alert('Share Failed', 'Could not open share sheet.');
    }
  };

  const handleClearSettledUdhaar = () => {
    Alert.alert('Clear Settled?', 'Remove all settled udhaar history?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: () => {
          persist({
            ...data,
            udhaar: data.udhaar.filter((item) => !item.settled),
          });
        },
      },
    ]);
  };

  const toggleTheme = () => {
    const nextMode = data.themeMode === 'dark' ? 'light' : 'dark';
    persist({ ...data, themeMode: nextMode });
  };

  const handleGoogleSignedIn = useCallback(
    async (auth: StoredGoogleAuth) => {
      setGoogleAuth(auth);
      await saveGoogleAuth(auth);
      setSyncing(true);
      setSyncError('');
      try {
        const cloudBackup = await downloadDriveBackup(auth.accessToken);
        const local = dataRef.current;
        const hasLocalData = local.transactions.length > 0 || local.udhaar.length > 0;

        if (!cloudBackup) {
          const { syncedAt } = await uploadDriveBackup(auth.accessToken, local);
          const updated: StoredGoogleAuth = { ...auth, lastSyncedAt: syncedAt };
          setGoogleAuth(updated);
          await saveGoogleAuth(updated);
          Alert.alert('Connected', 'Google Drive backup is active.');
        } else if (!hasLocalData) {
          persist(cloudBackup.data, true);
          const updated: StoredGoogleAuth = { ...auth, lastSyncedAt: Date.now() };
          setGoogleAuth(updated);
          await saveGoogleAuth(updated);
          Alert.alert(
            'Data Restored',
            `Restored ${cloudBackup.data.transactions.length} entries and ${cloudBackup.data.udhaar.length} udhaar records from Google Drive.`
          );
        } else {
          Alert.alert(
            'Cloud Backup Found',
            `Your Google Drive has ${cloudBackup.data.transactions.length} entries, and this phone has ${local.transactions.length} entries. What would you like to do?`,
            [
              {
                text: 'Merge Both',
                onPress: () => {
                  const merged = mergeAppData(local, cloudBackup.data);
                  persist(merged, true);
                  syncToDriveNow(merged, auth);
                },
              },
              {
                text: 'Use Drive Backup',
                onPress: () => {
                  persist(cloudBackup.data, true);
                  const updated: StoredGoogleAuth = { ...auth, lastSyncedAt: Date.now() };
                  setGoogleAuth(updated);
                  saveGoogleAuth(updated);
                },
              },
              {
                text: 'Keep Phone Data',
                onPress: () => {
                  syncToDriveNow(local, auth);
                },
              },
            ]
          );
        }
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Could not sync with Google Drive.');
      } finally {
        setSyncing(false);
      }
    },
    [persist, syncToDriveNow]
  );

  const handleBackupNow = useCallback(async () => {
    if (!googleAuth) return;
    await syncToDriveNow(dataRef.current, googleAuth);
  }, [googleAuth, syncToDriveNow]);

  const handleRestoreFromDrive = useCallback(async () => {
    if (!googleAuth) return;
    setSyncing(true);
    setSyncError('');
    try {
      const { accessToken, updatedAuth } = await ensureFreshAccessToken(googleAuth);
      const backup = await downloadDriveBackup(accessToken);
      if (!backup) {
        Alert.alert('No Backup Found', 'No saved backup exists in your Google Drive yet.');
        return;
      }
      const local = dataRef.current;
      const hasLocalData = local.transactions.length > 0 || local.udhaar.length > 0;
      if (!hasLocalData) {
        persist(backup.data, true);
        setGoogleAuth({ ...updatedAuth, lastSyncedAt: Date.now() });
        await saveGoogleAuth({ ...updatedAuth, lastSyncedAt: Date.now() });
        Alert.alert('Restored', 'Your data has been restored from Google Drive.');
      } else {
        Alert.alert(
          'Restore from Google Drive?',
          `Drive backup has ${backup.data.transactions.length} entries and ${backup.data.udhaar.length} udhaar records.`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Merge Both',
              onPress: () => {
                const merged = mergeAppData(local, backup.data);
                persist(merged, true);
                syncToDriveNow(merged, updatedAuth);
              },
            },
            {
              text: 'Replace Local',
              style: 'destructive',
              onPress: () => {
                persist(backup.data, true);
                const nextAuth = { ...updatedAuth, lastSyncedAt: Date.now() };
                setGoogleAuth(nextAuth);
                saveGoogleAuth(nextAuth);
              },
            },
          ]
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Restore failed';
      if (msg === 'SESSION_EXPIRED') {
        setSyncError('Google session expired. Please sign in again.');
        setGoogleAuth(null);
        await saveGoogleAuth(null);
      } else {
        setSyncError(msg);
      }
    } finally {
      setSyncing(false);
    }
  }, [googleAuth, persist, syncToDriveNow]);

  const handleSignOutGoogle = useCallback(async () => {
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    setGoogleAuth(null);
    setSyncError('');
    await saveGoogleAuth(null);
  }, []);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg }]} edges={['top', 'left', 'right']}>
        <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />

        <View style={styles.topBar}>
          <View>
            <Text style={[styles.appTitle, { color: theme.text }]}>CampusKhata</Text>
            <Text style={[styles.appSubtitle, { color: theme.textMuted }]}>
              Daily Student Expense Tracker
            </Text>
          </View>
          <View style={styles.topActions}>
            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: theme.pillBg }]}
              onPress={() => setCloudModalVisible(true)}
              accessibilityLabel="Google Backup and Sync"
            >
              <Ionicons
                name={googleAuth ? 'cloud-done-outline' : 'cloud-outline'}
                size={18}
                color={googleAuth ? '#16A34A' : theme.text}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: theme.pillBg }]}
              onPress={toggleTheme}
              accessibilityLabel={
                theme.mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
              }
            >
              <Ionicons
                name={theme.mode === 'dark' ? 'sunny-outline' : 'moon-outline'}
                size={18}
                color={theme.mode === 'dark' ? '#FACC15' : theme.text}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: theme.pillBg }]}
              onPress={handleShareSummary}
            >
              <Ionicons name="share-outline" size={18} color={theme.text} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.mainSwitchWrap, { backgroundColor: theme.switchTrack }]}>
          <TouchableOpacity
            style={[
              styles.mainSwitchBtn,
              mainTab === 'expenses' && { backgroundColor: theme.switchActiveBg },
            ]}
            onPress={() => switchMainTab('expenses')}
          >
            <Text
              style={[
                styles.mainSwitchText,
                { color: theme.textMuted },
                mainTab === 'expenses' && { color: theme.text },
              ]}
            >
              Daily Expenses
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.mainSwitchBtn,
              mainTab === 'udhaar' && { backgroundColor: theme.switchActiveBg },
            ]}
            onPress={() => switchMainTab('udhaar')}
          >
            <Text
              style={[
                styles.mainSwitchText,
                { color: theme.textMuted },
                mainTab === 'udhaar' && { color: theme.text },
              ]}
            >
              {pendingUdhaarCount > 0 ? `Udhaar (${pendingUdhaarCount})` : 'Udhaar'}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          ref={pagerRef}
          horizontal
          pagingEnabled
          bounces={false}
          directionalLockEnabled
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onMomentumScrollEnd={handlePagerScrollEnd}
          style={styles.scroll}
        >
          <ScrollView
            style={{ width: screenWidth }}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <SummaryCard
              totalIncome={overallStats.totalIncome}
              totalExpenses={overallStats.totalExpenses}
              todayExpenses={overallStats.todayExpenses}
              monthExpenses={overallStats.monthExpenses}
              monthlyBudget={data.monthlyBudget}
              theme={theme}
              onEditBudget={openBudgetModal}
            />

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.incomeActionBtn]}
              onPress={() => openAddModal('income')}
              activeOpacity={0.85}
            >
              <Ionicons name="add-circle-outline" size={20} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>Add Money</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, styles.expenseActionBtn]}
              onPress={() => openAddModal('expense')}
              activeOpacity={0.85}
            >
              <Ionicons name="remove-circle-outline" size={20} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>Add Expense</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.tabsRow}>
            {PERIOD_TABS.map((tab) => {
              const active = period === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[
                    styles.tabChip,
                    { backgroundColor: theme.pillBg },
                    active && { backgroundColor: theme.chipActiveBg },
                  ]}
                  onPress={() => {
                    setPeriod(tab.key);
                    if (tab.key === 'month' && !selectedMonth) {
                      setSelectedMonth(currentMonthKey);
                    }
                  }}
                >
                  <Text
                    style={[
                      styles.tabText,
                      { color: theme.textMuted },
                      active && { color: theme.chipActiveText },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {period === 'month' && (
            <View style={styles.monthNavBar}>
              <TouchableOpacity
                style={styles.monthArrowBtn}
                onPress={() => setSelectedMonth((prev) => shiftMonthKey(prev, -1))}
                hitSlop={8}
              >
                <Ionicons name="chevron-back" size={16} color={theme.textSecondary} />
              </TouchableOpacity>

              <Text style={[styles.monthNavLabel, { color: theme.text }]}>
                {formatMonthLabel(selectedMonth, true)}
              </Text>

              <TouchableOpacity
                style={styles.monthArrowBtn}
                onPress={() => setSelectedMonth((prev) => shiftMonthKey(prev, 1))}
                hitSlop={8}
              >
                <Ionicons name="chevron-forward" size={16} color={theme.textSecondary} />
              </TouchableOpacity>

              {selectedMonth !== currentMonthKey && (
                <TouchableOpacity
                  style={[styles.currentMonthPill, { backgroundColor: theme.badgeBlueBg }]}
                  onPress={() => setSelectedMonth(currentMonthKey)}
                >
                  <Ionicons name="refresh" size={11} color={theme.badgeBlueText} />
                  <Text style={[styles.currentMonthPillText, { color: theme.badgeBlueText }]}>
                    Today
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {data.transactions.length > 0 && (
            <View
              style={[
                styles.searchWrap,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <Ionicons name="search-outline" size={16} color={theme.textMuted} />
              <TextInput
                style={[styles.searchInput, { color: theme.text }]}
                placeholder="Search note or category (e.g. canteen, auto)..."
                placeholderTextColor={theme.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={17} color={theme.textMuted} />
                </TouchableOpacity>
              )}
            </View>
          )}

          <View
            style={[
              styles.periodStrip,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.periodStripText, { color: theme.textSecondary }]}>
              Period Spent:{' '}
              <Text style={[styles.periodSpentBold, theme.mode === 'dark' && { color: '#F87171' }]}>
                {formatINR(periodTotals.spent)}
              </Text>
            </Text>
            <Text style={[styles.periodStripText, { color: theme.textSecondary }]}>
              Added:{' '}
              <Text style={[styles.periodAddedBold, theme.mode === 'dark' && { color: '#4ADE80' }]}>
                {formatINR(periodTotals.added)}
              </Text>
            </Text>
          </View>

          {period === 'all' && !searchQuery.trim() && (
            <MonthlyHistoryList
              transactions={data.transactions}
              monthlyBudget={data.monthlyBudget}
              theme={theme}
              onSelectMonth={(monthKey) => {
                setSelectedMonth(monthKey);
                setPeriod('month');
              }}
            />
          )}

          <CategoryBreakdown expenses={filteredExpenses} theme={theme} />

          {!loaded ? (
            <Text style={[styles.emptySubtext, { color: theme.textMuted }]}>
              Loading your expenses...
            </Text>
          ) : groupedByDay.length === 0 ? (
            <View
              style={[styles.emptyBox, { backgroundColor: theme.card, borderColor: theme.border }]}
            >
              <Ionicons name="receipt-outline" size={38} color={theme.textMuted} />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                No entries for this period
              </Text>
              <Text style={[styles.emptySubtext, { color: theme.textMuted }]}>
                Tap "Add Expense" to log canteen, travel, or book costs, or "Add Money" for pocket
                money.
              </Text>
            </View>
          ) : (
            groupedByDay.map((group) => (
              <View key={group.date} style={styles.dayGroup}>
                <View style={styles.dayHeader}>
                  <Text style={[styles.dayLabel, { color: theme.textSecondary }]}>
                    {formatDayLabel(group.date)}
                  </Text>
                  <Text style={[styles.dayTotal, { color: theme.textMuted }]}>
                    Spent {formatINR(group.daySpent)}
                  </Text>
                </View>

                {group.items.map((tx) => {
                  const isIncome = tx.type === 'income';
                  const cat = CATEGORY_MAP[tx.category] || CATEGORY_MAP.other;

                  return (
                    <TouchableOpacity
                      key={tx.id}
                      style={[
                        styles.txCard,
                        { backgroundColor: theme.card, borderColor: theme.border },
                      ]}
                      onPress={() => openEditModal(tx)}
                      activeOpacity={0.75}
                    >
                      <View
                        style={[
                          styles.txIconWrap,
                          { backgroundColor: isIncome ? '#DCFCE7' : cat.bg },
                        ]}
                      >
                        <Ionicons
                          name={
                            (isIncome
                              ? 'cash-outline'
                              : cat.icon) as keyof typeof Ionicons.glyphMap
                          }
                          size={20}
                          color={isIncome ? '#16A34A' : cat.color}
                        />
                      </View>

                      <View style={styles.txInfo}>
                        <Text style={[styles.txTitle, { color: theme.text }]} numberOfLines={1}>
                          {tx.title}
                        </Text>
                        <Text style={[styles.txMeta, { color: theme.textMuted }]}>
                          {isIncome ? 'Money Added' : cat.label}
                        </Text>
                      </View>

                      <Text
                        style={[
                          styles.txAmount,
                          isIncome
                            ? [styles.incomeText, theme.mode === 'dark' && { color: '#4ADE80' }]
                            : [styles.expenseText, theme.mode === 'dark' && { color: '#F87171' }],
                        ]}
                      >
                        {isIncome ? '+' : '-'}
                        {formatINR(tx.amount)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))
          )}
            <View style={styles.footerWrap}>
              <View
                style={[
                  styles.footerPill,
                  theme.mode === 'light' && styles.footerPillLightBg,
                ]}
              >
                <Text style={styles.footerText}>Made with 🤍 by HIMANSHU</Text>
              </View>
            </View>
          </ScrollView>

          <ScrollView
            style={{ width: screenWidth }}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <UdhaarSection
              entries={data.udhaar}
              theme={theme}
              onAdd={openAddUdhaar}
              onEdit={openEditUdhaar}
              onToggleSettle={handleToggleSettleUdhaar}
              onClearSettled={handleClearSettledUdhaar}
            />
            <View style={styles.footerWrap}>
              <View
                style={[
                  styles.footerPill,
                  theme.mode === 'light' && styles.footerPillLightBg,
                ]}
              >
                <Text style={styles.footerText}>Made with 🤍 by HIMANSHU</Text>
              </View>
            </View>
          </ScrollView>
        </ScrollView>

        <TransactionModal
          visible={txModalVisible}
          initialType={txInitialType}
          editingTransaction={editingTx}
          theme={theme}
          onClose={() => {
            setTxModalVisible(false);
            setEditingTx(null);
          }}
          onSave={handleSaveTransaction}
          onDelete={handleDeleteTransaction}
        />

        <UdhaarModal
          visible={udhaarModalVisible}
          initialDirection={udhaarDirection}
          editingEntry={editingUdhaar}
          theme={theme}
          onClose={() => {
            setUdhaarModalVisible(false);
            setEditingUdhaar(null);
          }}
          onSave={handleSaveUdhaar}
          onDelete={handleDeleteUdhaar}
        />

        <CloudBackupModal
          visible={cloudModalVisible}
          theme={theme}
          data={data}
          googleAuth={googleAuth}
          syncing={syncing}
          syncError={syncError}
          onClose={() => setCloudModalVisible(false)}
          onSignedIn={handleGoogleSignedIn}
          onBackupNow={handleBackupNow}
          onRestoreFromDrive={handleRestoreFromDrive}
          onSignOut={handleSignOutGoogle}
          onRestoreLocalData={(restored) => persist(restored)}
        />

        <Modal
          visible={budgetModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setBudgetModalVisible(false)}
        >
          <View style={[styles.budgetOverlay, { backgroundColor: theme.overlay }]}>
            <View style={[styles.budgetDialog, { backgroundColor: theme.card }]}>
              <Text style={[styles.budgetDialogTitle, { color: theme.text }]}>
                Monthly Budget (₹)
              </Text>
              <Text style={[styles.budgetDialogSub, { color: theme.textMuted }]}>
                Set your monthly spending target to track how much room you have left.
              </Text>
              <TextInput
                style={[
                  styles.budgetInput,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.text },
                ]}
                keyboardType="number-pad"
                value={budgetInput}
                onChangeText={setBudgetInput}
                placeholder="8000"
                placeholderTextColor={theme.textMuted}
                autoFocus
              />
              <View style={styles.budgetDialogBtns}>
                <TouchableOpacity
                  style={[styles.budgetCancelBtn, { backgroundColor: theme.chipBg }]}
                  onPress={() => setBudgetModalVisible(false)}
                >
                  <Text style={[styles.budgetCancelText, { color: theme.textSecondary }]}>
                    Cancel
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.budgetSaveBtn} onPress={saveBudget}>
                  <Text style={styles.budgetSaveText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  appTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  appSubtitle: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    backgroundColor: '#E2E8F0',
    padding: 8,
    borderRadius: 999,
  },
  monthNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
  },
  monthArrowBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  monthNavLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  currentMonthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  currentMonthPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 0,
  },
  mainSwitchWrap: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 4,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  mainSwitchBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  mainSwitchActive: {
    backgroundColor: '#FFFFFF',
  },
  mainSwitchText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  mainSwitchTextActive: {
    color: '#0F172A',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 13,
    borderRadius: 14,
  },
  expenseActionBtn: {
    backgroundColor: '#DF4A4A',
  },
  incomeActionBtn: {
    backgroundColor: '#16A34A',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  tabChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
  },
  tabChipActive: {
    backgroundColor: '#0F172A',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  periodStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  periodStripText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
  },
  periodSpentBold: {
    color: '#DC2626',
    fontWeight: '800',
  },
  periodAddedBold: {
    color: '#16A34A',
    fontWeight: '800',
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
  dayGroup: {
    marginBottom: 14,
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  dayLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
  },
  dayTotal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  txIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  txInfo: {
    flex: 1,
  },
  txTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  txMeta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '800',
    marginLeft: 8,
  },
  expenseText: {
    color: '#DC2626',
  },
  incomeText: {
    color: '#16A34A',
  },
  budgetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  budgetDialog: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
  },
  budgetDialogTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  budgetDialogSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 6,
    marginBottom: 14,
  },
  budgetInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 14,
  },
  budgetDialogBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  budgetCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  budgetCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  budgetSaveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#2563EB',
    alignItems: 'center',
  },
  budgetSaveText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  footerWrap: {
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 0,
  },
  footerPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  footerPillLightBg: {
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
  },
  footerText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
    letterSpacing: 0.2,
  },
});
