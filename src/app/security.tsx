import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Toggle } from '@/components/forms';
import { PinPad } from '@/components/PinPad';
import { Button, Card, SheetScreen, T, haptic } from '@/components/ui';
import { authenticateBiometric, biometricKind, biometricLabel, useLock, type BiometricKind } from '@/lib/lock';
import { useTheme } from '@/theme';

type Step = 'idle' | 'current' | 'new' | 'repeat';
type Intent = 'set' | 'change' | 'disable';

export default function Security() {
  const { c } = useTheme();
  const enabled = useLock((s) => s.enabled);
  const biometrics = useLock((s) => s.biometrics);
  const [kind, setKind] = useState<BiometricKind>(null);
  const [step, setStep] = useState<Step>('idle');
  const [intent, setIntent] = useState<Intent>('set');
  const [first, setFirst] = useState('');
  const [error, setError] = useState<string>();

  useEffect(() => {
    biometricKind().then(setKind);
  }, []);

  const start = (i: Intent) => {
    setIntent(i);
    setError(undefined);
    setStep(i === 'set' ? 'new' : 'current');
  };

  const onPin = async (pin: string) => {
    const lock = useLock.getState();
    if (step === 'current') {
      // Checking the old PIN shouldn't count as a failed unlock.
      const failedBefore = lock.failed;
      const ok = await lock.verify(pin);
      useLock.setState({ failed: failedBefore });
      if (!ok) {
        setError('Неверный PIN');
        return false;
      }
      setError(undefined);
      if (intent === 'disable') {
        await lock.disable();
        haptic('medium');
        setStep('idle');
      } else setStep('new');
      return true;
    }
    if (step === 'new') {
      setFirst(pin);
      setError(undefined);
      setStep('repeat');
      return true;
    }
    if (pin !== first) {
      setError('PIN-коды не совпали, попробуйте ещё раз');
      setStep('new');
      return false;
    }
    await lock.setPin(pin);
    haptic('medium');
    setError(undefined);
    setStep('idle');
    return true;
  };

  const toggleBio = async (on: boolean) => {
    // Confirm the user can actually pass the check before relying on it.
    if (on && !(await authenticateBiometric())) return;
    useLock.getState().setBiometrics(on);
  };

  const prompt = step === 'current' ? 'Введите текущий PIN' : step === 'new' ? 'Придумайте PIN из 4 цифр' : 'Повторите PIN';

  return (
    <SheetScreen
      back
      title="Защита входа"
      bottomSpace={40}
      header={
        <View style={{ alignItems: 'center', marginTop: 18, gap: 10 }}>
          <View style={[styles.shield, { backgroundColor: c.bg + '33' }]}>
            <Ionicons name={enabled ? 'lock-closed' : 'lock-open-outline'} size={38} color={c.headerText} />
          </View>
          <T v="sub" color={c.headerText}>
            {step !== 'idle' ? prompt : enabled ? 'Приложение защищено PIN-кодом' : 'Защита выключена'}
          </T>
        </View>
      }
    >
      {step !== 'idle' ? (
        <View style={{ alignItems: 'center', gap: 20 }}>
          <PinPad key={step} onComplete={onPin} error={error} />
          <Button title="Отмена" kind="ghost" onPress={() => setStep('idle')} style={{ minWidth: 160 }} />
        </View>
      ) : enabled ? (
        <View style={{ gap: 14 }}>
          {kind ? (
            <Card style={{ paddingVertical: 8 }}>
              <Toggle
                title={biometricLabel(kind)}
                text="Входить без ввода PIN-кода"
                value={biometrics}
                onChange={toggleBio}
              />
            </Card>
          ) : null}
          <Button title="Сменить PIN" icon="keypad-outline" kind="ghost" onPress={() => start('change')} />
          <Button title="Выключить защиту" icon="lock-open-outline" kind="danger" onPress={() => start('disable')} />
          <T v="caption" muted style={{ textAlign: 'center' }}>
            Приложение блокируется при запуске и после 30 секунд в фоне.
          </T>
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          <Card style={{ gap: 8 }}>
            <T v="h3">PIN-код{kind ? ` и ${biometricLabel(kind)}` : ''}</T>
            <T v="caption" muted>
              Никто не увидит ваши финансы, даже если возьмёт телефон в руки. PIN хранится в защищённом хранилище устройства в виде хеша.
            </T>
          </Card>
          <Button title="Установить PIN" icon="lock-closed-outline" onPress={() => start('set')} />
        </View>
      )}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  shield: { width: 76, height: 76, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
});
