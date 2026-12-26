export const ALPHABET_DATA = [
  { upper: 'A', lower: 'a', phonicsSpeak: 'ah', phonicsLabel: 'ah', word: 'Apple', svgKey: 'apple', color: '#FF6B6B' },
  { upper: 'B', lower: 'b', phonicsSpeak: 'buh', phonicsLabel: 'buh', word: 'Bus', svgKey: 'bus', color: '#FF9F1C' },
  { upper: 'C', lower: 'c', phonicsSpeak: 'kuh', phonicsLabel: 'kuh', word: 'Cat', svgKey: 'cat', color: '#06D6A0' },
  { upper: 'D', lower: 'd', phonicsSpeak: 'duh', phonicsLabel: 'duh', word: 'Duck', svgKey: 'duck', color: '#4CC9F0' },
  { upper: 'E', lower: 'e', phonicsSpeak: 'eh', phonicsLabel: 'eh', word: 'Elephant', svgKey: 'elephant', color: '#9B5DE5' },
  { upper: 'F', lower: 'f', phonicsSpeak: 'fuh', phonicsLabel: 'fuh', word: 'Frog', svgKey: 'frog', color: '#F15BB5' },
  { upper: 'G', lower: 'g', phonicsSpeak: 'guh', phonicsLabel: 'guh', word: 'Grape', svgKey: 'grape', color: '#7B2CBF' },
  { upper: 'H', lower: 'h', phonicsSpeak: 'huh', phonicsLabel: 'huh', word: 'Hen', svgKey: 'hen', color: '#FF7B00' },
  { upper: 'I', lower: 'i', phonicsSpeak: 'ih', phonicsLabel: 'ih', word: 'Igloo', svgKey: 'igloo', color: '#00B4D8' },
  { upper: 'J', lower: 'j', phonicsSpeak: 'juh', phonicsLabel: 'juh', word: 'Jeep', svgKey: 'jeep', color: '#05A87D' },
  { upper: 'K', lower: 'k', phonicsSpeak: 'kuh', phonicsLabel: 'kuh', word: 'Kiwi', svgKey: 'kiwi', color: '#65B832' },
  { upper: 'L', lower: 'l', phonicsSpeak: 'luh', phonicsLabel: 'luh', word: 'Lion', svgKey: 'lion', color: '#F77F00' },
  { upper: 'M', lower: 'm', phonicsSpeak: 'mmm', phonicsLabel: 'mmm', word: 'Moon', svgKey: 'moon', color: '#5E60CE' },
  { upper: 'N', lower: 'n', phonicsSpeak: 'nnn', phonicsLabel: 'nnn', word: 'Nest', svgKey: 'nest', color: '#E76F51' },
  { upper: 'O', lower: 'o', phonicsSpeak: 'ow', phonicsLabel: 'ow', word: 'Owl', svgKey: 'owl', color: '#9D6B53' },
  { upper: 'P', lower: 'p', phonicsSpeak: 'puh', phonicsLabel: 'puh', word: 'Pear', svgKey: 'pear', color: '#70B82C' },
  { upper: 'Q', lower: 'q', phonicsSpeak: 'kwuh', phonicsLabel: 'kwuh', word: 'Queen', svgKey: 'queen', color: '#D946EF' },
  { upper: 'R', lower: 'r', phonicsSpeak: 'ruh', phonicsLabel: 'ruh', word: 'Rainbow', svgKey: 'rainbow', color: '#EF476F' },
  { upper: 'S', lower: 's', phonicsSpeak: 'sss', phonicsLabel: 'sss', word: 'Sun', svgKey: 'sun', color: '#F59E0B' },
  { upper: 'T', lower: 't', phonicsSpeak: 'tuh', phonicsLabel: 'tuh', word: 'Taxi', svgKey: 'taxi', color: '#EAB308' },
  { upper: 'U', lower: 'u', phonicsSpeak: 'uh', phonicsLabel: 'uh', word: 'Umbrella', svgKey: 'umbrella', color: '#8B5CF6' },
  { upper: 'V', lower: 'v', phonicsSpeak: 'vvv', phonicsLabel: 'vvv', word: 'Van', svgKey: 'van', color: '#7439BE' },
  { upper: 'W', lower: 'w', phonicsSpeak: 'wuh', phonicsLabel: 'wuh', word: 'Whale', svgKey: 'whale', color: '#0096C7' },
  { upper: 'X', lower: 'x', phonicsSpeak: 'zuh', phonicsLabel: 'zuh', word: 'Xylophone', svgKey: 'xylophone', color: '#EC4899' },
  { upper: 'Y', lower: 'y', phonicsSpeak: 'yuh', phonicsLabel: 'yuh', word: 'Yo-yo', svgKey: 'yoyo', color: '#F43F5E' },
  { upper: 'Z', lower: 'z', phonicsSpeak: 'zzz', phonicsLabel: 'zzz', word: 'Zebra', svgKey: 'zebra', color: '#334155' },
]

export const ALPHABET_MAP = Object.fromEntries(
  ALPHABET_DATA.map((item) => [item.upper, item])
)
