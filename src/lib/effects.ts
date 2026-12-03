import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useStore } from '@/store';
import { rescheduleReminders } from './reminders';

/** App-wide side effects: due recurring charges and reminder scheduling. */
export function useAppEffects() {
  const recurring = useStore((s) => s.recurring);
  const categories = useStore((s) => s.categories);
  const currency = useStore((s) => s.settings.currency);

  // Create due charges on launch and whenever the app comes back to the foreground.
  useEffect(() => {
    useStore.getState().runRecurring();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') useStore.getState().runRecurring();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const names = Object.fromEntries(categories.map((c) => [c.id, c.name]));
    const t = setTimeout(() => rescheduleReminders(recurring, names, currency), 800);
    return () => clearTimeout(t);
  }, [recurring, categories, currency]);
}
