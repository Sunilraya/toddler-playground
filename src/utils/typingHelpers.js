import { ALPHABET_DATA } from '../data/alphabetData.js'
import { DEFAULT_WORDS } from '../data/defaultWords.js'
import { pickRandomItem, shuffleArray } from './gameHelpers.js'

export const EASY_TYPING_LETTERS = ['A', 'S', 'D', 'F', 'J', 'K', 'L', 'E', 'I', 'O', 'U']
const ALL_LETTERS = ALPHABET_DATA.map((item) => item.upper)

export function getTypingPool(poolMode = 'all') {
  if (poolMode === 'easy') return EASY_TYPING_LETTERS
  return ALL_LETTERS
}

export function pickSingleTypingLetter({ poolMode = 'all', currentIndex = 0, prevLetter = null }) {
  if (poolMode === 'abc') {
    const letter = ALL_LETTERS[currentIndex % ALL_LETTERS.length]
    return { letter, nextIndex: (currentIndex + 1) % ALL_LETTERS.length }
  }
  const pool = getTypingPool(poolMode)
  const letter = pickRandomItem(pool, prevLetter) || 'A'
  return { letter, nextIndex: currentIndex }
}

export function buildMultiLetterSequence({
  sequenceMode = 'mixed',
  length = 3,
  abcCursor = 0,
  prevKey = '',
}) {
  let effectiveMode = sequenceMode
  if (sequenceMode === 'mixed') {
    effectiveMode = Math.random() < 0.65 ? 'words' : 'abc'
  }

  if (effectiveMode === 'words') {
    const targetLen = length >= 4 ? 4 : 3
    const exactMatches = DEFAULT_WORDS.filter(
      (w) => w.word.length === targetLen && w.word !== prevKey
    )
    const fallbackMatches = DEFAULT_WORDS.filter((w) => w.word.length <= 4 && w.word !== prevKey)
    const pool = exactMatches.length > 0 ? exactMatches : fallbackMatches
    const picked = pickRandomItem(pool) || DEFAULT_WORDS[0]
    return {
      letters: picked.word.split(''),
      wordObj: picked,
      nextCursor: abcCursor,
      key: picked.word,
    }
  }

  if (effectiveMode === 'abc') {
    const start = abcCursor % ALL_LETTERS.length
    const letters = []
    for (let i = 0; i < length; i += 1) {
      letters.push(ALL_LETTERS[(start + i) % ALL_LETTERS.length])
    }
    const key = letters.join('')
    return {
      letters,
      wordObj: null,
      nextCursor: (start + length) % ALL_LETTERS.length,
      key,
    }
  }

  // 'random' or 'easy'
  const sourcePool = sequenceMode === 'easy' ? EASY_TYPING_LETTERS : ALL_LETTERS
  const letters = shuffleArray(sourcePool).slice(0, length)
  return {
    letters,
    wordObj: null,
    nextCursor: abcCursor,
    key: letters.join(''),
  }
}
