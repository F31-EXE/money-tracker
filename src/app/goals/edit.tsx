import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { DateField, IconGrid, Input, Swatches, Toggle, amountToInput, parseAmount } from '@/components/forms';
import { confirm } from '@/components/TransactionEditor';
import { Button, HeaderButton, IconBubble, SheetScreen, T, goBack, haptic } from '@/components/ui';
import { startOfDay } from '@/lib/dates';
import { categoryColors } from '@/store/defaults';
import { useStore } from '@/store';
import { useTheme } from '@/theme';

const goalIcons = [
  'airplane', 'car', 'home', 'laptop', 'phone-portrait', 'shield-checkmark', 'school', 'gift',
  'heart', 'bicycle', 'camera', 'game-controller', 'diamond', 'paw', 'boat', 'umbrella',
];

export default function GoalEdit() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useStore((s) => s.goals.find((g) => g.id === id));
  const save = useStore((s) => s.saveGoal);
  const remove = useStore((s) => s.deleteGoal);

  const [name, setName] = useState(existing?.name ?? '');
  const [target, setTarget] = useState(amountToInput(existing?.target));
  const [saved, setSaved] = useState(amountToInput(existing?.saved));
  const [icon, setIcon] = useState(existing?.icon ?? 'airplane');
  const [color, setColor] = useState(existing?.color ?? categoryColors[1]);
  const [hasDeadline, setHasDeadline] = useState(!!existing?.deadline);
  const [deadline, setDeadline] = useState(() => {
    if (existing?.deadline) return new Date(existing.deadline);
    const d = startOfDay(new Date());
    d.setMonth(d.getMonth() + 6);
    return d;
  });

  const valid = !!name.trim() && parseAmount(target) > 0;

  const onSave = () => {
    if (!valid) return;
    save({
      id: existing?.id,
      name: name.trim(),
      icon,
      color,
      target: parseAmount(target),
      saved: parseAmount(saved),
      deadline: hasDeadline ? startOfDay(deadline).toISOString() : undefined,
    });
    haptic('medium');
    goBack();
  };

  return (
    <SheetScreen
      back
      title={existing ? 'Изменить цель' : 'Новая цель'}
      bottomSpace={40}
      right={
        existing ? (
          <HeaderButton
            icon="trash-outline"
            label="Удалить"
            onPress={() =>
              confirm('Удалить цель?', 'Накопленная сумма просто перестанет отслеживаться.', () => {
                remove(existing.id);
                router.dismissTo('/goals');
              })
            }
          />
        ) : undefined
      }
      header={
        <View style={{ alignItems: 'center', marginTop: 20, gap: 10 }}>
          <IconBubble icon={icon} color={color} size={76} />
          <T v="h2" color={c.headerText} numberOfLines={1}>
            {name.trim() || 'Ваша цель'}
          </T>
        </View>
      }
    >
      <View style={{ gap: 18 }}>
        <Input label="Название" value={name} onChange={setName} placeholder="Отпуск, ноутбук…" />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Input label="Нужно" value={target} onChange={setTarget} numeric placeholder="150 000" style={{ flex: 1 }} />
          <Input label="Уже есть" value={saved} onChange={setSaved} numeric placeholder="0" style={{ flex: 1 }} />
        </View>
        <Toggle title="Срок" text="Посчитаем, сколько откладывать в месяц" value={hasDeadline} onChange={setHasDeadline} />
        {hasDeadline ? <DateField label="Накопить к" value={deadline} onChange={setDeadline} allowFuture /> : null}
        <IconGrid icons={goalIcons} value={icon} color={color} onChange={setIcon} />
        <Swatches colors={categoryColors} value={color} onChange={setColor} />
        <Button title="Сохранить" onPress={onSave} disabled={!valid} style={{ alignSelf: 'center', minWidth: 180, marginTop: 6 }} />
      </View>
    </SheetScreen>
  );
}
