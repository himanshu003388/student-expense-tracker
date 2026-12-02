import { Platform } from 'react-native';

/**
 * To enable lifetime Google Sign-In + Google Drive backup across app reinstalls:
 * 1. Open Google Cloud Console -> APIs & Services -> Library -> enable "Google Drive API".
 * 2. Configure OAuth consent screen (External, add your Gmail under Test Users if in Testing mode).
 * 3. Create Credentials -> OAuth client ID -> Application type: "Android"
 *    - Package name: com.student.campuskhata
 *    - SHA-1 certificate fingerprint: run `npx eas-cli credentials` -> Android -> Keystore
 * 4. Paste the generated Client ID below and rebuild your .apk.
 */
export const GOOGLE_ANDROID_CLIENT_ID = '';
export const GOOGLE_WEB_CLIENT_ID = '';

export const GOOGLE_SCOPES = [
  'openid',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/drive.appdata',
];

export function isGoogleAuthConfigured(): boolean {
  if (Platform.OS === 'web') {
    return GOOGLE_WEB_CLIENT_ID.trim().length > 0;
  }
  return GOOGLE_ANDROID_CLIENT_ID.trim().length > 0;
}
