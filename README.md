# 👻 Ghost in the Machine

A stealth sandbox puzzle game where you play a sentient AI possessing IoT devices to escape a secure facility.

## 🚀 How to Run

1. Create a folder called `GhostInTheMachine`
2. Save all the files above into it, preserving the folder structure:
GhostInTheMachine/
├── index.html
├── menu.html
├── game.html
├── css/style.css
├── js/storage.js
├── js/login.js
├── js/menu.js
└── js/game.js
3. Double-click `index.html` — it opens in your browser. Done. No server, no build step.

## 🔐 Login

- **Operator ID:** anything (2+ chars)
- **Access Code:** `ghost`

## 🎮 How to Play

- **Mouse** — Move your ghost
- **Click** a device — Possess it (costs 15 energy)
- **E** — Activate the device's ability
- **Space** — Release possession
- **R** — Restart level

### Devices
| Device | Effect |
|---|---|
| ♨ Coffee Maker | Overheats → triggers nearby sprinkler |
| ≋ Sprinkler | Auto-activates when coffee maker triggers; creates water distraction |
| ❄ Fridge | Opens loudly — lures guards to investigate |
| ⬤ Vacuum | Ride it to move physically (you can be spotted!) |
| ♪ PA System | Broadcasts announcement — all guards converge |
| ◉ Camera | Reveals guard positions (visual pulse) |
| 🚪 Door | Unlocks for 4 seconds |

### Win Condition
Reach the **EXIT** (bottom-right) with at least **20 Chaos** points.

### Lose Condition
A guard's vision cone touches you while you're riding the vacuum.

## 💾 Saving to File Explorer (Windows)

1. Open File Explorer → navigate to where you want the folder
2. Right-click → **New → Folder** → name it `GhostInTheMachine`
3. Inside, create `css` and `js` subfolders the same way
4. Open each file above in Notepad, paste the code, and **Save As** with the exact filename into the correct folder

## 🎨 Tech Stack
- Vanilla HTML5 + CSS3 + JavaScript
- HTML5 Canvas for rendering
- LocalStorage for login + stats persistence
- Zero dependencies, zero build tools, zero cost

## 🧠 Design Notes
- **Emergent gameplay:** Chain coffee → sprinkler → guards distracted → slip past
- **Risk/reward:** Vacuum is fast but dangerous — use it only when path is clear
- **Systemic:** Distractions interact with guard AI, not scripted puzzles
- **Tone:** Cyberpunk UI with quirky device interactions (Untitle Goose Game energy)

Built Dec 2026 · v1.0