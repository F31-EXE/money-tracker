import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chips, Toggle } from '@/components/forms';
import { Card, Empty, IconBubble, SectionHeader, SheetScreen, T, Tap, haptic } from '@/components/ui';
import { formatMoney, plural } from '@/lib/format';
import { noteKey, ruleId } from '@/lib/rules';
import { useStore, type Transaction } from '@/store';
import { useTheme } from '@/theme';

type Group = { key: string; label: string; items: Transaction[]; total: number };

/** Groups a category's operations by description so they can be moved in bulk. */
export default function SortCategory() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const category = useStore((s) => s.categories.find((x) => x.id === id));
  const categories = useStore((s) => s.categories);
  const transactions = useStore((s) => s.transactions);
  const rules = useStore((s) => s.rules);
  const currency = useStore((s) => s.settings.currency);
  const recategorize = useStore((s) => s.recategorize);
  const saveRule = useStore((s) => s.saveRule);
  const deleteRule = useStore((s) => s.deleteRule);

  const [open, setOpen] = useState<string | null>(null);
  const [remember, setRemember] = useState(true);
  const [done, setDone] = useState<string[]>([]);

  const groups = useMemo(() => {
    const map = new Map<string, Group & { labels: Map<string, number> }>();
    for (const t of transactions) {
      if (t.categoryId !== id) continue;
      const key = noteKey(t.note);
      let g = map.get(key);
      if (!g) {
        g = { key, label: '', items: [], total: 0, labels: new Map() };
        map.set(key, g);
      }
      g.items.push(t);
      g.total += t.amount;
      const raw = t.note.trim();
      if (raw) g.labels.set(raw, (g.labels.get(raw) ?? 0) + 1);
    }
    return [...map.values()]
      .map((g) => ({
        ...g,
        // Show the spelling seen most often.
        label: [...g.labels.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Без описания',
      }))
      .sort((a, b) => b.items.length - a.items.length || b.total - a.total);
  }, [transactions, id]);

  if (!category) return null;
  const targets = categories.filter((x) => x.type === category.type && x.id !== category.id);
  const count = groups.reduce((n, g) => n + g.items.length, 0);
  const myRules = rules.filter((r) => r.type === category.type);

  const move = (g: Group, to: string) => {
    recategorize(
      g.items.map((t) => t.id),
      to,
    );
    if (remember && g.key) {
      saveRule({ id: ruleId(category.type, g.key), type: category.type, key: g.key, label: g.label, categoryId: to });
    }
    const target = categories.find((x) => x.id === to);
    setDone((d) => [`${g.label} → ${target?.name} · ${g.items.length} ${plural(g.items.length, ['операция', 'операции', 'операций'])}`, ...d].slice(0, 5));
    setOpen(null);
    haptic('medium');
  };

  return (
    <SheetScreen
      back
      title="Разобрать"
      bottomSpace={40}
      header={
        <View style={styles.header}>
          <IconBubble icon={category.icon} color={category.color} size={56} />
          <View style={{ flex: 1 }}>
            <T v="h2" color={c.headerText} numberOfLines={1}>
              {category.name}
            </T>
            <T v="sub" color={c.headerText}>
              {groups.length
                ? `${count} ${plural(count, ['операция', 'операции', 'операций'])} · ${groups.length} ${plural(groups.length, ['описание', 'описания', 'описаний'])}`
                : 'Пусто'}
            </T>
          </View>
        </View>
      }
    >
      <T v="caption" muted style={{ marginBottom: 12 }}>
        Операции с одинаковым описанием собраны вместе. Нажмите на группу и выберите категорию — переедут все сразу.
      </T>
      <Card style={{ paddingVertical: 6, marginBottom: 16 }}>
        <Toggle
          title="Запоминать для импорта"
          text="Следующие выписки сразу разложатся по этим правилам"
          value={remember}
          onChange={setRemember}
        />
      </Card>

      {done.length ? (
        <View style={[styles.done, { backgroundColor: c.accent + '26' }]}>
          {done.map((d, i) => (
            <View key={i} style={styles.doneRow}>
              <Ionicons name="checkmark-circle" size={16} color={c.income} />
              <T v="caption" numberOfLines={1} style={{ flex: 1 }}>
                {d}
              </T>
            </View>
          ))}
        </View>
      ) : null}

      {groups.length ? (
        <View style={{ gap: 8 }}>
          {groups.map((g) => (
            <View key={g.key} style={[styles.group, { backgroundColor: c.surface }]}>
              <Tap scale={0.98} onPress={() => setOpen((o) => (o === g.key ? null : g.key))} style={styles.groupHead}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="h3" numberOfLines={2}>
                    {g.label}
                  </T>
                  <T v="caption" muted>
                    {g.items.length} {plural(g.items.length, ['операция', 'операции', 'операций'])} · {formatMoney(g.total, currency)}
                  </T>
                </View>
                <Ionicons name={open === g.key ? 'chevron-up' : 'chevron-down'} size={18} color={c.income} />
              </Tap>
              {open === g.key ? (
                <View style={{ paddingTop: 4 }}>
                  <Chips
                    value={undefined}
                    onChange={(to) => move(g, to)}
                    options={targets.map((x) => ({ key: x.id, label: x.name, icon: x.icon, color: x.color }))}
                  />
                </View>
              ) : null}
            </View>
          ))}
        </View>
      ) : (
        <Empty icon="checkmark-done" title="Всё разобрано" text="В этой категории не осталось операций." />
      )}

      {myRules.length ? (
        <>
          <SectionHeader title={`Правила (${myRules.length})`} />
          <View style={{ gap: 4 }}>
            {myRules.map((r) => {
              const cat = categories.find((x) => x.id === r.categoryId);
              return (
                <View key={r.id} style={styles.rule}>
                  <T v="label" numberOfLines={1} style={{ flex: 1 }}>
                    {r.label} → {cat?.name ?? '—'}
                  </T>
                  <Tap onPress={() => deleteRule(r.id)} hitSlop={8}>
                    <Ionicons name="close-circle" size={20} color={c.textFaint} />
                  </Tap>
                </View>
              );
            })}
          </View>
        </>
      ) : null}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 22 },
  group: { borderRadius: 20, padding: 14, gap: 10 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  done: { borderRadius: 16, padding: 12, gap: 6, marginBottom: 14 },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
});
