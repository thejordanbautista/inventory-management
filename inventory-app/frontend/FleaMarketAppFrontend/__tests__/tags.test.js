const {tagSuggestions} = require('../src/tags');
const {
  previewImport,
  readBackup,
  ledger,
  findStock,
  customerReceipt,
} = require('../src/ledger');

test('label reading is conservative and never invents an ID, price or cost', () => {
  expect(
    tagSuggestions(
      'Nike\nSize M\nItem: Track Jacket\nColor: Forest\n$77\nCost: 8\nSKU: 1',
    ),
  ).toEqual({
    brand: 'Nike',
    size: 'M',
    itemType: 'Jacket',
    color: 'Forest',
    name: 'Track Jacket',
  });
  expect(
    tagSuggestions('XL\nMedium\nNike\nLee\n100% cotton\n501\n$30'),
  ).toEqual({});
  expect(
    tagSuggestions('Size XL\nBrand: Custom Goods\nSize XL', {size: 'L'}),
  ).toEqual({brand: 'Custom Goods'});
  expect(tagSuggestions("Levi's\nW32 L30\nJeans")).toEqual({
    brand: 'Levi’s',
    size: 'W32 L30',
    itemType: 'Jeans',
  });
});

test('private details survive imports, backups and a void without leaking into receipts', async () => {
  let raw = null;
  const db = ledger({
    getItem: () => raw,
    setItem: (_, value) => {
      raw = value;
    },
  });
  const text =
    'Tag,Name,Price,Color,Condition,Notes\n11,Tee,25,Ivory,Good,Repaired seam';
  expect(previewImport(text, [])[0].color).toBe('Ivory');
  await db.commit({type: 'import', text});
  const sold = await db.commit({
    type: 'sell',
    lines: [{sku: '11', price: '25'}],
    payment: 'Card',
    bundle: '',
    cash: '',
  });
  expect(customerReceipt(sold.sales[0])).not.toMatch(/Ivory|Good|Repaired/);
  await db.commit({type: 'void', id: 1});
  expect(findStock(readBackup(raw).items, 'ivory good seam')).toHaveLength(1);
});
