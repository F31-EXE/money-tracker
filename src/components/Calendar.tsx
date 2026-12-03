import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { addMonths, daysInMonth, monthTitle, sameDay, startOfDay, startOfMonth } from '@/lib/dates';
import { useTheme } from '@/theme';
import { T, haptic } from './ui';

const WEEK = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

/** Compact month grid; future days are disabled unless `allowFuture`. Keeps the time of `value`. */
export function Calendar({ value, onChange, allowFuture }: { value: Date; onChange: (d: Date) => void; allowFuture?: boolean }) {
  const { c } = useTheme();
  const [month, setMonth] = useState(() => startOfMonth(value));
  const today = startOfDay(new Date());
  const offset = (month.getDay() + 6) % 7; // Monday-first
  const days = daysInMonth(month);
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const canNext = allowFuture || addMonths(month, 1) <= today;

  return (
    <View style={[styles.wrap, { backgroundColor: c.surface }]}>
      <View style={styles.head}>
        <Pressable onPress={() => setMonth(addMonths(month, -1))} hitSlop={10} style={styles.nav}>
          <Ionicons name="chevron-back" size={18} color={c.text} />
        </Pressable>
        <T v="h3">{monthTitle(month)}</T>
        <Pressable onPress={() => canNext && setMonth(addMonths(month, 1))} hitSlop={10} style={[styles.nav, !canNext && { opacity: 0.25 }]}>
          <Ionicons name="chevron-forward" size={18} color={c.text} />
        </Pressable>
      </View>
      <View style={styles.row}>
        {WEEK.map((w) => (
          <T key={w} v="caption" color={c.income} style={styles.cellText}>
            {w}
          </T>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={styles.cell} />;
          const date = new Date(month.getFullYear(), month.getMonth(), d, value.getHours(), value.getMinutes());
          const future = !allowFuture && startOfDay(date) > today;
          const selected = sameDay(date, value);
          const isToday = sameDay(date, today);
          return (
            <Pressable
              key={i}
              disabled={future}
              onPress={() => {
                haptic('select');
                onChange(date);
              }}
              style={styles.cell}
            >
              <View style={[styles.day, selected && { backgroundColor: c.accent }, !selected && isToday && { borderWidth: 1.5, borderColor: c.accent }]}>
                <T v="label" color={selected ? '#093030' : future ? c.textFaint : c.text}>
                  {d}
                </T>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 22, padding: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  nav: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 3 },
  cellText: { width: `${100 / 7}%`, textAlign: 'center', paddingVertical: 4 },
  day: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
