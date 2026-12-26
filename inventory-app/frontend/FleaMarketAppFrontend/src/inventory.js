const Papa = require('papaparse');

const columns = new Map([
  ['tag', 'sku'],
  ['sku', 'sku'],
  ['name', 'name'],
  ['piece name', 'name'],
  ['asking price', 'price'],
  ['price', 'price'],
  ['cost', 'cost'],
  ['brand', 'brand'],
  ['size', 'size'],
  ['color', 'color'],
  ['condition', 'condition'],
  ['notes', 'notes'],
  ['type', 'itemType'],
  ['item type', 'itemType'],
]);

function amount(value, label) {
  const text = value.replace(/^\$\s*/, '');
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text)) {
    throw new Error(
      'Check the ' + label + '. Use dollars and cents, like 35.50.',
    );
  }
  return text.replace(/,/g, '');
}

// Accept cells copied from a sheet or raw CSV. Never infer numeric tags or sizes.
function inventoryRows(text, makePiece, existing) {
  if (typeof text !== 'string' || text.length > 262144) {
    throw new Error('Paste a smaller batch of up to 500 pieces.');
  }
  const input = text.replace(/^\uFEFF/, '').replace(/^(?:[ \t]*\r?\n)+/, '');
  const header = input.split(/[\r\n]/, 1)[0];
  const parsed = Papa.parse(input, {
    delimiter: header.includes('\t') ? '\t' : ',',
    dynamicTyping: false,
  });
  if (parsed.errors.length) {
    const first = parsed.errors[0];
    throw new Error('Row ' + (first.row + 1) + ': check the quotation marks.');
  }
  const [names = [], ...rows] = parsed.data;
  const fields = names.map(name => columns.get(name.trim().toLowerCase()));
  if (
    fields.includes(undefined) ||
    !['sku', 'name', 'price'].every(key => fields.includes(key))
  ) {
    throw new Error(
      'Include Tag, Name and Price in the first row. Other supported columns are Cost, Brand, Size and Type.',
    );
  }
  if (new Set(fields).size !== fields.length) {
    throw new Error('Use each column only once.');
  }
  const tags = new Set(existing.map(item => item.sku));
  const batch = new Map();
  const pieces = [];
  rows.forEach((row, index) => {
    if (row.every(cell => !cell.trim())) {
      return;
    }
    const position = index + 2;
    if (pieces.length >= 500) {
      throw new Error('Import up to 500 pieces at a time.');
    }
    try {
      if (row.length !== fields.length) {
        throw new Error(
          'Expected ' +
            fields.length +
            ' cells. Check for a missing cell or extra comma.',
        );
      }
      const form = {};
      fields.forEach((key, i) => {
        form[key] = row[i].trim();
      });
      form.price = amount(form.price, 'price');
      if (form.cost) {
        form.cost = amount(form.cost, 'cost');
      }
      const piece = makePiece(form);
      if (tags.has(piece.sku)) {
        throw new Error('Tag ' + piece.sku + ' is already in your inventory.');
      }
      if (batch.has(piece.sku)) {
        throw new Error(
          'Tag ' +
            piece.sku +
            ' also appears in row ' +
            batch.get(piece.sku) +
            '.',
        );
      }
      batch.set(piece.sku, position);
      pieces.push(piece);
    } catch (error) {
      throw new Error('Row ' + position + ': ' + error.message);
    }
  });
  if (!pieces.length) {
    throw new Error('Include at least one piece below the column names.');
  }
  return pieces;
}

module.exports = {inventoryRows};
