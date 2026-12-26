import React, {useState} from 'react';
import {
  FlatList,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {previewImport, usd} from '../ledger';
import {Button, Link, ink, muted, line, s, scrollProps} from './ui';

export default function ImportStock({items, text, onChange, busy, onConfirm}) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  function review() {
    Keyboard.dismiss();
    try {
      setRows(previewImport(text, items));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }

  if (!rows) {
    return (
      <>
        <ScrollView
          {...scrollProps}
          contentContainerStyle={[s.fill, styles.body]}>
          <Text style={s.name}>Paste cells or CSV</Text>
          <Text style={s.body}>
            Include Tag, Name and Price in the first row. You can also add Cost,
            Brand, Size, Type, Color, Condition and Notes.
          </Text>
          <TextInput
            accessibilityLabel="Spreadsheet rows"
            multiline
            autoCorrect={false}
            autoCapitalize="none"
            placeholder={
              'Tag, Name, Price\nA01, Faded tee, 35\nA02, Denim jacket, 80'
            }
            placeholderTextColor={muted}
            textAlignVertical="top"
            style={[s.tag, styles.paste]}
            value={text}
            editable={!busy}
            onChangeText={value => {
              onChange(value);
              setError('');
            }}
          />
          {error ? (
            <Text accessibilityRole="alert" style={[s.label, s.error]}>
              {error}
            </Text>
          ) : (
            <Text style={s.small}>
              Up to 500 pieces. Each tag must be unique.
            </Text>
          )}
        </ScrollView>
        <View style={s.footer}>
          <Button
            label="Review pieces"
            disabled={busy || !text.trim()}
            onPress={review}
          />
        </View>
      </>
    );
  }
  const count = rows.length + ' ' + (rows.length === 1 ? 'piece' : 'pieces');
  const total = rows.reduce((sum, row) => sum + row.price, 0);
  return (
    <>
      <View style={[s.row, s.spread, styles.review]}>
        <Text style={s.body}>
          {count} · {usd(total)} asking
        </Text>
        <Link label="Edit rows" onPress={() => setRows(null)} />
      </View>
      <FlatList
        data={rows}
        contentContainerStyle={s.fill}
        keyExtractor={item => item.sku}
        renderItem={({item}) => (
          <View style={[s.row, s.rule, styles.piece]}>
            <View style={s.flex}>
              <Text style={s.name}>{item.name}</Text>
              <Text style={s.meta}>
                <Text style={s.tag}>{item.sku}</Text>
                {[
                  item.brand,
                  item.size,
                  item.itemType,
                  item.color,
                  item.condition,
                ]
                  .filter(Boolean)
                  .map(value => '  ·  ' + value)
                  .join('')}
              </Text>
            </View>
            <View style={styles.values}>
              <Text style={s.price}>{usd(item.price)}</Text>
              <Text style={s.meta}>Cost {usd(item.cost)}</Text>
            </View>
          </View>
        )}
      />
      <View style={s.footer}>
        <Button
          label={'Add ' + count}
          disabled={busy}
          onPress={() => onConfirm(count)}
        />
      </View>
    </>
  );
}
const styles = StyleSheet.create({
  body: {gap: 14, paddingTop: 10},
  paste: {
    minHeight: 158,
    maxHeight: 240,
    borderRadius: 12,
    borderColor: line,
    borderWidth: 1,
    color: ink,
    padding: 14,
    paddingTop: 14,
    backgroundColor: 'white',
    fontSize: 15,
    lineHeight: 23,
  },
  review: {marginHorizontal: 22, paddingBottom: 6},
  piece: {paddingVertical: 15},
  values: {alignItems: 'flex-end', maxWidth: '49%'},
});
