import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {TextInput, Pressable} from 'react-native';
import App from '../app.js';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

it('records a sale through the booth UI', async () => {
  let tree;
  await act(async () => {
    tree = renderer.create(<App />);
  });
  const tap = async label =>
    act(async () => {
      tree.root
        .findAllByType(Pressable)
        .find(b => b.props.accessibilityLabel === label)
        .props.onPress();
    });
  await tap('Add');
  for (const [i, val] of ['a1', 'Windbreaker', '35.25', '10'].entries()) {
    act(() => tree.root.findAllByType(TextInput)[i].props.onChangeText(val));
  }
  await tap('Save piece');
  await tap('Add to cart');
  await tap('Cart (1)');
  await tap('Record sale · $35.25');
  expect(JSON.stringify(tree.toJSON())).toContain('Receipt #1 saved.');
  expect(JSON.stringify(tree.toJSON())).toContain('$25.25');
  act(() => tree.unmount());
});

it('edits a piece, collects a negotiated cash total and restores the receipt after restart', async () => {
  const disk = require('@react-native-async-storage/async-storage');
  await disk.clear();
  let tree;
  async function mount() {
    await act(async () => {
      tree = renderer.create(<App />);
    });
  }
  const button = label =>
    tree.root
      .findAllByType(Pressable)
      .find(b => b.props.accessibilityLabel === label);
  const tap = async label =>
    act(async () => {
      button(label).props.onPress();
    });
  const fill = (label, value) =>
    act(() =>
      tree.root
        .findAllByType(TextInput)
        .find(t => t.props.accessibilityLabel === label)
        .props.onChangeText(value),
    );
  const screen = () => JSON.stringify(tree.toJSON());
  await mount();
  try {
    for (const [tag, price] of [
      ['X', '20'],
      ['Y', '42'],
    ]) {
      await tap('Add');
      fill('Unique tag', tag);
      fill('Piece name', 'Tee ' + tag);
      fill('Asking price ($)', price);
      await tap('Save piece');
    }
    await tap('Edit');
    fill('Asking price ($)', '40');
    await tap('Save changes');
    await tap('Add to cart');
    await tap('Add to cart');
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
    expect(button('Share receipt #1')).toBeDefined();
  } finally {
    act(() => tree.unmount());
  }
});
