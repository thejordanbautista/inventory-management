/* global BigInt */
// One serialized snapshot per device. A receipt and its inventory changes
// become visible together, only after storage accepts the write.
const {inventoryRows} = require('./inventory');
const KEY = 'more-than-jordans/booth/v1';
const payments = ['Cash', 'Card', 'Venmo', 'Other'];
const empty = () => ({version: 1, next: 1, items: [], sales: []});

function money(value) {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!match) {
    throw new Error('Enter a dollar amount with up to two decimal places.');
  }
  return Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
}

function field(text, label) {
  if (typeof text !== 'string' || !text.trim() || text.length > 80) {
    throw new Error('Enter a valid ' + label + '.');
  }
  return text.trim();
}

// Keep preview and the committed receipt on exactly the same cent values.
// Each piece keeps at least a penny. Allocate the discount across the rest
// by largest remainder, breaking ties in cart order without floating point.
function quote(lines, bundle = '', cash = '') {
  if (!Array.isArray(lines) || !lines.length) {
    throw new Error('Add a piece to checkout.');
  }
  const prices = lines.map(line => money(line.price));
  if (prices.includes(0)) {
    throw new Error('Sale price must be greater than zero.');
  }
  const subtotal = prices.reduce((a, b) => a + b, 0);
  const total = bundle.trim() ? money(bundle) : subtotal;
  if (total > subtotal) {
    throw new Error('Bundle exceeds the item prices.');
  }
  if (total < lines.length) {
    throw new Error('Allow at least one cent per piece.');
  }
  const discount = subtotal - total;
  if (discount) {
    const weight = BigInt(subtotal - prices.length);
    const shares = prices.map((price, index) => {
      const product = BigInt(price - 1) * BigInt(discount);
      prices[index] -= Number(product / weight);
      return {index, remainder: Number(product % weight)};
    });
    const leftover = prices.reduce((a, b) => a + b, 0) - total;
    shares.sort((a, b) => b.remainder - a.remainder || a.index - b.index);
    for (let i = 0; i < leftover; i++) {
      prices[shares[i].index]--;
    }
  }
  const change = cash.trim() ? money(cash) - total : null;
  return {prices, subtotal, total, discount, change};
}

function onReceipt(state, sku) {
  return state.sales.some(s => s.lines.some(line => line.sku === sku));
}

const attributes = ['brand', 'size', 'itemType', 'color', 'condition', 'notes'];

function findStock(items, query) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  return items.filter(item => {
    if (item.receipt !== null) {
      return false;
    }
    const values = [
      item.sku,
      item.name,
      item.brand,
      item.itemType,
      item.condition,
      item.color,
      item.notes,
    ]
      .join(' ')
      .toLowerCase();
    const size = item.size?.toLowerCase();
    return terms.every(term =>
      term.startsWith('size:')
        ? size === term.slice(5)
        : size === term || values.includes(term),
    );
  });
}

function makePiece(action, original) {
  const sku = field(action.sku, 'tag').toUpperCase();
  const name = field(action.name, 'name');
  const price = money(action.price);
  const cost = money(action.cost || '0');
  if (!price) {
    throw new Error('Price must be greater than zero.');
  }
  const piece = {sku, name, price, cost, receipt: null};
  for (const key of attributes) {
    const value = action[key] ?? original?.[key];
    if (value !== undefined && value !== '') {
      piece[key] = field(value, key);
    }
  }
  return piece;
}

function previewImport(text, items) {
  return inventoryRows(text, makePiece, items);
}

function apply(state, action, now) {
  const {items, sales, next} = state;
  if (action.type === 'import') {
    // Recheck tags against the current snapshot even if a preview was valid.
    const pieces = previewImport(action.text, items);
    return {...state, items: [...pieces, ...items]};
  }
  if (action.type === 'restore') {
    if (items.length || sales.length) {
      throw new Error('Restore requires an empty device.');
    }
    return readBackup(action.text);
  }
  if (['add', 'edit', 'remove'].includes(action.type)) {
    const original =
      action.type === 'add' ? null : items.find(i => i.sku === action.original);
    if (action.type !== 'add' && (!original || original.receipt !== null)) {
      throw new Error('This piece is no longer available.');
    }
    const historic = original && onReceipt(state, original.sku);
    if (action.type === 'remove') {
      if (historic) {
        throw new Error('Keep pieces linked to receipts.');
      }
      return {...state, items: items.filter(i => i !== original)};
    }
    const piece = makePiece(action, original);
    if (items.some(i => i !== original && i.sku === piece.sku)) {
      throw new Error('That tag is already in use.');
    }
    if (
      historic &&
      (original.sku !== piece.sku ||
        original.name !== piece.name ||
        original.cost !== piece.cost)
    ) {
      throw new Error(
        'Only the asking price and details can change after a receipt.',
      );
    }
    return {
      ...state,
      items: original
        ? items.map(i => (i === original ? piece : i))
        : [piece, ...items],
    };
  }
  if (action.type === 'sell') {
    if (!Array.isArray(action.lines) || !action.lines.length) {
      throw new Error('Add a piece to checkout.');
    }
    if (!payments.includes(action.payment)) {
      throw new Error('Choose a payment method.');
    }
    const deal = quote(
      action.lines,
      action.bundle,
      action.payment === 'Cash' ? action.cash : '',
    );
    if (deal.change !== null && deal.change < 0) {
      throw new Error('Cash received is below the total.');
    }
    const tags = new Set();
    const inventory = new Map(items.map(i => [i.sku, i]));
    const lines = action.lines.map(({sku}, index) => {
      const item = inventory.get(sku);
      if (!item || item.receipt !== null || tags.has(sku)) {
        throw new Error('Tag unavailable: ' + sku);
      }
      tags.add(sku);
      return {sku, name: item.name, cost: item.cost, price: deal.prices[index]};
    });
    const sale = {
      id: next,
      created: now,
      payment: action.payment,
      ...(deal.change !== null && {cashReceived: deal.total + deal.change}),
      lines,
      voided: null,
    };
    return {
      ...state,
      next: next + 1,
      sales: [sale, ...sales],
      items: items.map(i => (tags.has(i.sku) ? {...i, receipt: next} : i)),
    };
  }
  if (action.type === 'void') {
    const sale = sales.find(s => s.id === action.id);
    if (!sale || sale.voided) {
      throw new Error('That sale is no longer active.');
    }
    return {
      ...state,
      sales: sales.map(s => (s === sale ? {...s, voided: now} : s)),
      items: items.map(i =>
        i.receipt === sale.id ? {...i, receipt: null} : i,
      ),
    };
  }
  throw new Error('Unknown transaction.');
}

function validate(state) {
  const invalid = () => {
    throw new Error(
      'Cannot read saved stock. No records have been overwritten.',
    );
  };
  if (
    state?.version !== 1 ||
    !Array.isArray(state.items) ||
    !Array.isArray(state.sales) ||
    state.next !== state.sales.length + 1
  ) {
    invalid();
  }
  const active = new Map();
  const catalog = new Map(state.items.map(item => [item?.sku, item]));
  const validTime = value =>
    typeof value === 'string' && Number.isFinite(Date.parse(value));
  const validPiece = item =>
    typeof item?.sku === 'string' &&
    item.sku.length > 0 &&
    item.sku.length <= 240 &&
    item.sku === item.sku.trim().toUpperCase() &&
    typeof item.name === 'string' &&
    item.name.trim().length > 0 &&
    item.name.length <= 80 &&
    attributes.every(
      key =>
        item[key] === undefined ||
        (typeof item[key] === 'string' && item[key].length <= 80),
    ) &&
    item.cost <= 999999999 &&
    item.price <= 999999999 &&
    Number.isSafeInteger(item.price) &&
    item.price > 0 &&
    Number.isSafeInteger(item.cost) &&
    item.cost >= 0;
  state.sales.forEach((s, i) => {
    if (
      s?.id !== state.sales.length - i ||
      !Array.isArray(s.lines) ||
      !s.lines.length ||
      !s.lines.every(validPiece) ||
      !payments.includes(s.payment) ||
      (s.cashReceived !== undefined &&
        (s.payment !== 'Cash' ||
          !Number.isSafeInteger(s.cashReceived) ||
          s.cashReceived > 999999999 ||
          s.cashReceived <
            s.lines.reduce((sum, line) => sum + line.price, 0))) ||
      !validTime(s.created) ||
      (s.voided !== null && !validTime(s.voided)) ||
      new Set(s.lines.map(line => line.sku)).size !== s.lines.length ||
      s.lines.some(line => {
        const item = catalog.get(line.sku);
        return !item || line.cost !== item.cost || line.name !== item.name;
      })
    ) {
      invalid();
    }
    if (!s.voided) {
      for (const line of s.lines) {
        if (active.has(line.sku)) {
          invalid();
        }
        active.set(line.sku, s.id);
      }
    }
  });
  const tags = new Set();
  for (const item of state.items) {
    if (
      !validPiece(item) ||
      tags.has(item.sku) ||
      (active.get(item.sku) ?? null) !== item.receipt
    ) {
      invalid();
    }
    tags.add(item.sku);
    active.delete(item.sku);
  }
  if (active.size) {
    invalid();
  }
  return state;
}

function readBackup(text) {
  try {
    const data = validate(JSON.parse(text));
    if (!data.items.length) {
      throw new Error();
    }
    return data;
  } catch {
    throw new Error(
      'Paste a complete, valid inventory export with at least one piece.',
    );
  }
}

function ledger(storage) {
  let queue = Promise.resolve();
  async function load() {
    const raw = await storage.getItem(KEY);
    return raw === null ? empty() : validate(JSON.parse(raw));
  }
  function commit(action) {
    const transaction = queue.then(async () => {
      const value = apply(await load(), action, new Date().toISOString());
      validate(value);
      await storage.setItem(KEY, JSON.stringify(value));
      return value;
    });
    queue = transaction.catch(() => {});
    return transaction;
  }
  return {commit, load: () => queue.then(load)};
}

function report(sales) {
  let revenue = 0,
    cost = 0,
    sold = 0;
  for (const sale of sales) {
    if (sale.voided) {
      continue;
    }
    for (const line of sale.lines) {
      revenue += line.price;
      cost += line.cost;
      sold++;
    }
  }
  return {sold, revenue, profit: revenue - cost};
}

function byPayment(sales) {
  return payments
    .map(payment => {
      const active = sales.filter(s => s.payment === payment && !s.voided);
      return {payment, receipts: active.length, ...report(active)};
    })
    .filter(group => group.receipts);
}

function usd(cents) {
  return (cents < 0 ? '-$' : '$') + (Math.abs(cents) / 100).toFixed(2);
}

// Customer copy deliberately excludes costs, margins and all other receipts.
function customerReceipt(sale) {
  if (!sale || sale.voided) {
    throw new Error('Choose an active receipt.');
  }
  return [
    'More Than Jordans · Receipt #' + sale.id,
    new Date(sale.created).toLocaleString(),
    ...sale.lines.map(
      line => line.sku + ' · ' + line.name + ' · ' + usd(line.price),
    ),
    'Total · ' + usd(report([sale]).revenue) + ' · ' + sale.payment,
    'Thank you!',
  ].join('\n');
}

module.exports = {
  previewImport,
  ledger,
  money,
  quote,
  report,
  byPayment,
  usd,
  customerReceipt,
  findStock,
  onReceipt,
  readBackup,
  payments,
};
