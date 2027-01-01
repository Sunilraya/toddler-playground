import { useState, useEffect } from 'react'

function createMathChallenge() {
  const a = 3 + Math.floor(Math.random() * 5)
  const b = 2 + Math.floor(Math.random() * 4)
  const answer = a + b
  const distractors = new Set([answer])
  while (distractors.size < 3) {
    const offset = Math.floor(Math.random() * 5) - 2
    const candidate = answer + offset
    if (candidate > 0 && candidate !== answer) {
      distractors.add(candidate)
    }
  }
  return { a, b, answer, choices: [...distractors].sort((x, y) => x - y) }
}

export default function ParentGateDialog({ isOpen, gameTitle, priceInr = 99, onPassed, onClose }) {
  const [challenge, setChallenge] = useState(createMathChallenge)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setChallenge(createMathChallenge())
    setErrorMsg('')
  }, [isOpen])

  if (!isOpen) return null

  const handlePick = (picked) => {
    if (picked === challenge.answer) {
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('kids-parent-gate-ok', '1')
      }
      onPassed()
    } else {
      setErrorMsg('Ask a grown-up to solve the quick sum.')
      setChallenge(createMathChallenge())
    }
  }

  return (
    <div
      className="parent-backdrop gate-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Grown-Up Check"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="gate-dialog">
        <button type="button" className="gate-close-btn" onClick={onClose} aria-label="Close">
          ✕
        </button>
        <div className="gate-emoji" aria-hidden="true">
          🔒
        </div>
        <h2>Unlock {gameTitle || 'All 11 Games'}</h2>
        <p>
          Grown-up check! Tap the right number to open the Unlock Pass page (₹{priceInr}/mo or
          Coupon Code).
        </p>
        <div className="access-gate-question">
          What is {challenge.a} + {challenge.b}?
        </div>
        <div className="access-gate-choices">
          {challenge.choices.map((num) => (
            <button
              key={num}
              type="button"
              className="access-gate-choice-btn"
              onClick={() => handlePick(num)}
            >
              {num}
            </button>
          ))}
        </div>
        {errorMsg && <p className="access-msg error">{errorMsg}</p>}
      </div>
    </div>
  )
}
