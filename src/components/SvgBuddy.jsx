import React from 'react'

export const SVG_BUDDY_CATALOG = [
  // Fruits
  { key: 'apple', label: 'Apple', category: 'fruits' },
  { key: 'fig', label: 'Fig', category: 'fruits' },
  { key: 'grape', label: 'Grape', category: 'fruits' },
  { key: 'kiwi', label: 'Kiwi', category: 'fruits' },
  { key: 'lime', label: 'Lime', category: 'fruits' },
  { key: 'pear', label: 'Pear', category: 'fruits' },
  { key: 'plum', label: 'Plum', category: 'fruits' },
  // Animals
  { key: 'bear', label: 'Bear', category: 'animals' },
  { key: 'bunny', label: 'Bunny', category: 'animals' },
  { key: 'cat', label: 'Cat', category: 'animals' },
  { key: 'cow', label: 'Cow', category: 'animals' },
  { key: 'dog', label: 'Dog', category: 'animals' },
  { key: 'elephant', label: 'Elephant', category: 'animals' },
  { key: 'fish', label: 'Fish', category: 'animals' },
  { key: 'frog', label: 'Frog', category: 'animals' },
  { key: 'lion', label: 'Lion', category: 'animals' },
  { key: 'pig', label: 'Pig', category: 'animals' },
  { key: 'whale', label: 'Whale', category: 'animals' },
  { key: 'zebra', label: 'Zebra', category: 'animals' },
  // Vehicles
  { key: 'boat', label: 'Boat', category: 'vehicles' },
  { key: 'bus', label: 'Bus', category: 'vehicles' },
  { key: 'car', label: 'Car', category: 'vehicles' },
  { key: 'jeep', label: 'Jeep', category: 'vehicles' },
  { key: 'ship', label: 'Ship', category: 'vehicles' },
  { key: 'taxi', label: 'Taxi', category: 'vehicles' },
  { key: 'van', label: 'Van', category: 'vehicles' },
  // Birds
  { key: 'crow', label: 'Crow', category: 'birds' },
  { key: 'dove', label: 'Dove', category: 'birds' },
  { key: 'duck', label: 'Duck', category: 'birds' },
  { key: 'hen', label: 'Hen', category: 'birds' },
  { key: 'owl', label: 'Owl', category: 'birds' },
  { key: 'swan', label: 'Swan', category: 'birds' },
  // Daily Life & A-Z Extras
  { key: 'ball', label: 'Ball', category: 'daily' },
  { key: 'bath', label: 'Bath', category: 'daily' },
  { key: 'bed', label: 'Bed', category: 'daily' },
  { key: 'book', label: 'Book', category: 'daily' },
  { key: 'cup', label: 'Cup', category: 'daily' },
  { key: 'home', label: 'Home', category: 'daily' },
  { key: 'igloo', label: 'Igloo', category: 'daily' },
  { key: 'mama', label: 'Mama', category: 'daily' },
  { key: 'milk', label: 'Milk', category: 'daily' },
  { key: 'moon', label: 'Moon', category: 'daily' },
  { key: 'nest', label: 'Nest', category: 'daily' },
  { key: 'papa', label: 'Papa', category: 'daily' },
  { key: 'queen', label: 'Queen', category: 'daily' },
  { key: 'rainbow', label: 'Rainbow', category: 'daily' },
  { key: 'shoe', label: 'Shoe', category: 'daily' },
  { key: 'star', label: 'Star', category: 'daily' },
  { key: 'sun', label: 'Sun', category: 'daily' },
  { key: 'umbrella', label: 'Umbrella', category: 'daily' },
  { key: 'xylophone', label: 'Xylophone', category: 'daily' },
  { key: 'yoyo', label: 'Yo-yo', category: 'daily' },
]

const COUNTING_CATEGORIES = new Set(['fruits', 'animals', 'vehicles', 'birds'])

const CATALOG_MAP = Object.fromEntries(SVG_BUDDY_CATALOG.map((b) => [b.key, b]))

const IRREGULAR_PLURALS = {
  fish: 'fish',
  bus: 'buses',
}

export function getBuddyLabel(key) {
  return (CATALOG_MAP[key]?.label || key || 'buddy').toLowerCase()
}

export function pluralizeBuddy(key, count = 2) {
  const singular = getBuddyLabel(key)
  if (count === 1) return singular
  if (IRREGULAR_PLURALS[key]) return IRREGULAR_PLURALS[key]
  return `${singular}s`
}

export function getBuddiesByTheme(themeFilter = 'all') {
  if (themeFilter === 'all') {
    return SVG_BUDDY_CATALOG.filter((b) => COUNTING_CATEGORIES.has(b.category)).map((b) => b.key)
  }
  const filtered = SVG_BUDDY_CATALOG.filter((b) => b.category === themeFilter).map((b) => b.key)
  return filtered.length > 0 ? filtered : ['star', 'duck', 'apple', 'bus']
}

function CuteFace({ cx = 60, cy = 62, spread = 12, color = '#24305E', cheeks = true }) {
  return (
    <g>
      <circle cx={cx - spread} cy={cy - 4} r="3.8" fill={color} />
      <circle cx={cx + spread} cy={cy - 4} r="3.8" fill={color} />
      <circle cx={cx - spread + 1.2} cy={cy - 5.4} r="1.2" fill="#FFF" />
      <circle cx={cx + spread + 1.2} cy={cy - 5.4} r="1.2" fill="#FFF" />
      {cheeks && (
        <>
          <circle cx={cx - spread - 5} cy={cy + 3} r="4.2" fill="#FF8FA3" opacity="0.55" />
          <circle cx={cx + spread + 5} cy={cy + 3} r="4.2" fill="#FF8FA3" opacity="0.55" />
        </>
      )}
      <path
        d={`M ${cx - 6} ${cy + 4} Q ${cx} ${cy + 11} ${cx + 6} ${cy + 4}`}
        fill="none"
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </g>
  )
}

function renderIllustration(name) {
  switch (name) {
    /* ---------------- FRUITS ---------------- */
    case 'apple':
      return (
        <g>
          <path d="M60 28 Q62 15 70 12" stroke="#6D4C41" strokeWidth="5" strokeLinecap="round" fill="none" />
          <path d="M62 24 Q80 12 85 26 Q72 34 62 24 Z" fill="#4CAF50" />
          <path
            d="M60 32 C42 26, 22 40, 24 66 C26 90, 44 104, 58 98 C60 97, 60 97, 62 98 C76 104, 94 90, 96 66 C98 40, 78 26, 60 32 Z"
            fill="#FF595E"
          />
          <ellipse cx="40" cy="48" rx="6" ry="11" transform="rotate(-20 40 48)" fill="#FF9497" opacity="0.55" />
          <CuteFace cx={60} cy={66} spread={13} />
        </g>
      )

    case 'fig':
      return (
        <g>
          <path d="M60 18 Q64 10 68 12" stroke="#6D4C41" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          <path
            d="M60 20 C67 34, 92 48, 92 72 C92 92, 78 104, 60 104 C42 104, 28 92, 28 72 C28 48, 53 34, 60 20 Z"
            fill="#7B2CBF"
          />
          <ellipse cx="46" cy="56" rx="5" ry="11" transform="rotate(18 46 56)" fill="#C77DFF" opacity="0.45" />
          <CuteFace cx={60} cy={72} spread={12} color="#FFF" cheeks={false} />
        </g>
      )

    case 'grape':
      return (
        <g>
          <path d="M60 22 L60 10" stroke="#6D4C41" strokeWidth="5" strokeLinecap="round" />
          <path d="M60 18 Q78 10 82 22 Q68 28 60 18 Z" fill="#52B788" />
          {[
            [45, 42],
            [60, 40],
            [75, 42],
            [38, 60],
            [53, 58],
            [68, 58],
            [82, 60],
            [46, 76],
            [60, 76],
            [74, 76],
            [53, 92],
            [67, 92],
            [60, 104],
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="12" fill="#9D4EDD" stroke="#7B2CBF" strokeWidth="2" />
          ))}
          <CuteFace cx={60} cy={60} spread={10} color="#FFF" cheeks={false} />
        </g>
      )

    case 'kiwi':
      return (
        <g>
          <ellipse cx="60" cy="62" rx="40" ry="34" fill="#A47148" />
          <ellipse cx="60" cy="62" rx="33" ry="27" fill="#9EF01A" />
          <ellipse cx="60" cy="62" rx="14" ry="11" fill="#E9FF70" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <circle
              key={deg}
              cx={60 + Math.cos((deg * Math.PI) / 180) * 21}
              cy={62 + Math.sin((deg * Math.PI) / 180) * 16}
              r="2.2"
              fill="#24305E"
            />
          ))}
          <CuteFace cx={60} cy={64} spread={9} />
        </g>
      )

    case 'lime':
      return (
        <g>
          <path d="M60 22 Q76 12 82 24 Q68 32 60 22 Z" fill="#2D6A4F" />
          <ellipse cx="60" cy="64" rx="38" ry="32" fill="#52B788" />
          <ellipse cx="44" cy="48" rx="9" ry="5" transform="rotate(-25 44 48)" fill="#B7E4C7" opacity="0.7" />
          <CuteFace cx={60} cy={65} spread={12} />
        </g>
      )

    case 'pear':
      return (
        <g>
          <path d="M60 22 Q63 11 69 10" stroke="#6D4C41" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          <path d="M62 18 Q78 10 80 22 Q68 28 62 18 Z" fill="#40916C" />
          <path
            d="M60 22 C73 22, 76 42, 83 54 C93 68, 92 102, 60 102 C28 102, 27 68, 37 54 C44 42, 47 22, 60 22 Z"
            fill="#C7E84A"
          />
          <CuteFace cx={60} cy={72} spread={12} />
        </g>
      )

    case 'plum':
      return (
        <g>
          <path d="M60 24 L60 12" stroke="#6D4C41" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M60 20 Q76 10 81 22 Q69 29 60 20 Z" fill="#52B788" />
          <circle cx="60" cy="64" r="36" fill="#7209B7" />
          <path d="M60 28 Q54 64 60 100" stroke="#560BAD" strokeWidth="3" fill="none" opacity="0.6" />
          <ellipse cx="44" cy="46" rx="7" ry="11" transform="rotate(-24 44 46)" fill="#B5179E" opacity="0.5" />
          <CuteFace cx={60} cy={65} spread={12} color="#FFF" cheeks={false} />
        </g>
      )

    /* ---------------- ANIMALS ---------------- */
    case 'bear':
      return (
        <g>
          <circle cx="30" cy="34" r="14" fill="#A47148" />
          <circle cx="90" cy="34" r="14" fill="#A47148" />
          <circle cx="30" cy="34" r="8" fill="#E6CCB2" />
          <circle cx="90" cy="34" r="8" fill="#E6CCB2" />
          <circle cx="60" cy="64" r="38" fill="#B07D56" />
          <ellipse cx="60" cy="74" rx="18" ry="14" fill="#E6CCB2" />
          <ellipse cx="60" cy="68" rx="7" ry="5" fill="#4A2C1D" />
          <CuteFace cx={60} cy={60} spread={15} />
        </g>
      )

    case 'bunny':
      return (
        <g>
          <ellipse cx="43" cy="30" rx="10" ry="26" transform="rotate(-10 43 30)" fill="#FFF" stroke="#E2E8F0" strokeWidth="2.5" />
          <ellipse cx="77" cy="30" rx="10" ry="26" transform="rotate(10 77 30)" fill="#FFF" stroke="#E2E8F0" strokeWidth="2.5" />
          <ellipse cx="43" cy="31" rx="5.5" ry="18" transform="rotate(-10 43 31)" fill="#FFCAD4" />
          <ellipse cx="77" cy="31" rx="5.5" ry="18" transform="rotate(10 77 31)" fill="#FFCAD4" />
          <ellipse cx="60" cy="72" rx="34" ry="30" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="2.5" />
          <polygon points="56,72 64,72 60,77" fill="#FF8FAB" />
          <CuteFace cx={60} cy={65} spread={13} />
        </g>
      )

    case 'cat':
      return (
        <g>
          <polygon points="26,52 30,20 52,38" fill="#FF9F1C" />
          <polygon points="94,52 90,20 68,38" fill="#FF9F1C" />
          <polygon points="31,47 33,27 47,39" fill="#FFD6E0" />
          <polygon points="89,47 87,27 73,39" fill="#FFD6E0" />
          <ellipse cx="60" cy="68" rx="38" ry="33" fill="#FFBF69" />
          <polygon points="55,68 65,68 60,74" fill="#FF6B6B" />
          <path d="M22 68 H38 M22 76 H38 M82 68 H98 M82 76 H98" stroke="#8C5319" strokeWidth="2.5" strokeLinecap="round" />
          <CuteFace cx={60} cy={62} spread={15} />
        </g>
      )

    case 'cow':
      return (
        <g>
          <path d="M32 34 Q20 20 34 22" stroke="#FFD166" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M88 34 Q100 20 86 22" stroke="#FFD166" strokeWidth="7" strokeLinecap="round" fill="none" />
          <ellipse cx="24" cy="46" rx="12" ry="8" transform="rotate(-20 24 46)" fill="#2B2D42" />
          <ellipse cx="96" cy="46" rx="12" ry="8" transform="rotate(20 96 46)" fill="#2B2D42" />
          <ellipse cx="60" cy="64" rx="36" ry="34" fill="#FFF" stroke="#D9E2EC" strokeWidth="2" />
          <circle cx="42" cy="44" r="10" fill="#2B2D42" />
          <circle cx="80" cy="54" r="8" fill="#2B2D42" />
          <ellipse cx="60" cy="80" rx="26" ry="18" fill="#FFCAD4" />
          <circle cx="51" cy="77" r="3" fill="#9D4E5D" />
          <circle cx="69" cy="77" r="3" fill="#9D4E5D" />
          <CuteFace cx={60} cy={58} spread={15} cheeks={false} />
        </g>
      )

    case 'dog':
      return (
        <g>
          <ellipse cx="24" cy="64" rx="12" ry="24" transform="rotate(14 24 64)" fill="#8D5524" />
          <ellipse cx="96" cy="64" rx="12" ry="24" transform="rotate(-14 96 64)" fill="#8D5524" />
          <circle cx="60" cy="62" r="35" fill="#E0AC69" />
          <ellipse cx="44" cy="56" rx="10" ry="12" fill="#8D5524" opacity="0.45" />
          <ellipse cx="60" cy="73" rx="16" ry="12" fill="#FDE4CF" />
          <ellipse cx="60" cy="66" rx="7" ry="5" fill="#2B2D42" />
          <path d="M56 78 Q60 88 64 78" fill="#FF6B6B" />
          <CuteFace cx={60} cy={58} spread={15} cheeks={false} />
        </g>
      )

    case 'elephant':
      return (
        <g>
          <ellipse cx="24" cy="60" rx="18" ry="26" fill="#90E0EF" />
          <ellipse cx="96" cy="60" rx="18" ry="26" fill="#90E0EF" />
          <ellipse cx="24" cy="60" rx="11" ry="17" fill="#FFCAD4" />
          <ellipse cx="96" cy="60" rx="11" ry="17" fill="#FFCAD4" />
          <circle cx="60" cy="58" r="32" fill="#48CAE4" />
          <path d="M60 64 Q60 96 76 92 Q84 90 80 82" stroke="#48CAE4" strokeWidth="14" strokeLinecap="round" fill="none" />
          <CuteFace cx={60} cy={56} spread={14} cheeks={false} />
        </g>
      )

    case 'fish':
      return (
        <g>
          <polygon points="84,60 110,38 110,82" fill="#FF9F1C" />
          <path d="M52 28 Q64 14 74 30 Z" fill="#FFBF69" />
          <ellipse cx="56" cy="60" rx="38" ry="28" fill="#4CC9F0" />
          <ellipse cx="62" cy="60" rx="22" ry="20" fill="#90E0EF" opacity="0.45" />
          <circle cx="34" cy="54" r="5" fill="#24305E" />
          <circle cx="36" cy="52" r="1.8" fill="#FFF" />
          <path d="M24 68 Q32 74 40 68" stroke="#24305E" strokeWidth="3" strokeLinecap="round" fill="none" />
        </g>
      )

    case 'frog':
      return (
        <g>
          <circle cx="40" cy="36" r="14" fill="#52B788" />
          <circle cx="80" cy="36" r="14" fill="#52B788" />
          <circle cx="40" cy="36" r="8" fill="#FFF" />
          <circle cx="80" cy="36" r="8" fill="#FFF" />
          <circle cx="40" cy="36" r="4.5" fill="#24305E" />
          <circle cx="80" cy="36" r="4.5" fill="#24305E" />
          <ellipse cx="60" cy="68" rx="40" ry="30" fill="#74C69D" />
          <ellipse cx="60" cy="78" rx="28" ry="15" fill="#D8F3DC" />
          <circle cx="34" cy="68" r="6" fill="#FF8FA3" opacity="0.6" />
          <circle cx="86" cy="68" r="6" fill="#FF8FA3" opacity="0.6" />
          <path d="M44 68 Q60 82 76 68" stroke="#24305E" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </g>
      )

    case 'lion':
      return (
        <g>
          <circle cx="60" cy="60" r="45" fill="#FF7B00" />
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <circle
              key={deg}
              cx={60 + Math.cos((deg * Math.PI) / 180) * 42}
              cy={60 + Math.sin((deg * Math.PI) / 180) * 42}
              r="11"
              fill="#FF7B00"
            />
          ))}
          <circle cx="34" cy="34" r="9" fill="#FFD166" />
          <circle cx="86" cy="34" r="9" fill="#FFD166" />
          <circle cx="60" cy="62" r="30" fill="#FFD166" />
          <polygon points="55,64 65,64 60,70" fill="#9E4710" />
          <CuteFace cx={60} cy={58} spread={12} />
        </g>
      )

    case 'pig':
      return (
        <g>
          <polygon points="28,46 24,20 48,32" fill="#FF8FAB" />
          <polygon points="92,46 96,20 72,32" fill="#FF8FAB" />
          <circle cx="60" cy="64" r="37" fill="#FFB3C6" />
          <ellipse cx="60" cy="70" rx="16" ry="12" fill="#FF758F" />
          <circle cx="54" cy="70" r="3.2" fill="#7A1C37" />
          <circle cx="66" cy="70" r="3.2" fill="#7A1C37" />
          <CuteFace cx={60} cy={54} spread={15} cheeks={false} />
        </g>
      )

    case 'whale':
      return (
        <g>
          <path d="M58 28 Q50 12 40 16 M62 28 Q70 12 80 16" stroke="#90E0EF" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M90 66 Q108 52 108 42 Q96 46 88 58 Z" fill="#0096C7" />
          <path d="M90 66 Q108 80 108 90 Q96 86 88 74 Z" fill="#0096C7" />
          <path d="M18 68 C18 40, 44 30, 66 34 C86 38, 96 54, 92 72 C88 86, 68 92, 46 92 C28 92, 18 82, 18 68 Z" fill="#00B4D8" />
          <path d="M24 76 Q54 70 84 80 Q66 92 46 92 Q30 92 24 76 Z" fill="#CAF0F8" />
          <CuteFace cx={46} cy={60} spread={12} />
        </g>
      )

    case 'zebra':
      return (
        <g>
          <polygon points="34,42 28,18 48,30" fill="#2B2D42" />
          <polygon points="86,42 92,18 72,30" fill="#2B2D42" />
          <ellipse cx="60" cy="64" rx="34" ry="36" fill="#FFFFFF" stroke="#2B2D42" strokeWidth="3" />
          <path d="M32 48 L48 54 M88 48 L72 54 M28 62 L44 65 M92 62 L76 65" stroke="#2B2D42" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="60" cy="82" rx="20" ry="14" fill="#E5E5E5" />
          <CuteFace cx={60} cy={58} spread={13} cheeks={false} />
        </g>
      )

    /* ---------------- VEHICLES ---------------- */
    case 'boat':
      return (
        <g>
          <rect x="57" y="18" width="6" height="58" rx="3" fill="#8D5524" />
          <polygon points="62,20 96,62 62,62" fill="#FF6B6B" />
          <polygon points="57,26 30,62 57,62" fill="#FFD166" />
          <path d="M18 72 H102 L88 94 H32 Z" fill="#4CC9F0" stroke="#259EC4" strokeWidth="3" />
          <path d="M14 98 Q36 90 60 98 T106 98" stroke="#0096C7" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      )

    case 'bus':
      return (
        <g>
          <rect x="14" y="34" width="92" height="50" rx="14" fill="#FFD166" stroke="#E0A82E" strokeWidth="3" />
          <rect x="22" y="42" width="20" height="18" rx="4" fill="#90E0EF" />
          <rect x="48" y="42" width="20" height="18" rx="4" fill="#90E0EF" />
          <rect x="74" y="42" width="24" height="18" rx="4" fill="#90E0EF" />
          <rect x="16" y="68" width="88" height="7" fill="#FF9F1C" />
          <circle cx="36" cy="86" r="11" fill="#2B2D42" />
          <circle cx="36" cy="86" r="5" fill="#EDF2F4" />
          <circle cx="84" cy="86" r="11" fill="#2B2D42" />
          <circle cx="84" cy="86" r="5" fill="#EDF2F4" />
        </g>
      )

    case 'car':
      return (
        <g>
          <path d="M28 56 L40 34 H78 L92 56 Z" fill="#FF6B6B" />
          <rect x="16" y="54" width="88" height="28" rx="12" fill="#FF4D4D" />
          <polygon points="43,38 58,38 58,54 34,54" fill="#CAF0F8" />
          <polygon points="62,38 76,38 85,54 62,54" fill="#CAF0F8" />
          <circle cx="36" cy="84" r="11" fill="#2B2D42" />
          <circle cx="36" cy="84" r="5" fill="#FFF" />
          <circle cx="84" cy="84" r="11" fill="#2B2D42" />
          <circle cx="84" cy="84" r="5" fill="#FFF" />
        </g>
      )

    case 'jeep':
      return (
        <g>
          <rect x="26" y="34" width="60" height="26" rx="6" fill="#06D6A0" />
          <rect x="16" y="54" width="88" height="28" rx="9" fill="#05A87D" />
          <rect x="32" y="40" width="22" height="14" rx="3" fill="#CAF0F8" />
          <rect x="60" y="40" width="20" height="14" rx="3" fill="#CAF0F8" />
          <rect x="10" y="56" width="10" height="20" rx="4" fill="#2B2D42" />
          <circle cx="36" cy="85" r="12" fill="#2B2D42" />
          <circle cx="36" cy="85" r="5" fill="#FFD166" />
          <circle cx="84" cy="85" r="12" fill="#2B2D42" />
          <circle cx="84" cy="85" r="5" fill="#FFD166" />
        </g>
      )

    case 'ship':
      return (
        <g>
          <rect x="44" y="20" width="12" height="24" rx="3" fill="#FF6B6B" />
          <rect x="64" y="24" width="12" height="20" rx="3" fill="#FF9F1C" />
          <rect x="32" y="42" width="56" height="24" rx="6" fill="#FFF" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="46" cy="54" r="5" fill="#4CC9F0" />
          <circle cx="60" cy="54" r="5" fill="#4CC9F0" />
          <circle cx="74" cy="54" r="5" fill="#4CC9F0" />
          <path d="M14 66 H106 L92 92 H28 Z" fill="#1D3557" />
          <path d="M12 96 Q36 88 60 96 T108 96" stroke="#4CC9F0" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      )

    case 'taxi':
      return (
        <g>
          <rect x="50" y="26" width="20" height="10" rx="4" fill="#2B2D42" />
          <path d="M28 56 L40 36 H80 L92 56 Z" fill="#FFD166" />
          <rect x="16" y="54" width="88" height="28" rx="12" fill="#FFC300" />
          <polygon points="43,40 58,40 58,54 34,54" fill="#CAF0F8" />
          <polygon points="62,40 77,40 86,54 62,54" fill="#CAF0F8" />
          <rect x="26" y="64" width="68" height="7" fill="#2B2D42" strokeDasharray="8 6" />
          <circle cx="36" cy="84" r="11" fill="#2B2D42" />
          <circle cx="36" cy="84" r="5" fill="#FFF" />
          <circle cx="84" cy="84" r="11" fill="#2B2D42" />
          <circle cx="84" cy="84" r="5" fill="#FFF" />
        </g>
      )

    case 'van':
      return (
        <g>
          <path d="M20 40 C20 32, 26 28, 36 28 H80 C92 28, 102 42, 104 58 V78 C104 82, 100 84, 96 84 H24 C20 84, 16 80, 16 74 V44 Z" fill="#9B5DE5" />
          <rect x="26" y="38" width="26" height="18" rx="4" fill="#CAF0F8" />
          <polygon points="58,38 78,38 92,56 58,56" fill="#CAF0F8" />
          <circle cx="36" cy="85" r="11" fill="#2B2D42" />
          <circle cx="36" cy="85" r="5" fill="#FFF" />
          <circle cx="84" cy="85" r="11" fill="#2B2D42" />
          <circle cx="84" cy="85" r="5" fill="#FFF" />
        </g>
      )

    /* ---------------- BIRDS ---------------- */
    case 'crow':
      return (
        <g>
          <ellipse cx="60" cy="68" rx="28" ry="26" fill="#2B2D42" />
          <circle cx="60" cy="40" r="20" fill="#2B2D42" />
          <ellipse cx="36" cy="68" rx="12" ry="18" transform="rotate(15 36 68)" fill="#4A4E69" />
          <ellipse cx="84" cy="68" rx="12" ry="18" transform="rotate(-15 84 68)" fill="#4A4E69" />
          <polygon points="54,44 66,44 60,55" fill="#FF9F1C" />
          <circle cx="51" cy="36" r="3.5" fill="#FFF" />
          <circle cx="69" cy="36" r="3.5" fill="#FFF" />
          <circle cx="51" cy="36" r="1.8" fill="#000" />
          <circle cx="69" cy="36" r="1.8" fill="#000" />
        </g>
      )

    case 'dove':
      return (
        <g>
          <path d="M26 52 Q16 32 42 40 Q52 46 54 60 Z" fill="#E2E8F0" />
          <ellipse cx="62" cy="68" rx="28" ry="22" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="74" cy="42" r="16" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <polygon points="88,42 100,46 88,50" fill="#FFBF69" />
          <circle cx="78" cy="39" r="3" fill="#24305E" />
          <path d="M96 48 Q106 54 108 42" stroke="#52B788" strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
      )

    case 'duck':
      return (
        <g>
          <ellipse cx="58" cy="72" rx="32" ry="24" fill="#FFD166" />
          <circle cx="72" cy="42" r="20" fill="#FFD166" />
          <ellipse cx="52" cy="72" rx="16" ry="11" fill="#F4A261" opacity="0.6" />
          <ellipse cx="94" cy="44" rx="12" ry="6" fill="#FF7B00" />
          <circle cx="76" cy="38" r="3.8" fill="#24305E" />
          <circle cx="77" cy="36.5" r="1.2" fill="#FFF" />
        </g>
      )

    case 'hen':
      return (
        <g>
          <path d="M52 20 Q60 10 66 20 Q74 12 76 24 Z" fill="#FF595E" />
          <ellipse cx="56" cy="70" rx="32" ry="26" fill="#F4A261" />
          <circle cx="66" cy="42" r="20" fill="#F4A261" />
          <ellipse cx="48" cy="72" rx="16" ry="12" fill="#E76F51" />
          <polygon points="84,40 96,45 84,50" fill="#FFD166" />
          <ellipse cx="78" cy="54" rx="4" ry="6" fill="#FF595E" />
          <circle cx="72" cy="38" r="3.5" fill="#24305E" />
        </g>
      )

    case 'owl':
      return (
        <g>
          <polygon points="32,36 28,16 48,28" fill="#8D5524" />
          <polygon points="88,36 92,16 72,28" fill="#8D5524" />
          <ellipse cx="60" cy="64" rx="34" ry="36" fill="#A47148" />
          <ellipse cx="60" cy="76" rx="22" ry="20" fill="#FDE4CF" />
          <circle cx="46" cy="48" r="13" fill="#FFF" />
          <circle cx="74" cy="48" r="13" fill="#FFF" />
          <circle cx="46" cy="48" r="6" fill="#24305E" />
          <circle cx="74" cy="48" r="6" fill="#24305E" />
          <polygon points="55,54 65,54 60,64" fill="#FF9F1C" />
        </g>
      )

    case 'swan':
      return (
        <g>
          <ellipse cx="54" cy="76" rx="32" ry="20" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <path d="M74 74 C86 58, 72 34, 82 28 C90 24, 96 30, 92 38" stroke="#FFFFFF" strokeWidth="12" strokeLinecap="round" fill="none" />
          <path d="M74 74 C86 58, 72 34, 82 28 C90 24, 96 30, 92 38" stroke="#E2E8F0" strokeWidth="2" strokeLinecap="round" fill="none" />
          <polygon points="92,32 104,35 92,39" fill="#FF9F1C" />
          <circle cx="86" cy="31" r="2.6" fill="#24305E" />
          <path d="M18 96 Q44 90 68 96 T104 96" stroke="#4CC9F0" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      )

    /* ---------------- DAILY & A-Z ---------------- */
    case 'ball':
      return (
        <g>
          <circle cx="60" cy="60" r="40" fill="#FF6B6B" />
          <path d="M60 20 A40 40 0 0 1 60 100 A22 40 0 0 0 60 20 Z" fill="#FFD166" />
          <path d="M60 20 A40 40 0 0 0 60 100 A22 40 0 0 1 60 20 Z" fill="#4CC9F0" />
          <circle cx="60" cy="60" r="40" fill="none" stroke="#FFF" strokeWidth="3" />
        </g>
      )

    case 'bath':
      return (
        <g>
          <circle cx="40" cy="38" r="12" fill="#CAF0F8" />
          <circle cx="58" cy="34" r="15" fill="#FFF" stroke="#90E0EF" strokeWidth="2" />
          <circle cx="76" cy="38" r="12" fill="#CAF0F8" />
          <circle cx="48" cy="22" r="7" fill="#90E0EF" opacity="0.7" />
          <path d="M20 52 H100 C100 82, 86 92, 60 92 C34 92, 20 82, 20 52 Z" fill="#4CC9F0" />
          <rect x="14" y="48" width="92" height="10" rx="5" fill="#90E0EF" />
          <line x1="34" y1="90" x2="30" y2="102" stroke="#FFD166" strokeWidth="6" strokeLinecap="round" />
          <line x1="86" y1="90" x2="90" y2="102" stroke="#FFD166" strokeWidth="6" strokeLinecap="round" />
        </g>
      )

    case 'bed':
      return (
        <g>
          <rect x="16" y="34" width="12" height="64" rx="5" fill="#8D5524" />
          <rect x="92" y="54" width="12" height="44" rx="5" fill="#8D5524" />
          <rect x="24" y="64" width="72" height="22" rx="6" fill="#4CC9F0" />
          <rect x="26" y="50" width="24" height="14" rx="6" fill="#FFF" stroke="#CBD5E1" strokeWidth="2" />
          <rect x="46" y="54" width="48" height="24" rx="8" fill="#FF8FAB" />
          <rect x="16" y="80" width="88" height="10" rx="4" fill="#A47148" />
        </g>
      )

    case 'book':
      return (
        <g>
          <path d="M18 30 Q40 24 60 36 Q80 24 102 30 V88 Q80 82 60 94 Q40 82 18 88 Z" fill="#4CC9F0" />
          <path d="M24 34 Q42 29 58 39 V87 Q42 78 24 83 Z" fill="#FFF" />
          <path d="M96 34 Q78 29 62 39 V87 Q78 78 96 83 Z" fill="#FFF8E7" />
          <line x1="32" y1="48" x2="50" y2="51" stroke="#FF6B6B" strokeWidth="4" strokeLinecap="round" />
          <line x1="32" y1="60" x2="50" y2="63" stroke="#9B5DE5" strokeWidth="4" strokeLinecap="round" />
          <circle cx="79" cy="58" r="9" fill="#FFD166" />
        </g>
      )

    case 'cup':
      return (
        <g>
          <path d="M84 46 C102 46, 102 74, 84 74" stroke="#FF6B6B" strokeWidth="9" strokeLinecap="round" fill="none" />
          <path d="M30 38 H86 L78 92 C77 96, 72 98, 58 98 C44 98, 39 96, 38 92 Z" fill="#FF8585" />
          <ellipse cx="58" cy="38" rx="28" ry="8" fill="#FFD6E0" />
          <CuteFace cx={58} cy={68} spread={11} color="#FFF" cheeks={false} />
        </g>
      )

    case 'home':
      return (
        <g>
          <rect x="74" y="24" width="12" height="22" rx="3" fill="#FF9F1C" />
          <rect x="26" y="54" width="68" height="44" rx="6" fill="#FFF3B0" stroke="#F4A261" strokeWidth="3" />
          <polygon points="14,58 60,20 106,58" fill="#FF6B6B" />
          <rect x="50" y="68" width="20" height="30" rx="10" fill="#8D5524" />
          <circle cx="38" cy="70" r="8" fill="#90E0EF" stroke="#4CC9F0" strokeWidth="2.5" />
          <circle cx="82" cy="70" r="8" fill="#90E0EF" stroke="#4CC9F0" strokeWidth="2.5" />
        </g>
      )

    case 'igloo':
      return (
        <g>
          <path d="M16 90 C16 44, 42 28, 60 28 C78 28, 104 44, 104 90 Z" fill="#E0FBFC" stroke="#98C1D9" strokeWidth="3" />
          <path d="M26 60 H94 M20 75 H100 M60 28 V60 M40 42 V75 M80 42 V75" stroke="#98C1D9" strokeWidth="2.5" />
          <path d="M44 90 V66 C44 56, 76 56, 76 66 V90 Z" fill="#3D5A80" />
          <rect x="12" y="88" width="96" height="10" rx="5" fill="#FFF" />
        </g>
      )

    case 'mama':
      return (
        <g>
          <circle cx="60" cy="52" r="32" fill="#5C3D2E" />
          <circle cx="60" cy="58" r="24" fill="#FFD7BA" />
          <path d="M36 52 Q60 32 84 52" fill="#5C3D2E" />
          <path d="M34 98 C34 80, 86 80, 86 98 Z" fill="#F15BB5" />
          <path d="M60 88 C55 82, 48 87, 60 95 C72 87, 65 82, 60 88 Z" fill="#FFF" />
          <CuteFace cx={60} cy={60} spread={10} />
        </g>
      )

    case 'milk':
      return (
        <g>
          <polygon points="36,34 60,18 84,34" fill="#90E0EF" />
          <rect x="36" y="34" width="48" height="64" rx="8" fill="#FFFFFF" stroke="#4CC9F0" strokeWidth="4" />
          <rect x="36" y="52" width="48" height="26" fill="#4CC9F0" opacity="0.25" />
          <CuteFace cx={60} cy={66} spread={10} />
        </g>
      )

    case 'moon':
      return (
        <g>
          <path
            d="M74 22 C44 22, 24 44, 26 70 C28 92, 52 104, 78 96 C58 94, 48 76, 52 56 C55 40, 64 29, 74 22 Z"
            fill="#FFD166"
          />
          <circle cx="84" cy="34" r="5" fill="#FFF3B0" />
          <circle cx="94" cy="54" r="3.5" fill="#FFF3B0" />
        </g>
      )

    case 'nest':
      return (
        <g>
          <ellipse cx="48" cy="52" rx="11" ry="14" fill="#90E0EF" />
          <ellipse cx="70" cy="52" rx="11" ry="14" fill="#FFCAD4" />
          <ellipse cx="59" cy="56" rx="11" ry="14" fill="#FFF3B0" />
          <path d="M18 60 C18 92, 102 92, 102 60 Z" fill="#A47148" />
          <ellipse cx="60" cy="60" rx="42" ry="12" fill="#8D5524" />
          <path d="M26 68 Q60 78 94 68 M32 78 Q60 86 88 78" stroke="#6F4518" strokeWidth="3" fill="none" />
        </g>
      )

    case 'papa':
      return (
        <g>
          <circle cx="60" cy="48" r="24" fill="#3D2B1F" />
          <circle cx="60" cy="56" r="24" fill="#FFD7BA" />
          <path d="M36 48 Q60 28 84 48" fill="#3D2B1F" />
          <path d="M34 98 C34 80, 86 80, 86 98 Z" fill="#118AB2" />
          <path d="M60 88 C55 82, 48 87, 60 95 C72 87, 65 82, 60 88 Z" fill="#FFD166" />
          <CuteFace cx={60} cy={58} spread={10} />
        </g>
      )

    case 'queen':
      return (
        <g>
          <polygon points="24,84 20,34 44,56 60,26 76,56 100,34 96,84" fill="#FFD166" stroke="#E0A82E" strokeWidth="3" strokeLinejoin="round" />
          <rect x="24" y="78" width="72" height="14" rx="6" fill="#FF9F1C" />
          <circle cx="20" cy="32" r="6" fill="#FF6B6B" />
          <circle cx="60" cy="24" r="7" fill="#9B5DE5" />
          <circle cx="100" cy="32" r="6" fill="#4CC9F0" />
          <circle cx="60" cy="64" r="6" fill="#F15BB5" />
        </g>
      )

    case 'rainbow':
      return (
        <g>
          <path d="M16 86 A44 44 0 0 1 104 86" fill="none" stroke="#FF595E" strokeWidth="10" strokeLinecap="round" />
          <path d="M25 86 A35 35 0 0 1 95 86" fill="none" stroke="#FFCA3A" strokeWidth="10" strokeLinecap="round" />
          <path d="M34 86 A26 26 0 0 1 86 86" fill="none" stroke="#8AC926" strokeWidth="10" strokeLinecap="round" />
          <path d="M43 86 A17 17 0 0 1 77 86" fill="none" stroke="#1982C4" strokeWidth="10" strokeLinecap="round" />
          <circle cx="22" cy="86" r="12" fill="#FFF" />
          <circle cx="98" cy="86" r="12" fill="#FFF" />
        </g>
      )

    case 'shoe':
      return (
        <g>
          <path d="M22 46 H50 L62 66 H92 C100 66, 104 74, 102 82 H20 V46 Z" fill="#FF6B6B" />
          <rect x="18" y="80" width="86" height="12" rx="6" fill="#FFF" stroke="#CBD5E1" strokeWidth="2" />
          <line x1="56" y1="54" x2="66" y2="54" stroke="#FFF" strokeWidth="4" strokeLinecap="round" />
          <line x1="60" y1="62" x2="70" y2="62" stroke="#FFF" strokeWidth="4" strokeLinecap="round" />
        </g>
      )

    case 'star':
      return (
        <g>
          <polygon
            points="60,16 73,44 104,48 81,69 87,100 60,85 33,100 39,69 16,48 47,44"
            fill="#FFD166"
            stroke="#FF9F1C"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <CuteFace cx={60} cy={62} spread={10} />
        </g>
      )

    case 'sun':
      return (
        <g>
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <line
              key={deg}
              x1={60 + Math.cos((deg * Math.PI) / 180) * 34}
              y1={60 + Math.sin((deg * Math.PI) / 180) * 34}
              x2={60 + Math.cos((deg * Math.PI) / 180) * 48}
              y2={60 + Math.sin((deg * Math.PI) / 180) * 48}
              stroke="#FF9F1C"
              strokeWidth="6"
              strokeLinecap="round"
            />
          ))}
          <circle cx="60" cy="60" r="28" fill="#FFD166" />
          <CuteFace cx={60} cy={60} spread={10} />
        </g>
      )

    case 'umbrella':
      return (
        <g>
          <path d="M60 20 V88 C60 98, 46 98, 46 88" stroke="#8D5524" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M16 60 C16 32, 104 32, 104 60 Q90 52 75 60 Q60 52 45 60 Q30 52 16 60 Z" fill="#9B5DE5" />
          <path d="M40 60 C40 36, 80 36, 80 60 Q60 52 40 60 Z" fill="#F15BB5" />
        </g>
      )

    case 'xylophone':
      return (
        <g>
          <rect x="18" y="34" width="12" height="52" rx="6" fill="#FF595E" />
          <rect x="34" y="38" width="12" height="44" rx="6" fill="#FFCA3A" />
          <rect x="50" y="42" width="12" height="36" rx="6" fill="#8AC926" />
          <rect x="66" y="46" width="12" height="28" rx="6" fill="#1982C4" />
          <rect x="82" y="50" width="12" height="20" rx="6" fill="#9B5DE5" />
          <circle cx="96" cy="28" r="7" fill="#FF9F1C" />
          <line x1="72" y1="42" x2="92" y2="30" stroke="#8D5524" strokeWidth="4" strokeLinecap="round" />
        </g>
      )

    case 'yoyo':
      return (
        <g>
          <path d="M60 12 Q68 26 56 38" stroke="#8D5524" strokeWidth="3.5" fill="none" />
          <circle cx="60" cy="64" r="32" fill="#F15BB5" />
          <circle cx="60" cy="64" r="21" fill="#FFD166" />
          <circle cx="60" cy="64" r="9" fill="#4CC9F0" />
        </g>
      )

    default:
      return (
        <g>
          <polygon
            points="60,16 73,44 104,48 81,69 87,100 60,85 33,100 39,69 16,48 47,44"
            fill="#FFD166"
          />
          <CuteFace cx={60} cy={62} spread={10} />
        </g>
      )
  }
}

export default function SvgBuddy({ name = 'star', emoji = '', size = 80, className = '' }) {
  if (emoji) {
    return (
      <span
        className={className}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: size,
          height: size,
          fontSize:
            typeof size === 'number'
              ? Math.round(size * 0.74)
              : 'clamp(4.5rem, 15vh, 8.5rem)',
          lineHeight: 1,
        }}
        aria-hidden="true"
      >
        {emoji}
      </span>
    )
  }

  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      {renderIllustration(name)}
    </svg>
  )
}
