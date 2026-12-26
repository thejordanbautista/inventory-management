const {
  previewImport,
  ledger,
  customerReceipt,
  readBackup,
} = require('../src/ledger');
const {cartStore} = require('../src/cart');

function memory() {
  const disk = new Map();
  return {
    getItem: async key => disk.get(key) ?? null,
    setItem: async (key, value) => disk.set(key, value),
    removeItem: async key => disk.delete(key),
  };
}

const rows = 'Tag,Name,Price\n007,Tee,20\n008,Jacket,60';
test('CSV handles quoted commas, dollar formatting, BOM, blank costs and reordered columns', () => {
  const csv =
    '\uFEFFName,SKU,Cost,Price,Type\r\n"Vintage, signed",007,,"$1,200.50",Tee\r\n';
  expect(previewImport(csv, [])).toEqual([
    {
      sku: '007',
      name: 'Vintage, signed',
      cost: 0,
      price: 120050,
      itemType: 'Tee',
      receipt: null,
    },
  ]);
});
test.each([
  ['Tag,Name,Price,SKU\na,b,1,c', 'only once'],
  ['Tag,Name,Price,Unsupported\na,b,1,c', 'supported columns'],
  ['Tag,Name,Price\nA,B,1\na,C,2', 'Row 3'],
  ['Tag,Name,Price\nA,B,1.001', 'Row 2'],
  ['Tag,Name,Price\nA,B,0', 'greater than zero'],
  ['Tag,Name,Price\nA,B,2,4', 'extra comma'],
  ['Tag,Name,Price\nA,"missing quote,25', 'quotation marks'],
  ['Tag,Name,Price\nA,B,"1,2"', 'Check the price'],
  ['Tag,Name,Price\n,Blank,25', 'valid tag'],
])('rejects invalid input without silent fixes: %s', (text, issue) => {
  expect(() => previewImport(text, [])).toThrow(issue);
});
test('500 pieces commit in one write, overflow and second imports leave storage unchanged', async () => {
  const disk = memory();
  const writes = jest.spyOn(disk, 'setItem');
  const stock = ledger(disk);
  const text =
    'Tag,Name,Price\n' +
    Array.from({length: 500}, (_, i) => i + ',Jacket,100.50').join('\n');
  await expect(
    stock.commit({type: 'import', text: text + '\n500,Jacket,12'}),
  ).rejects.toThrow('500');
  expect(writes).not.toHaveBeenCalled();
  await stock.commit({type: 'import', text});
  await expect(
    stock.commit({
      type: 'import',
      text: 'Tag,Name,Price\nZ,Hoodie,99\n0,Already used,30',
    }),
  ).rejects.toThrow('Row 3');
  expect(writes).toHaveBeenCalledTimes(1);
  expect((await ledger(disk).load()).items).toHaveLength(500);
});
test('a race between review and import cannot overwrite a new tag', async () => {
  const stock = ledger(memory());
  expect(previewImport(rows, [])).toHaveLength(2);
  await stock.commit({type: 'add', sku: '008', name: 'Actual', price: '90'});
  await expect(stock.commit({type: 'import', text: rows})).rejects.toThrow(
    'already',
  );
  expect((await stock.load()).items.map(item => item.name)).toEqual(['Actual']);
});
test('a sold then voided tag cannot restore a stale cart, even after an interrupted cleanup', async () => {
  const disk = memory();
  const stock = ledger(disk);
  const data = await stock.commit({type: 'import', text: rows});
  const cart = cartStore(disk);
  const lines = [{sku: '007', name: 'Tee', price: '10'}];
  await cart.save(data.next, lines, '');
  expect(await cart.resume(data)).toEqual({lines, bundle: ''});
  await stock.commit({type: 'sell', payment: 'Cash', lines});
  const restored = await stock.commit({type: 'void', id: 1});
  expect(await cartStore(disk).resume(restored)).toBeNull();
});
test('cart writes recover after a failure and reject a missing item as a unit', async () => {
  const disk = memory();
  const stock = ledger(disk);
  const data = await stock.commit({type: 'import', text: rows});
  const cart = cartStore(disk);
  const lines = [
    {sku: '007', price: '10'},
    {sku: '008', price: '20'},
  ];
  jest.spyOn(disk, 'setItem').mockRejectedValueOnce(new Error('full'));
  await expect(cart.save(data.next, lines, '25')).rejects.toThrow('full');
  await Promise.all([
    cart.save(data.next, lines, '25'),
    cart.save(data.next, lines, '23'),
  ]);
  expect((await cart.resume(data)).bundle).toBe('23');
  const removed = await stock.commit({type: 'remove', original: '008'});
  await expect(cart.resume(removed)).rejects.toThrow('matches stock');
  await cart.save(data.next, [], '');
  expect(await cart.resume(data)).toBeNull();
});

test('cash and change are private and cannot be restored below the price paid', async () => {
  const store = ledger(memory());
  await store.commit({type: 'import', text: rows});
  const saved = await store.commit({
    type: 'sell',
    payment: 'Cash',
    cash: '50',
    lines: [{sku: '007', price: '20'}],
  });
  expect(saved.sales[0].cashReceived).toBe(5000);
  expect(customerReceipt(saved.sales[0])).not.toMatch(/50.00|30.00/);
  saved.sales[0].cashReceived = 1999;
  expect(() => readBackup(JSON.stringify(saved))).toThrow();
  delete saved.sales[0].cashReceived;
  expect(readBackup(JSON.stringify(saved)).sales).toHaveLength(1);
});
