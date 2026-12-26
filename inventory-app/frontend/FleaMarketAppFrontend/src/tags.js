// Keep recognition separate from interpretation. Only plain labels and
// unambiguous matches become suggestions. A scan never sets a cost or tag ID.
const brands = [
  'Carhartt',
  'Champion',
  'Dickies',
  'Nike',
  'Adidas',
  'Levi’s',
  'Wrangler',
  'Stüssy',
  'Patagonia',
  'Columbia',
  'The North Face',
  'Ralph Lauren',
  'Tommy Hilfiger',
  'Reebok',
  'New Balance',
  'Umbro',
  'Hanes',
  'Fruit of the Loom',
  'Gildan',
  'Russell Athletic',
  'Lee',
  'Gap',
  'Pendleton',
  'Vans',
  'Converse',
];
const types = [
  ['Tee', /\b(t[- ]?shirt|tee)\b/i],
  ['Jacket', /\b(jacket|windbreaker|coat)\b/i],
  ['Jeans', /\bjeans\b/i],
  ['Pants', /\b(pants|trousers|chinos)\b/i],
  ['Hoodie', /\b(hoodie|hooded sweatshirt)\b/i],
  ['Jersey', /\bjersey\b/i],
  ['Shorts', /\bshorts\b/i],
  ['Sneakers', /\b(sneakers|trainers)\b/i],
  ['Hat', /\b(hat|cap|beanie)\b/i],
];
function normalize(value) {
  return value.toLowerCase().replace(/[’']/g, '').replace(/ü/g, 'u');
}
function unique(values) {
  const found = new Map(values.map(value => [normalize(value), value]));
  return found.size === 1 ? [...found.values()][0] : '';
}
function tagSuggestions(text, form = {}) {
  const lines = text
    .slice(0, 2000)
    .split(/[\r\n]+/)
    .map(v => v.trim())
    .filter(Boolean);
  const proposed = {};
  function suggest(key, value) {
    if (value && value.length <= 80 && !form[key]?.trim()) {
      proposed[key] = value;
    }
  }
  const read = pattern =>
    lines.map(line => line.match(pattern)?.[1]?.trim()).filter(Boolean);
  const labeled = read(/^brand\s*[:#-]?\s+(.+)$/i);
  const plain = lines.map(normalize);
  suggest(
    'brand',
    unique(
      labeled.length
        ? labeled
        : brands.filter(brand => plain.includes(normalize(brand))),
    ),
  );
  const named = read(/^(?:name|item)\s*[:#-]\s*(.+)$/i);
  const type = read(/^(?:type|category)\s*[:#-]\s*(.+)$/i);
  suggest('name', unique(named));
  suggest(
    'itemType',
    unique(
      type.length
        ? type
        : types
            .filter(([, re]) => lines.some(line => re.test(line)))
            .map(([name]) => name),
    ),
  );
  const sizes = [
    ...read(
      /^(?:(?:size|sz|talla)\s*[:.-]?\s*)?((?:[2-5]X|X{0,3})[SL]|M|small|medium|large|one size)$/i,
    ),
    ...read(
      /^(?:size|sz|talla)\s*[:.-]?\s*(\d{1,3}(?:\.5)?(?:\s*x\s*\d{2})?)$/i,
    ),
    ...read(/^(W\s*\d{2}\s*L\s*\d{2})$/i),
  ].map(s =>
    s
      .toUpperCase()
      .replace(/^SMALL$/, 'S')
      .replace(/^MEDIUM$/, 'M')
      .replace(/^LARGE$/, 'L'),
  );
  suggest('size', unique(sizes));
  suggest(
    'color',
    unique(read(/^(?:colou?r|clr)\s*[:#-]\s*([a-z][a-z /-]{1,28})$/i)),
  );
  return proposed;
}
module.exports = {tagSuggestions};
