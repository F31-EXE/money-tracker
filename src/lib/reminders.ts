import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Recurring } from '@/store/types';
import { formatMoney } from './format';
import { nextOccurrence } from './recurring';

/**
 * Local reminders before recurring charges. Native only: the web has no
 * reliable scheduled notifications, so there reminders are simply skipped.
 */
const supported = Platform.OS !== 'web';
const KIND = 'moneta-reminder';
const CHANNEL = 'reminders';

if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export const remindersSupported = supported;

/** Asks for permission (once); returns whether reminders can be shown. */
export async function ensureReminderPermission() {
  if (!supported) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Напоминания о платежах',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const next = await Notifications.requestPermissionsAsync();
  return next.granted;
}

const reminderWhen = (r: Recurring, charge: Date) => {
  const at = new Date(charge);
  at.setDate(at.getDate() - r.remindDays);
  at.setHours(10, 0, 0, 0);
  return at;
};

const dayWord = (n: number) => (n === 0 ? 'сегодня' : n === 1 ? 'завтра' : `через ${n} дн.`);

/** Replaces all scheduled reminders with fresh ones for the next charges. */
export async function rescheduleReminders(list: Recurring[], names: Record<string, string>, currency: string) {
  if (!supported) return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((n) => n.content.data?.kind === KIND)
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );
    const wanted = list.filter((r) => r.active && r.remindDays >= 0);
    if (!wanted.length) return;
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;

    const now = new Date();
    const horizon = new Date(now.getTime() + 62 * 86400000);
    for (const r of wanted) {
      // The next two charges, so a reminder exists even if the app isn't opened for a while.
      const first = nextOccurrence(r, now);
      const dayAfter = new Date(first);
      dayAfter.setDate(dayAfter.getDate() + 1);
      const candidates = [first, nextOccurrence(r, dayAfter)];
      for (const charge of candidates) {
        const at = reminderWhen(r, charge);
        if (at <= now || at > horizon) continue;
        const title = r.note || names[r.categoryId] || 'Платёж';
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `${title}: списание ${dayWord(r.remindDays)}`,
            body: `${r.type === 'income' ? 'Поступление' : 'Спишется'} ${formatMoney(r.amount, currency)}`,
            data: { kind: KIND, recurringId: r.id },
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
        });
      }
    }
  } catch {
    // Reminders are a convenience; never let them break the app.
  }
}
