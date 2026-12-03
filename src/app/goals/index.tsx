import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Ring } from '@/components/charts';
import { Button, Empty, HeaderButton, IconBubble, Progress, SheetScreen, T, Tap } from '@/components/ui';
import { formatMoney } from '@/lib/format';
import { useStore } from '@/store';
import { font, useTheme } from '@/theme';

export default function Goals() {
  const { c } = useTheme();
  const goals = useStore((s) => s.goals);
  const currency = useStore((s) => s.settings.currency);
  const homeGoalId = useStore((s) => s.settings.homeGoalId);
  const saved = goals.reduce((s, g) => s + g.saved, 0);
  const target = goals.reduce((s, g) => s + g.target, 0);
  const home = goals.find((g) => g.id === homeGoalId) ?? goals[0];

  return (
    <SheetScreen
      back
      title="Цели"
      bottomSpace={40}
      right={<HeaderButton icon="add" label="Новая цель" onPress={() => router.push('/goals/edit')} />}
      header={
        <View style={styles.summary}>
          <Ring value={target ? saved / target : 0} size={92} stroke={5} color={c.spark} track={c.trackFill}>
            <T v="h3" color={c.headerText} style={{ fontFamily: font.semibold }}>
              {target ? Math.round((saved / target) * 100) : 0}%
            </T>
          </Ring>
          <View style={{ flex: 1, gap: 4 }}>
            <T v="caption" color={c.headerMuted}>
              Накоплено на все цели
            </T>
            <T v="h1" color={c.headerText} numberOfLines={1}>
              {formatMoney(saved, currency)}
            </T>
            <T v="caption" color={c.headerMuted}>
              из {formatMoney(target, currency)}
            </T>
          </View>
        </View>
      }
    >
      {goals.length ? (
        <View style={{ gap: 12 }}>
          {goals.map((g) => {
            const p = g.target ? g.saved / g.target : 0;
            return (
              <Tap key={g.id} scale={0.98} onPress={() => router.push(`/goals/${g.id}`)} style={[styles.card, { backgroundColor: c.surface }]}>
                <View style={styles.cardTop}>
                  <IconBubble icon={g.icon} color={g.color} size={48} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T v="h3" numberOfLines={1}>
                      {g.name}
                    </T>
                    <T v="caption" muted>
                      {formatMoney(g.saved, currency)} из {formatMoney(g.target, currency)}
                    </T>
                  </View>
                  {home?.id === g.id ? (
                    <View style={[styles.badge, { backgroundColor: c.accent }]}>
                      <T v="caption" color="#093030">
                        На главной
                      </T>
                    </View>
                  ) : (
                    <T v="h3" color={p >= 1 ? c.income : c.text}>
                      {Math.round(p * 100)}%
                    </T>
                  )}
                </View>
                <Progress value={p} color={p >= 1 ? c.accent : g.color} track={c.bg} height={10} />
              </Tap>
            );
          })}
        </View>
      ) : (
        <Empty icon="flag-outline" title="Нет целей" text="Отпуск, новый ноутбук или подушка безопасности — задайте сумму и следите за прогрессом.">
          <Button title="Создать цель" icon="add" onPress={() => router.push('/goals/edit')} style={{ marginTop: 8 }} />
        </Empty>
      )}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 22 },
  card: { borderRadius: 24, padding: 16, gap: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
});
