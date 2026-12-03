import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';

/**
 * Firebase web config comes from EXPO_PUBLIC_FIREBASE_* variables (see .env.example).
 * These values identify the project and are safe to ship in the app; access is
 * enforced by firestore.rules (each user can only touch users/{their uid}).
 */
const options: FirebaseOptions = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

/** Host of the local Firebase emulators (e.g. "localhost"), for development and tests. */
export const emulatorHost = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST;

export const firebaseConfigured = !!(options.apiKey && options.projectId);

export const firebaseApp = () => (getApps().length ? getApp() : initializeApp(options));
