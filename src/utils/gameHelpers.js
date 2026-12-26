export function getElementCenter(el) {
  if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  const rect = el.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

export function shuffleArray(items) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function pickRandomInt(min, max, exclude = null) {
  if (min >= max) return min
  const candidates = []
  for (let n = min; n <= max; n += 1) {
    if (n !== exclude) candidates.push(n)
  }
  if (candidates.length === 0) return min
  return candidates[Math.floor(Math.random() * candidates.length)]
}

export function pickRandomItem(items, exclude = null) {
  if (!items || items.length === 0) return null
  const pool = items.length > 1 && exclude ? items.filter((i) => i !== exclude) : items
  return pool[Math.floor(Math.random() * pool.length)]
}
