import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { Ionicons } from '@expo/vector-icons';
import {
  fetchGoogleUserProfile,
  StoredGoogleAuth,
} from '../cloudSync';
import {
  GOOGLE_ANDROID_CLIENT_ID,
  GOOGLE_SCOPES,
  GOOGLE_WEB_CLIENT_ID,
  isGoogleAuthConfigured,
} from '../googleConfig';
import { sanitizeAppData } from '../storage';
import { AppTheme } from '../theme';
import { AppData } from '../types';

WebBrowser.maybeCompleteAuthSession();

interface GoogleSignInButtonProps {
  theme: AppTheme;
  busy: boolean;
  onAuthComplete: (auth: StoredGoogleAuth) => Promise<void>;
  onError: (msg: string) => void;
}

function GoogleSignInButton({
  busy,
  onAuthComplete,
  onError,
}: GoogleSignInButtonProps) {
  const [signingIn, setSigningIn] = useState(false);
  const handledTokenRef = useRef<string | null>(null);

  const [request, response, promptAsync] = Google.useAuthRequest({
    androidClientId: GOOGLE_ANDROID_CLIENT_ID || undefined,
    webClientId: GOOGLE_WEB_CLIENT_ID || undefined,
    scopes: GOOGLE_SCOPES,
  });

  useEffect(() => {
    if (!response) return;
    if (response.type === 'error') {
      setSigningIn(false);
      onError(response.error?.message || 'Google sign-in failed.');
      return;
    }
    if (response.type === 'cancel' || response.type === 'dismiss') {
      setSigningIn(false);
      return;
    }
    if (response.type === 'success' && response.authentication?.accessToken) {
      const token = response.authentication;
      if (handledTokenRef.current === token.accessToken) return;
      handledTokenRef.current = token.accessToken;
      setSigningIn(true);
      fetchGoogleUserProfile(token.accessToken)
        .then((user) =>
          onAuthComplete({
            accessToken: token.accessToken,
            refreshToken: token.refreshToken,
            expiresIn: token.expiresIn,
            issuedAt: token.issuedAt,
            user,
          })
        )
        .catch((err) => {
          handledTokenRef.current = null;
          onError(err instanceof Error ? err.message : 'Google profile lookup failed.');
        })
        .finally(() => {
          setSigningIn(false);
        });
    }
  }, [response, onAuthComplete, onError]);

  const disabled = !request || busy || signingIn;

  return (
    <TouchableOpacity
      style={[styles.googleBtn, disabled && { opacity: 0.65 }]}
      disabled={disabled}
      onPress={() => {
        setSigningIn(true);
        promptAsync().catch((err) => {
          setSigningIn(false);
          onError(err instanceof Error ? err.message : 'Could not open Google login.');
        });
      }}
    >
      {signingIn ? (
        <ActivityIndicator color="#FFFFFF" size="small" />
      ) : (
        <Ionicons name="logo-google" size={18} color="#FFFFFF" />
      )}
      <Text style={styles.googleBtnText}>
        {signingIn ? 'Signing in...' : 'Continue with Google'}
      </Text>
    </TouchableOpacity>
  );
}

interface CloudBackupModalProps {
  visible: boolean;
  theme: AppTheme;
  data: AppData;
  googleAuth: StoredGoogleAuth | null;
  syncing: boolean;
  syncError: string;
  onClose: () => void;
  onSignedIn: (auth: StoredGoogleAuth) => Promise<void>;
  onBackupNow: () => Promise<void>;
  onRestoreFromDrive: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onRestoreLocalData: (restored: AppData) => void;
}

export function CloudBackupModal({
  visible,
  theme,
  data,
  googleAuth,
  syncing,
  syncError,
  onClose,
  onSignedIn,
  onBackupNow,
  onRestoreFromDrive,
  onSignOut,
  onRestoreLocalData,
}: CloudBackupModalProps) {
  const [localError, setLocalError] = useState('');
  const [showManualImport, setShowManualImport] = useState(false);
  const [jsonInput, setJsonInput] = useState('');

  useEffect(() => {
    if (visible) {
      setLocalError('');
      setShowManualImport(false);
      setJsonInput('');
    }
  }, [visible]);

  const configured = isGoogleAuthConfigured();
  const displayError = localError || syncError;

  const handleExportJson = async () => {
    try {
      const json = JSON.stringify(data);
      await Share.share({
        title: 'CampusKhata Backup',
        message: json,
      });
    } catch {
      Alert.alert('Export Failed', 'Could not share backup JSON.');
    }
  };

  const handleImportJson = () => {
    try {
      const parsed = JSON.parse(jsonInput.trim());
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.transactions)) {
        setLocalError('Invalid backup JSON. Paste the full backup text exported earlier.');
        return;
      }
      const clean = sanitizeAppData(parsed);
      Alert.alert(
        'Restore Backup?',
        `Found ${clean.transactions.length} expense/money entries and ${clean.udhaar.length} udhaar entries. Replace current data on this phone?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            onPress: () => {
              onRestoreLocalData(clean);
              setShowManualImport(false);
              setJsonInput('');
              Alert.alert('Restored', 'Your backup data has been restored.');
            },
          },
        ]
      );
    } catch {
      setLocalError('Could not read JSON. Make sure you pasted the entire backup text.');
    }
  };

  const lastSyncLabel = googleAuth?.lastSyncedAt
    ? new Date(googleAuth.lastSyncedAt).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Not synced yet';

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: theme.overlay }]}>
        <View style={[styles.sheet, { backgroundColor: theme.card }]}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Ionicons name="cloud-outline" size={22} color="#2563EB" />
              <Text style={[styles.headerTitle, { color: theme.text }]}>
                Google Backup & Sync
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={[styles.introText, { color: theme.textSecondary }]}>
              Keep your expenses and Udhaar saved in your private Google Drive app folder so they
              restore automatically if you uninstall or change phones.
            </Text>

            {googleAuth ? (
              <View
                style={[
                  styles.accountBox,
                  { backgroundColor: theme.cardAlt, borderColor: theme.border },
                ]}
              >
                <View style={styles.accountRow}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarLetter}>
                      {googleAuth.user.name.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.accountMeta}>
                    <Text style={[styles.accountName, { color: theme.text }]} numberOfLines={1}>
                      {googleAuth.user.name}
                    </Text>
                    <Text style={[styles.accountEmail, { color: theme.textMuted }]} numberOfLines={1}>
                      {googleAuth.user.email}
                    </Text>
                    <Text style={[styles.syncTime, { color: theme.textMuted }]}>
                      Auto-sync ON · Last synced: {lastSyncLabel}
                    </Text>
                  </View>
                </View>

                <View style={styles.cloudActions}>
                  <TouchableOpacity
                    style={[styles.primaryBtn, syncing && { opacity: 0.7 }]}
                    disabled={syncing}
                    onPress={onBackupNow}
                  >
                    {syncing ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="cloud-upload-outline" size={17} color="#FFFFFF" />
                    )}
                    <Text style={styles.primaryBtnText}>
                      {syncing ? 'Syncing...' : 'Back Up Now'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.secondaryBtn,
                      { backgroundColor: theme.chipBg, borderColor: theme.border },
                    ]}
                    disabled={syncing}
                    onPress={onRestoreFromDrive}
                  >
                    <Ionicons name="cloud-download-outline" size={17} color={theme.text} />
                    <Text style={[styles.secondaryBtnText, { color: theme.text }]}>
                      Restore from Drive
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.signOutBtn} onPress={onSignOut}>
                  <Text style={styles.signOutText}>Disconnect Google Account</Text>
                </TouchableOpacity>
              </View>
            ) : configured ? (
              <View
                style={[
                  styles.accountBox,
                  { backgroundColor: theme.cardAlt, borderColor: theme.border },
                ]}
              >
                <GoogleSignInButton
                  theme={theme}
                  busy={syncing}
                  onAuthComplete={onSignedIn}
                  onError={setLocalError}
                />
                <Text style={[styles.privacyNote, { color: theme.textMuted }]}>
                  Only accesses CampusKhata's private hidden app folder in your Google Drive — never
                  reads your personal Drive files.
                </Text>
              </View>
            ) : (
              <View
                style={[
                  styles.setupBox,
                  { backgroundColor: theme.cardAlt, borderColor: theme.border },
                ]}
              >
                <View style={styles.setupHeader}>
                  <Ionicons name="information-circle-outline" size={18} color="#2563EB" />
                  <Text style={[styles.setupTitle, { color: theme.text }]}>
                    1-Time Google Cloud Client ID Required
                  </Text>
                </View>
                <Text style={[styles.setupSteps, { color: theme.textSecondary }]}>
                  To connect live Google Login in your `.apk`:{'\n'}
                  1. Open Google Cloud Console → Enable "Google Drive API".{'\n'}
                  2. Create an Android OAuth Client ID for package{' '}
                  <Text style={styles.bold}>com.student.campuskhata</Text> using your EAS SHA-1.
                  {'\n'}
                  3. Paste the Client ID into <Text style={styles.bold}>src/googleConfig.ts</Text>{' '}
                  and build your `.apk`.
                </Text>
              </View>
            )}

            {!!displayError && <Text style={styles.errorText}>{displayError}</Text>}

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <Text style={[styles.manualTitle, { color: theme.text }]}>
              Manual Backup & Restore (Works Anytime)
            </Text>
            <Text style={[styles.manualSub, { color: theme.textMuted }]}>
              Save your backup text to WhatsApp/Drive/Notes, or paste it back after reinstalling.
            </Text>

            <View style={styles.manualRow}>
              <TouchableOpacity
                style={[
                  styles.manualBtn,
                  { backgroundColor: theme.chipBg, borderColor: theme.border },
                ]}
                onPress={handleExportJson}
              >
                <Ionicons name="share-social-outline" size={16} color={theme.text} />
                <Text style={[styles.manualBtnText, { color: theme.text }]}>Export Backup</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.manualBtn,
                  { backgroundColor: theme.chipBg, borderColor: theme.border },
                ]}
                onPress={() => setShowManualImport((prev) => !prev)}
              >
                <Ionicons name="clipboard-outline" size={16} color={theme.text} />
                <Text style={[styles.manualBtnText, { color: theme.text }]}>Import Backup</Text>
              </TouchableOpacity>
            </View>

            {showManualImport && (
              <View style={styles.importBox}>
                <TextInput
                  style={[
                    styles.jsonInput,
                    {
                      backgroundColor: theme.inputBg,
                      borderColor: theme.inputBorder,
                      color: theme.text,
                    },
                  ]}
                  multiline
                  numberOfLines={4}
                  placeholder="Paste exported backup JSON here..."
                  placeholderTextColor={theme.textMuted}
                  value={jsonInput}
                  onChangeText={setJsonInput}
                />
                <TouchableOpacity style={styles.primaryBtn} onPress={handleImportJson}>
                  <Text style={styles.primaryBtnText}>Restore Pasted Backup</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  introText: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  accountBox: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLetter: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  accountMeta: {
    flex: 1,
  },
  accountName: {
    fontSize: 15,
    fontWeight: '800',
  },
  accountEmail: {
    fontSize: 12,
    marginTop: 1,
  },
  syncTime: {
    fontSize: 11,
    marginTop: 3,
    fontWeight: '600',
  },
  cloudActions: {
    gap: 8,
  },
  googleBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  googleBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  privacyNote: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 10,
    textAlign: 'center',
  },
  primaryBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    borderRadius: 12,
    paddingVertical: 11,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  signOutBtn: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 2,
  },
  signOutText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },
  setupBox: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
  },
  setupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  setupTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  setupSteps: {
    fontSize: 12,
    lineHeight: 19,
  },
  bold: {
    fontWeight: '800',
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
  },
  divider: {
    height: 1,
    marginVertical: 16,
  },
  manualTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  manualSub: {
    fontSize: 12,
    marginTop: 3,
    marginBottom: 10,
  },
  manualRow: {
    flexDirection: 'row',
    gap: 10,
  },
  manualBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  manualBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  importBox: {
    marginTop: 10,
    gap: 8,
  },
  jsonInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    fontSize: 12,
    minHeight: 84,
    textAlignVertical: 'top',
  },
});
