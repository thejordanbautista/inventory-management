import React, {useEffect, useMemo, useState} from 'react';
import {
  Alert,
  AppState,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {cartStore} from './src/cart';
import {ledger, quote, readBackup, onReceipt, usd} from './src/ledger';
import {
  Button,
  Heading,
  Options,
  Link,
  Tabs,
  s,
  green,
  paper,
  scrollProps,
} from './src/booth/ui';
import {Stock, Editor} from './src/booth/Stock';
import ImportStock from './src/booth/ImportStock';
import Checkout from './src/booth/Checkout';
import Sales from './src/booth/Sales';

const store = ledger(AsyncStorage);
const cart = cartStore(AsyncStorage);
const blank = {
  name: '',
  sku: '',
  price: '',
  cost: '',
  brand: '',
  size: '',
  itemType: '',
  color: '',
  condition: '',
  notes: '',
};
const dollars = cents => (cents / 100).toFixed(2);

export default function App() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState('Stock');
  const [query, setQuery] = useState('');
  const [entry, setEntry] = useState('One piece');
  const [sheet, setSheet] = useState('');
  const [draft, setDraft] = useState(blank);
  const [details, setDetails] = useState(false);
  const [editing, setEditing] = useState(null);
  const [bundle, setBundle] = useState('');
  const [cash, setCash] = useState('');
  const [date, setDate] = useState(() => new Date().toDateString());
  const [cartWarning, setCartWarning] = useState('');
  const [lines, setLines] = useState([]);
  const [backup, setBackup] = useState('');
  const [payment, setPayment] = useState('Cash');
  const [today, setToday] = useState(true);

  const [typing, setTyping] = useState(false);
  const stock = useMemo(
    () => data?.items.filter(i => i.receipt === null) ?? [],
    [data],
  );
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setTyping(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setTyping(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  useEffect(() => {
    if (!notice) {
      return;
    }
    const timer = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  const nextReceipt = data?.next;
  useEffect(() => {
    if (!nextReceipt) {
      return;
    }
    let latest = true;
    cart
      .save(nextReceipt, lines, bundle)
      .then(() => {
        if (latest) {
          setCartWarning('');
        }
      })
      .catch(() => {
        if (latest) {
          setCartWarning(
            'Could not save the cart. Keep this app open until checkout.',
          );
        }
      });
    return () => {
      latest = false;
    };
  }, [nextReceipt, lines, bundle]);

  async function load() {
    setError('');
    try {
      const inventory = await store.load();
      try {
        const saved = await cart.resume(inventory);
        if (saved) {
          setLines(saved.lines);
          setBundle(saved.bundle);
          setNotice('Cart restored. Check prices and payment.');
        }
      } catch {
        setNotice('Could not restore the cart. Stock and receipts are safe.');
      }
      setData(inventory);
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
    Keyboard.dismiss();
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
    Keyboard.dismiss();
    setSheet('');
    if (next === 'Add') {
      setEntry('One piece');
      setDetails(false);
    }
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
        {!!error && <Button label="Retry" onPress={load} />}
      </SafeAreaView>
    );
  }

  const form = editing || draft;
  const historical = editing && onReceipt(data, editing.original);
  function edit(item) {
    go('Edit');
    setDetails(true);
    setEditing({
      original: item.sku,
      color: item.color || '',
      condition: item.condition || '',
      notes: item.notes || '',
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
    Keyboard.dismiss();
    resetDeal();
    if (lines.length === 1 && lines[0].sku === item.sku) {
      setPayment('Cash');
    }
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
  function importPieces(count) {
    save({type: 'import', text: sheet}, () => {
      setDraft(blank);
      setQuery('');
      go('Stock');
      setNotice(count + ' added.');
    });
  }

  function savePiece() {
    save({type: editing ? 'edit' : 'add', ...form}, () => {
      go('Stock');
      setNotice(form.name.trim() + (editing ? ' updated.' : ' added.'));
      setDetails(false);
      if (!editing) {
        setDraft(blank);
      }
      setQuery('');
    });
  }

  function confirmRemoval() {
    Alert.alert(
      'Remove ' + form.name + '?',
      'This deletes the piece from stock.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () =>
            save({type: 'remove', original: form.original}, () => go('Stock')),
        },
      ],
    );
  }

  function clearCart() {
    Alert.alert(
      'Clear the cart?',
      'Discard negotiated prices and keep all pieces in stock.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            setLines([]);
            resetDeal();
            setPayment('Cash');
            setQuery('');
            go('Stock');
          },
        },
      ],
    );
  }

  function record() {
    const {change} = quote(lines, bundle, payment === 'Cash' ? cash : '');
    save({type: 'sell', lines, payment, bundle, cash}, saved => {
      resetDeal();
      setDate(new Date().toDateString());
      setLines([]);
      setToday(true);
      setPayment('Cash');
      go('Sales');
      setNotice(
        'Receipt #' +
          saved.sales[0].id +
          ' saved.' +
          (change ? ' Change · ' + usd(change) : ''),
      );
    });
  }

  function voidSale(id) {
    Alert.alert(
      'Void receipt #' + id + '?',
      'Return all pieces to stock. Refund payment separately.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Void',
          style: 'destructive',
          onPress: () =>
            save({type: 'void', id}, () => setNotice('Stock restored.')),
        },
      ],
    );
  }

  const editor = page === 'Add' || page === 'Edit';
  const canRestore = !data.items.length;
  const importing = page === 'Add' && entry === 'Spreadsheet';
  const title = editor ? (editing ? 'Edit piece' : 'Add stock') : page;
  const count =
    page === 'Stock' ? stock.length : page === 'Cart' ? lines.length : 0;

  return (
    <KeyboardAvoidingView
      style={s.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle="dark-content" backgroundColor={paper} />
      <SafeAreaView style={s.flex} pointerEvents={busy ? 'none' : 'auto'}>
        <Heading typing={typing} title={title} count={count}>
          {page === 'Stock' && stock.length > 0 && (
            <Button small plus label="Add" onPress={() => go('Add')} />
          )}
          {page === 'Cart' && lines.length > 0 && (
            <Link label="Clear cart" onPress={clearCart} />
          )}
          {page === 'Sales' &&
            (canRestore ? (
              <Link label="Restore" onPress={() => go('Restore')} />
            ) : (
              <Link
                label="Back up"
                onPress={() =>
                  Alert.alert(
                    'Private backup',
                    'Includes stock, costs and all receipts. Save it somewhere private.',
                    [
                      {text: 'Cancel', style: 'cancel'},
                      {
                        text: 'Export',
                        onPress: () => share(JSON.stringify(data)),
                      },
                    ],
                  )
                }
              />
            ))}
          {(editor || page === 'Restore') && (
            <Link
              label="Cancel"
              onPress={() => {
                if (editor) {
                  setDraft(blank);
                }
                go('Stock');
              }}
            />
          )}
        </Heading>
        {!!error && (
          <Text accessibilityRole="alert" style={[styles.message, s.error]}>
            {error}
          </Text>
        )}
        {!!cartWarning && (
          <Text accessibilityRole="alert" style={[styles.message, s.error]}>
            {cartWarning}
          </Text>
        )}
        {!!notice && (
          <Text accessibilityLiveRegion="polite" style={styles.message}>
            {notice}
          </Text>
        )}
        {page === 'Stock' && (
          <Stock
            {...{stock, query, setQuery, lines, toggle, edit, go, canRestore}}
          />
        )}
        {page === 'Add' && !typing && (
          <View style={styles.entry}>
            <Options
              choices={['One piece', 'Spreadsheet']}
              value={entry}
              onSelect={value => {
                setEntry(value);
                setError('');
              }}
            />
          </View>
        )}
        {importing && (
          <ImportStock
            items={data.items}
            text={sheet}
            onChange={setSheet}
            busy={busy}
            onConfirm={importPieces}
          />
        )}
        {editor && !importing && (
          <>
            <Editor
              {...{form, historical, details, setDetails}}
              change={editing ? setEditing : setDraft}
              remove={confirmRemoval}
            />
            <View style={s.footer}>
              <Button
                label={editing ? 'Save changes' : 'Save piece'}
                disabled={busy}
                onPress={savePiece}
              />
            </View>
          </>
        )}
        {page === 'Cart' && (
          <Checkout
            {...{
              lines,
              toggle,
              bundle,
              setBundle,
              payment,
              setPayment,
              cash,
              setCash,
              go,
              record,
              busy,
            }}
            changePrice={(item, price) => {
              resetDeal();
              setLines(lines.map(l => (l === item ? {...l, price} : l)));
            }}
          />
        )}
        {page === 'Sales' && (
          <Sales
            history={data.sales}
            {...{today, setToday, date, share, voidSale}}
          />
        )}
        {page === 'Restore' && (
          <ScrollView {...scrollProps} contentContainerStyle={s.fill}>
            <Text style={s.body}>
              Paste the complete JSON backup from your other device.
            </Text>
            <TextInput
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={[s.box, styles.backup]}
              accessibilityLabel="Inventory export"
              value={backup}
              onChangeText={setBackup}
            />
            <Button
              label="Review backup"
              disabled={busy || !backup.trim()}
              onPress={restore}
            />
          </ScrollView>
        )}
        {!editor && page !== 'Restore' && !typing && (
          <Tabs page={page} quantity={lines.length} go={go} />
        )}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  entry: {marginHorizontal: 22, marginBottom: 16},
  message: {
    marginHorizontal: 22,
    marginBottom: 12,
    color: green,
    fontSize: 15,
    fontWeight: '500',
  },
  backup: {
    minHeight: 150,
    marginVertical: 18,
    textAlignVertical: 'top',
    color: '#191C19',
  },
});
