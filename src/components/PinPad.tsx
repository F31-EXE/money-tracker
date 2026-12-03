import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { PIN_LENGTH } from '@/lib/lock';
import { font, useTheme } from '@/theme';
import { T, haptic } from './ui';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'] as const;

/**
 * PIN dots + numeric keypad, as in the kit's security screens.
 * `onComplete` returns false to shake and clear the input.
 */
export function PinPad({
  onComplete,
  bioIcon,
  onBio,
  error,
}: {
  onComplete: (pin: string) => Promise<boolean> | boolean;
  bioIcon?: string | null;
  onBio?: () => void;
  error?: string;
}) {
  const { c } = useTheme();
  const [pin, setPin] = useState('');
  const [shake] = useState(() => new Animated.Value(0));
  const busy = useRef(false);

  const press = async (k: (typeof KEYS)[number]) => {
    if (busy.current) return;
    if (k === 'bio') return onBio?.();
    haptic('select');
    if (k === 'del') return setPin((p) => p.slice(0, -1));
    const next = (pin + k).slice(0, PIN_LENGTH);
    setPin(next);
    if (next.length === PIN_LENGTH) {
      busy.current = true;
      const ok = await onComplete(next);
      busy.current = false;
      if (!ok) {
        haptic('medium');
        Animated.sequence(
          [10, -10, 8, -8, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 50, useNativeDriver: Platform.OS !== 'web' })),
        ).start();
      }
      setPin('');
    }
  };

  // Hardware keyboard on the web.
  const pressRef = useRef(press);
  useEffect(() => {
    pressRef.current = press;
  });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) pressRef.current(e.key as (typeof KEYS)[number]);
      else if (e.key === 'Backspace') pressRef.current('del');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <View style={{ alignItems: 'center' }}>
      <Animated.View style={[styles.dots, { transform: [{ translateX: shake }] }]}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <View key={i} style={[styles.dot, { borderColor: c.accent, backgroundColor: i < pin.length ? c.accent : 'transparent' }]} />
        ))}
      </Animated.View>
      <T v="caption" color="#FF6B6B" style={{ minHeight: 18, marginBottom: 10 }}>
        {error ?? ''}
      </T>
      <View style={styles.grid}>
        {KEYS.map((k) => {
          if (k === 'bio' && !bioIcon) return <View key={k} style={styles.key} />;
          return (
            <Pressable
              key={k}
              onPress={() => press(k)}
              accessibilityLabel={k === 'del' ? 'Стереть' : k === 'bio' ? 'Биометрия' : k}
              style={({ pressed }) => [styles.key, { backgroundColor: k === 'del' || k === 'bio' ? 'transparent' : c.surface }, pressed && { backgroundColor: c.accent }]}
            >
              {k === 'del' ? (
                <Ionicons name="backspace-outline" size={26} color={c.text} />
              ) : k === 'bio' ? (
                <Ionicons name={bioIcon as any} size={30} color={c.income} />
              ) : (
                <T style={styles.digit}>{k}</T>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 18, marginBottom: 12 },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: 282, justifyContent: 'space-between', rowGap: 14 },
  key: { width: 78, height: 78, borderRadius: 39, alignItems: 'center', justifyContent: 'center' },
  digit: { fontFamily: font.semibold, fontSize: 28 },
});
