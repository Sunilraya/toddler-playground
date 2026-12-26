# Toddler Learning Playground — Detailed Implementation Plan

> **Agent Handoff Note:** Read this entire document before scaffolding. Build the application as a zero-backend **Vite + React** static SPA. Follow Phases 1–5 in order, keep all audio/visuals 100% self-contained (zero external image/MP3 dependencies), and verify the final build with `npm run build`.

---

## 1. Project Overview & Learning Goals
An interactive, colorful, desktop-first browser game designed for a **2.5-year-old** using a **keyboard and mouse** to playfully learn:
1. **Counting (`1` to `50`)** — with parent-toggleable progressive milestones (`1–10`, `1–20`, `1–30`, `1–50`).
2. **Alphabets (`A–Z` & `a–z`)** — teaching both uppercase and lowercase letters with **both letter names and phonics sounds** spoken aloud.
3. **3–4 Letter Daily Words** — curated starter vocabulary across fruits, animals, vehicles, birds, and everyday life, plus a **Parent Panel Custom Word Manager** to add/remove words anytime.

---

## 2. Core Toddler UX Principles
- **Zero Failure States:** Never show red "X" marks, play harsh buzzers, or penalize mistakes. Stray clicks or wrong keys still produce gentle sparkles, soft pops, or friendly wiggles.
- **Dual Input (Keyboard + Mouse):** Every mode must work seamlessly with both large mouse click targets and keyboard presses.
- **Mash-Safe Debouncing:** Rapid key mashing or double-clicking must be gracefully throttled (e.g., 120–180ms speech debounce + `speechSynthesis.cancel()` on new input) so animations stay smooth and voice audio never queues up endlessly.
- **Clean, Bright Shapes:** Use crisp, friendly inline SVG illustrations with bright primary/pastel colors and smooth CSS/Canvas animations (pop, bounce, float, wiggle, confetti).
- **100% Offline & Self-Contained:** No external CDNs, no external audio files, and no external image URLs that could break.

---

## 3. Tech Stack & Project Structure
- **Framework:** Vite + React (JavaScript / JSX)
- **Styling:** Plain CSS (`global.css` + `animations.css`) with CSS variables
- **Persistence:** Browser `localStorage` (settings + custom words)
- **Audio:** Built-in `window.speechSynthesis` (voice) + `AudioContext` Web Audio API (synthesized SFX & lullaby)
- **Visuals:** Inline SVG components + fullscreen HTML5 `<canvas>` particle system

### Scaffold Command
```bash
npm create vite@latest toddler-playground -- --template react
cd toddler-playground
npm install
```

### Target Folder Structure
```text
toddler-playground/
├── index.html
├── package.json
├── vite.config.js
├── plan.md
└── src/
    ├── main.jsx
    ├── App.jsx                    # Root layout, mode router, fullscreen & sleepy moon overlays
    ├── styles/
    │   ├── global.css             # Toddler-proof CSS locks, bright theme, Parent Panel styles
    │   └── animations.css         # Pop, bounce, wiggle, zoom, float, sleepy moon transitions
    ├── data/
    │   ├── alphabetData.js        # A–Z / a–z data, phonics cues, paired theme words & SVG keys
    │   └── defaultWords.js        # Curated 3–4 letter starter words by category
    ├── hooks/
    │   ├── useFullscreenLock.js   # Fullscreen API, Esc pause screen, keyboard/mouse hardening
    │   ├── useAudioEngine.js      # Web Speech API + Web Audio API synthesized SFX & lullaby
    │   ├── useLocalStorage.js     # Persistent settings & custom words wrapper
    │   └── useSleepyMoon.js       # Wind-down timer controller
    ├── components/
    │   ├── StartOverlay.jsx       # Big colorful "PLAY!" / "RESUME" fullscreen gate
    │   ├── ParticleCanvas.jsx     # Fullscreen HTML5 Canvas for confetti, stars, and bubble bursts
    │   ├── SvgBuddy.jsx           # Inline SVG library (fruits, animals, vehicles, birds, daily)
    │   ├── SleepyMoon.jsx         # Cozy starry night lullaby wind-down screen
    │   └── ParentPanel.jsx        # Protected settings drawer + Custom Word Manager
    └── modes/
        ├── CountingMode.jsx       # Mode 1: Counting Playground (1–50)
        ├── AlphabetMode.jsx       # Mode 2: Alphabet Magic (Explore + Big & Baby Match)
        └── WordBuilderMode.jsx    # Mode 3: 3–4 Letter Word Builder
```

---

## 4. Detailed Game Mode Specifications

### Mode 1: Counting Playground (`1` to `50`)
- **Progressive Ceilings (Parent-Toggleable):** `10` (default), `20`, `30`, `50`.
- **Theme Filter (Parent-Toggleable):** `All`, `Fruits`, `Animals`, `Vehicles`, `Birds`.
- **Gameplay Flow:**
  - Clicking anywhere on the play area—or pressing `Space`, `Enter`, or any number key—increments the counter by `1` and spawns a bright, bouncing SVG buddy from the active theme.
  - Displays the current number huge in the center/top of the screen with a pop animation.
  - Plays a rising pentatonic xylophone note (`playPop(count)`) and speaks the number aloud enthusiastically.
  - **Visual Grid/Cluster:** Keep spawned buddies neatly visible on screen (scaling down slightly or arranging in tidy rows/clusters when counting past 10–20 so the screen stays joyful and uncluttered up to 50).
  - **Milestone Celebrations:** Every multiple of `5` and `10` triggers a big Canvas confetti burst, a cheerful fanfare chime, and an encouraging voice line (e.g., *"Yay! Ten!"*).
  - **Round Completion:** Reaching `countMax` plays a grand celebration, pauses briefly (~2.5s), and gently resets to `0` for the next round.

### Mode 2: Alphabet Magic (`A–Z` & `a–z`)
- **Audio Default:** Speaks **both letter name and phonics sound** plus the paired word (e.g., *"B! buh... Bus!"*). Include a toggle in the Parent Panel to switch between *Letter + Phonics* (default) and *Letter Name Only*.
- **Sub-Mode A — Explore Mode (Free Play):**
  - Displays colorful floating alphabet bubbles on screen.
  - Pressing any letter key (`A–Z`) on the keyboard OR clicking a bubble bursts it with confetti, showing **both uppercase and lowercase** (`B b`) huge side-by-side alongside an animated SVG buddy (e.g., **A**pple, **B**us, **C**at, **D**uck, **O**wl, etc.).
  - Speaks the letter, phonics sound, and word.
- **Sub-Mode B — Big & Baby Match Mode:**
  - Displays one large uppercase letter (e.g., `B`) at the top and `3` large, colorful lowercase bubbles below (1 correct match `b`, 2 distractors).
  - Clicking the matching lowercase bubble—or pressing that letter key on the keyboard—zips them together with sparkles, fanfare, and praise, then advances to a new letter.
  - Clicking a non-matching bubble simply gives a gentle wiggle and calmly speaks that letter's name (zero failure penalty).

### Mode 3: 3–4 Letter Word Builder
- **Gameplay Flow:**
  - Picks a word from the active pool (built-in starter words + parent custom words, filtered by theme if applicable).
  - Displays a big, cheerful SVG illustration (or emoji for custom words) at the top, empty letter slots in the middle, and giant clickable letter tiles at the bottom.
  - **Toddler Cue:** The next expected letter tile softly pulses/glows so a 2.5-year-old always knows what to click or type next.
  - Works with both **mouse clicks** on the tiles and **typing the letter** on the keyboard.
  - Each correctly placed letter snaps into its slot with a pop sound and speaks the letter/phonics sound.
  - **Word Completion:** Speaks the full word enthusiastically (e.g., *"C-A-R... Car!"*), fires confetti, and triggers a playful mini-animation (e.g., car zooms across, bird flaps, fruit bounces) before moving to the next word.
- **Custom Word Capability (in Parent Panel):**
  - Parents can add any 3–4 letter word (auto-uppercased, validated to 3–4 letters A–Z).
  - Parents pick a display icon (from built-in SVGs or any emoji) and a card color.
  - Parents can delete custom words or reset to defaults. All custom words persist in `localStorage`.

---

## 5. Curated Starter Word List (3–4 Letters)
| Category | Starter Words |
| :--- | :--- |
| **Fruits** | `FIG`, `KIWI`, `LIME`, `PEAR`, `PLUM` |
| **Animals** | `BEAR`, `CAT`, `COW`, `DOG`, `FISH`, `FROG`, `LION`, `PIG` |
| **Vehicles** | `BOAT`, `BUS`, `CAR`, `JEEP`, `SHIP`, `TAXI`, `VAN` |
| **Birds** | `CROW`, `DOVE`, `DUCK`, `HEN`, `OWL`, `SWAN` |
| **Daily Life** | `BALL`, `BATH`, `BED`, `BOOK`, `CUP`, `HOME`, `MAMA`, `MILK`, `MOON`, `PAPA`, `SHOE`, `STAR`, `SUN` |

---

## 6. Fullscreen Lock & Toddler-Proofing
- **Entering Fullscreen:** Starts behind a big, cheerful **"PLAY! ▶"** overlay (`StartOverlay.jsx`) so the user's click satisfies browser policies for both `document.documentElement.requestFullscreen()` and `AudioContext.resume()`.
- **Exiting Fullscreen (`Esc` Only):**
  - Only the browser-native **`Esc`** key exits fullscreen.
  - Listening to `fullscreenchange`: if fullscreen is exited, immediately pause the game behind a calm **"Paused — RESUME ▶"** overlay so stray clicks don't interact with the game or tabs.
- **Input Hardening:**
  - Block right-click (`contextmenu`).
  - Disable text selection and drag (`user-select: none; -webkit-user-drag: none;`).
  - Prevent default browser actions on `Space`, `Tab`, `Backspace`, `Arrow` keys, and `F1–F12` (except when typing inside Parent Panel `<input>` fields).
  - *Note:* OS-level shortcuts (`Alt+Tab`, `Win/Cmd`) are browser-reserved and cannot be intercepted.

---

## 7. Built-In Audio & Visual Engine (`useAudioEngine.js`)
- **Voice (`window.speechSynthesis`):**
  - Auto-selects the clearest available English voice on the system.
  - Slightly slower rate (`~0.88`) and warm pitch (`~1.12`) for toddler clarity.
  - Cancels stale utterances on rapid input.
- **Synthesized SFX (`Web Audio API`):**
  - `playPop(stepIndex)`: Musical pentatonic xylophone pop (rising pitch for counting).
  - `playFanfare()`: Cheerful 4-note major arpeggio for milestones and completed words.
  - `playGentleWiggle()`: Soft, friendly low-volume boop for non-matching taps.
  - `playLullaby()`: Slow, soft sine-wave lullaby notes for Sleepy Moon mode.
- **Particle Canvas (`ParticleCanvas.jsx`):**
  - Fullscreen transparent `<canvas>` with imperative `burst(x, y, count)` and `twinkle(x, y)` methods for confetti and starry night effects without triggering React re-renders.

---

## 8. Parent Corner & Sleepy Moon Wind-Down
- **Parent Gate:**
  - Hold a subtle corner lock icon (`🔒`, top-right) for **3 full seconds** (with a visual progress ring), OR press **`Ctrl + Shift + P`**.
- **Parent Panel Controls:**
  - **Game Mode:** `1–50 Counting` | `ABC Explore` | `ABC Match` | `Word Builder`
  - **Counting Ceiling:** `1–10` | `1–20` | `1–30` | `1–50`
  - **Theme Filter:** `All` | `Fruits` | `Animals` | `Vehicles` | `Birds`
  - **Audio Toggles:** `Voice ON/OFF`, `Phonics ON/OFF`, `SFX ON/OFF`
  - **Custom Word Manager:** Add 3–4 letter word + icon/emoji picker + list with delete buttons
  - **Sleepy Moon Timer:** `Off` | `10 min` | `15 min` | `20 min` | `30 min` (plus a "Test Sleepy Moon Now" button)
- **Sleepy Moon Wind-Down Sequence (`SleepyMoon.jsx`):**
  - When the timer expires, smoothly cross-fade to a cozy deep-indigo night sky.
  - Display a smiling crescent moon gently floating with soft clouds.
  - Play the synthesized lullaby and softly speak *"Time to rest! Bye-bye!"*.
  - Any subsequent mouse clicks or key presses only spawn quiet, slowly twinkling stars—naturally winding down play without an abrupt cutoff. Parents can reset or exit via the Parent Panel or `Esc`.

---

## 9. Hostinger VPS Deployment Guide
This app builds to pure static files (`dist/`). No Node server or database is needed in production.

### Build Locally
```bash
npm run build
```

### Upload to Hostinger VPS
```bash
rsync -avz --delete dist/ user@your-vps-ip:/var/www/toddler-playground/
```

### Sample Nginx Server Block (`/etc/nginx/sites-available/toddler-playground`)
```nginx
server {
    listen 80;
    server_name play.yourdomain.com;

    root /var/www/toddler-playground;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location ~* \.(js|css|svg|png|ico)$ {
        expires 7d;
        add_header Cache-Control "public, immutable";
    }
}
```
Enable HTTPS with Certbot (`sudo certbot --nginx -d play.yourdomain.com`) so browser Fullscreen and Web Audio APIs behave consistently across all desktop browsers.

---

## 10. Build Milestones & Verification Checklist
- [ ] **Phase 1 — Foundation:** Vite + React scaffold, `global.css`/`animations.css`, `useLocalStorage`, `useFullscreenLock`, `useAudioEngine`, `ParticleCanvas`, `SvgBuddy`, `StartOverlay`, `ParentPanel` shell.
- [ ] **Phase 2 — Counting Playground:** `CountingMode.jsx` with 1–50 progressive ceilings, theme spawning, rising xylophone pitch, and 5/10 milestone confetti.
- [ ] **Phase 3 — Alphabet Magic:** `alphabetData.js` + `AlphabetMode.jsx` (Explore + Big & Baby Match) with dual letter-name + phonics speech.
- [ ] **Phase 4 — Word Builder & Custom Words:** `defaultWords.js` + `WordBuilderMode.jsx` + Custom Word CRUD in `ParentPanel.jsx`.
- [ ] **Phase 5 — Sleepy Moon & Polish:** `useSleepyMoon.js` + `SleepyMoon.jsx`, mash-testing across keyboard and mouse, and clean `npm run build` verification.