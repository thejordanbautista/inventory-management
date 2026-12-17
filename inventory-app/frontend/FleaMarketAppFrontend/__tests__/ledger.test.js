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
