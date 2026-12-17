// One serialized snapshot per device. A receipt and its inventory changes
// become visible together, only after storage accepts the write.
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

function apply(state, action, now) {
  const {items, sales, next} = state;
  if (action.type === 'restore') {
    if (items.length || sales.length) {
      throw new Error('Restore requires an empty device.');
    }
    return readBackup(action.text);
  }
  if (action.type === 'add') {
    const sku = field(action.sku, 'tag').toUpperCase();
    const name = field(action.name, 'name');
    if (items.some(i => i.sku === sku)) {
      throw new Error('That tag is already in use.');
    }
    const price = money(action.price);
    const cost = money(action.cost || '0');
    if (!price) {
      throw new Error('Price must be greater than zero.');
    }
    return {
      ...state,
      items: [{sku, name, price, cost, receipt: null}, ...items],
    };
  }
  if (action.type === 'sell') {
    if (!Array.isArray(action.lines) || !action.lines.length) {
      throw new Error('Add a piece to checkout.');
    }
    if (!payments.includes(action.payment)) {
      throw new Error('Choose a payment method.');
    }
    const tags = new Set();
    const lines = action.lines.map(({sku, price}) => {
      const item = items.find(i => i.sku === sku);
      if (!item || item.receipt !== null || tags.has(sku)) {
        throw new Error('Tag unavailable: ' + sku);
      }
      tags.add(sku);
      const amount = money(price);
      if (!amount) {
        throw new Error('Sale price must be greater than zero.');
      }
      return {sku, name: item.name, cost: item.cost, price: amount};
    });
    const sale = {
      id: next,
      created: now,
      payment: action.payment,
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

module.exports = {ledger, money, report, readBackup, payments};
