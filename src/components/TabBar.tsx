import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { T, Tap, haptic } from './ui';

export const WIDE_BREAKPOINT = 900;

export const tabMeta: Record<string, { label: string; icon: string }> = {
  index: { label: 'Главная', icon: 'home-outline' },
  stats: { label: 'Аналитика', icon: 'analytics-outline' },
  history: { label: 'Операции', icon: 'swap-horizontal-outline' },
  categories: { label: 'Категории', icon: 'layers-outline' },
  settings: { label: 'Профиль', icon: 'person-outline' },
};

/** Kit-style bottom bar: rounded top, active tab sits in a mint rounded square. */
export function BottomBar({ state, navigation }: BottomTabBarProps) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { backgroundColor: c.surface, paddingBottom: Math.max(insets.bottom, 14) }]}>
      <View style={styles.row}>
        {state.routes.map((route, index) => {
          const meta = tabMeta[route.name];
          if (!meta) return null;
          const focused = state.index === index;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={meta.label}
              accessibilityState={{ selected: focused }}
              onPress={() => {
                haptic('select');
                const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !e.defaultPrevented) navigation.navigate(route.name);
              }}
              style={[styles.item, focused && { backgroundColor: c.accent }]}
            >
              <Ionicons name={meta.icon as any} size={26} color={focused ? '#093030' : c.text} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Sidebar for wide (desktop web) layouts. */
export function SideBar({ state, navigation }: BottomTabBarProps) {
  const { c } = useTheme();
  return (
    <View style={[styles.side, { backgroundColor: c.header }]}>
      <View style={styles.brand}>
        <View style={[styles.logo, { backgroundColor: c.surface }]}>
          <Ionicons name="leaf" size={18} color={c.accent} />
        </View>
        <T v="h2" color={c.headerText}>
          Moneta
        </T>
      </View>
      <Tap onPress={() => router.push('/transaction/new')} style={[styles.sideAdd, { backgroundColor: c.surface }]}>
        <Ionicons name="add" size={22} color={c.text} />
        <T v="h3">Новая операция</T>
      </Tap>
      <View style={{ gap: 6, marginTop: 18 }}>
        {state.routes.map((route, index) => {
          const meta = tabMeta[route.name];
          if (!meta) return null;
          const focused = state.index === index;
          return (
            <Pressable
              key={route.key}
              onPress={() => navigation.navigate(route.name)}
              style={({ hovered }: any) => [
                styles.sideItem,
                { backgroundColor: focused ? c.bg : hovered ? c.bg + '55' : 'transparent' },
              ]}
            >
              <Ionicons name={meta.icon as any} size={21} color={focused ? c.text : c.headerText} />
              <T v="h3" color={focused ? c.text : c.headerText}>
                {meta.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 60,
    borderTopRightRadius: 60,
    paddingTop: 22,
    paddingHorizontal: 24,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', maxWidth: 440, width: '100%', alignSelf: 'center' },
  item: { width: 57, height: 53, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  side: { width: 260, paddingHorizontal: 18, paddingTop: 28 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, marginBottom: 28 },
  logo: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  sideAdd: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 24 },
  sideItem: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 48, borderRadius: 22, paddingHorizontal: 16 },
});
