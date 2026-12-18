import React, {useEffect, useState} from 'react';
import {
  Alert,
  AppState,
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
import {
  ledger,
  quote,
  report,
  readBackup,
  payments,
  usd,
  byPayment,
  customerReceipt,
  findStock,
  onReceipt,
} from './src/ledger';

const store = ledger(AsyncStorage);
const blank = {
  name: '',
  sku: '',
  price: '',
  cost: '',
  brand: '',
  size: '',
  itemType: '',
};
const dollars = cents => (cents / 100).toFixed(2);

function Action({
  label,
  onPress,
  selected = false,
  disabled = false,
  hint,
  primary = false,
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{disabled, selected}}
      disabled={disabled}
      onPress={onPress}
      style={({pressed}) => [
        s.action,
        selected && s.dark,
        primary && s.primary,
        disabled && s.disabled,
        pressed && s.pressed,
      ]}>
      <Text style={[s.buttonText, (selected || primary) && s.light]}>
        {label}
      </Text>
    </Pressable>
  );
}

function Field({label, value, onChangeText, amount, locked = false}) {
  return (
    <View style={s.field}>
      <Text style={s.small}>{label}</Text>
      <TextInput
        style={[s.input, locked && s.locked]}
        editable={!locked}
        autoCorrect={false}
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
  const [details, setDetails] = useState(false);
  const [editing, setEditing] = useState(null);
  const [bundle, setBundle] = useState('');
  const [cash, setCash] = useState('');
  const [date, setDate] = useState(() => new Date().toDateString());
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
    const updateDate = () => setDate(new Date().toDateString());
    const timer = setInterval(updateDate, 60000);
    const subscription = AppState.addEventListener('change', updateDate);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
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

  function share(message) {
    Share.share({message}).catch(() =>
      setError('Could not share. Your records are unchanged.'),
    );
  }

  function go(next) {
    if (next !== 'Edit') {
      setEditing(null);
    }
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
  const matches = findStock(stock, query);
  const sales = data.sales.filter(
    sale => !today || new Date(sale.created).toDateString() === date,
  );
  const summary = report(sales);
  const totals = byPayment(sales);
  const form = editing || draft;
  const historical = editing && onReceipt(data, editing.original);
  function edit(item) {
    go('Edit');
    setDetails(!!(item.brand || item.size || item.itemType));
    setEditing({
      original: item.sku,
      brand: item.brand || '',
      size: item.size || '',
      itemType: item.itemType || '',
      sku: item.sku,
      name: item.name,
      price: dollars(item.price),
      cost: dollars(item.cost),
    });
  }
  function resetDeal() {
    setBundle('');
    setCash('');
  }
  const toggle = item => {
    resetDeal();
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
  };
  let deal,
    priceError = '';
  if (lines.length) {
    try {
      deal = quote(lines, bundle, payment === 'Cash' ? cash : '');
      if (deal.change < 0) {
        priceError = 'Still due · ' + usd(-deal.change);
      }
    } catch (e) {
      priceError = e.message;
    }
  }

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView
        style={s.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.header}>
          <Text style={s.wordmark}>MORE THAN JORDANS</Text>
          <Text style={s.title}>
            {page === 'Stock'
              ? stock.length + ' in stock'
              : page === 'Cart'
              ? 'Checkout'
              : page === 'Sales'
              ? 'Sales'
              : editing
              ? 'Edit piece'
              : 'Add a piece'}
          </Text>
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
              <View style={s.field}>
                <Field
                  label="Search by tag or name"
                  value={query}
                  onChangeText={setQuery}
                />
                {stock.length > 0 && (
                  <Text style={s.small}>
                    Also search by brand, type or exact size (size:M).
                  </Text>
                )}
                {stock.length > 0 && (
                  <Text style={s.small}>
                    {matches.length} {matches.length === 1 ? 'piece' : 'pieces'}{' '}
                    · {usd(matches.reduce((sum, item) => sum + item.price, 0))}{' '}
                    asking value
                  </Text>
                )}
              </View>
            }
            ListEmptyComponent={
              stock.length ? (
                <View style={s.receipt}>
                  <Text style={s.name}>No matching pieces</Text>
                  <Action label="Clear search" onPress={() => setQuery('')} />
                </View>
              ) : (
                <View style={s.welcome}>
                  <Text style={s.name}>
                    {data.items.length ? 'All pieces sold' : 'Set up your rack'}
                  </Text>
                  <Text style={s.small}>
                    Give each piece a tag, name and asking price. Inventory and
                    receipts stay on this phone.
                  </Text>
                  <Action
                    label="Add a piece"
                    primary
                    onPress={() => go('Add')}
                  />
                  {!data.items.length && (
                    <Action
                      label="Restore a backup"
                      onPress={() => go('Sales')}
                    />
                  )}
                </View>
              )
            }
            renderItem={({item}) => {
              const inCart = lines.some(l => l.sku === item.sku);
              return (
                <View style={s.item}>
                  <View style={s.grow}>
                    <Text style={s.name}>{item.name}</Text>
                    {!!(item.brand || item.size || item.itemType) && (
                      <Text style={s.small}>
                        {[item.brand, item.itemType, item.size]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    )}
                    <Text style={s.small}>
                      {item.sku} · {usd(item.price)}
                    </Text>
                  </View>
                  {!inCart && (
                    <Action
                      label="Edit"
                      hint={'Edit ' + item.sku + ' ' + item.name}
                      onPress={() => edit(item)}
                    />
                  )}
                  <Action
                    hint={item.sku + ' ' + item.name}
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
            key={page}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.body}>
            {(page === 'Add' || page === 'Edit') && (
              <>
                {historical && (
                  <Text style={s.small}>
                    This tag is on a past receipt. You can change its asking
                    price.
                  </Text>
                )}
                {Object.entries({
                  sku: 'Unique tag',
                  name: 'Piece name',
                  price: 'Asking price ($)',
                  cost: 'Cost ($, optional)',
                }).map(([key, label]) => (
                  <Field
                    key={key}
                    value={form[key]}
                    locked={busy || (historical && key !== 'price')}
                    label={label}
                    amount={['price', 'cost'].includes(key)}
                    onChangeText={value =>
                      (editing ? setEditing : setDraft)({...form, [key]: value})
                    }
                  />
                ))}
                <Action
                  label={
                    details ? 'Hide details' : 'Brand, size and type (optional)'
                  }
                  disabled={busy}
                  onPress={() => setDetails(!details)}
                />
                {details &&
                  Object.entries({
                    brand: 'Brand',
                    size: 'Size',
                    itemType: 'Item type',
                  }).map(([key, label]) => (
                    <Field
                      key={key}
                      label={label}
                      locked={busy}
                      value={form[key]}
                      onChangeText={value =>
                        (editing ? setEditing : setDraft)({
                          ...form,
                          [key]: value,
                        })
                      }
                    />
                  ))}
                <Action
                  primary
                  label={editing ? 'Save changes' : 'Save piece'}
                  disabled={busy}
                  onPress={() =>
                    save({type: editing ? 'edit' : 'add', ...form}, () => {
                      go('Stock');
                      setNotice(
                        form.name.trim() + (editing ? ' updated.' : ' added.'),
                      );
                      setDetails(false);
                      if (!editing) {
                        setDraft(blank);
                      }
                      setQuery('');
                    })
                  }
                />
                {editing && (
                  <Action
                    label="Cancel"
                    disabled={busy}
                    onPress={() => go('Stock')}
                  />
                )}
                {editing && !historical && (
                  <Action
                    label="Remove from stock"
                    disabled={busy}
                    onPress={() =>
                      Alert.alert(
                        'Remove ' + form.original + '?',
                        'This will delete the unsold piece from this phone.',
                        [
                          {text: 'Cancel', style: 'cancel'},
                          {
                            text: 'Remove',
                            style: 'destructive',
                            onPress: () =>
                              save(
                                {type: 'remove', original: form.original},
                                () => {
                                  go('Stock');
                                  setNotice('Piece removed.');
                                },
                              ),
                          },
                        ],
                      )
                    }
                  />
                )}
              </>
            )}
            {page === 'Cart' &&
              (lines.length ? (
                <>
                  {lines.map((line, index) => (
                    <View key={line.sku} style={s.item}>
                      <View style={s.grow}>
                        <Field
                          label={line.sku + ' · ' + line.name + ' ($)'}
                          amount
                          value={line.price}
                          locked={busy}
                          onChangeText={price => {
                            resetDeal();
                            setLines(
                              lines.map(l => (l === line ? {...l, price} : l)),
                            );
                          }}
                        />
                        {!!deal?.discount && (
                          <Text style={s.notice}>
                            Bundle price · {usd(deal.prices[index])}
                          </Text>
                        )}
                      </View>
                      <Action
                        label="Remove"
                        hint={line.sku + ' ' + line.name}
                        disabled={busy}
                        onPress={() => toggle(line)}
                      />
                    </View>
                  ))}
                  {lines.length > 1 && (
                    <Field
                      label="Bundle total ($, optional)"
                      amount
                      value={bundle}
                      locked={busy}
                      onChangeText={value => {
                        setBundle(value);
                        setCash('');
                      }}
                    />
                  )}
                  {deal && (
                    <View style={s.total}>
                      {!!deal.discount && (
                        <Text style={s.onDark}>
                          {usd(deal.subtotal)} subtotal · {usd(deal.discount)}{' '}
                          off
                        </Text>
                      )}
                      <Text style={s.onDark}>To collect</Text>
                      <Text style={[s.title, s.light]}>{usd(deal.total)}</Text>
                    </View>
                  )}
                  <View style={s.row}>
                    {payments.map(method => (
                      <Action
                        key={method}
                        selected={payment === method}
                        label={method}
                        disabled={busy}
                        onPress={() => {
                          setPayment(method);
                          setCash('');
                        }}
                      />
                    ))}
                  </View>
                  {payment === 'Cash' && (
                    <Field
                      label="Cash received ($, optional)"
                      amount
                      value={cash}
                      locked={busy}
                      onChangeText={setCash}
                    />
                  )}
                  {deal?.change != null && deal.change >= 0 && (
                    <Text accessibilityLiveRegion="polite" style={s.name}>
                      Change · {usd(deal.change)}
                    </Text>
                  )}
                  {!!priceError && (
                    <Text accessibilityRole="alert" style={s.error}>
                      {priceError}
                    </Text>
                  )}
                  <Text style={s.small}>
                    Collect payment separately. This records the sale on this
                    phone.
                  </Text>
                  <Action
                    primary
                    disabled={busy || !!priceError}
                    label={
                      priceError
                        ? 'Check amounts'
                        : 'Record sale · ' + usd(deal.total)
                    }
                    onPress={() =>
                      save(
                        {type: 'sell', lines, payment, bundle, cash},
                        saved => {
                          resetDeal();
                          setDate(new Date().toDateString());
                          setLines([]);
                          setToday(true);
                          setPayment('Cash');
                          setPage('Sales');
                          setNotice(
                            'Receipt #' +
                              saved.sales[0].id +
                              ' saved.' +
                              (deal.change
                                ? ' Change · ' + usd(deal.change)
                                : ''),
                          );
                        },
                      )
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
                <View style={s.total}>
                  <Text style={s.onDark}>
                    {today ? 'Today' : 'All time'} · Revenue
                  </Text>
                  <Text style={[s.title, s.light]}>{usd(summary.revenue)}</Text>
                  {totals.map(group => (
                    <View style={s.spread} key={group.payment}>
                      <Text style={s.onDark}>
                        {group.payment} · {group.receipts}{' '}
                        {group.receipts === 1 ? 'sale' : 'sales'}
                      </Text>
                      <Text style={s.light}>{usd(group.revenue)}</Text>
                    </View>
                  ))}
                </View>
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
                        label={'Share receipt #' + sale.id}
                        disabled={busy}
                        onPress={() => share(customerReceipt(sale))}
                      />
                    )}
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
                  <View style={s.field}>
                    <Text style={s.small}>
                      Private backup · includes costs, stock and all receipts.
                    </Text>
                    <Action
                      label="Share inventory and receipts (JSON)"
                      onPress={() => share(JSON.stringify(data))}
                      disabled={busy}
                    />
                  </View>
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
  wordmark: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
    color: '#11624b',
  },
  welcome: {
    padding: 20,
    marginTop: 12,
    borderRadius: 16,
    backgroundColor: '#e7eee5',
    gap: 13,
  },
  total: {backgroundColor: '#192f46', borderRadius: 16, padding: 16, gap: 5},
  spread: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  onDark: {color: '#d4e4e8', fontSize: 15},
  primary: {backgroundColor: '#11624b'},
  pressed: {opacity: 0.75},
  locked: {backgroundColor: '#eeeeea'},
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
