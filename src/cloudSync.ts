import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { TokenResponse } from 'expo-auth-session';
import { discovery } from 'expo-auth-session/providers/google';
import { GOOGLE_ANDROID_CLIENT_ID, GOOGLE_WEB_CLIENT_ID } from './googleConfig';
import { sanitizeAppData } from './storage';
import { AppData } from './types';

const AUTH_STORAGE_KEY = '@campuskhata_google_auth_v1';
const BACKUP_FILE_NAME = 'campuskhata-backup.json';

export interface GoogleUserProfile {
  email: string;
  name: string;
  picture?: string;
}

export interface StoredGoogleAuth {
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
  issuedAt: number;
  user: GoogleUserProfile;
  lastSyncedAt?: number;
}

export interface DriveBackupResult {
  fileId: string;
  modifiedTime?: string;
  data: AppData;
}

export async function loadGoogleAuth(): Promise<StoredGoogleAuth | null> {
  try {
    const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredGoogleAuth>;
    if (!parsed.accessToken || !parsed.user?.email) return null;
    return parsed as StoredGoogleAuth;
  } catch {
    return null;
  }
}

export async function saveGoogleAuth(auth: StoredGoogleAuth | null): Promise<void> {
  if (!auth) {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    return;
  }
  await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
}

export async function fetchGoogleUserProfile(accessToken: string): Promise<GoogleUserProfile> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('Could not fetch Google profile.');
  }
  const json = (await res.json()) as { email?: string; name?: string; picture?: string };
  if (!json.email) {
    throw new Error('Google profile did not return an email address.');
  }
  return {
    email: json.email,
    name: json.name || json.email,
    picture: json.picture,
  };
}

export async function ensureFreshAccessToken(
  stored: StoredGoogleAuth
): Promise<{ accessToken: string; updatedAuth: StoredGoogleAuth }> {
  const tokenObj = new TokenResponse({
    accessToken: stored.accessToken,
    refreshToken: stored.refreshToken,
    expiresIn: stored.expiresIn,
    issuedAt: stored.issuedAt,
  });

  if (!tokenObj.shouldRefresh()) {
    return { accessToken: stored.accessToken, updatedAuth: stored };
  }

  if (!stored.refreshToken) {
    throw new Error('SESSION_EXPIRED');
  }

  const clientId = Platform.OS === 'web' ? GOOGLE_WEB_CLIENT_ID : GOOGLE_ANDROID_CLIENT_ID;
  if (!clientId) {
    throw new Error('SESSION_EXPIRED');
  }

  const refreshed = await tokenObj.refreshAsync({ clientId }, discovery);
  const updatedAuth: StoredGoogleAuth = {
    ...stored,
    accessToken: refreshed.accessToken,
    refreshToken: refreshed.refreshToken || stored.refreshToken,
    expiresIn: refreshed.expiresIn,
    issuedAt: refreshed.issuedAt,
  };
  await saveGoogleAuth(updatedAuth);
  return { accessToken: refreshed.accessToken, updatedAuth };
}

async function findDriveBackupFile(
  accessToken: string
): Promise<{ id: string; modifiedTime?: string } | null> {
  const query = encodeURIComponent(`name='${BACKUP_FILE_NAME}' and trashed=false`);
  const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime)&pageSize=1`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) {
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Drive lookup failed: ${errText}`);
  }
  const json = (await res.json()) as {
    files?: { id: string; name: string; modifiedTime?: string }[];
  };
  return json.files && json.files.length > 0 ? json.files[0] : null;
}

export async function downloadDriveBackup(accessToken: string): Promise<DriveBackupResult | null> {
  const file = await findDriveBackupFile(accessToken);
  if (!file) return null;

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 401) {
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok) {
    throw new Error('Failed to download backup from Google Drive.');
  }
  const rawJson = await res.json();
  return {
    fileId: file.id,
    modifiedTime: file.modifiedTime,
    data: sanitizeAppData(rawJson),
  };
}

export async function uploadDriveBackup(
  accessToken: string,
  data: AppData
): Promise<{ fileId: string; syncedAt: number }> {
  const existing = await findDriveBackupFile(accessToken);
  const payload = JSON.stringify({
    ...data,
    backedUpAt: Date.now(),
  });

  if (existing) {
    const res = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existing.id)}?uploadType=media`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: payload,
      }
    );
    if (res.status === 401) {
      throw new Error('SESSION_EXPIRED');
    }
    if (!res.ok) {
      throw new Error('Failed to update backup on Google Drive.');
    }
    return { fileId: existing.id, syncedAt: Date.now() };
  }

  const boundary = 'campuskhata_backup_boundary';
  const metadata = JSON.stringify({
    name: BACKUP_FILE_NAME,
    parents: ['appDataFolder'],
  });
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${payload}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  if (res.status === 401) {
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(`Failed to create backup on Google Drive: ${msg}`);
  }
  const created = (await res.json()) as { id: string };
  return { fileId: created.id, syncedAt: Date.now() };
}

export function mergeAppData(local: AppData, cloud: AppData): AppData {
  const txMap = new Map<string, AppData['transactions'][number]>();
  for (const tx of cloud.transactions) txMap.set(tx.id, tx);
  for (const tx of local.transactions) txMap.set(tx.id, tx);

  const udhaarMap = new Map<string, AppData['udhaar'][number]>();
  for (const u of cloud.udhaar) udhaarMap.set(u.id, u);
  for (const u of local.udhaar) udhaarMap.set(u.id, u);

  return {
    transactions: Array.from(txMap.values()).sort((a, b) => b.createdAt - a.createdAt),
    udhaar: Array.from(udhaarMap.values()).sort((a, b) => b.createdAt - a.createdAt),
    monthlyBudget: local.transactions.length > 0 ? local.monthlyBudget : cloud.monthlyBudget,
    themeMode: local.themeMode,
  };
}
