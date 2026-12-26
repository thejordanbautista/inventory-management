import React, {useRef} from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Piece from './Piece';
import {quote, usd, payments} from '../ledger';
import {
  Button,
  Empty,
  Field,
  Icon,
  Options,
  Tap,
  s,
  muted,
  scrollProps,
} from './ui';

export default function Checkout({
  lines,
  toggle,
  changePrice,
  bundle,
  setBundle,
  payment,
  setPayment,
  cash,
  setCash,
  go,
  record,
  busy,
}) {
  const {width, fontScale} = useWindowDimensions();
  const scroll = useRef(null);
  const enteringCash = useRef(false);
  // Both the keypad and the compact header resize the checkout.
  function keepTenderVisible() {
    if (enteringCash.current) {
      scroll.current?.scrollToEnd({animated: false});
    }
  }
  if (!lines.length) {
    return (
      <ScrollView {...scrollProps} contentContainerStyle={s.fill}>
        <Empty icon="Cart" title="Your cart is empty">
          <Button label="Browse stock" onPress={() => go('Stock')} />
        </Empty>
      </ScrollView>
    );
  }
  let deal,
    priceError = '';
  try {
    deal = quote(lines, bundle, payment === 'Cash' ? cash : '');
    if (deal.change < 0) {
      priceError = 'Still due · ' + usd(-deal.change);
    }
  } catch (e) {
    priceError = e.message;
  }
  return (
    <>
      <ScrollView
        ref={scroll}
        onLayout={keepTenderVisible}
        {...scrollProps}
        contentContainerStyle={s.fill}>
        {lines.map((item, index) => (
          <View key={item.sku} style={[s.row, s.rule, c.line]}>
            <Tap
              style={c.remove}
              label={'Remove ' + item.name + ', ' + item.sku + ' from cart'}
              onPress={() => toggle(item)}>
              <Icon name="close" size={19} color={muted} />
            </Tap>
            {width / fontScale >= 390 && <Piece item={item} size={41} />}
            <View style={s.flex}>
              <Text style={s.name}>{item.name}</Text>
              <Text style={s.meta}>
                <Text style={s.tag}>{item.sku}</Text>
                {!!deal?.discount &&
                  '  ·  ' + usd(deal.prices[index]) + ' bundled'}
              </Text>
            </View>
            <Field
              inline
              amount
              label={'Price for ' + item.sku}
              value={item.price}
              onChangeText={price => changePrice(item, price)}
            />
          </View>
        ))}
        {lines.length > 1 && (
          <View style={[s.rule, c.group]}>
            <Field
              inline
              amount
              label="Bundle total ($, optional)"
              title="Bundle total"
              placeholder={deal ? (deal.subtotal / 100).toFixed(2) : 'Optional'}
              value={bundle}
              onChangeText={value => {
                setBundle(value);
                setCash('');
              }}
            />
            {deal && !deal.discount && (
              <Text style={s.small}>
                {lines.length} pieces · {usd(deal.subtotal)} subtotal
              </Text>
            )}
            {!!deal?.discount && (
              <Text style={s.small}>
                {usd(deal.subtotal)} subtotal · {usd(deal.discount)} off
              </Text>
            )}
          </View>
        )}
        <View style={c.group}>
          <Text style={s.name}>Payment</Text>
          <Options
            choices={payments}
            value={payment}
            onSelect={method => {
              if (method !== payment) {
                setPayment(method);
                setCash('');
              }
            }}
          />
          {payment === 'Cash' && (
            <Field
              inline
              amount
              label="Cash received ($, optional)"
              title="Cash received"
              onFocus={() => {
                enteringCash.current = true;
                keepTenderVisible();
              }}
              onBlur={() => {
                enteringCash.current = false;
              }}
              placeholder="Exact"
              value={cash}
              onChangeText={setCash}
            />
          )}
        </View>
      </ScrollView>
      <View style={s.footer}>
        {priceError ? (
          <Text accessibilityRole="alert" style={[s.label, s.error]}>
            {priceError}
          </Text>
        ) : deal.change !== null ? (
          <View style={[s.row, s.spread]}>
            <Text style={s.name}>Change</Text>
            <Text style={[s.price, s.active]}>{usd(deal.change)}</Text>
          </View>
        ) : (
          <Text style={[s.small, c.hint]}>
            Collect payment before recording.
          </Text>
        )}
        <Button
          label={priceError ? 'Check amounts' : 'Record sale'}
          amount={!priceError && usd(deal.total)}
          disabled={busy || !!priceError}
          onPress={record}
        />
      </View>
    </>
  );
}

const c = StyleSheet.create({
  remove: {marginLeft: -11},
  line: {paddingVertical: 14, gap: 6},
  group: {paddingVertical: 18, gap: 12},
  hint: {textAlign: 'center'},
});
