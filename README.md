# CityForge

**CityForge** is a golden-hour, isometric city-simulation game that runs entirely in the browser. Build roads, zone neighborhoods (residential, commercial, industrial), place parks and trees, connect monorail lines, and watch residents live, commute, and thrive.

![CityForge golden-hour diorama](https://raw.githubusercontent.com/binodbishwakarama-max/CityForge/main/screenshot.png)

**▶ Play now:** https://binodbishwakarama-max.github.io/CityForge/

> *Warm papercraft city on a floating slab, dramatic dusk/night lights.*

---

## Quick start

**Play online:** https://binodbishwakarama-max.github.io/CityForge/

Or run locally — zero dependencies, no build step:

```bash
npm start   # serves http://localhost:5173
npm test    # 17 tests, all pass
```

---

## Game modes

| Mode | Funds | Description |
|------|-------|-------------|
| **Starter city** | $180,000 | Pop 653 → 688, 73 buildings. Learn the basics. |
| **Free build** | $250,000 | Empty plot, sandbox funds toggled on. Start with `New Haven`. |

Sandbox mode (`Set Sandbox funds`) ignores costs and the daily budget — build freely in any city.

---

## Controls

### UI

- **New city** — `New` button or press `N` → choose starter or free build.
- **Save** — `Save` button saves to one of 3 localStorage slots; autosave every 20s + on pagehide.
- **Load** — `Load` button shows slot metadata; click to load, or **Export** JSON, **Import** from a JSON file.
- **Panel** — `Pulse` button (`⧉`) toggles the right-side panel off-canvas (hidden < 1140px, shows when `#btnPanel` adds `body.panel-open`).
- **Help** — `Help` button opens modal with keybindings and gameplay overview.

### Camera

- **Zoom** — `+` / `-` buttons, `Home` (reset), scroll wheel.
- **Pan** — click-drag canvas middle, or arrow keys (← ↑ → ↓).

### Build tools (left toolbar)

| Tool | Key | Description |
|------|-----|-------------|
| 🏠 Residential | `r` | Homes. Grows when connected to roads & jobs. |
| 🏪 Commercial | `c` | Shops. Needs road coverage & nearby workers. |
| 🏭 Industrial | `i` | Factories. Needs road coverage & nearby residents. |
| 🌲 Tree | `t` | Decorative. Fits on any grass tile. |
| 🌳 Park | `p` | Relaxes nearby buildings. Needs grass. |
| 🛣️ Road | `o` / click-drag | Streets. Commuters & freight travel connected roads. Congestion slows traffic. |
| ⚡ Station | `s` | Monorail stop. Connects two+ stations with a line. |
| 📍 Line | `l` | Draft a monorail line between stations. Press **Enter** to open. |

### Zoning

- Place a road tile first. Buildings can only be placed adjacent to a road side (N, E, S, W).
- Hover a tile — if the hint pill says **"Needs a road beside it"**, place a road first.
- Right-click canvas to pan while dragging roads.

### Speed & pause

- **Space** — pause/resume.
- **1× / 2× / 4×** — speed buttons.
- **R** — rewind to last snapshot (auto-pause; banner appears).

### Tax

- Adjust the tax rate slider (0–20%). Higher rate → higher upkeep → happier residents (diminishing returns).

---

## Simulation

- **In-game day = 120 real seconds** at 1× speed (`MINUTES_PER_REAL_SECOND = 12`).
- **Snapshot bucket** — every 120 in-game minutes (`SNAPSHOT_MINUTES = 120`, `MAX_SNAPSHOTS = 72`). Session snapshot stack; structural edits while rewound retire the future.
- **Rewind** — `R` key or `Rewind` banner. Auto-pause. **Resume** returns to the present timeline; **Return to present** discards the rewound stack.
- **Population** — grows as buildings connect to roads and jobs. Commuter/shopper trips appear daytime.
- **Finances** — daily budget: income (land value + taxes + line ridership) − upkeep (buildings + roads + lines). Bankruptcy ends the game.
- **Happiness** — affected by tax rate, transit coverage, park proximity. Displayed as percentage in the HUD.

---

## Save & load

- **3 localStorage slots** + **autosave** (every 20s + pagehide/visibilitychange).
- Autosave **skips** while rewound (no live future to save).
- **Versioned** format (`SAVE_VERSION = 1`).
- **Export** — downloads current city as JSON.
- **Import** — upload a CityForge JSON file to restore a city.
- **Thumbnails** — `renderer.thumbnail()` generates a canvas export.

**Save format fields** (key ones):
- `name`, `mode`, `unlimited` (sandbox), `money`
- `tiles` (grid: 0=grass, 1=road, 2=building, 3=station, 4=tree, 5=park)
- `buildings` (zone, x, y, level, active, buildAnim)
- `stations` (id, x, y, num, active, lineIds)
- `lines` (id, colorName, color, stations[], track[], ridershipToday, open)
- `clock` (day, minutes)
- `stats` (population, capacity, jobs, happiness)

---

## Development

All 17 Node.js tests pass (`npm test`):

| Test | What it covers |
|------|---------------|
| Starter city populated, wired and solvent | City gen, budget, connections |
| Free build city empty, unlimited, ringed with nature | Free play, sandbox, nature placement |
| Placement rules: roads, zoning, parks, trees, stations | Validation, grid, station rules |
| Bulldozing refunds 40%, wakes up neighbors | Refund logic, neighbor awareness |
| Bulldozing a station removes it from lines | Station-line topology |
| Pathfinding finds connected roads, reports gaps | Graph traversal |
| Transit lines: cost, construction, trains, removal | Line lifecycle |
| Tax rate clamped, shifts target happiness | Tax system |
| Full day closes budget: income, upkeep, day rollover | Daily ledger |
| Sandbox mode ignores the daily ledger | Unlimited funds |
| Residents commute & freight trips show up daytime | Agent simulation |
| Thriving buildings grow after a day close | Growth & leveling |
| Multi-day soak stays finite, solvent-ish, traffic flows | Long-running simulation |
| Snapshots every two in-game hours match bucket rule | Snapshot system |
| Save slots, autosave, export/import round-trip | Persistence |
| Serialized state stable across save/load cycles | Idempotence |
| Sky palette interpolation & phase names valid all day | Sky/time-of-day |

### Test helpers

- `serializableStateCheck(a, b)` — compares two states key-sorted, ignoring volatile fields: `roadLoad`, `agents`, `events`, `playSeconds`, `statsMinute`, `_roadCount`, `_parkCount`.

### Adding a new feature

1. Add logic to the appropriate `js/core/` module.
2. Add UI bindings in `js/ui/` (tool button, hint, inspector).
3. Add rendering in `js/render/` (sprite, overlay).
4. Add tests in `tests/` using the helper above.
5. Run `npm test` to verify.

---

## File structure

```
CityForge/
├── css/style.css           # Responsive, golden-hour papercraft UI
├── index.html              # DOM skeleton (canvas, toolbar, panels, modals)
├── package.json            # "type": "module", scripts: start / test
├── serve.mjs               # Static server (port 5173)
├── js/
│   ├── main.js             # Entry: camera, input, sim loop, rewind, persistence
│   ├── core/
│   │   ├── constants.js    # TILE, TOOL_DEFS, SNAPSHOT_MINUTES, MAX_SNAPSHOTS
│   │   ├── grid.js         # Tile ops, placement validation, pathfinding
│   │   ├── sim.js          # Daily step, stats, growth, budget
│   │   ├── actions.js      # place/bullze, save/load, sandbox, tax
│   │   ├── citygen.js      # Starter city "Aurora Bay", free-build gen
│   │   └── save.js         # Versioned LS slots, autosave, export/import
│   ├── render/
│   │   ├── renderer.js     # Render pipeline, hitTest, world↔screen, thumbnails
│   │   ├── sprites.js      # Procedural sprites (offscreen canvas, SS=1.5)
│   │   ├── paper.js        # Surface factory, SS constant
│   │   ├── buildings.js    # Building art dims
│   │   ├── industry.js     # Station/industry art dims
│   │   ├── nature.js       # Tree/cloud art dims
│   │   ├── overlays.js     # Ambient tint, glow, vignette
│   │   └── sprites.js      # Sprite drawing (drawSprite, drawGlow)
│   ├── ui/
│   │   ├── ui.js           # UI controller, modal scroll reset, line-tool class
│   │   ├── panels.js       # Toolbar, panel, inspector, hint builders
│   │   └── modals.js       # Welcome / new / save / load / help HTML
│   └── main.js             # (root, re-exports for convenience)
└── tests/
    ├── cityforge.test.js   # 16 test suites
    └── helpers.js          # serializableStateCheck
```

---

## Responsive layout

The UI responds to viewport width:

| Width | Changes |
|-------|---------|
| ≤ 600px | Toolbar vertical row, zoom buttons 4× hidden, help-grid 1×, toasts hidden, stat #3 hidden |
| ≤ 820px | Toolbar horizontal row collapses (36px buttons, 2px gap), zoombar 28px, hint-pill 11px padding |
| ≤ 1040px | Topbar wraps (flex-wrap), brand-card reorders, time-card centers |
| ≤ 1140px | Side panel off-canvas until `#btnPanel` adds `body.panel-open` |
| ≤ 880px height (with min-width 821px) | Toolbar compact (36px buttons, 5px padding), zoombar 28px buttons, 3px padding |

---

## Design direction

**Golden-hour diorama** — warm papercraft city on a floating slab, dramatic dusk/night lights. Sky gradients shift from morning gold → evening amber → night indigo. Buildings emit amber glow after dark. Sun/ moon phase orb moves across the sky. All sprites are procedurally generated (no image assets), cached offscreen at `SS = 1.5` for crisp zoom.

---

## Browser compatibility

- Chrome, Edge, Firefox, Safari (Canvas 2D, ES modules).
- Offline-friendly after first load (localStorage persisted).
- No runtime dependencies — vanilla JS ES modules only.

---

## License

MIT — use freely, modify, redistribute. attribution appreciated.