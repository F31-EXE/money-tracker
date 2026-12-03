import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Input } from '@/components/forms';
import { confirm } from '@/components/TransactionEditor';
import { Button, Card, Segmented, SheetScreen, T, Tap, haptic } from '@/components/ui';
import { timeLabel } from '@/lib/dates';
import { authMessage, firebaseConfigured, resetPassword, signIn, signOut, signUp, syncNow, useSync, type SyncStatus } from '@/lib/sync';
import { useStore } from '@/store';
import { useTheme } from '@/theme';

const statusText: Record<SyncStatus, string> = {
  off: 'Выключена',
  connecting: 'Подключаемся…',
  syncing: 'Синхронизируем…',
  ok: 'Всё синхронизировано',
  error: 'Ошибка синхронизации',
  offline: 'Нет соединения — изменения отправятся позже',
};

export default function SyncScreen() {
  const { c } = useTheme();
  const user = useSync((s) => s.user);
  const status = useSync((s) => s.status);
  const lastSync = useSync((s) => s.lastSync);
  const syncError = useSync((s) => s.error);
  const pending = useStore((s) => s.dirty.length);

  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const submit = async () => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await (mode === 'in' ? signIn(email, password) : signUp(email, password));
      haptic('medium');
      setPassword('');
    } catch (e) {
      setError(authMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    setError('');
    if (!email.trim()) return setError('Введите email — пришлём ссылку для сброса пароля');
    try {
      await resetPassword(email);
      setInfo('Письмо для сброса пароля отправлено');
    } catch (e) {
      setError(authMessage(e));
    }
  };

  const logout = () =>
    confirm('Выйти из аккаунта?', 'Данные останутся в облаке. С этого устройства они будут удалены.', async () => {
      await signOut();
      useStore.getState().wipeLocal();
    });

  const busyStatus = status === 'connecting' || status === 'syncing';

  return (
    <SheetScreen
      back
      title="Синхронизация"
      bottomSpace={40}
      header={
        <View style={{ alignItems: 'center', gap: 10, marginTop: 18 }}>
          <View style={[styles.cloud, { backgroundColor: c.bg + '33' }]}>
            <Ionicons name={user ? 'cloud-done' : 'cloud-outline'} size={40} color={c.headerText} />
          </View>
          <T v="sub" color={c.headerText} style={{ textAlign: 'center' }}>
            {user ? user.email : 'Один аккаунт — общие данные на телефоне и в вебе'}
          </T>
        </View>
      }
    >
      {!firebaseConfigured ? (
        <Card style={{ gap: 8 }}>
          <T v="h3">Облако не подключено</T>
          <T v="caption" muted>
            В этой сборке не заданы параметры Firebase (EXPO_PUBLIC_FIREBASE_*). Данные хранятся только на устройстве.
          </T>
        </Card>
      ) : user ? (
        <View style={{ gap: 14 }}>
          <Card style={{ gap: 10 }}>
            <View style={styles.statusRow}>
              {busyStatus ? (
                <ActivityIndicator color={c.income} />
              ) : (
                <Ionicons
                  name={status === 'ok' ? 'checkmark-circle' : status === 'off' ? 'pause-circle' : 'alert-circle'}
                  size={24}
                  color={status === 'ok' ? c.income : '#FFB547'}
                />
              )}
              <T v="h3" style={{ flex: 1 }}>
                {statusText[status]}
              </T>
            </View>
            {lastSync ? (
              <T v="caption" muted>
                Последняя синхронизация: {timeLabel(new Date(lastSync))}
                {pending ? ` · ждут отправки: ${pending}` : ''}
              </T>
            ) : null}
            {status === 'error' && syncError ? (
              <T v="caption" color="#FF6B6B" numberOfLines={3}>
                {syncError}
              </T>
            ) : null}
          </Card>
          <Button title="Синхронизировать сейчас" icon="sync" kind="ghost" disabled={busyStatus} onPress={syncNow} />
          <Button title="Выйти" icon="log-out-outline" kind="danger" onPress={logout} />
          <T v="caption" muted style={{ textAlign: 'center' }}>
            Изменения отправляются автоматически, а с других устройств приходят сразу. Без сети всё работает и досинхронизируется позже.
          </T>
        </View>
      ) : (
        <View style={{ gap: 16 }}>
          <Segmented
            value={mode}
            onChange={(m) => {
              setMode(m);
              setError('');
            }}
            options={[
              { key: 'in', label: 'Вход' },
              { key: 'up', label: 'Регистрация' },
            ]}
          />
          <Input label="Email" value={email} onChange={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" />
          <Input label="Пароль" value={password} onChange={setPassword} placeholder={mode === 'up' ? 'Минимум 6 символов' : '••••••'} secure autoCapitalize="none" />
          {error ? (
            <T v="label" color="#FF6B6B" style={{ textAlign: 'center' }}>
              {error}
            </T>
          ) : null}
          {info ? (
            <T v="label" color={c.income} style={{ textAlign: 'center' }}>
              {info}
            </T>
          ) : null}
          <Button
            title={busy ? 'Подождите…' : mode === 'in' ? 'Войти' : 'Создать аккаунт'}
            disabled={busy || !email.trim() || password.length < 6}
            onPress={submit}
          />
          {mode === 'in' ? (
            <Tap onPress={forgot} containerStyle={{ alignSelf: 'center' }}>
              <T v="label" color={c.income}>
                Забыли пароль?
              </T>
            </Tap>
          ) : null}
          <Card style={{ gap: 6 }}>
            <T v="h3">Что будет с текущими данными?</T>
            <T v="caption" muted>
              При первом входе всё, что уже есть на этом устройстве, объединится с данными аккаунта — ничего не потеряется.
            </T>
          </Card>
        </View>
      )}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  cloud: { width: 76, height: 76, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
