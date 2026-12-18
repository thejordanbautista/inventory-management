import React, {useMemo, useRef} from 'react';
import {
  FlatList,
  useWindowDimensions,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {findStock, usd} from '../ledger';
import {
  Button,
  Empty,
  Field,
  Icon,
  Link,
  Tap,
  s,
  green,
  muted,
  wash,
  scrollProps,
} from './ui';

export function Stock({
  stock,
  query,
  setQuery,
  lines,
  toggle,
  edit,
  go,
  canRestore,
}) {
  const list = useRef(null);
  const {width, fontScale} = useWindowDimensions();
  const matches = useMemo(() => findStock(stock, query), [stock, query]);
  const cart = useMemo(() => new Set(lines.map(l => l.sku)), [lines]);
  const search = text => {
    setQuery(text);
    list.current?.scrollToOffset({offset: 0, animated: false});
  };
  if (!stock.length) {
    return (
      <ScrollView {...scrollProps} contentContainerStyle={s.fill}>
        <Empty
          icon="rack"
          title={canRestore ? 'Your rack is empty' : 'All sold'}>
          <Button plus label="Add a piece" onPress={() => go('Add')} />
          {canRestore && (
            <Link label="Restore a backup" onPress={() => go('Restore')} />
          )}
        </Empty>
      </ScrollView>
    );
  }
  return (
    <>
      <View style={st.search}>
        <Icon name="search" size={20} color={muted} />
        <TextInput
          value={query}
          onChangeText={search}
          style={s.input}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Search stock"
          placeholderTextColor={muted}
          accessibilityHint="Search by name, tag, brand, type or size"
          placeholder={
            width / fontScale < 356
              ? 'Search stock'
              : 'Search name, tag, brand or size'
          }
          returnKeyType="search"
        />
        {!!query && (
          <Tap label="Clear search" onPress={() => search('')}>
            <Icon name="close" size={19} color={muted} />
          </Tap>
        )}
      </View>
      <FlatList
        {...scrollProps}
        ref={list}
        contentContainerStyle={s.fill}
        data={matches}
        keyExtractor={item => item.sku}
        ListEmptyComponent={
          <Empty title="No matching pieces" icon="search">
            <Link label="Clear filters" onPress={() => search('')} />
          </Empty>
        }
        renderItem={({item}) => {
          const selected = cart.has(item.sku);
          const description = [item.brand, item.size, item.itemType]
            .filter(Boolean)
            .join(' · ');
          const itemLabel = item.name + ', ' + item.sku;
          const price = usd(item.price).replace(/\.00$/, '');
          const info = (
            <>
              <View style={s.flex}>
                <Text style={s.name}>{item.name}</Text>
                <Text style={s.meta}>
                  <Text style={s.tag}>{item.sku}</Text>
                  {description ? '  ·  ' + description : ''}
                </Text>
              </View>
              <Text style={s.price}>{price}</Text>
            </>
          );
          return (
            <View style={[s.row, s.rule]}>
              {selected ? (
                <View style={[s.row, st.piece]}>{info}</View>
              ) : (
                <Tap
                  label={
                    'Edit ' +
                    itemLabel +
                    ', ' +
                    price +
                    (description ? ', ' + description : '')
                  }
                  onPress={() => edit(item)}
                  style={[s.row, st.piece]}>
                  {info}
                </Tap>
              )}
              <Tap
                label={
                  selected
                    ? 'Remove ' + itemLabel + ' from cart'
                    : 'Add ' + itemLabel + ' to cart'
                }
                onPress={() => toggle(item)}>
                <View style={[st.circle, selected && st.selected]}>
                  <Icon
                    name={selected ? 'check' : 'plus'}
                    color={selected ? 'white' : green}
                    size={21}
                  />
                </View>
              </Tap>
            </View>
          );
        }}
      />
    </>
  );
}

export function Editor({
  form,
  change,
  historical,
  details,
  setDetails,
  remove,
}) {
  const field = (key, label, title, amount = false) => (
    <Field
      label={label}
      title={title}
      amount={amount}
      value={form[key]}
      locked={historical && ['sku', 'name', 'cost'].includes(key)}
      autoCapitalize={key === 'sku' ? 'characters' : 'words'}
      placeholder={key === 'cost' ? '0.00' : undefined}
      onChangeText={value => change({...form, [key]: value})}
    />
  );
  return (
    <ScrollView {...scrollProps} contentContainerStyle={st.form}>
      {historical && (
        <Text style={s.small}>
          Tag, name and cost are locked to a past receipt.
        </Text>
      )}
      {field('sku', 'Unique tag', 'Tag')}
      {field('name', 'Piece name', 'Piece name')}
      <View style={s.wrap}>
        {field('price', 'Asking price ($)', 'Asking price', true)}
        {field('cost', 'Cost ($, optional)', 'Cost (optional)', true)}
      </View>
      <Tap
        label="Brand, size and type"
        expanded={details}
        onPress={() => setDetails(!details)}
        style={[s.row, s.spread]}>
        <Text style={s.name}>Brand, size and type</Text>
        <Icon name="right" color={muted} size={17} open={details} />
      </Tap>
      {details && (
        <>
          {field('brand', 'Brand', 'Brand')}
          <View style={s.wrap}>
            {field('size', 'Size', 'Size')}
            {field('itemType', 'Type', 'Type')}
          </View>
        </>
      )}
      {!!form.original && !historical && (
        <Link danger label="Remove from stock" onPress={remove} />
      )}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  search: {
    marginHorizontal: 22,
    marginBottom: 8,
    flexDirection: 'row',
    gap: 9,
    alignItems: 'center',
    backgroundColor: wash,
    borderRadius: 13,
    paddingLeft: 14,
    minHeight: 48,
  },
  piece: {flex: 1, paddingVertical: 18},
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E7F1EB',
  },
  selected: {backgroundColor: green},
  form: {paddingHorizontal: 22, paddingBottom: 24, gap: 20},
});
