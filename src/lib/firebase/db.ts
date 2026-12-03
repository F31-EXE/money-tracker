import { connectFirestoreEmulator, initializeFirestore, type Firestore } from 'firebase/firestore';
import { emulatorHost, firebaseApp } from './config';

let db: Firestore | undefined;

export function getDb() {
  if (!db) {
    db = initializeFirestore(firebaseApp(), {
      ignoreUndefinedProperties: true,
      // WebSockets/streams are flaky in React Native; long polling is detected automatically.
      experimentalAutoDetectLongPolling: true,
    });
    if (emulatorHost) connectFirestoreEmulator(db, emulatorHost, 8080);
  }
  return db;
}
