import React, {useMemo, useRef, useState} from 'react';
import {
  FlatList,
  useWindowDimensions,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import TagScan from './TagScan';
import Piece from './Piece';
import {findStock, usd} from '../ledger';
import {
  Button,
  Empty,
  Options,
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
  const [sort, setSort] = useState('Rack order');
  const [sorting, setSorting] = useState(false);
  const matches = useMemo(() => {
    const result = findStock(stock, query);
    if (sort === 'Low first') {
      result.sort((a, b) => a.price - b.price);
    }
    if (sort === 'High first') {
      result.sort((a, b) => b.price - a.price);
    }
    if (sort === 'By tag') {
      result.sort((a, b) => a.sku.localeCompare(b.sku));
    }
    return result;
  }, [stock, query, sort]);
  const asking = useMemo(
    () => matches.reduce((total, item) => total + item.price, 0),
    [matches],
  );
  const compact = width / fontScale < 370;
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
          accessibilityHint="Search by name, tag, brand, type, size, color, condition or notes"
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
      <View style={[s.row, s.spread, st.summary]}>
        <Text style={[s.small, s.flex]}>
          {matches.length} {matches.length === 1 ? 'piece' : 'pieces'} ·{' '}
          {usd(asking).replace(/\.00$/, '')} asking
        </Text>
        <Tap
          label="Sort stock"
          expanded={sorting}
          onPress={() => setSorting(!sorting)}
          style={st.sort}>
          <Icon name="sort" color={green} size={17} />
          <Text style={st.sortText}>{sort}</Text>
        </Tap>
      </View>
      {sorting && (
        <View style={st.sortMenu}>
          <Options
            choices={['Rack order', 'By tag', 'Low first', 'High first']}
            value={sort}
            onSelect={v => {
              setSort(v);
              setSorting(false);
              list.current?.scrollToOffset({offset: 0, animated: false});
            }}
          />
        </View>
      )}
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
          const description = [
            item.brand,
            item.size,
            item.itemType,
            item.color,
            item.condition,
          ]
            .filter(Boolean)
            .join(' · ');
          const itemLabel = item.name + ', ' + item.sku;
          const price = usd(item.price).replace(/\.00$/, '');
          const info = (
            <>
              <View style={s.flex}>
                <Text style={s.name}>{item.name}</Text>
                {!!(item.brand || item.size) && (
                  <Text style={s.meta}>
                    {[item.brand, item.size].filter(Boolean).join(' · ')}
                  </Text>
                )}
                <Text style={st.stockTag}>
                  <Text style={s.tag}>#{item.sku}</Text>
                  {item.condition ? '  /  ' + item.condition : ''}
                </Text>
              </View>
              <Text style={s.price}>{price}</Text>
            </>
          );
          return (
            <View style={[s.row, s.rule, st.line]}>
              {width / fontScale > 295 && (
                <Piece item={item} size={compact ? 42 : 58} />
              )}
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
      paired={
        amount || ['size', 'itemType', 'color', 'condition'].includes(key)
      }
      value={form[key]}
      locked={historical && ['sku', 'name', 'cost'].includes(key)}
      autoCapitalize={key === 'sku' ? 'characters' : 'words'}
      placeholder={key === 'cost' ? '0.00' : undefined}
      onChangeText={value => change({...form, [key]: value})}
    />
  );
  return (
    <ScrollView {...scrollProps} contentContainerStyle={st.form}>
      {!form.original && (
        <TagScan
          form={form}
          apply={suggestions => {
            change({...form, ...suggestions});
            setDetails(true);
          }}
        />
      )}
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
        label="Piece details"
        expanded={details}
        onPress={() => setDetails(!details)}
        style={[s.row, s.spread]}>
        <Text style={s.name}>Piece details</Text>
        <Icon name="right" color={muted} size={17} open={details} />
      </Tap>
      {details && (
        <>
          {field('brand', 'Brand', 'Brand')}
          <View style={s.wrap}>
            {field('size', 'Size', 'Size')}
            {field('itemType', 'Type', 'Type')}
          </View>
          <View style={s.wrap}>
            {field('color', 'Color', 'Color')}
            {field('condition', 'Condition', 'Condition')}
          </View>
          <Field
            label="Fit and wear notes"
            title="Fit and wear notes"
            value={form.notes}
            placeholder="Measurements, repairs, flaws"
            autoCapitalize="sentences"
            onChangeText={notes => change({...form, notes})}
          />
        </>
      )}
      {!!form.original && !historical && (
        <Link danger label="Remove from stock" onPress={remove} />
      )}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  line: {gap: 10},
  summary: {
    marginHorizontal: 22,
    borderBottomWidth: 1,
    borderBottomColor: '#DCD9CB',
    flexWrap: 'wrap',
  },
  stockTag: {color: muted, marginTop: 4, fontSize: 12},
  sort: {flexDirection: 'row', gap: 4},
  sortText: {fontWeight: '600', fontSize: 14, color: green},
  sortMenu: {paddingHorizontal: 20, paddingVertical: 8},
  search: {
    marginHorizontal: 22,
    marginBottom: 2,
    flexDirection: 'row',
    gap: 9,
    alignItems: 'center',
    backgroundColor: wash,
    borderRadius: 13,
    paddingLeft: 14,
    minHeight: 48,
  },
  piece: {flex: 1, paddingVertical: 14, gap: 6},
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E4EAE1',
  },
  selected: {backgroundColor: green},
  form: {paddingHorizontal: 22, paddingBottom: 24, gap: 15},
});
