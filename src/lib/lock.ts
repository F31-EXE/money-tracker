import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * App lock: a 4-digit PIN (salted SHA-256 in the Keychain / Keystore) with
 * optional Face ID / fingerprint. On the web there is no secure store, so
 * the hash lives in localStorage — it guards against a casual look, not a
 * determined attacker with access to the browser profile.
 */

const PIN_KEY = 'moneta.pin';
const isWeb = Platform.OS === 'web';
export const PIN_LENGTH = 4;
/** Lock again after the app spent this long in the background. */
export const RELOCK_AFTER_MS = 30_000;

const secret = {
  get: async () => (isWeb ? globalThis.localStorage?.getItem(PIN_KEY) ?? null : SecureStore.getItemAsync(PIN_KEY)),
  set: async (v: string) => (isWeb ? globalThis.localStorage?.setItem(PIN_KEY, v) : SecureStore.setItemAsync(PIN_KEY, v)),
  del: async () => (isWeb ? globalThis.localStorage?.removeItem(PIN_KEY) : SecureStore.deleteItemAsync(PIN_KEY)),
};

const hash = (pin: string, salt: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

type LockState = {
  enabled: boolean;
  biometrics: boolean;
  /** Runtime only. */
  locked: boolean;
  failed: number;
  setPin: (pin: string) => Promise<void>;
  disable: () => Promise<void>;
  setBiometrics: (on: boolean) => void;
  verify: (pin: string) => Promise<boolean>;
  unlock: () => void;
  lock: () => void;
};

export const useLock = create<LockState>()(
  persist(
    (set, get) => ({
      enabled: false,
      biometrics: false,
      locked: false,
      failed: 0,
      setPin: async (pin) => {
        const salt = toHex(Crypto.getRandomBytes(16));
        await secret.set(`${salt}$${await hash(pin, salt)}`);
        set({ enabled: true });
      },
      disable: async () => {
        await secret.del();
        set({ enabled: false, biometrics: false, locked: false });
      },
      setBiometrics: (biometrics) => set({ biometrics }),
      verify: async (pin) => {
        const stored = await secret.get();
        if (!stored) {
          // Hash vanished (e.g. reinstall restored settings but not the Keychain): don't lock the user out.
          set({ enabled: false, locked: false });
          return true;
        }
        const [salt, h] = stored.split('$');
        const ok = (await hash(pin, salt)) === h;
        set(ok ? { locked: false, failed: 0 } : { failed: get().failed + 1 });
        return ok;
      },
      unlock: () => set({ locked: false, failed: 0 }),
      lock: () => get().enabled && set({ locked: true }),
    }),
    {
      name: 'moneta-lock',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ enabled: s.enabled, biometrics: s.biometrics }),
      // Start locked when a PIN is set.
      onRehydrateStorage: () => (s) => {
        if (s?.enabled) useLock.setState({ locked: true });
      },
    },
  ),
);

export type BiometricKind = 'face' | 'fingerprint' | 'iris' | null;

/** Which biometric the device offers and has enrolled, if any. */
export async function biometricKind(): Promise<BiometricKind> {
  if (isWeb) return null;
  try {
    if (!(await LocalAuthentication.hasHardwareAsync()) || !(await LocalAuthentication.isEnrolledAsync())) return null;
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return 'face';
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return 'fingerprint';
    if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) return 'iris';
  } catch {}
  return null;
}

export const biometricLabel = (k: BiometricKind) =>
  k === 'face' ? (Platform.OS === 'ios' ? 'Face ID' : 'Распознавание лица') : k === 'iris' ? 'Сканер радужки' : 'Отпечаток пальца';

export async function authenticateBiometric() {
  try {
    const res = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Вход в Moneta',
      cancelLabel: 'Ввести PIN',
      disableDeviceFallback: true,
    });
    return res.success;
  } catch {
    return false;
  }
}

/** Lock flags load asynchronously; don't show data until we know whether to lock. */
export function useLockHydrated() {
  return useSyncExternalStore(
    (cb) => useLock.persist.onFinishHydration(cb),
    () => useLock.persist.hasHydrated(),
    () => false,
  );
}
