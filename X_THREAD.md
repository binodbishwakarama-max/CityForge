# CityForge 🏙️✨

A golden-hour, isometric city-simulation running entirely in your browser. No downloads. No installation. Just open and play.

## THE AESTHETIC

Warm papercraft city on a floating slab. Dramatic dusk → night lights. Every building glows amber. Sky gradients shift from morning gold → evening amber → night indigo. Sun/moon phase orb crosses the sky. All sprites procedurally generated (no image assets), cached at SS=1.5 for crisp zoom.

> *This is what "golden-hour diorama" was made for.*

## CORE GAMEPLAY

**Build** — Drag roads, zone residential/commercial/industrial, place parks and trees. Every tile simulation-connected.

**Connect** — Place monorail stations (S1-S5), draft lines with tool (9), press Enter to open. Trains carry commuters, ease roads.

**Manage** — Daily budget: taxes + income − upkeep. Tax rate (0–20%) shifts happiness. Parks boost nearby buildings. Traffic congests busy roads; monorail offers fast alternative.

**Simulate** — Residents commute to work, shoppers visit stores, freight moves on roads. Day/night cycle (120 real seconds = 1 in-game day). Pause (Space), speed (1×/2×/4×), rewind (R).

## KEY FEATURES

| Feature | Detail |
|---------|--------|
| **2 modes** | Starter city (Aurora Bay, $180k, 73 buildings) • Free build (New Haven, $250k, sandbox) |
| **3 save slots** | LocalStorage + autosave (20s + pagehide) • JSON export/import • Versioned (v1) |
| **Rewind** | Snapshot every 2 in-game hours. Auto-pause. Resume or Return to present. Structural edits while rewound retire future. |
| **Responsive UI** | Breaks at 600/820/1040/1140/880px. Toolbar vertical→horizontal. Side panel off-canvas < 1140px. |
| **Zero deps** | Vanilla JS ES modules. Offline-friendly. Node static server (port 5173). System fonts only. |
| **17 Node tests** | All pass: city gen, placement, bulldoze, pathfinding, transit, tax, budget, sandbox, commutes, growth, multi-day soak, snapshots, save/load/export/import, serialization idempotence, sky palette/phase. |

## HOW TO PLAY

1. **Open** https://binodbishwakarama-max.github.io/CityForge/ (or run locally with `npm start`)
2. **New** → Choose starter or free build
3. **Road** (o/drag) → Zone homes/shops/industry next to roads
4. **Station** (s) → Place 2+ → **Line** (l) → Enter to open
5. **Space** = pause • **1/2/4×** = speed • **R** = rewind
6. **Save** (slot 1-3) • **Load** • **Export** JSON • **Import** from file
7. **Tax** slider → adjust happiness vs upkeep
8. **Sandbox** toggle → ignore costs, build freely

## WHAT MOVES THE NUMBERS

- **Homes** fill when residents find beds; workers become available for jobs
- **Shops** need workers nearby + road coverage
- **Industry** needs residents + road coverage
- **Parks** relax nearby buildings → happier, more likely to level up
- **Cars** slow on busy roads; **monorail** gives commuters a faster alternative
- **Money** each day: taxes + business income − upkeep of everything
- **Happiness** → parks, transit coverage, low taxes, low congestion → buildings level up faster

## TECHNICAL

- **Canvas 2D** + procedural sprites (offscreen at SS=1.5)
- **Isometric grid** 32×32 tiles, 64×32 visual
- **Depth-sorted render pipeline**: sky → slab → sim entities → smoke → ambient tint → glow → overlays → vignette
- **Camera**: pan/zoom, world-to-screen `(x-y)*32, (x+y)*16`
- **Snapshot bucket**: `floor(((day-1)*1440+minutes)/120)` every 120 in-game minutes
- **Save format**: versioned JSON, 3 LS slots + autosave

## READY TO PLAY?

```bash
# Play instantly: https://binodbishwakarama-max.github.io/CityForge/

# Or run locally:
git clone https://github.com/binodbishwakarama-max/CityForge.git
cd CityForge
npm start       # http://localhost:5173
npm test        # 17 tests, all pass
```

## FEEDBACK ❤️

Love it? Hate it? Got ideas for water/bridges/disasters? Drop a reply or tweet me @[handle]. This is a one-person weekend project — your encouragement means everything.

---

*CityForge — a living papercraft city that runs in the browser. Build. Connect. Simulate.*