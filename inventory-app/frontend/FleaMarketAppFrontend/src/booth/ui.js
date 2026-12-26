import React from 'react';
import {
  Image,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

const icons = {
  sort: require('./icons/sort.png'),
  scan: require('./icons/scan.png'),
  Stock: require('./icons/Stock.png'),
  Cart: require('./icons/Cart.png'),
  Sales: require('./icons/Sales.png'),
  check: require('./icons/check.png'),
  plus: require('./icons/plus.png'),
  close: require('./icons/close.png'),
  mark: require('./icons/mark.png'),
  rack: require('./icons/rack.png'),
  right: require('./icons/right.png'),
  search: require('./icons/search.png'),
  share: require('./icons/share.png'),
};
export const ink = '#20291F',
  green = '#164C3A',
  muted = '#62675E',
  line = '#DAD9CE',
  paper = '#FBF9F2',
  wash = '#EEEDE4',
  negative = '#A6371F';
export function Icon({name, size = 22, color = ink, open = false}) {
  return (
    <Image
      accessible={false}
      source={icons[name]}
      style={[{width: size, height: size, tintColor: color}, open && s.open]}
    />
  );
}

export function Tap({
  label,
  hint,
  onPress,
  disabled = false,
  selected,
  expanded,
  role = 'button',
  style,
  children,
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityRole={role}
      accessibilityState={{disabled, selected, expanded}}
      disabled={disabled}
      onPress={onPress}
      style={({pressed}) => [
        s.target,
        style,
        disabled && s.disabled,
        pressed && s.pressed,
      ]}>
      {children}
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  disabled,
  amount,
  small = false,
  plus = false,
}) {
  return (
    <Tap
      label={amount ? label + ' · ' + amount : label}
      disabled={disabled}
      onPress={onPress}
      style={[s.button, small && s.compact, !!amount && s.spread]}>
      {plus && <Icon name="plus" color="white" size={19} />}
      <Text style={s.buttonLabel}>{label}</Text>
      {!!amount && <Text style={s.buttonLabel}>{amount}</Text>}
    </Tap>
  );
}

export function Link({label, onPress, danger = false, disabled, hint, icon}) {
  return (
    <Tap
      label={label}
      hint={hint}
      onPress={onPress}
      disabled={disabled}
      style={s.link}>
      {!!icon && <Icon name={icon} color={green} size={18} />}
      <Text style={[s.linkText, danger && s.error]}>{label}</Text>
    </Tap>
  );
}

export function Heading({title, count, typing, children}) {
  const {height} = useWindowDimensions();
  if (typing) {
    return (
      <View style={[s.row, s.spread, s.shortHead]}>
        <Text accessibilityRole="header" style={s.name}>
          {title}
        </Text>
        <Link label="Done" onPress={() => Keyboard.dismiss()} />
      </View>
    );
  }
  const compact = height < 710;
  return (
    <View style={[s.head, compact && s.shortHead]}>
      {!compact && (
        <View style={s.brand}>
          <Icon name="mark" size={22} color="#C14C25" />
          <Text style={s.wordmark}>MORE THAN JORDANS</Text>
        </View>
      )}
      <View style={[s.row, s.spread]}>
        <Text accessibilityRole="header" style={s.title}>
          {title}
          {!!count && title !== 'Stock' && (
            <Text style={s.count}>
              {'\u2002'}
              {count}
            </Text>
          )}
        </Text>
        {children}
      </View>
    </View>
  );
}

export function Tabs({page, quantity, go}) {
  return (
    <View style={s.nav}>
      {['Stock', 'Cart', 'Sales'].map(tab => {
        const active = tab === page;
        const badge = tab === 'Cart' && quantity > 0;
        return (
          <Tap
            key={tab}
            label={badge ? 'Cart (' + quantity + ')' : tab}
            role="tab"
            onPress={() => go(tab)}
            selected={active}
            style={s.tab}>
            <View>
              <Icon name={tab} color={active ? green : muted} size={25} />
              {badge && (
                <View style={s.badge}>
                  <Text style={s.badgeText}>{quantity}</Text>
                </View>
              )}
            </View>
            <Text style={[s.tabLabel, active && s.active]}>{tab}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

export function Empty({icon, title, children}) {
  return (
    <View style={s.empty}>
      <Icon name={icon} size={icon === 'rack' ? 94 : 44} color={green} />
      <Text style={s.emptyTitle}>{title}</Text>
      {children}
    </View>
  );
}

export function Options({choices, value, onSelect}) {
  const {width, fontScale} = useWindowDimensions();
  const wrap =
    choices.length > 2 &&
    width / fontScale < (choices[0] === 'Rack order' ? 375 : 285);
  return (
    <View style={s.track}>
      {choices.map(choice => {
        const selected = choice === value;
        return (
          <Tap
            key={choice}
            role="button"
            label={choice}
            selected={selected}
            style={[s.option, wrap && s.wide, selected && s.chosen]}
            onPress={() => onSelect(choice)}>
            <Text style={[s.optionText, selected && s.active]}>{choice}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

export function Field({
  label,
  title,
  value,
  onChangeText,
  amount = false,
  locked = false,
  inline = false,
  paired = false,
  placeholder,
  ...props
}) {
  const {width, fontScale} = useWindowDimensions();
  const digits = Math.max(6, value.length, placeholder?.length || 0);
  const moneyWidth = Math.min(
    width * 0.46,
    Math.max(118, 34 + (18 + digits * 11) * fontScale),
  );
  return (
    <View style={inline ? s.inline : [s.field, paired && s.paired]}>
      {!!title && <Text style={inline ? s.body : s.label}>{title}</Text>}
      <View
        style={[
          s.box,
          inline && s.moneyBox,
          inline && {width: moneyWidth},
          locked && s.locked,
        ]}>
        {amount && <Text style={s.currency}>$</Text>}
        <TextInput
          style={[s.input, inline && s.amount]}
          editable={!locked}
          autoCorrect={false}
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={muted}
          maxLength={amount ? 10 : 80}
          autoCapitalize="words"
          keyboardType={amount ? 'decimal-pad' : 'default'}
          selectTextOnFocus={amount}
          {...props}
        />
      </View>
    </View>
  );
}

export const scrollProps = {
  keyboardShouldPersistTaps: 'handled',
  keyboardDismissMode: 'on-drag',
};
export const s = StyleSheet.create({
  screen: {flex: 1, backgroundColor: paper},
  flex: {flex: 1},
  fill: {flexGrow: 1, paddingHorizontal: 22, paddingBottom: 18},
  row: {flexDirection: 'row', alignItems: 'center', gap: 12},
  spread: {justifyContent: 'space-between'},
  wrap: {flexDirection: 'row', flexWrap: 'wrap', gap: 14},
  shortHead: {paddingHorizontal: 22, paddingTop: 4, paddingBottom: 6},
  head: {paddingHorizontal: 22, paddingTop: 10, paddingBottom: 15, gap: 6},
  brand: {flexDirection: 'row', alignItems: 'center', gap: 5},
  wordmark: {color: green, fontWeight: '800', fontSize: 11, letterSpacing: 1.8},
  title: {
    color: ink,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 37,
    letterSpacing: -1.15,
    fontWeight: '700',
    flexShrink: 1,
  },
  count: {color: muted, fontWeight: '400', fontSize: 22, letterSpacing: -0.4},
  name: {fontSize: 17, letterSpacing: -0.35, color: ink, fontWeight: '600'},
  price: {
    color: ink,
    fontSize: 17,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  body: {color: ink, fontSize: 16, flexShrink: 1},
  small: {color: muted, fontSize: 14},
  label: {fontWeight: '600', color: ink, fontSize: 15},
  meta: {color: muted, fontSize: 14, marginTop: 4},
  tag: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 12,
  },
  target: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  button: {
    backgroundColor: green,
    borderRadius: 14,
    minHeight: 54,
    paddingVertical: 12,
    paddingHorizontal: 20,
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  buttonLabel: {
    color: 'white',
    fontWeight: '600',
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },
  compact: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
    gap: 4,
  },
  disabled: {opacity: 0.48},
  pressed: {opacity: 0.55},
  link: {flexDirection: 'row', gap: 6},
  linkText: {fontSize: 16, fontWeight: '600', color: green},
  error: {color: negative},
  active: {color: green, fontWeight: '700'},
  open: {transform: [{rotate: '90deg'}]},
  nav: {
    backgroundColor: paper,
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: line,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  tab: {flex: 1, minHeight: 54, gap: 3},
  tabLabel: {fontSize: 12, fontWeight: '500', color: muted},
  badge: {
    position: 'absolute',
    left: 16,
    top: -4,
    borderWidth: 1.5,
    borderColor: paper,
    backgroundColor: green,
    minWidth: 20,
    minHeight: 20,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {fontSize: 11, fontWeight: '700', color: 'white'},
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingBottom: 42,
    paddingTop: 24,
  },
  emptyTitle: {
    fontSize: 23,
    color: ink,
    fontWeight: '600',
    letterSpacing: -0.6,
    textAlign: 'center',
    marginBottom: 12,
  },
  track: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: wash,
    borderRadius: 14,
    padding: 3,
    gap: 2,
  },
  option: {flex: 1, paddingVertical: 6, borderRadius: 11},
  wide: {flexBasis: '45%'},
  chosen: {backgroundColor: 'white', borderWidth: 1, borderColor: line},
  optionText: {fontSize: 15, color: muted, fontWeight: '500'},
  field: {gap: 8, minWidth: 125},
  paired: {flexBasis: '45%', flexGrow: 1},
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  box: {
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: line,
    backgroundColor: 'white',
    borderRadius: 12,
    minHeight: 50,
  },
  moneyBox: {minHeight: 46},
  locked: {backgroundColor: wash},
  currency: {fontSize: 16, color: muted, marginRight: 5},
  input: {
    minWidth: 0,
    flex: 1,
    fontSize: 17,
    color: ink,
    paddingVertical: 10,
    paddingHorizontal: 0,
  },
  amount: {
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
    fontWeight: '500',
  },
  footer: {
    paddingVertical: 14,
    paddingHorizontal: 22,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: line,
  },
  rule: {borderBottomWidth: StyleSheet.hairlineWidth, borderColor: line},
});
