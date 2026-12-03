import { useLocalSearchParams } from 'expo-router';
import { TransferEditor } from '@/components/TransferEditor';
import { useStore } from '@/store';

export default function EditTransfer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tr = useStore((s) => s.transfers.find((t) => t.id === id));
  if (!tr) return null;
  return <TransferEditor existing={tr} />;
}
