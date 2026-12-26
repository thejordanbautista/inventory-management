import React, {useRef, useState, useEffect} from 'react';
import {
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {tagSuggestions} from '../tags';
import {readPhoto} from '../readPhoto';
import {Button, Icon, Link, Tap, green, muted, wash, s} from './ui';

const labels = {
  brand: 'Brand',
  name: 'Piece name',
  size: 'Size',
  color: 'Color',
  itemType: 'Type',
};

export default function TagScan({form, apply}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const hints = tagSuggestions(text, form);
  const keys = Object.keys(hints);
  async function scan(camera) {
    Keyboard.dismiss();
    setBusy(true);
    setError('');
    try {
      const result = await readPhoto(camera);
      if (mounted.current && result !== null) {
        setText(result);
      }
    } catch (e) {
      if (mounted.current) {
        setError(e.message || 'Unable to read the tag.');
      }
    } finally {
      if (mounted.current) {
        setBusy(false);
      }
    }
  }
  function close() {
    Keyboard.dismiss();
    setText('');
    setError('');
    setOpen(false);
  }
  return (
    <View style={a.card}>
      <Tap
        label="Read a tag"
        expanded={open}
        disabled={busy}
        onPress={() => (open ? close() : setOpen(true))}
        style={s.row}>
        <Icon name="scan" size={24} color={green} />
        <Text style={[s.name, s.flex]}>Read a tag</Text>
        <Icon name="right" color={green} size={16} open={open} />
      </Tap>
      {open && (
        <View style={a.panel}>
          <Text style={s.small}>
            {Platform.OS === 'web'
              ? 'Paste label text or try an example. The phone app also reads photos.'
              : 'Take a close-up of one label. Text is read on this device.'}
          </Text>
          {Platform.OS === 'web' ? (
            <Link
              label="Try a sample tag"
              onPress={() =>
                setText('Patagonia\nItem: Fleece Jacket\nSize L\nColor: Rust')
              }
            />
          ) : (
            <View style={[s.row, s.spread]}>
              <Button
                small
                label="Camera"
                disabled={busy}
                onPress={() => scan(true)}
              />
              <Link
                label="Choose photo"
                disabled={busy}
                onPress={() => scan(false)}
              />
            </View>
          )}
          {!!error && (
            <Text style={s.error} accessibilityRole="alert">
              {error}
            </Text>
          )}
          {busy ? (
            <Text accessibilityLiveRegion="polite" style={s.body}>
              Reading label…
            </Text>
          ) : (
            <TextInput
              multiline
              maxLength={2000}
              autoCorrect={false}
              editable={!busy}
              accessibilityLabel="Label text"
              placeholder="Or paste the label text"
              placeholderTextColor={muted}
              style={[s.box, a.text]}
              value={text}
              onChangeText={value => {
                setText(value);
                setError('');
              }}
            />
          )}
          {!busy && !!text.trim() && (
            <View style={a.panel}>
              {keys.length ? (
                <>
                  {keys.map(key => (
                    <View style={[s.row, s.spread]} key={key}>
                      <Text style={s.small}>{labels[key]}</Text>
                      <Text style={[s.body, a.value]}>{hints[key]}</Text>
                    </View>
                  ))}
                  <Button
                    label="Fill empty fields"
                    onPress={() => {
                      apply(hints);
                      close();
                    }}
                  />
                </>
              ) : (
                <Text style={s.body}>
                  No matching empty fields. Edit the text or enter details
                  below.
                </Text>
              )}
            </View>
          )}
        </View>
      )}
    </View>
  );
}
const a = StyleSheet.create({
  card: {
    backgroundColor: wash,
    paddingHorizontal: 15,
    paddingVertical: 6,
    borderRadius: 14,
  },
  text: {
    minHeight: 106,
    maxHeight: 130,
    fontSize: 16,
    textAlignVertical: 'top',
    paddingVertical: 12,
    color: green,
  },
  panel: {gap: 12, paddingBottom: 6},
  value: {fontWeight: '600', textAlign: 'right'},
});
