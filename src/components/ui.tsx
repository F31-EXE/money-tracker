import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, radius, useTheme } from '@/theme';

export const MAX_WIDTH = 560;
/** Space reserved under scrolling content for the bottom navigation bar. */
export const NAV_SPACE = 120;

export const haptic = (style: 'light' | 'medium' | 'select' = 'light') => {
  if (Platform.OS === 'web') return;
  if (style === 'select') Haptics.selectionAsync();
  else Haptics.impactAsync(style === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
};

type Variant = 'display' | 'h1' | 'h2' | 'h3' | 'body' | 'label' | 'caption' | 'sub';
const variants: Record<Variant, TextStyle> = {
  display: { fontFamily: font.semibold, fontSize: 30, letterSpacing: -0.5 },
  h1: { fontFamily: font.semibold, fontSize: 24, letterSpacing: -0.3 },
  h2: { fontFamily: font.semibold, fontSize: 20, lineHeight: 26 },
  h3: { fontFamily: font.medium, fontSize: 15 },
  body: { fontFamily: font.regular, fontSize: 14 },
  label: { fontFamily: font.medium, fontSize: 13 },
  caption: { fontFamily: font.regular, fontSize: 12 },
  sub: { fontFamily: font.sub, fontSize: 14 },
};

export function T({
  v = 'body',
  color,
  muted,
  faint,
  style,
  ...rest
}: TextProps & { v?: Variant; color?: string; muted?: boolean; faint?: boolean }) {
  const { c } = useTheme();
  const col = color ?? (faint ? c.textFaint : muted ? c.textMuted : c.text);
  return <Text {...rest} style={[variants[v], { color: col }, style]} />;
}

/** Pressable that gently shrinks while held. */
export function Tap({
  children,
  style,
  containerStyle,
  scale = 0.96,
  onPress,
  ...rest
}: PressableProps & {
  style?: StyleProp<ViewStyle>;
  /** Layout for the outer pressable (width/flex); `style` is the scaled visual box. */
  containerStyle?: StyleProp<ViewStyle>;
  scale?: number;
  children: ReactNode;
}) {
  const [v] = useState(() => new Animated.Value(1));
  const to = (value: number) =>
    Animated.spring(v, { toValue: value, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: 6 }).start();
  return (
    <Pressable
      {...rest}
      style={containerStyle}
      onPress={(e) => {
        haptic();
        onPress?.(e);
      }}
      onPressIn={() => to(scale)}
      onPressOut={() => to(1)}
    >
      <Animated.View style={[style, { transform: [{ scale: v }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Small round button that lives in the coloured header (bell spot in the kit). */
export function HeaderButton({ icon, onPress, label }: { icon: string; onPress: () => void; label?: string }) {
  const { c } = useTheme();
  return (
    <Tap onPress={onPress} scale={0.88} accessibilityLabel={label} style={[styles.headerBtn, { backgroundColor: c.surface }]}>
      <Ionicons name={icon as any} size={19} color={c.text} />
    </Tap>
  );
}

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * The kit's signature layout: a coloured header with title/summary and a
 * rounded sheet sliding over it that holds the content.
 */
export function SheetScreen({
  title,
  left,
  back,
  right,
  header,
  children,
  sheetStyle,
  bottomSpace = NAV_SPACE,
  overlap = 0,
}: {
  title?: string;
  left?: ReactNode;
  back?: boolean;
  right?: ReactNode;
  header?: ReactNode;
  children: ReactNode;
  sheetStyle?: StyleProp<ViewStyle>;
  bottomSpace?: number;
  /** Extra header space for content that straddles the sheet edge (e.g. an avatar). */
  overlap?: number;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.header }}>
      {/* Keeps the over-scroll area below the sheet in sheet colour. */}
      <View style={[StyleSheet.absoluteFill, { top: '50%', backgroundColor: c.bg }]} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ backgroundColor: c.header }}>
          <View style={[styles.column, { paddingTop: insets.top + 18, paddingHorizontal: 24, paddingBottom: 36 + overlap }]}>
            <View style={styles.topRow}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                {back ? (
                  <Pressable onPress={goBack} hitSlop={12}>
                    <Ionicons name="arrow-back" size={24} color={c.headerText} />
                  </Pressable>
                ) : null}
                {left}
              </View>
              {title ? (
                <T v="h2" color={c.headerText} style={styles.title} numberOfLines={1}>
                  {title}
                </T>
              ) : null}
              <View style={{ flex: 1, alignItems: 'flex-end' }}>{right}</View>
            </View>
            {header}
          </View>
        </View>
        <View
          style={[
            styles.sheet,
            { backgroundColor: c.bg, paddingBottom: bottomSpace + insets.bottom },
            sheetStyle,
          ]}
        >
          <View style={styles.column}>{children}</View>
        </View>
      </ScrollView>
    </View>
  );
}

export function Card({ children, style, alt }: { children: ReactNode; style?: StyleProp<ViewStyle>; alt?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={[{ backgroundColor: alt ? c.card : c.surface, borderRadius: radius.lg, padding: 20 }, style]}>
      {children}
    </View>
  );
}

/** Rounded-square icon tile with a white glyph (kit style). */
export function IconBubble({
  icon,
  color,
  size = 54,
  soft,
}: {
  icon: string;
  color: string;
  size?: number;
  /** Tinted background with coloured glyph instead of solid. */
  soft?: boolean;
}) {
  return (
    <View
      style={{
        width: size,
        height: size * 0.94,
        borderRadius: size * 0.4,
        backgroundColor: soft ? color + '2E' : color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon as any} size={size * 0.46} color={soft ? color : '#FFFFFF'} />
    </View>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { c } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <T v="h3" style={{ fontFamily: font.semibold, fontSize: 16 }}>
        {title}
      </T>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <T v="label" color={c.income}>
            {action}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Segmented<K extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (k: K) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: c.surface }, style]}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => {
              haptic('select');
              onChange(o.key);
            }}
            style={[styles.segment, active && { backgroundColor: c.accent }]}
          >
            <T v="body" color={active ? '#093030' : c.text} style={{ fontSize: 15 }}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Progress({ value, color, track, height = 8 }: { value: number; color: string; track: string; height?: number }) {
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <View
        style={{ width: `${Math.min(1, Math.max(0, value)) * 100}%`, height: '100%', borderRadius: height / 2, backgroundColor: color }}
      />
    </View>
  );
}

export function Button({
  title,
  onPress,
  icon,
  kind = 'primary',
  style,
  disabled,
}: {
  title: string;
  onPress: () => void;
  icon?: string;
  kind?: 'primary' | 'ghost' | 'danger';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  const bg = kind === 'primary' ? c.accent : kind === 'danger' ? c.expense + '1F' : c.surface;
  const fg = kind === 'primary' ? '#093030' : kind === 'danger' ? c.expense : c.text;
  return (
    <Tap onPress={onPress} disabled={disabled} style={[styles.button, { backgroundColor: bg, opacity: disabled ? 0.45 : 1 }, style]}>
      {icon ? <Ionicons name={icon as any} size={18} color={fg} /> : null}
      <T v="h3" color={fg}>
        {title}
      </T>
    </Tap>
  );
}

/** Label + pill-shaped container, like the kit's form fields. */
export function Field({ label, children, style }: { label: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[{ gap: 8 }, style]}>
      <T v="h3" style={{ marginLeft: 6 }}>
        {label}
      </T>
      <View style={[styles.field, { backgroundColor: c.surface }]}>{children}</View>
    </View>
  );
}

export function Empty({ icon, title, text, children }: { icon: string; title: string; text: string; children?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: c.surface }]}>
        <Ionicons name={icon as any} size={30} color={c.income} />
      </View>
      <T v="h3" style={{ textAlign: 'center' }}>
        {title}
      </T>
      <T muted style={{ textAlign: 'center', maxWidth: 280 }}>
        {text}
      </T>
      {children}
    </View>
  );
}

export const VDivider = ({ color }: { color: string }) => (
  <View style={{ width: 1, alignSelf: 'stretch', marginVertical: 4, backgroundColor: color }} />
);

const styles = StyleSheet.create({
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
  title: { textAlign: 'center', flexShrink: 1 },
  headerBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  sheet: {
    flexGrow: 1,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: 34,
    paddingHorizontal: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 26,
    marginBottom: 12,
  },
  segmented: { flexDirection: 'row', borderRadius: 22, padding: 4 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 48, borderRadius: 19 },
  button: {
    height: 50,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 28,
  },
  field: { minHeight: 44, borderRadius: 18, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 32 },
  emptyIcon: { width: 72, height: 68, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
});
