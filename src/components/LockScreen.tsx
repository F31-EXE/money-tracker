import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RELOCK_AFTER_MS, authenticateBiometric, biometricKind, useLock, type BiometricKind } from '@/lib/lock';
import { useStore } from '@/store';
import { radius, useTheme } from '@/theme';
import { signOut } from '@/lib/sync';
import { PinPad } from './PinPad';
import { confirm } from './TransactionEditor';
import { T } from './ui';

/** Re-locks after the app has been in the background for a while. */
export function useAutoLock() {
  useEffect(() => {
    let leftAt = 0;
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') leftAt = Date.now();
      if (st === 'active' && leftAt && Date.now() - leftAt > RELOCK_AFTER_MS) useLock.getState().lock();
      if (st === 'active') leftAt = 0;
    });
    return () => sub.remove();
  }, []);
}

/** Full-screen overlay shown while the app is locked. */
export function LockScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const name = useStore((s) => s.settings.name);
  const biometrics = useLock((s) => s.biometrics);
  const failed = useLock((s) => s.failed);
  const verify = useLock((s) => s.verify);
  const unlock = useLock((s) => s.unlock);
  const [kind, setKind] = useState<BiometricKind>(null);

  const forgot = () =>
    confirm(
      'Сбросить PIN?',
      'Данные на этом устройстве будут удалены. Если включена синхронизация — войдите в аккаунт снова, и они вернутся.',
      async () => {
        await signOut();
        useStore.getState().wipeLocal();
        await useLock.getState().disable();
      },
    );

  const tryBio = useCallback(async () => {
    if (await authenticateBiometric()) unlock();
  }, [unlock]);

  useEffect(() => {
    if (!biometrics) return;
    biometricKind().then((k) => {
      setKind(k);
      if (k) tryBio();
    });
  }, [biometrics, tryBio]);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: c.header, zIndex: 100 }]}>
      <View style={[styles.top, { paddingTop: insets.top + 40 }]}>
        <T v="h2" color={c.headerText}>
          {name ? `${name}, с возвращением` : 'С возвращением'}
        </T>
        <T v="sub" color={c.headerText}>
          Введите PIN-код
        </T>
      </View>
      <View style={[styles.sheet, { backgroundColor: c.bg, paddingBottom: insets.bottom + 30 }]}>
        <PinPad
          onComplete={verify}
          bioIcon={kind ? (kind === 'face' ? 'scan-outline' : 'finger-print') : null}
          onBio={tryBio}
          error={failed ? `Неверный PIN${failed > 2 ? ` · попыток: ${failed}` : ''}` : undefined}
        />
        {failed >= 3 ? (
          <Pressable onPress={forgot} hitSlop={10} style={{ marginTop: 22 }}>
            <T v="label" color={c.income}>
              Забыли PIN?
            </T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: 6, paddingBottom: 40 },
  sheet: { flex: 1, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, alignItems: 'center', justifyContent: 'center' },
});
