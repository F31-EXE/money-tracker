import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { dayTitle } from '@/lib/dates';
import { currencySymbol } from '@/lib/format';
import { useStore } from '@/store';
import { font, useTheme } from '@/theme';
import { Calendar } from './Calendar';
import { Field, T, haptic } from './ui';

/** "12 500,5" → 12500.5 */
export const parseAmount = (s: string) => parseFloat(s.replace(/\s/g, '').replace(',', '.')) || 0;
export const amountToInput = (n?: number) => (n ? String(n).replace('.', ',') : '');

/** Keeps digits and one decimal comma with two places. */
export function cleanAmount(v: string, maxInt = 9) {
  const s = v.replace('.', ',').replace(/[^\d,]/g, '');
  const [int, ...rest] = s.split(',');
  return rest.length ? `${int.slice(0, maxInt)},${rest.join('').slice(0, 2)}` : int.slice(0, maxInt);
}

/** Big amount input on the coloured header, as in the transaction editor. */
export function HeaderAmount({
  value,
  onChange,
  sign,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  sign?: string;
  autoFocus?: boolean;
}) {
  const { c } = useTheme();
  const currency = useStore((s) => s.settings.currency);
  return (
    <View style={styles.amountRow}>
      {sign ? (
        <T v="display" color={c.headerText} style={{ fontSize: 34 }}>
          {sign}
        </T>
      ) : null}
      <TextInput
        value={value}
        onChangeText={(v) => onChange(cleanAmount(v))}
        placeholder="0"
        placeholderTextColor={c.headerMuted}
        keyboardType="decimal-pad"
        autoFocus={autoFocus && Platform.OS === 'web'}
        style={[styles.amountInput, { color: '#FFFFFF', width: Math.max(1, value.length) * 30 + 16 }]}
      />
      <T v="display" color={c.headerText} style={{ fontSize: 30 }}>
        {currencySymbol(currency)}
      </T>
    </View>
  );
}

/** Plain text/number input in the kit's pill style. */
export function Input({
  label,
  value,
  onChange,
  placeholder,
  numeric,
  suffix,
  secure,
  style,
  autoCapitalize,
  keyboardType,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  numeric?: boolean;
  suffix?: string;
  secure?: boolean;
  style?: StyleProp<ViewStyle>;
  autoCapitalize?: 'none' | 'sentences';
  keyboardType?: 'email-address' | 'default';
}) {
  const { c } = useTheme();
  const input = (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
      <TextInput
        value={value}
        onChangeText={(v) => onChange(numeric ? cleanAmount(v) : v)}
        placeholder={placeholder}
        placeholderTextColor={c.textFaint}
        keyboardType={numeric ? 'decimal-pad' : keyboardType}
        secureTextEntry={secure}
        autoCapitalize={autoCapitalize}
        autoCorrect={!secure && keyboardType !== 'email-address'}
        style={[styles.input, { color: c.text }]}
      />
      {suffix ? (
        <T v="body" muted>
          {suffix}
        </T>
      ) : null}
    </View>
  );
  return label ? (
    <Field label={label} style={style}>
      {input}
    </Field>
  ) : (
    <View style={[styles.bare, { backgroundColor: c.surface }, style]}>{input}</View>
  );
}

/** Date field that opens the inline calendar. */
export function DateField({
  label = 'Дата',
  value,
  onChange,
  allowFuture,
}: {
  label?: string;
  value: Date;
  onChange: (d: Date) => void;
  allowFuture?: boolean;
}) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Field label={label}>
        <Pressable
          style={styles.press}
          onPress={() => {
            haptic('select');
            setOpen((o) => !o);
          }}
        >
          <T v="body" style={{ flex: 1 }}>
            {dayTitle(value)}
          </T>
          <View style={[styles.fieldIcon, { backgroundColor: c.accent }]}>
            <Ionicons name="calendar-outline" size={16} color="#093030" />
          </View>
        </Pressable>
      </Field>
      {open ? (
        <Calendar
          value={value}
          allowFuture={allowFuture}
          onChange={(d) => {
            onChange(d);
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

/** Row of pill chips, e.g. accounts or frequencies. */
export function Chips<K extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string; icon?: string; color?: string }[];
  value: K | undefined;
  onChange: (k: K) => void;
}) {
  const { c } = useTheme();
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => {
              haptic('select');
              onChange(o.key);
            }}
            style={[styles.chip, { backgroundColor: active ? c.accent : c.surface }]}
          >
            {o.icon ? <Ionicons name={o.icon as any} size={16} color={active ? '#093030' : (o.color ?? c.text)} /> : null}
            <T v="label" color={active ? '#093030' : c.text}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function AccountChips({ value, onChange, exclude }: { value?: string; onChange: (id: string) => void; exclude?: string }) {
  const accounts = useStore((s) => s.accounts);
  return (
    <Chips
      value={value}
      onChange={onChange}
      options={accounts.filter((a) => a.id !== exclude).map((a) => ({ key: a.id, label: a.name, icon: a.icon, color: a.color }))}
    />
  );
}

/** A labelled settings-style toggle row. */
export function Toggle({ title, text, value, onChange }: { title: string; text?: string; value: boolean; onChange: (v: boolean) => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic('select');
        onChange(!value);
      }}
      style={styles.toggleRow}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <T v="h3">{title}</T>
        {text ? (
          <T v="caption" muted>
            {text}
          </T>
        ) : null}
      </View>
      <View style={[styles.track, { backgroundColor: value ? c.accent : c.surfaceAlt }]}>
        <View style={[styles.knob, { transform: [{ translateX: value ? 20 : 0 }] }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 18 },
  amountInput: { fontFamily: font.semibold, fontSize: 44, maxWidth: 280, textAlign: 'center', padding: 0, outlineStyle: 'none' } as any,
  input: { flex: 1, minWidth: 0, width: '100%', minHeight: 44, fontFamily: font.medium, fontSize: 15, padding: 0, outlineStyle: 'none' } as any,
  bare: { borderRadius: 18, paddingHorizontal: 18, minHeight: 50, flexDirection: 'row', alignItems: 'center' },
  press: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  fieldIcon: { width: 28, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 16, height: 36, paddingHorizontal: 14 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  track: { width: 48, height: 28, borderRadius: 14, padding: 3 },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFFFFF' },
  swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 2.5 },
  iconCell: { width: 44, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});

export function Swatches({ colors, value, onChange }: { colors: string[]; value: string; onChange: (c: string) => void }) {
  const { c } = useTheme();
  return (
    <View style={styles.chips}>
      {colors.map((col) => (
        <Pressable
          key={col}
          onPress={() => {
            haptic('select');
            onChange(col);
          }}
          style={[styles.swatch, { backgroundColor: col, borderColor: value === col ? c.text : 'transparent' }]}
        />
      ))}
    </View>
  );
}

export function IconGrid({ icons, value, color, onChange }: { icons: string[]; value: string; color: string; onChange: (i: string) => void }) {
  const { c } = useTheme();
  return (
    <View style={styles.chips}>
      {icons.map((ic) => (
        <Pressable
          key={ic}
          onPress={() => {
            haptic('select');
            onChange(ic);
          }}
          style={[styles.iconCell, { backgroundColor: value === ic ? color + '30' : c.surface }]}
        >
          <Ionicons name={ic as any} size={20} color={value === ic ? color : c.textMuted} />
        </Pressable>
      ))}
    </View>
  );
}
