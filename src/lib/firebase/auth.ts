import { browserLocalPersistence, connectAuthEmulator, initializeAuth, type Auth } from 'firebase/auth';
import { emulatorHost, firebaseApp } from './config';

let auth: Auth | undefined;

/** Web: session kept in localStorage. */
export function getFirebaseAuth() {
  if (!auth) {
    auth = initializeAuth(firebaseApp(), { persistence: browserLocalPersistence });
    if (emulatorHost) connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
  }
  return auth;
}
