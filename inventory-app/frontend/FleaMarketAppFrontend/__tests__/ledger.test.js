const {ledger, money, report} = require('../src/ledger');
function device() {
  const disk = {
    getItem: async () => disk.value ?? null,
    setItem: async (_, value) => {
      disk.value = value;
    },
  };
  return disk;
}
const add = sku => ({
  type: 'add',
  sku,
  name: 'Vintage Tee',
  price: '20',
  cost: '4.85',
});
const sale = (...tags) => ({
  type: 'sell',
  payment: 'Cash',
  lines: tags.map(sku => ({sku, price: '15.10'})),
});

test('checkout snapshots negotiated prices, survives restart and reverses an entire basket', async () => {
  const disk = device();
  const store = ledger(disk);
  await store.commit(add('a'));
  await store.commit(add('B'));
  await store.commit(sale('A', 'B'));
  const restart = ledger(disk);
  const saved = await restart.load();
  expect(report(saved.sales)).toEqual({sold: 2, revenue: 3020, profit: 2050});
  expect(saved.items.every(x => x.receipt === 1)).toBe(true);
  const reversed = await restart.commit({type: 'void', id: 1});
  expect(report(reversed.sales).sold).toBe(0);
  expect(reversed.items.every(x => x.receipt === null)).toBe(true);
  await restart.commit(sale('A'));
  await expect(restart.commit({type: 'void', id: 1})).rejects.toThrow();
  expect((await restart.load()).sales[0].id).toBe(2);
});

test('two rapid checkouts cannot sell the same tag twice', async () => {
  const store = ledger(device());
  await store.commit(add('X'));
  const results = await Promise.allSettled([
    store.commit(sale('X')),
    store.commit(sale('X')),
  ]);
  expect(results.map(r => r.status)).toEqual(['fulfilled', 'rejected']);
  expect((await store.load()).sales).toHaveLength(1);
});

test('duplicate, unknown and unavailable pieces cannot partially commit', async () => {
  const store = ledger(device());
  await store.commit(add('X'));
  await expect(store.commit(add(' x '))).rejects.toThrow();
  for (const action of [sale('X', 'Y'), sale('X', 'X'), sale()]) {
    await expect(store.commit(action)).rejects.toThrow();
  }
  expect((await store.load()).items[0].receipt).toBeNull();
});

test('failed writes and damaged data never erase stock', async () => {
  const disk = device();
  const store = ledger(disk);
  await store.commit(add('A'));
  const save = disk.setItem;
  disk.setItem = async () => {
    throw new Error('disk full');
  };
  await expect(store.commit(sale('A'))).rejects.toThrow('disk full');
  disk.setItem = save;
  expect((await store.load()).sales).toHaveLength(0);
  await store.commit(sale('A'));
  disk.value = '{"version":1,"items":[],"sales":[{}],"next":2}';
  await expect(store.commit(add('X'))).rejects.toThrow();
  expect(JSON.parse(disk.value).items).toEqual([]);
});

test('money is exact and rejects partial, negative and overprecision amounts', () => {
  expect(money('19.9')).toBe(1990);
  expect(money('0.01')).toBe(1);
  for (const v of ['-1', '1.001', '2abc', '1e4', '', '0xFF']) {
    expect(() => money(v)).toThrow();
  }
});

test('restore on a new device preserves receipts, voids and negotiated prices without overwriting stock', async () => {
  const disk = device();
  const original = ledger(disk);
  await original.commit(add('A'));
  await original.commit(sale('A'));
  await original.commit({type: 'void', id: 1});
  await original.commit(sale('A'));
  const target = device();
  const store = ledger(target);
  const restore = {type: 'restore', text: disk.value};
  await store.commit(restore);
  expect(await ledger(target).load()).toEqual(await original.load());
  await expect(store.commit(restore)).rejects.toThrow('empty device');
  await store.commit({type: 'void', id: 2});
  expect((await store.commit(sale('A'))).sales[0].id).toBe(3);
});

test('broken backup references and malformed exports never write to an empty device', async () => {
  const disk = device();
  const store = ledger(disk);
  const src = ledger(device());
  await src.commit(add('A'));
  const data = await src.commit(sale('A'));
  data.sales[0].lines[0].cost = 42;
  for (const text of ['{', '{}', JSON.stringify(data)]) {
    await expect(store.commit({type: 'restore', text})).rejects.toThrow(
      'valid inventory',
    );
    expect(disk.value).toBeUndefined();
  }
});

const {
  quote,
  byPayment,
  customerReceipt,
  readBackup,
} = require('../src/ledger');

test('tag corrections survive reload and never overwrite another piece', async () => {
  const disk = device();
  const book = ledger(disk);
  await book.commit(add('A'));
  await book.commit(add('B'));
  const edit = {
    ...add('b'),
    type: 'edit',
    original: 'A',
    price: '25',
    cost: '8',
  };
  await expect(book.commit(edit)).rejects.toThrow('in use');
  const updated = await book.commit({...edit, sku: 'c', name: 'College Tee'});
  expect(updated.items[1]).toMatchObject({
    sku: 'C',
    price: 2500,
    name: 'College Tee',
    cost: 800,
  });
  expect(await ledger(disk).load()).toEqual(updated);
  await book.commit({type: 'remove', original: 'C'});
  expect((await book.load()).items.map(i => i.sku)).toEqual(['B']);
});

test('past receipts lock identity, including after a void, but stock can be repriced', async () => {
  const book = ledger(device());
  await book.commit(add('A'));
  const edit = {...add('A'), type: 'edit', original: 'A', price: '25.50'};
  await book.commit(sale('A'));
  await expect(book.commit(edit)).rejects.toThrow('available');
  await book.commit({type: 'void', id: 1});
  await expect(book.commit({...edit, name: 'Other'})).rejects.toThrow(
    'asking price',
  );
  await expect(book.commit({type: 'remove', original: 'A'})).rejects.toThrow(
    'receipts',
  );
  const updated = await book.commit(edit);
  expect(updated.items[0].price).toEqual(2550);
  expect(updated.sales[0].lines[0].price).toEqual(1510);
  expect(readBackup(JSON.stringify(updated))).toEqual(updated);
});

test('deals balance exactly at every cent and cannot inflate an item or price it at zero', () => {
  const amounts = ['0.01', '0.02', '1.11', '0.85'].map(price => ({price}));
  for (let total = 4; total <= 199; total++) {
    const {prices} = quote(amounts, (total / 100).toFixed(2));
    expect(prices.reduce((a, b) => a + b, 0)).toBe(total);
    expect(prices.every((n, i) => n > 0 && n <= money(amounts[i].price))).toBe(
      true,
    );
  }
  expect(quote([{price: '20'}, {price: '40'}], '50', '60')).toEqual({
    prices: [1667, 3333],
    total: 5000,
    subtotal: 6000,
    discount: 1000,
    change: 1000,
  });
  expect(
    quote([{price: '9999999.99'}, {price: '9999999.99'}], '9999999.99').prices,
  ).toEqual([499999999, 500000000]);
});

test('cash shortfalls and invalid deals leave the stored sale untouched', async () => {
  const book = ledger(device());
  await book.commit(add('A'));
  const saved = await book.commit(add('B'));
  for (const patch of [
    {bundle: '0.01'},
    {bundle: '31'},
    {bundle: '12', cash: '11.99'},
    {cash: '20x'},
  ]) {
    await expect(book.commit({...sale('A', 'B'), ...patch})).rejects.toThrow();
    expect(await book.load()).toEqual(saved);
  }
});

test('bundle prices persist through backup and settlement excludes voids and change', async () => {
  const book = ledger(device());
  for (const tag of ['A', 'B', 'C']) {
    await book.commit(add(tag));
  }
  const updated = await book.commit({
    ...sale('A', 'B'),
    bundle: '25.01',
    cash: '30',
  });
  const receipt = customerReceipt(updated.sales[0]);
  expect(receipt).toContain('$25.01');
  expect(receipt).not.toContain('4.85');
  expect(receipt).not.toContain('30.00');
  const recovered = ledger(device());
  await recovered.commit({type: 'restore', text: JSON.stringify(updated)});
  const saved = await recovered.commit({...sale('C'), payment: 'Venmo'});
  expect(byPayment(saved.sales).map(group => group.revenue)).toEqual([
    2501, 1510,
  ]);
  expect(report(saved.sales)).toEqual({sold: 3, revenue: 4011, profit: 2556});
  const reverse = await recovered.commit({type: 'void', id: 1});
  expect(byPayment(reverse.sales)).toEqual([
    {payment: 'Venmo', receipts: 1, revenue: 1510, profit: 1025, sold: 1},
  ]);
  expect(() => customerReceipt(reverse.sales[1])).toThrow('active');
});

test('vintage details are optional, editable, searchable and compatible with older backups', async () => {
  const {findStock} = require('../src/ledger');
  const book = ledger(device());
  await book.commit(add('A'));
  const tagged = await book.commit({
    ...add('B'),
    brand: 'Levi’s',
    size: 'XL',
    itemType: 'Denim',
  });
  const backup = readBackup(JSON.stringify(tagged));
  expect(findStock(backup.items, 'denim LEVI size:xl').map(i => i.sku)).toEqual(
    ['B'],
  );
  expect(findStock(backup.items, 'size:L')).toHaveLength(0);
  const changed = await book.commit({
    ...add('B'),
    type: 'edit',
    original: 'B',
    size: 'L',
  });
  expect(findStock(changed.items, 'size:L')[0].brand).toEqual('Levi’s');
  const sold = await book.commit(sale('B'));
  expect(findStock(sold.items, 'Levi')).toHaveLength(0);
  expect(findStock(sold.items, '').map(i => i.sku)).toEqual(['A']);
});
