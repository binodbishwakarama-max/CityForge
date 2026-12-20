# CityForge — ready-to-post X thread

> Attach `screenshot.png` to tweet 1. Post in order. Each tweet is under 280 characters.

---

I built a city-simulation game that runs entirely in your browser — no downloads, no install, no account.

Warm papercraft diorama. Golden-hour lighting. A living city that breathes.

Play it free → https://binodbishwakarama-max.github.io/CityForge/ 🧵

---

CityForge is a 32×32 isometric city on a floating slab.

Drag roads. Zone homes, shops & industry. Place parks and trees. Watch commuters actually drive to work, shop, and haul freight across the city you drew.

No image assets — every sprite is drawn procedurally in Canvas 2D.

---

The sky is a character too.

Morning gold → amber afternoon → golden hour → indigo night. Sun and moon track across the dome, stars twinkle, clouds drift, and at dusk every window glows amber.

(1 in-game day = 120 real seconds at 1×)

---

Monorail matters.

Place stations, draft a line (press 9), hit Enter to open it. Trains carry commuters along real track segments, easing congestion on the roads.

Cars slow down on busy streets. Transit keeps the city moving.

---

The city runs a real daily budget:

taxes + business income − upkeep of every road, station and building.

Slide the tax rate (0–20%) for more revenue vs. happier residents. Build parks to lift nearby happiness and nudge buildings to level up.

---

Things you can do:
• Drag roads in one stroke
• Zone res / com / industrial
• Parks, trees & monorail lines
• Inspect any tile
• Save to 3 slots + autosave
• Export / import your city as JSON
• Pause, 1× / 2× / 4× speed
• Rewind history

---

Rewind is my favorite feature.

The sim snapshots itself every 2 in-game hours. Hit R to travel back, inspect, resume from there — or return to the present. Structural edits while rewound retire the future timeline.

Mistakes are cheap. Experiments are fun.

---

Two ways to start:

🏙️ Aurora Bay — a living starter town with 60+ buildings, 5 stations and $180,000

🌱 New Haven — empty plot, $250,000 and sandbox funds to build your own skyline from scratch

---

Under the hood:
• Vanilla JS ES modules, zero runtime deps
• Canvas 2D + offscreen sprite cache at 1.5×
• Depth-sorted render pipeline
• Sim separated from renderer so it runs in Node
• 17 tests, all passing (npm test)
• Versioned save format

---

Everything stays in your browser. No account, no server, no tracking. Your city lives in localStorage and can be exported as JSON anytime.

Works offline once loaded. Desktop-oriented, responsive down to laptop and tablet.

---

Play it now (phone/desktop):
https://binodbishwakarama-max.github.io/CityForge/

Source:
https://github.com/binodbishwakarama-max/CityForge

Would love feedback: what should I add next — water & bridges, disasters, or more transit?
