import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { AccountChips, Chips, Toggle } from '@/components/forms';
import { Button, Card, IconBubble, SectionHeader, SheetScreen, T, Tap, goBack, haptic } from '@/components/ui';
import { decodeText, guessCategory, importId, looksLikeTransfer, parseStatement, type ParsedRow } from '@/lib/csv';
import { dayTitle } from '@/lib/dates';
import { formatMoney, plural } from '@/lib/format';
import { useStore } from '@/store';
import { useTheme } from '@/theme';

type Row = ParsedRow & { id: string; categoryId: string; transfer: boolean; exists: boolean };

async function readBytes(asset: DocumentPicker.DocumentPickerAsset) {
  if (Platform.OS === 'web' && asset.file) return new Uint8Array(await asset.file.arrayBuffer());
  return new File(asset.uri).bytes();
}

export default function Import() {
  const { c } = useTheme();
  const categories = useStore((s) => s.categories);
  const rules = useStore((s) => s.rules);
  const accounts = useStore((s) => s.accounts);
  const currency = useStore((s) => s.settings.currency);
  const importTransactions = useStore((s) => s.importTransactions);

  const [fileName, setFileName] = useState('');
  const [bank, setBank] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.id);
  const [skipTransfers, setSkipTransfers] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);

  const pick = async () => {
    setError('');
    setDone(null);
    const res = await DocumentPicker.getDocumentAsync({
      type: ['text/csv', 'text/comma-separated-values', 'text/plain', 'application/vnd.ms-excel', 'application/csv', '*/*'],
      copyToCacheDirectory: true,
      base64: false,
    });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    try {
      const parsed = parseStatement(decodeText(await readBytes(asset)));
      if (!parsed.rows.length) throw new Error('В файле не нашлось операций.');
      const have = new Set(useStore.getState().transactions.map((t) => t.id));
      setRows(
        parsed.rows.map((r) => {
          const id = importId(r.key);
          return { ...r, id, categoryId: guessCategory(r, categories, rules), transfer: looksLikeTransfer(r), exists: have.has(id) };
        }),
      );
      setBank(parsed.bank);
      setFileName(asset.name);
      haptic('medium');
    } catch (e) {
      setRows([]);
      setError(e instanceof Error ? e.message : 'Не удалось прочитать файл.');
    }
  };

  const selected = useMemo(() => rows.filter((r) => !r.exists && !(skipTransfers && r.transfer)), [rows, skipTransfers]);
  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const r of selected) {
      if (r.type === 'income') income += r.amount;
      else expense += r.amount;
    }
    return { income, expense };
  }, [selected]);
  const range = rows.length ? [rows[rows.length - 1].date, rows[0].date].sort((a, b) => a.getTime() - b.getTime()) : [];
  const dupes = rows.filter((r) => r.exists).length;
  const transfers = rows.filter((r) => r.transfer && !r.exists).length;

  const run = () => {
    if (!accountId) return;
    const n = importTransactions(
      selected.map((r) => ({
        id: r.id,
        type: r.type,
        amount: r.amount,
        categoryId: r.categoryId,
        accountId,
        note: r.description,
        date: r.date.toISOString(),
        importId: r.key,
      })),
    );
    haptic('medium');
    setDone(n);
    setRows([]);
  };

  const setCategory = (id: string, categoryId: string) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, categoryId } : r)));

  return (
    <SheetScreen
      back
      title="Импорт выписки"
      bottomSpace={40}
      header={
        <View style={{ alignItems: 'center', gap: 6, marginTop: 18 }}>
          <T v="sub" color={c.headerText} style={{ textAlign: 'center' }}>
            Т-Банк, Сбербанк и другие банки — CSV-файл из приложения или интернет-банка
          </T>
        </View>
      }
    >
      {done !== null ? (
        <Card style={{ alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <IconBubble icon="checkmark" color={c.accent} size={56} />
          <T v="h3">
            Добавлено {done} {plural(done, ['операция', 'операции', 'операций'])}
          </T>
          <Button title="Готово" onPress={goBack} style={{ minWidth: 160 }} />
        </Card>
      ) : null}

      {!rows.length ? (
        <View style={{ gap: 14 }}>
          <Tap onPress={pick} style={[styles.drop, { borderColor: c.accent, backgroundColor: c.surface }]}>
            <Ionicons name="cloud-upload-outline" size={40} color={c.income} />
            <T v="h3">Выбрать CSV-файл</T>
            <T v="caption" muted style={{ textAlign: 'center' }}>
              Повторный импорт той же выписки не создаст дублей
            </T>
          </Tap>
          {error ? (
            <T v="label" color="#FF6B6B" style={{ textAlign: 'center' }}>
              {error}
            </T>
          ) : null}
          <Card style={{ gap: 10 }}>
            <T v="h3">Где взять выписку</T>
            <T v="caption" muted>
              Т-Банк: в веб-версии откройте «Операции» → выберите период → «Выгрузить» → CSV.
            </T>
            <T v="caption" muted>
              Сбербанк: СберБанк Онлайн в браузере → карта → «Выписки и справки» → выписка по счёту в формате CSV / Excel (сохраните как CSV).
            </T>
            <T v="caption" muted>
              Другие банки: подойдёт любой CSV с колонками даты и суммы.
            </T>
          </Card>
        </View>
      ) : (
        <View style={{ gap: 16 }}>
          <Card style={{ gap: 6 }}>
            <View style={styles.between}>
              <T v="h3">{bank}</T>
              <Tap onPress={pick}>
                <T v="label" color={c.income}>
                  Другой файл
                </T>
              </Tap>
            </View>
            <T v="caption" muted numberOfLines={1}>
              {fileName} · {range.length ? `${dayTitle(range[0])} — ${dayTitle(range[1])}` : ''}
            </T>
            <View style={[styles.between, { marginTop: 8 }]}>
              <T v="label" color={c.income}>
                +{formatMoney(totals.income, currency)}
              </T>
              <T v="label" color={c.expense}>
                −{formatMoney(totals.expense, currency)}
              </T>
            </View>
            {dupes ? (
              <T v="caption" muted>
                Уже импортировано ранее: {dupes} — будут пропущены
              </T>
            ) : null}
          </Card>

          <View style={{ gap: 8 }}>
            <T v="h3" style={{ marginLeft: 6 }}>
              На какой счёт
            </T>
            <AccountChips value={accountId} onChange={setAccountId} />
          </View>
          {transfers ? (
            <Toggle
              title="Пропустить переводы между своими счетами"
              text={`Найдено: ${transfers}. Их лучше записать как перевод, а не расход`}
              value={skipTransfers}
              onChange={setSkipTransfers}
            />
          ) : null}

          <Button
            title={`Импортировать ${selected.length}`}
            icon="download-outline"
            disabled={!selected.length || !accountId}
            onPress={run}
          />

          <SectionHeader title="Операции" />
          <T v="caption" muted style={{ marginTop: -8 }}>
            Категории подобраны автоматически — нажмите на операцию, чтобы поменять.
          </T>
          <View style={{ gap: 4 }}>
            {rows.slice(0, 300).map((r) => {
              const cat = categories.find((x) => x.id === r.categoryId);
              const off = r.exists || (skipTransfers && r.transfer);
              return (
                <View key={r.id}>
                  <Tap
                    scale={0.98}
                    disabled={off}
                    onPress={() => setEditing((e) => (e === r.id ? null : r.id))}
                    style={[styles.row, { opacity: off ? 0.4 : 1 }]}
                  >
                    <IconBubble icon={cat?.icon ?? 'help'} color={cat?.color ?? c.textFaint} size={40} />
                    <View style={{ flex: 1, gap: 1 }}>
                      <T v="label" numberOfLines={1}>
                        {r.description || cat?.name}
                      </T>
                      <T v="caption" muted numberOfLines={1}>
                        {dayTitle(r.date)} · {r.exists ? 'уже есть' : r.transfer ? 'перевод' : cat?.name}
                      </T>
                    </View>
                    <T v="label" color={r.type === 'income' ? c.income : c.expense}>
                      {r.type === 'income' ? '+' : '−'}
                      {formatMoney(r.amount, currency)}
                    </T>
                  </Tap>
                  {editing === r.id ? (
                    <View style={{ paddingVertical: 8 }}>
                      <Chips
                        value={r.categoryId}
                        onChange={(id) => {
                          setCategory(r.id, id);
                          setEditing(null);
                        }}
                        options={categories.filter((x) => x.type === r.type).map((x) => ({ key: x.id, label: x.name, icon: x.icon, color: x.color }))}
                      />
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
          {rows.length > 300 ? (
            <T v="caption" muted style={{ textAlign: 'center' }}>
              Показаны первые 300 из {rows.length}; импортируются все.
            </T>
          ) : null}
        </View>
      )}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  drop: { borderWidth: 2, borderStyle: 'dashed', borderRadius: 28, paddingVertical: 34, paddingHorizontal: 20, alignItems: 'center', gap: 8 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
});
