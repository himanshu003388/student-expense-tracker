# Google Sign-In & Lifetime Google Drive Backup Setup

CampusKhata saves your expenses, monthly budget, Udhaar entries, and theme preference inside your **private Google Drive `appDataFolder`**. Because it lives in your own Google account, there is no server cost or subscription, and your data automatically restores if you uninstall and reinstall the `.apk` or switch phones.

## One-Time Google Cloud Setup (Free)

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create a new project (e.g. `CampusKhata`).
2. Open **APIs & Services → Library**, search for **Google Drive API**, and click **Enable**.
3. Open **APIs & Services → OAuth consent screen**:
   - Choose **External**, fill in App name (`CampusKhata`) and your support email.
   - Under **Scopes**, add `https://www.googleapis.com/auth/drive.appdata`.
   - Under **Test users**, add your Gmail address (while in Testing mode, or publish the app when ready).
4. Get your Android APK SHA-1 fingerprint from EAS:
   ```powershell
   npx eas-cli credentials
   ```
   Choose **Android → production / preview → Keystore** and copy the **SHA-1 Fingerprint**.
5. Open **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Android**
   - Package name: `com.student.campuskhata`
   - SHA-1 certificate fingerprint: *(paste from step 4)*
6. Paste the generated **Client ID** into `src/googleConfig.ts`:
   ```ts
   export const GOOGLE_ANDROID_CLIENT_ID = 'YOUR_CLIENT_ID.apps.googleusercontent.com';
   ```
7. Build your `.apk`:
   ```powershell
   npx eas-cli build --platform android --profile preview
   ```
