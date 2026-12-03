import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, Share, StyleSheet, TextInput, View } from 'react-native';
import { confirm } from '@/components/TransactionEditor';
import { HeaderButton, IconBubble, Segmented, SheetScreen, T, Tap, haptic } from '@/components/ui';
import { currencies, currencySymbol, formatMoney, plural } from '@/lib/format';
import { useStore, type ThemePref } from '@/store';
import { font, useTheme } from '@/theme';

const AVATAR = 117;

export default function Profile() {
  const { c, mode } = useTheme();
  const settings = useStore((s) => s.settings);
  const update = useStore((s) => s.updateSettings);
  const txCount = useStore((s) => s.transactions.length);
  const catCount = useStore((s) => s.categories.length);
  const accCount = useStore((s) => s.accounts.length);
  const loadDemo = useStore((s) => s.loadDemo);
  const resetAll = useStore((s) => s.resetAll);
  const [budget, setBudget] = useState(settings.monthlyBudget ? String(settings.monthlyBudget) : '');
  const [name, setName] = useState(settings.name);
  const [open, setOpen] = useState<'currency' | 'budget' | 'theme' | null>(null);

  const toggle = (k: typeof open) => setOpen((o) => (o === k ? null : k));
  const initials = (settings.name || 'Я')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const exportData = () => {
    const { transactions, categories, accounts, settings } = useStore.getState();
    const json = JSON.stringify({ transactions, categories, accounts, settings }, null, 2);
    if (Platform.OS === 'web') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = `moneta-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
    } else {
      Share.share({ message: json });
    }
  };

  const saveBudget = () => update({ monthlyBudget: parseInt(budget, 10) || 0 });

  return (
    <SheetScreen
      title="Профиль"
      overlap={AVATAR / 2}
      right={
        <HeaderButton
          icon={mode === 'dark' ? 'sunny' : 'moon'}
          label="Сменить тему"
          onPress={() => update({ theme: mode === 'dark' ? 'light' : 'dark' })}
        />
      }
      sheetStyle={{ paddingTop: 0 }}
    >
      <View style={{ alignItems: 'center', marginTop: -AVATAR / 2 }}>
        <LinearGradient colors={[c.accent, c.blueDeep]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.avatar, { borderColor: c.bg }]}>
          <T v="display" color="#FFFFFF" style={{ fontSize: 38 }}>
            {initials}
          </T>
        </LinearGradient>
        <TextInput
          value={name}
          onChangeText={setName}
          onBlur={() => update({ name: name.trim() })}
          onSubmitEditing={() => update({ name: name.trim() })}
          placeholder="Как вас зовут?"
          placeholderTextColor={c.textFaint}
          maxLength={24}
          style={[styles.name, { color: c.text }]}
        />
        <T v="caption" muted>
          {txCount} {plural(txCount, ['операция', 'операции', 'операций'])} · {accCount} {plural(accCount, ['счёт', 'счёта', 'счетов'])}
        </T>
      </View>

      <View style={{ marginTop: 28, gap: 6 }}>
        <Row icon="wallet-outline" color={c.blueLight} title="Счета" value={`${accCount}`} onPress={() => router.push('/accounts')} />
        <Row icon="layers-outline" color={c.blue} title="Категории" value={`${catCount}`} onPress={() => router.push('/category/manage')} />
        <Row
          icon="cash-outline"
          color={c.blueDeep}
          title="Валюта"
          value={`${settings.currency} · ${currencySymbol(settings.currency)}`}
          open={open === 'currency'}
          onPress={() => toggle('currency')}
        />
        {open === 'currency' ? (
          <Panel>
            {currencies.map((cur) => {
              const active = cur.code === settings.currency;
              return (
                <Pressable
                  key={cur.code}
                  onPress={() => {
                    haptic('select');
                    update({ currency: cur.code });
                    setOpen(null);
                  }}
                  style={[styles.option, active && { backgroundColor: c.accent }]}
                >
                  <T v="h3" style={{ width: 34 }} color={active ? '#093030' : c.text}>
                    {cur.symbol}
                  </T>
                  <T style={{ flex: 1 }} color={active ? '#093030' : c.text}>
                    {cur.name}
                  </T>
                </Pressable>
              );
            })}
          </Panel>
        ) : null}

        <Row
          icon="flame-outline"
          color={c.blueLight}
          title="Бюджет на месяц"
          value={settings.monthlyBudget ? formatMoney(settings.monthlyBudget, settings.currency) : 'не задан'}
          open={open === 'budget'}
          onPress={() => toggle('budget')}
        />
        {open === 'budget' ? (
          <Panel>
            <View style={styles.budgetRow}>
              <TextInput
                autoFocus
                value={budget}
                onChangeText={(v) => setBudget(v.replace(/\D/g, ''))}
                onBlur={saveBudget}
                onSubmitEditing={() => {
                  saveBudget();
                  setOpen(null);
                }}
                placeholder="Например, 80000"
                placeholderTextColor={c.textFaint}
                keyboardType="number-pad"
                returnKeyType="done"
                style={[styles.budgetInput, { color: c.text, backgroundColor: c.bg }]}
              />
              <T v="h3">{currencySymbol(settings.currency)}</T>
            </View>
            <T v="caption" muted style={{ marginTop: 8, marginHorizontal: 4 }}>
              Лимит покажется в шапке главного экрана. 0 — без лимита.
            </T>
          </Panel>
        ) : null}

        <Row icon="contrast-outline" color={c.blue} title="Оформление" value={themeLabel[settings.theme]} open={open === 'theme'} onPress={() => toggle('theme')} />
        {open === 'theme' ? (
          <Panel>
            <Segmented<ThemePref>
              value={settings.theme}
              onChange={(theme) => update({ theme })}
              options={[
                { key: 'system', label: 'Авто' },
                { key: 'light', label: 'Светлая' },
                { key: 'dark', label: 'Тёмная' },
              ]}
              style={{ backgroundColor: c.bg }}
            />
          </Panel>
        ) : null}

        <Row icon="sparkles-outline" color={c.blueDeep} title="Загрузить демо-данные" onPress={loadDemo} />
        <Row icon="download-outline" color={c.blueLight} title="Экспорт в JSON" onPress={exportData} />
        <Row
          icon="log-out-outline"
          color={c.blue}
          title="Сбросить всё"
          onPress={() =>
            confirm('Сбросить все данные?', 'Операции, счета и категории вернутся к исходному состоянию.', () => {
              resetAll();
              setBudget('');
              setName('');
            })
          }
        />
      </View>

      <T v="caption" faint style={{ textAlign: 'center', marginTop: 28 }}>
        Moneta 2.0 · данные хранятся только на этом устройстве
      </T>
    </SheetScreen>
  );
}

const themeLabel: Record<ThemePref, string> = { system: 'авто', light: 'светлая', dark: 'тёмная' };

function Panel({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={[styles.panel, { backgroundColor: c.surface }]}>{children}</View>;
}

function Row({
  icon,
  color,
  title,
  value,
  onPress,
  open,
}: {
  icon: string;
  color: string;
  title: string;
  value?: string;
  onPress: () => void;
  open?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Tap scale={0.98} onPress={onPress} style={styles.row}>
      <IconBubble icon={icon} color={color} size={54} />
      <T v="h3" style={{ flex: 1 }}>
        {title}
      </T>
      {value ? (
        <T v="caption" muted numberOfLines={1}>
          {value}
        </T>
      ) : null}
      <Ionicons name={open ? 'chevron-down' : 'chevron-forward'} size={18} color={c.income} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, borderWidth: 5, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font.bold, fontSize: 20, textAlign: 'center', marginTop: 12, minWidth: 200, padding: 0, outlineStyle: 'none' } as any,
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 6 },
  panel: { borderRadius: 22, padding: 8, marginBottom: 6 },
  option: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 44, borderRadius: 16 },
  budgetRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 10 },
  budgetInput: { flex: 1, height: 46, borderRadius: 16, paddingHorizontal: 14, fontFamily: font.semibold, fontSize: 16, outlineStyle: 'none' } as any,
});
