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
});
