import React, {useMemo, useState} from 'react';
import {FlatList, StyleSheet, Text, View} from 'react-native';
import {report, byPayment, usd, customerReceipt} from '../ledger';
import {Icon, Link, Options, Tap, s, green, muted, scrollProps} from './ui';

function timestamp(created, today) {
  const stamp = new Date(created);
  const hours = stamp.getHours();
  const time =
    (hours % 12 || 12) +
    ':' +
    String(stamp.getMinutes()).padStart(2, '0') +
    (hours < 12 ? ' AM' : ' PM');
  return today ? time : stamp.toLocaleDateString() + ' · ' + time;
}

export default function Sales({
  history,
  today,
  setToday,
  date,
  share,
  voidSale,
}) {
  const [open, setOpen] = useState(null);
  const [breakdown, setBreakdown] = useState(false);
  const sales = useMemo(
    () =>
      today
        ? history.filter(sale => new Date(sale.created).toDateString() === date)
        : history,
    [history, today, date],
  );
  const summary = useMemo(() => report(sales), [sales]);
  return (
    <FlatList
      {...scrollProps}
      contentContainerStyle={s.fill}
      data={sales}
      keyExtractor={sale => String(sale.id)}
      ListHeaderComponent={
        <>
          <Options
            choices={['Today', 'All time']}
            value={today ? 'Today' : 'All time'}
            onSelect={choice => {
              setToday(choice === 'Today');
              setOpen(null);
            }}
          />
          <View style={[a.summary, s.rule]}>
            <Text style={s.small}>Revenue</Text>
            <Text style={a.total} adjustsFontSizeToFit numberOfLines={1}>
              {usd(summary.revenue)}
            </Text>
            <Text style={s.body}>
              {summary.sold} sold · {usd(summary.profit)} gross profit
            </Text>
            {summary.sold > 0 && (
              <>
                <Tap
                  label="Payment breakdown"
                  expanded={breakdown}
                  onPress={() => setBreakdown(!breakdown)}
                  style={[s.row, s.spread, a.breakdown]}>
                  <Text style={s.linkText}>Payment breakdown</Text>
                  <Icon name="right" color={green} size={16} open={breakdown} />
                </Tap>
                {breakdown && (
                  <>
                    {byPayment(sales).map(group => (
                      <View
                        key={group.payment}
                        style={[s.row, s.spread, a.split]}>
                        <Text style={s.body}>
                          {group.payment} · {group.receipts}{' '}
                          {group.receipts === 1 ? 'sale' : 'sales'}
                        </Text>
                        <Text style={s.price}>{usd(group.revenue)}</Text>
                      </View>
                    ))}
                    <Text style={s.small}>Missing costs count as $0.</Text>
                  </>
                )}
              </>
            )}
          </View>
          <Text style={a.receipts}>Receipts</Text>
        </>
      }
      ListEmptyComponent={
        <Text style={s.meta}>
          {today ? 'No sales today' : 'No receipts yet'}
        </Text>
      }
      renderItem={({item: sale}) => {
        const expanded = open === sale.id;
        const title = 'Receipt #' + sale.id;
        const total = sale.lines.reduce((sum, line) => sum + line.price, 0);
        const amount = sale.voided ? 'Voided' : usd(total);
        const time = timestamp(sale.created, today);
        const pieces = sale.lines.length;
        return (
          <View style={s.rule}>
            <Tap
              label={title + ', ' + sale.payment + ', ' + amount + ', ' + time}
              expanded={expanded}
              onPress={() => setOpen(expanded ? null : sale.id)}
              style={[s.row, a.receipt]}>
              <View style={s.flex}>
                <Text style={s.name}>
                  #{sale.id} · {sale.payment}
                </Text>
                <Text style={s.meta}>
                  {time} · {pieces} {pieces === 1 ? 'piece' : 'pieces'}
                </Text>
              </View>
              <Text style={sale.voided ? s.small : s.price}>{amount}</Text>
              <Icon name="right" size={16} open={expanded} color={muted} />
            </Tap>
            {expanded && (
              <View style={a.detail}>
                {sale.lines.map(item => (
                  <View key={item.sku} style={[s.row, s.spread]}>
                    <Text style={s.body}>
                      <Text style={s.tag}>{item.sku}</Text> {item.name}
                    </Text>
                    <Text style={s.body}>{usd(item.price)}</Text>
                  </View>
                ))}
                {sale.cashReceived !== undefined && !sale.voided && (
                  <Text style={s.small}>
                    Cash received {usd(sale.cashReceived)} · Change{' '}
                    {usd(sale.cashReceived - total)}
                  </Text>
                )}
                {!sale.voided && (
                  <View style={[s.wrap, s.spread]}>
                    <Link
                      icon="share"
                      label={'Share receipt #' + sale.id}
                      onPress={() => share(customerReceipt(sale))}
                    />
                    <Link
                      label={'Void #' + sale.id}
                      danger
                      onPress={() => voidSale(sale.id)}
                    />
                  </View>
                )}
              </View>
            )}
          </View>
        );
      }}
    />
  );
}

const a = StyleSheet.create({
  summary: {paddingTop: 26, paddingBottom: 15, gap: 5},
  total: {
    fontSize: 43,
    fontWeight: '600',
    color: green,
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
  },
  breakdown: {marginTop: 7},
  split: {marginBottom: 8},
  receipts: {...s.name, fontSize: 21, marginTop: 24, marginBottom: 4},
  receipt: {paddingVertical: 17},
  detail: {gap: 12, paddingBottom: 12},
});
