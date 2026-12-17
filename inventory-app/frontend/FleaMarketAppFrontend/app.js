import React, {useEffect, useState} from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {ledger, money, report, readBackup, payments} from './src/ledger';

const store = ledger(AsyncStorage);
const blank = {name: '', sku: '', price: '', cost: ''};
const usd = n => '$' + (n / 100).toFixed(2);

function Action({label, onPress, selected = false, disabled = false}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled, selected}}
      disabled={disabled}
      onPress={onPress}
      style={[s.action, selected && s.dark, disabled && s.disabled]}>
      <Text style={[s.buttonText, selected && s.light]}>{label}</Text>
    </Pressable>
  );
}

function Field({label, value, onChangeText, amount}) {
  return (
    <View style={s.field}>
      <Text style={s.small}>{label}</Text>
      <TextInput
        style={s.input}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        maxLength={amount ? 10 : 80}
        autoCapitalize="none"
        keyboardType={amount ? 'decimal-pad' : 'default'}
      />
    </View>
  );
}

export default function App() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState('Stock');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState(blank);
  const [lines, setLines] = useState([]);
  const [backup, setBackup] = useState('');
  const [payment, setPayment] = useState('Cash');
  const [today, setToday] = useState(true);

  async function load() {
    setError('');
    try {
      setData(await store.load());
    } catch {
      setError('Could not read saved stock. Nothing was changed.');
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function save(action, after) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await store.commit(action);
      setData(updated);
      after(updated);
    } catch (e) {
      setError('Not saved. ' + e.message);
    } finally {
      setBusy(false);
    }
  }

  function restore() {
    try {
      const preview = readBackup(backup);
      Alert.alert(
        'Restore inventory?',
        preview.items.length +
          ' pieces and ' +
          preview.sales.length +
          ' receipts will be saved on this phone.',
        [
          {text: 'Cancel', style: 'cancel'},
          {
            text: 'Restore',
            onPress: () =>
              save({type: 'restore', text: backup}, () => {
                setBackup('');
                setDraft(blank);
                setQuery('');
                setPage('Stock');
                setNotice('Inventory and receipts restored.');
              }),
          },
        ],
      );
    } catch (e) {
      setError(e.message);
    }
  }

  function go(next) {
    setBackup('');
    setError('');
    setNotice('');
    setPage(next);
  }

  if (!data) {
    return (
      <SafeAreaView style={s.screen}>
        <Text style={s.title}>{error || 'Opening your booth…'}</Text>
        {!!error && <Action label="Retry" onPress={load} />}
      </SafeAreaView>
    );
  }

  const stock = data.items.filter(i => i.receipt === null);
  const matches = stock.filter(i =>
    (i.sku + ' ' + i.name).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const sales = data.sales.filter(
    sale =>
      !today ||
      new Date(sale.created).toDateString() === new Date().toDateString(),
  );
  const summary = report(sales);
  const toggle = item =>
    setLines(prev =>
      prev.some(l => l.sku === item.sku)
        ? prev.filter(l => l.sku !== item.sku)
        : [
            ...prev,
            {
              sku: item.sku,
              name: item.name,
              price: (item.price / 100).toFixed(2),
            },
          ],
    );
  let total = 0;
  try {
    for (const line of lines) {
      const price = money(line.price);
      if (price === 0) {
        throw new Error();
      }
      total += price;
    }
  } catch {
    total = null;
  }

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView
        style={s.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.header}>
          <Text style={s.small}>MORE THAN JORDANS / LOCAL BOOTH</Text>
          <Text style={s.title}>{stock.length} in stock</Text>
          <View style={s.row}>
            {['Stock', 'Add', 'Cart', 'Sales'].map(tab => (
              <Action
                key={tab}
                label={tab === 'Cart' ? 'Cart (' + lines.length + ')' : tab}
                selected={tab === page}
                disabled={busy}
                onPress={() => go(tab)}
              />
            ))}
          </View>
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
          )}
          {!!notice && (
            <Text accessibilityLiveRegion="polite" style={s.notice}>
              {notice}
            </Text>
          )}
        </View>
        {page === 'Stock' ? (
          <FlatList
            data={matches}
            keyExtractor={i => i.sku}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.body}
            ListHeaderComponent={
              <Field
                label="Search by tag or name"
                value={query}
                onChangeText={setQuery}
              />
            }
            ListEmptyComponent={
              <Text>
                {stock.length
                  ? 'No matching pieces.'
                  : 'Use Add to tag your first piece.'}
              </Text>
            }
            renderItem={({item}) => {
              const inCart = lines.some(l => l.sku === item.sku);
              return (
                <View style={s.item}>
                  <View style={s.grow}>
                    <Text style={s.name}>{item.name}</Text>
                    <Text style={s.small}>
                      {item.sku} · {usd(item.price)}
                    </Text>
                  </View>
                  <Action
                    label={inCart ? 'Remove' : 'Add to cart'}
                    selected={inCart}
                    onPress={() => toggle(item)}
                  />
                </View>
              );
            }}
          />
        ) : (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.body}>
            {page === 'Add' && (
              <>
                {Object.entries({
                  sku: 'Unique tag',
                  name: 'Piece name',
                  price: 'Asking price ($)',
                  cost: 'Cost ($, optional)',
                }).map(([key, label]) => (
                  <Field
                    key={key}
                    value={draft[key]}
                    label={label}
                    amount={['price', 'cost'].includes(key)}
                    onChangeText={value => setDraft({...draft, [key]: value})}
                  />
                ))}
                <Action
                  selected
                  label="Save piece"
                  disabled={busy}
                  onPress={() =>
                    save({type: 'add', ...draft}, () => {
                      setNotice(draft.name.trim() + ' added.');
                      setDraft(blank);
                      setQuery('');
                      setPage('Stock');
                    })
                  }
                />
              </>
            )}
            {page === 'Cart' &&
              (lines.length ? (
                <>
                  {lines.map(line => (
                    <View key={line.sku} style={s.item}>
                      <View style={s.grow}>
                        <Field
                          label={line.sku + ' · ' + line.name + ' ($)'}
                          amount
                          value={line.price}
                          onChangeText={price =>
                            setLines(
                              lines.map(l => (l === line ? {...l, price} : l)),
                            )
                          }
                        />
                      </View>
                      <Action
                        label="Remove"
                        disabled={busy}
                        onPress={() => toggle(line)}
                      />
                    </View>
                  ))}
                  <View style={s.row}>
                    {payments.map(method => (
                      <Action
                        key={method}
                        selected={payment === method}
                        label={method}
                        disabled={busy}
                        onPress={() => setPayment(method)}
                      />
                    ))}
                  </View>
                  <Text style={s.small}>
                    Collect payment separately. This records the sale on this
                    phone.
                  </Text>
                  <Action
                    selected
                    disabled={busy || total === null}
                    label={
                      total === null
                        ? 'Enter valid prices'
                        : 'Record sale · ' + usd(total)
                    }
                    onPress={() =>
                      save({type: 'sell', lines, payment}, saved => {
                        setLines([]);
                        setToday(true);
                        setPayment('Cash');
                        setPage('Sales');
                        setNotice('Receipt #' + saved.sales[0].id + ' saved.');
                      })
                    }
                  />
                </>
              ) : (
                <Text>Add pieces from Stock to begin a sale.</Text>
              ))}
            {page === 'Sales' && (
              <>
                <View style={s.row}>
                  <Action
                    label="Today"
                    selected={today}
                    onPress={() => setToday(true)}
                  />
                  <Action
                    label="All time"
                    selected={!today}
                    onPress={() => setToday(false)}
                  />
                </View>
                <Text style={s.title}>{usd(summary.revenue)}</Text>
                <Text>
                  {summary.sold} sold · {usd(summary.profit)} gross profit
                </Text>
                <Text style={s.small}>Items without a cost use $0.</Text>
                {sales.map(sale => (
                  <View key={sale.id} style={s.receipt}>
                    <Text style={s.name}>
                      #{sale.id} · {sale.payment} ·{' '}
                      {sale.voided ? 'Voided' : usd(report([sale]).revenue)}
                    </Text>
                    <Text style={s.small}>
                      {new Date(sale.created).toLocaleString()}
                    </Text>
                    {sale.lines.map(l => (
                      <Text key={l.sku}>
                        {l.sku} · {l.name} · {usd(l.price)}
                      </Text>
                    ))}
                    {!sale.voided && (
                      <Action
                        label={'Void #' + sale.id}
                        disabled={busy}
                        onPress={() =>
                          Alert.alert(
                            'Void this receipt?',
                            'Return every piece to stock. Handle the refund separately.',
                            [
                              {text: 'Cancel', style: 'cancel'},
                              {
                                text: 'Void',
                                style: 'destructive',
                                onPress: () =>
                                  save({type: 'void', id: sale.id}, () =>
                                    setNotice('Stock restored.'),
                                  ),
                              },
                            ],
                          )
                        }
                      />
                    )}
                  </View>
                ))}
                {!data.items.length ? (
                  <>
                    <Text style={s.name}>Restore from another phone</Text>
                    <Text style={s.small}>
                      Paste your JSON export here. Restore is available only
                      before adding stock.
                    </Text>
                    <TextInput
                      multiline
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={s.input}
                      accessibilityLabel="Inventory export"
                      value={backup}
                      onChangeText={setBackup}
                      editable={!busy}
                    />
                    <Action
                      label="Review backup"
                      disabled={busy || !backup.trim()}
                      onPress={restore}
                    />
                  </>
                ) : (
                  <Action
                    label="Share inventory and receipts (JSON)"
                    onPress={() =>
                      Share.share({message: JSON.stringify(data)}).catch(() =>
                        setError(
                          'Could not export. Your records are unchanged.',
                        ),
                      )
                    }
                  />
                )}
              </>
            )}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#faf8f2'},
  header: {padding: 16, gap: 8},
  title: {fontSize: 29, fontWeight: '700', color: '#192f46', letterSpacing: -1},
  small: {fontSize: 13, color: '#4a5c67'},
  name: {fontWeight: '600', fontSize: 17, color: '#142c43'},
  row: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
  action: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#e6e8e5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {color: '#192f46', fontWeight: '600'},
  light: {color: 'white'},
  disabled: {opacity: 0.55},
  dark: {backgroundColor: '#192f46'},
  body: {paddingHorizontal: 16, paddingBottom: 40, gap: 12},
  field: {gap: 5},
  input: {
    minHeight: 46,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#c2c9cf',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 16,
    color: '#192f46',
  },
  item: {
    borderTopWidth: 1,
    borderColor: '#d7dbd9',
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  grow: {flex: 1},
  error: {color: '#ac2c0c'},
  notice: {color: '#13634d'},
  receipt: {padding: 14, gap: 8, borderRadius: 12, backgroundColor: 'white'},
});
