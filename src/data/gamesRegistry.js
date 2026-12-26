export const GAMES_REGISTRY = [
  {
    id: 'counting',
    title: 'Counting Playground',
    shortLabel: 'Counting',
    badge: '1–50',
    description: 'Tap anywhere or press keys to count bright buddies with xylophone notes!',
    accentColor: '#FF6B6B',
    cardBg: '#FFF3F3',
    buddyKey: 'duck',
    defaultSettings: {
      countMax: 10,
      themeFilter: 'all',
      voiceEnabled: true,
      sfxEnabled: true,
    },
    controls: ['countMax', 'themeFilter', 'voice', 'sfx'],
  },
  {
    id: 'abc-explore',
    title: 'Alphabet Explore',
    shortLabel: 'ABC Explore',
    badge: 'A–Z',
    description: 'Pop floating alphabet bubbles to hear letter names, phonics, and buddies!',
    accentColor: '#4CC9F0',
    cardBg: '#EEF9FF',
    buddyKey: 'bus',
    defaultSettings: {
      phonicsEnabled: true,
      voiceEnabled: true,
      sfxEnabled: true,
    },
    controls: ['phonics', 'voice', 'sfx'],
  },
  {
    id: 'abc-match',
    title: 'Big & Baby Match',
    shortLabel: 'ABC Match',
    badge: 'B ↔ b',
    description: 'Match the big uppercase letter to its playful baby lowercase bubble!',
    accentColor: '#9B5DE5',
    cardBg: '#F6EEFF',
    buddyKey: 'owl',
    defaultSettings: {
      phonicsEnabled: true,
      voiceEnabled: true,
      sfxEnabled: true,
    },
    controls: ['phonics', 'voice', 'sfx'],
  },
  {
    id: 'word-builder',
    title: 'Word Builder',
    shortLabel: 'Word Builder',
    badge: '3–4 Letters',
    description: 'Spell real-photo daily words using glowing letter tiles or the keyboard!',
    accentColor: '#06D6A0',
    cardBg: '#EBFFF8',
    buddyKey: 'cow',
    photoPreview: '/images/words/cow.jpg',
    defaultSettings: {
      themeFilter: 'all',
      phonicsEnabled: true,
      voiceEnabled: true,
      sfxEnabled: true,
    },
    controls: ['themeFilter', 'phonics', 'voice', 'sfx', 'customWords'],
  },
]

export const GAMES_MAP = Object.fromEntries(GAMES_REGISTRY.map((g) => [g.id, g]))

export function buildInitialGameSettings() {
  return Object.fromEntries(
    GAMES_REGISTRY.map((g) => [g.id, { ...g.defaultSettings }])
  )
}
