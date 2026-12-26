import React from 'react';
import {Image, StyleSheet} from 'react-native';

// Category illustrations, never photos of the actual piece.
const artwork = [
  [/\b(track jacket|windbreaker)\b/i, require('./art/track.png')],
  [/\b(jacket|coat|parka|vest|blazer)\b/i, require('./art/jacket.png')],
  [/\b(jeans|denim|501)\b/i, require('./art/jeans.png')],
  [/\b(pants|trousers|chinos|shorts)\b/i, require('./art/pants.png')],
  [/\b(jersey)\b/i, require('./art/jersey.png')],
  [/\b(hoodie|pullover|sweatshirt)\b/i, require('./art/hoodie.png')],
  [/\b(tee|t[ -]?shirt)\b/i, require('./art/tee.png')],
  [/\b(shirt|henley|flannel|sweater)\b/i, require('./art/shirt.png')],
  [
    /\b(shoes?|sneakers?|boots?|jordan|dunk|trainers?)\b/i,
    require('./art/shoe.png'),
  ],
  [/\b(cap|hat|beanie)\b/i, require('./art/hat.png')],
];
export default function Piece({item, size = 57}) {
  const key = [item.itemType, item.name].join(' ');
  const source =
    artwork.find(([pattern]) => pattern.test(key))?.[1] ||
    require('./art/tag.png');
  return (
    <Image
      accessible={false}
      source={source}
      style={[styles.art, {width: size, height: size}]}
    />
  );
}
const styles = StyleSheet.create({art: {borderRadius: 12}});
