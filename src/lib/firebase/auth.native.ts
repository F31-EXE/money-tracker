import AsyncStorage from '@react-native-async-storage/async-storage';
import { connectAuthEmulator, initializeAuth, type Auth, type Persistence } from 'firebase/auth';
import { emulatorHost, firebaseApp } from './config';

// Only exported by the package's "react-native" build, so it's missing from the default typings.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getReactNativePersistence } = require('firebase/auth') as { getReactNativePersistence: (s: typeof AsyncStorage) => Persistence };

let auth: Auth | undefined;

/** iOS / Android: session kept in AsyncStorage so the user stays signed in. */
export function getFirebaseAuth() {
  if (!auth) {
    auth = initializeAuth(firebaseApp(), { persistence: getReactNativePersistence(AsyncStorage) });
    if (emulatorHost) connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
  }
  return auth;
}
