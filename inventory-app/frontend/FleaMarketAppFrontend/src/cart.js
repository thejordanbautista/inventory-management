// Keep the unfinished sale out of backups and customer receipts. A new sale
// advances next, so even an interrupted cleanup cannot resurrect a sold cart.
const key = 'more-than-jordans/cart/v1';

function cartStore(storage) {
  let pending = Promise.resolve();
  function save(next, lines, bundle) {
    const content = lines.length
      ? JSON.stringify({
          next,
          lines: lines.map(({sku, price}) => ({sku, price})),
          bundle,
        })
      : null;
    const write = pending.then(() =>
      content === null
        ? storage.removeItem(key)
        : storage.setItem(key, content),
    );
    pending = write.catch(() => {});
    return write;
  }

  async function resume(inventory) {
    await pending;
    const raw = await storage.getItem(key);
    if (raw === null) {
      return null;
    }
    const data = JSON.parse(raw);
    if (data?.next !== inventory.next) {
      return null;
    }
    const amount = value => typeof value === 'string' && value.length <= 10;
    if (
      !Array.isArray(data.lines) ||
      !data.lines.length ||
      !amount(data.bundle)
    ) {
      throw new Error('Invalid cart.');
    }
    const available = new Map(
      inventory.items
        .filter(i => i.receipt === null)
        .map(item => [item.sku, item]),
    );
    // Reject a stale or partial cart as a unit. A bundle changes meaning if
    // just one item goes missing.
    const lines = data.lines.map(({sku, price}) => {
      const item = available.get(sku);
      if (!item || !amount(price)) {
        throw new Error('Cart no longer matches stock.');
      }
      available.delete(sku);
      return {sku, name: item.name, price};
    });
    return {lines, bundle: data.bundle};
  }

  return {save, resume};
}
module.exports = {cartStore};
