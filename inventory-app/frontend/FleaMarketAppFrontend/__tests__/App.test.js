import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Alert, Share, TextInput, Pressable} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {readPhoto} from '../src/readPhoto';
import App from '../app.js';

jest.mock('../src/readPhoto', () => ({readPhoto: jest.fn()}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let tree;
async function mount() {
  await act(async () => {
    tree = renderer.create(<App />);
  });
}
beforeEach(async () => {
  await AsyncStorage.clear();
  await mount();
});
afterEach(() => {
  act(() => tree.unmount());
  jest.restoreAllMocks();
});

const button = label =>
  tree.root.findAllByType(Pressable).find(b => {
    const name = b.props.accessibilityLabel;
    return typeof label === 'string' ? name === label : label.test(name);
  });
const tap = async label => {
  const target = button(label);
  expect(target).toBeDefined();
  expect(target.props.disabled).toBe(false);
  await act(async () => {
    target.props.onPress();
  });
};
const input = label =>
  tree.root
    .findAllByType(TextInput)
    .find(t => t.props.accessibilityLabel === label);
const fill = (label, value) =>
  act(() => input(label).props.onChangeText(value));
function textContent(node) {
  if (typeof node === 'string') {
    return node;
  }
  return (node.children || []).map(textContent).join('');
}
const screen = () => textContent(tree.toJSON());
async function add(tag, name, price, cost) {
  await tap(button('Add') ? 'Add' : 'Add a piece');
  fill('Unique tag', tag);
  fill('Piece name', name);
  fill('Asking price ($)', price);
  if (cost) {
    fill('Cost ($, optional)', cost);
  }
  await tap('Save piece');
}

it('records a sale, with private costs kept out of the customer copy', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({});
  await add('a1', 'Windbreaker', '35.25', '10');
  await tap('Add Windbreaker, A1 to cart');
  await tap('Cart (1)');
  await tap('Record sale · $35.25');
  expect(screen()).toContain('Receipt #1 saved.');
  expect(screen()).toContain('$25.25');
  await tap(/^Receipt #1, Cash/);
  await tap('Share receipt #1');
  const {message} = share.mock.calls[0][0];
  expect(message).toContain('Windbreaker');
  expect(message).not.toMatch(/\$10\.00|\$25\.25/);
});

it('edits a piece, collects a negotiated cash total and restores the receipt after restart', async () => {
  await add('X', 'Tee X', '20');
  await add('Y', 'Tee Y', '42');
  await tap('Edit Tee Y, Y, $42');
  fill('Asking price ($)', '40');
  await tap('Save changes');
  await tap('Add Tee X, X to cart');
  await tap('Add Tee Y, Y to cart');
  await tap('Cart (2)');
  fill('Bundle total ($, optional)', '50');
  expect(screen()).toContain('$33.33');
  fill('Cash received ($, optional)', '45');
  expect(button('Check amounts').props.disabled).toBe(true);
  fill('Cash received ($, optional)', '60');
  expect(screen()).toContain('$10.00');
  await tap('Record sale · $50.00');
  expect(screen()).toContain('Receipt #1 saved.');
  act(() => tree.unmount());
  await mount();
  await tap('Sales');
  expect(screen()).toContain('$50.00');
  expect(button('Share receipt #1')).toBeUndefined();
  await tap(/^Receipt #1, Cash/);
  expect(button('Share receipt #1')).toBeDefined();
  expect(screen()).toContain('Cash received $60.00 · Change $10.00');
});

it('keeps the rack searchable and cart selection reversible without losing the filter', async () => {
  expect(input('Search stock')).toBeUndefined();
  await add('A', 'Shirt', '35');
  await add('B', 'Jeans', '50');
  fill('Search stock', 'shirt');
  expect(button('Add Jeans, B to cart')).toBeUndefined();
  await tap('Add Shirt, A to cart');
  expect(button(/^Edit Shirt/)).toBeUndefined();
  await tap('Cart (1)');
  await tap('Remove Shirt, A from cart');
  await tap('Browse stock');
  expect(input('Search stock').props.value).toBe('shirt');
  await tap('Clear search');
  expect(button('Add Jeans, B to cart')).toBeDefined();
  expect(button(/^Edit Shirt/)).toBeDefined();
});

it('clears cash when payment changes and confirms a void before restoring stock', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await add('B', 'Jeans', '50');
  await tap('Add Jeans, B to cart');
  await tap('Cart (1)');
  fill('Cash received ($, optional)', '10');
  await tap('Venmo');
  expect(input('Cash received ($, optional)')).toBeUndefined();
  await tap('Record sale · $50.00');
  await tap('Payment breakdown');
  expect(screen()).toContain('Venmo');
  await tap(/^Receipt #1, Venmo/);
  await tap('Void #1');
  expect(button('Share receipt #1')).toBeDefined();
  const actions = alert.mock.calls[0][2];
  await act(async () => {
    await actions.find(a => a.text === 'Void').onPress();
  });
  expect(button('Share receipt #1')).toBeUndefined();
  expect(screen()).toContain('Voided');
  await tap('Stock');
  await tap(/^Edit Jeans/);
  expect(input('Unique tag').props.editable).toBe(false);
  expect(input('Asking price ($)').props.editable).toBe(true);
});

it('keeps backups separate from receipts and restores only to an empty ledger', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const share = jest.spyOn(Share, 'share').mockResolvedValue({});
  await add('T', 'Tote', '20');
  await tap('Sales');
  await tap('Back up');
  expect(share).not.toHaveBeenCalled();
  alert.mock.calls[0][2].find(a => a.text === 'Export').onPress();
  const {message} = share.mock.calls[0][0];
  act(() => tree.unmount());
  await AsyncStorage.clear();
  await mount();
  await tap('Restore a backup');
  fill('Inventory export', message);
  await tap('Review backup');
  await act(async () => {
    await alert.mock.calls[1][2].find(a => a.text === 'Restore').onPress();
  });
  expect(button('Add Tote, T to cart')).toBeDefined();
  await tap('Sales');
  expect(button('Restore')).toBeUndefined();
});

it('reviews a pasted rack, corrects errors and adds stock only after confirmation', async () => {
  await tap('Add a piece');
  await tap('Spreadsheet');
  const rows =
    'Tag\tName\tPrice\tCost\tSize\n001\tButton-down\t$28.50\t9\tS\n002\tJeans\t45\t12\t32';
  fill('Spreadsheet rows', rows.replace('002', '001'));
  await tap('Review pieces');
  expect(screen()).toContain('Row 3');
  expect(button('Add 2 pieces')).toBeUndefined();
  fill('Spreadsheet rows', rows);
  await tap('Review pieces');
  expect(screen()).toContain('$73.50');
  await tap('Edit rows');
  expect(input('Spreadsheet rows').props.value).toBe(rows);
  await tap('Review pieces');
  await tap('Add 2 pieces');
  expect(button('Add Button-down, 001 to cart')).toBeDefined();
  expect(button('Add Jeans, 002 to cart')).toBeDefined();
  await tap('Add');
  await tap('Spreadsheet');
  fill('Spreadsheet rows', rows);
  await tap('Review pieces');
  expect(screen()).toContain('already in your inventory');
});

it('resumes negotiated prices after restart without tender and never brings back a paid cart', async () => {
  await add('X', 'Tee', '25');
  await add('Y', 'Jacket', '55');
  await tap('Add Tee, X to cart');
  await tap('Add Jacket, Y to cart');
  await tap('Cart (2)');
  fill('Price for Y', '50');
  fill('Bundle total ($, optional)', '70');
  fill('Cash received ($, optional)', '100');
  await act(async () => {
    tree.unmount();
  });
  await mount();
  expect(screen()).toContain('Cart restored.');
  await tap('Cart (2)');
  expect(input('Price for Y').props.value).toBe('50');
  expect(input('Bundle total ($, optional)').props.value).toBe('70');
  expect(input('Cash received ($, optional)').props.value).toBe('');
  await tap('Record sale · $70.00');
  await act(async () => {
    tree.unmount();
  });
  await mount();
  expect(button('Cart (2)')).toBeUndefined();
  await tap('Sales');
  expect(button(/^Receipt #1, Cash/)).toBeDefined();
});

it('confirms discarding a cart and removes the draft without selling its pieces', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await add('A', 'Hat', '25');
  await tap('Add Hat, A to cart');
  await tap('Cart (1)');
  await tap('Clear cart');
  expect(button('Record sale · $25.00')).toBeDefined();
  await act(async () => {
    alert.mock.calls[0][2].find(a => a.text === 'Clear').onPress();
  });
  expect(button('Add Hat, A to cart')).toBeDefined();
  act(() => tree.unmount());
  await mount();
  expect(button('Cart (1)')).toBeUndefined();
  expect(button('Add Hat, A to cart')).toBeDefined();
});

it('reviews a photo before filling missing fields and keeps money and existing text untouched', async () => {
  readPhoto.mockResolvedValueOnce(
    'Carhartt\nItem: Field Jacket\nSize M\nColor: Tan\n$50',
  );
  await tap('Add a piece');
  fill('Unique tag', 'T01');
  fill('Piece name', 'Chore coat');
  fill('Asking price ($)', '60');
  await tap('Read a tag');
  await tap('Choose photo');
  expect(input('Label text').props.value).toContain('Carhartt');
  expect(input('Brand')).toBeUndefined();
  await tap('Fill empty fields');
  expect(input('Brand').props.value).toBe('Carhartt');
  expect(input('Size').props.value).toBe('M');
  expect(input('Color').props.value).toBe('Tan');
  expect(input('Piece name').props.value).toBe('Chore coat');
  expect(input('Asking price ($)').props.value).toBe('60');
  fill('Condition', 'Worn');
  fill('Fit and wear notes', 'Cuff repair');
  await tap('Save piece');
  fill('Search stock', 'repair worn tan');
  expect(button('Add Chore coat, T01 to cart')).toBeDefined();
  await tap(/^Edit Chore coat/);
  expect(input('Condition').props.value).toBe('Worn');
  expect(input('Fit and wear notes').props.value).toBe('Cuff repair');
});

it('can cancel a camera or recover from permission errors without losing work', async () => {
  readPhoto
    .mockResolvedValueOnce(null)
    .mockRejectedValueOnce(new Error('Camera denied'));
  await tap('Add a piece');
  fill('Piece name', 'Hand entry');
  await tap('Read a tag');
  await tap('Camera');
  expect(button('Fill empty fields')).toBeUndefined();
  await tap('Camera');
  expect(screen()).toContain('Camera denied');
  expect(input('Piece name').props.value).toBe('Hand entry');
});
