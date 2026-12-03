import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { formatCompact } from '@/lib/format';
import { useTheme } from '@/theme';
import { T } from './ui';

/** Donut with gapped segments; `value`s are summed and drawn proportionally. */
export function Donut({
  data,
  size = 200,
  stroke = 22,
  track,
  children,
}: {
  data: { value: number; color: string }[];
  size?: number;
  stroke?: number;
  track?: string;
  children?: React.ReactNode;
}) {
  const { c } = useTheme();
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const total = data.reduce((s, d) => s + d.value, 0);
  const gap = data.length > 1 ? 0.03 : 0; // radians between segments
  let angle = -Math.PI / 2;

  const arc = (a0: number, a1: number) => {
    const p = (a: number) => `${cx + r * Math.cos(a)} ${cx + r * Math.sin(a)}`;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    return `M ${p(a0)} A ${r} ${r} 0 ${large} 1 ${p(a1)}`;
  };

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={cx} cy={cx} r={r} stroke={track ?? c.surface} strokeWidth={stroke} fill="none" />
        {total > 0 &&
          data.map((d, i) => {
            const sweep = (d.value / total) * Math.PI * 2;
            const a0 = angle + gap / 2;
            const a1 = angle + sweep - gap / 2;
            angle += sweep;
            if (sweep >= Math.PI * 2 - 0.001) {
              return <Circle key={i} cx={cx} cy={cx} r={r} stroke={d.color} strokeWidth={stroke} fill="none" />;
            }
            if (a1 <= a0) return null;
            return <Path key={i} d={arc(a0, a1)} stroke={d.color} strokeWidth={stroke} fill="none" />;
          })}
      </Svg>
      {children}
    </View>
  );
}

/** Single-value progress ring (the "Savings on goals" ring in the kit). */
export function Ring({
  value,
  size = 72,
  stroke = 4,
  color,
  track,
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color: string;
  track: string;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${len} ${len}`}
          strokeDashoffset={len * (1 - v)}
        />
      </Svg>
      {children}
    </View>
  );
}

/** Paired income/expense columns with dashed grid lines, like the kit's analysis chart. */
export function IncomeExpenseChart({
  data,
  height = 150,
}: {
  data: { label: string; income: number; expense: number }[];
  height?: number;
}) {
  const { c, mode } = useTheme();
  const rawMax = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  // Round the axis up to a "nice" number so the grid labels read well.
  const pow = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const max = Math.ceil(rawMax / pow / 1.5) * pow * 1.5 || 1;
  const ticks = [1, 2 / 3, 1 / 3].map((f) => max * f);
  const expense = mode === 'light' ? c.blueDeep : c.blue;

  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: 34, height, justifyContent: 'space-between' }}>
          {ticks.map((t) => (
            <T key={t} v="caption" color={c.blue} style={{ fontSize: 11, marginTop: -7 }}>
              {formatCompact(t)}
            </T>
          ))}
          <View />
        </View>
        <View style={{ flex: 1, height }}>
          {ticks.map((t, i) => (
            <View key={t} style={[styles.grid, { top: (i * height) / 3, borderColor: c.blueLight + '88' }]} />
          ))}
          <View style={[styles.baseline, { backgroundColor: c.text }]} />
          <View style={styles.columns}>
            {data.map((d, i) => (
              <View key={i} style={styles.pair}>
                <View style={[styles.bar, { height: Math.max(2, (d.income / max) * height), backgroundColor: c.accent }]} />
                <View style={[styles.bar, { height: Math.max(2, (d.expense / max) * height), backgroundColor: expense }]} />
              </View>
            ))}
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', paddingLeft: 34, marginTop: 6 }}>
        {data.map((d, i) => (
          <T key={i} v="caption" style={{ flex: 1, textAlign: 'center', fontSize: 12 }} numberOfLines={1}>
            {d.label}
          </T>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderStyle: 'dashed' },
  baseline: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1.5 },
  columns: { flex: 1, flexDirection: 'row', alignItems: 'flex-end' },
  pair: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 5 },
  bar: { width: 7, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
});
