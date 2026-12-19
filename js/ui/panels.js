// Pure HTML builders for the left toolbar and right-hand pulse panel.
import {
  TOOL_DEFS, ZONE_LABEL, CAPACITY, UPKEEP, WORKER_RATE, LINE_COLORS, LINE_COLOR_NAMES,
} from '../core/constants.js';
import { tileType, buildingAt, stationAt, getBuilding, getStation, getLine, hasAdjacentRoad, inBounds } from '../core/grid.js';
import { formatMoney, clamp } from '../core/util.js';
import { esc } from './modals.js';

export const TOOL_ICONS = {
  inspect: '<svg viewBox="0 0 24 24"><path d="M5.5 3.5l13 6.2-5.7 2-2.1 5.9z"/><path d="M13 13l5.5 5.5"/></svg>',
  road: '<svg viewBox="0 0 24 24"><path d="M7.5 20.5L10.7 3.5M16.5 20.5L13.3 3.5"/><path d="M12 5.2v2.3M12 10.3v2.6M12 15.6v2.4"/></svg>',
  res: '<svg viewBox="0 0 24 24"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.2v9.3h13v-9.3"/><path d="M10 19.5v-5h4v5"/></svg>',
  com: '<svg viewBox="0 0 24 24"><path d="M4 9.5L5.6 5h12.8L20 9.5"/><path d="M4 9.5c0 1.4 1.1 2.4 2.5 2.4s2.5-1 2.5-2.4c0 1.4 1.1 2.4 2.5 2.4s2.5-1 2.5-2.4c0 1.4 1.1 2.4 2.5 2.4S20 10.9 20 9.5"/><path d="M5.2 12.4v7.1h13.6v-7.1"/><path d="M9.5 19.5v-4.6h4v4.6"/></svg>',
  ind: '<svg viewBox="0 0 24 24"><path d="M3.5 20V10.5l5 3v-3l5 3V8l7 4.5V20z"/><path d="M17.5 8V4h2.2v5.4"/><path d="M13.5 19.5V16h3v3.5"/></svg>',
  park: '<svg viewBox="0 0 24 24"><path d="M7.5 15.5l3.2-4.2H8.4L11 6l2.6 5.3h-2.3l3.2 4.2z"/><path d="M11 15.5V20"/><path d="M3.5 20h17"/><path d="M17.5 20v-4.5M15.5 20v-4.5M15.5 15.5h4v2h-4z"/></svg>',
  tree: '<svg viewBox="0 0 24 24"><path d="M12 3.2a5.8 5.8 0 015.6 7.5c1.4 1 2.1 2.4 1.8 3.9-.3 1.4-1.6 2.4-3.4 2.4H8c-1.8 0-3.1-1-3.4-2.4-.3-1.5.4-2.9 1.8-3.9A5.8 5.8 0 0112 3.2z"/><path d="M12 17v4M9 21h6"/></svg>',
  station: '<svg viewBox="0 0 24 24"><rect x="6" y="3.5" width="12" height="13" rx="3.2"/><path d="M6 10h12M9.2 6.5h5.6"/><path d="M9 16.5l-2 4M15 16.5l2 4"/><path d="M7.5 20.5h9"/></svg>',
  line: '<svg viewBox="0 0 24 24"><circle cx="5" cy="18" r="2.2"/><circle cx="12" cy="6" r="2.2"/><circle cx="19" cy="14.5" r="2.2"/><path d="M5 15.8C9 15 8.2 8.2 12 8.2s3 6.4 7 6.3"/></svg>',
  bulldoze: '<svg viewBox="0 0 24 24"><path d="M4.5 15.5V9.5h5.7l2 3.6h7.3v2.4"/><path d="M6.8 11.6h1.9"/><path d="M3 12.5v5h3.2"/><circle cx="8.3" cy="18" r="2.3"/><circle cx="17.3" cy="18" r="2.3"/><path d="M2.5 21h19"/></svg>',
};

function toolCostLabel(def, showWhenDisabled = false) {
  if (def.id === 'inspect') return '';
  if (def.id === 'bulldoze') return showWhenDisabled ? '40% refund (grass immune)' : '40% refund';
  if (def.id === 'line') return 'from $1,640';
  if (def.cost != null) {
    const money = def.cost.toLocaleString('en-US');
    return showWhenDisabled ? `$${money} (locked while rewound)` : `$${money}`;
  }
  return '';
}

export function toolbarHTML() {
  return TOOL_DEFS.map((def) => {
    const sep = (def.id === 'station' || def.id === 'bulldoze') ? '<div class="tool-sep" aria-hidden="true"></div>' : '';
    const cost = toolCostLabel(def);
    return `${sep}<button class="tool-btn" type="button" data-tool="${def.id}" aria-label="${esc(def.name)}${cost ? ` — ${esc(cost)}` : ''}" aria-pressed="false">
      ${TOOL_ICONS[def.id] || TOOL_ICONS.inspect}
      <span class="tool-key">${def.key}</span>
      <span class="tool-tip">${esc(def.name)}${cost ? `<em>${esc(cost)}</em>` : ''}</span>
    </button>`;
  }).join('');
}

function barRow(label, id, color, initial = '0%') {
  return `<div class="bar-row"><span class="bar-k">${label}</span><div class="bar-track"><div class="bar-fill" id="${id}" style="--bar-col:${color};width:0%"></div></div><span class="bar-v" id="${id}V">0%</span></div>`;
}

export function panelSkeleton() {
  return `
  <section class="p-section" id="secPulse">
    <div class="p-head"><div class="p-title">City pulse</div><div class="p-meta" id="pulseMeta">Day 1</div></div>
    <div class="vitals">
      <div class="vital" id="vPop">
        <div class="vital-k">Residents</div>
        <div class="vital-v"><span id="popBig">0</span><small id="popCap">/ 0</small></div>
        <div class="vital-s"><i id="popBar" style="width:0%"></i></div>
      </div>
      <div class="vital jobs" id="vJobs">
        <div class="vital-k">Jobs filled</div>
        <div class="vital-v"><span id="jobsBig">0</span><small id="jobsCap">/ 0</small></div>
        <div class="vital-s"><i id="jobsBar" style="width:0%"></i></div>
      </div>
      <div class="vital mood" id="vMood">
        <div class="vital-k">Mood</div>
        <div class="vital-v"><span id="happyBig">72</span><small>%</small></div>
        <div class="vital-s"><i id="happyBar" style="width:72%"></i></div>
      </div>
    </div>
    <div class="mood-block">
      <div class="mood-bar"><span class="mood-pin" id="moodPin" style="left:72%"></span></div>
      <div class="mood-legend"><span>Strained</span><span>Content</span><span>Thriving</span></div>
    </div>
    <div class="sub-h"><span>Demand</span><span>Where the city wants to grow</span></div>
    <div class="bars">
      ${barRow('Homes', 'demRes', '#f0a35e')}
      ${barRow('Shops', 'demCom', '#6fd6c4')}
      ${barRow('Industry', 'demInd', '#b59df5')}
    </div>
    <div class="chips">
      <div class="chip-stat" title="Average park access around homes"><i style="--dot:#8fd06a"></i>Parks<b id="covParks">0%</b></div>
      <div class="chip-stat" title="Homes close to a station"><i style="--dot:#6fd6c4"></i>Transit<b id="covTransit">0%</b></div>
      <div class="chip-stat" title="Average pollution load around homes"><i style="--dot:#ef7d6d"></i>Smog<b id="covSmog">0%</b></div>
    </div>
    <div class="trips-line" id="tripsLine">A quiet day so far — trips pick up with the morning rush.</div>
  </section>

  <section class="p-section" id="secBudget">
    <div class="p-head"><div class="p-title">Budget</div><div class="p-meta" id="budgetMeta">Day 1</div></div>
    <div class="money-row"><span class="money-big" id="moneyBig">$180,000</span><span class="money-net flat" id="netPill">First close at midnight</span></div>
    <div class="flow">
      <div class="flow-row"><span class="flow-k">Income</span><div class="flow-track"><i id="flowIncomeBar" style="width:0%"></i></div><span class="flow-v" id="flowIncome">$0</span></div>
      <div class="flow-row expense"><span class="flow-k">Upkeep</span><div class="flow-track"><i id="flowExpenseBar" style="width:0%"></i></div><span class="flow-v" id="flowExpense">$0</span></div>
    </div>
    <div class="flow-note" id="flowNote">No full day yet — the first ledger closes at midnight.</div>
    <div class="control">
      <div class="control-head"><span>Tax rate</span><b id="taxVal">9%</b></div>
      <input class="slider" id="taxSlider" type="range" min="5" max="15" step="1" value="9" aria-label="Tax rate" />
      <div class="range-ends"><span>5% · gentle</span><span>9% · balanced</span><span>15% · heavy</span></div>
      <div class="control-note">Above 9% funds services but nudges happiness down. Below 9% is a small crowd-pleaser.</div>
    </div>
    <div class="switch-row" id="unlimitedRow" role="switch" aria-checked="false" tabindex="0">
      <div class="switch-copy"><b>Sandbox funds</b><span>Ignore costs and the budget — build freely.</span></div>
      <div class="switch" id="unlimitedSwitch"></div>
    </div>
  </section>

  <section class="p-section" id="secTransit">
    <div class="p-head"><div class="p-title">Transit</div><div class="p-meta" id="transitMeta">0 lines</div></div>
    <div class="line-list" id="lineList"></div>
    <button class="mini-link" id="newLineLink" type="button">+ Plan a new line</button>
  </section>

  <section class="p-section" id="secInspector">
    <div class="p-head"><div class="p-title">Inspector</div><div class="p-meta" id="inspMeta"></div></div>
    <div id="inspBody"></div>
  </section>`;
}

function cell(label, value) {
  return `<div class="insp-cell"><span>${label}</span><b>${esc(value)}</b></div>`;
}

function grid2(pairs) {
  return `<div class="insp-grid">${pairs.map(([k, v]) => cell(k, v)).join('')}</div>`;
}

function inspBar(label, pct, color, valueText) {
  const w = clamp(pct, 0, 100);
  return `<div class="insp-bar"><div class="bar-row"><span class="bar-k">${label}</span><div class="bar-track"><div class="bar-fill" style="--bar-col:${color};width:${w.toFixed(1)}%"></div></div><span class="bar-v">${valueText}</span></div></div>`;
}

const TILE_INFO = {
  0: { name: 'Open ground', pill: 'Buildable', cls: 'neutral', color: '#f0a35e' },
  1: { name: 'Road', pill: 'Street', cls: '', color: '#f0a35e' },
  3: { name: 'Pocket park', pill: 'Green', cls: '', color: '#8fd06a' },
  4: { name: 'Tree', pill: 'Green', cls: '', color: '#8fd06a' },
};

function tileHTML(state, x, y) {
  const t = tileType(state, x, y);
  const info = TILE_INFO[t] || { name: 'City tile', pill: 'Tile', cls: 'neutral', color: '#f0a35e' };
  const roadNear = inBounds(x, y) && hasAdjacentRoad(state, x, y);
  let desc;
  if (t === 0) desc = 'Open ground. Homes, shops, industry and stations can go here when a road touches one of the four sides. Parks and trees fit on any open tile.';
  else if (t === 1) desc = 'A street tile. Commuters and freight route along connected roads; busy lanes slow cars and raise congestion. Upkeep is $1.20 a day.';
  else if (t === 3) desc = 'A pocket park. Every home within six tiles gets a happiness lift, and upkeep is $6 a day.';
  else if (t === 4) desc = 'A tree. It adds a small happiness lift to nearby homes and costs $0.25 a day in upkeep.';
  else desc = 'Part of the city fabric.';
  return `
    <div class="insp-title-row"><span class="insp-name">${info.name}</span><span class="insp-pill ${info.cls}">${info.pill}</span></div>
    <div class="insp-desc">${desc}</div>
    ${grid2([['Tile', `${x}, ${y}`], ['Road nearby', roadNear ? 'Yes' : 'No']])}
    <div class="insp-tip">Pick a tool on the left to build here. Hovering tells you when a spot is not valid.</div>`;
}

function buildingHTML(state, b) {
  const cap = CAPACITY[b.zone]?.[b.level] || 0;
  const res = b.zone === 'res';
  const raw = res ? b.occupancy : b.jobsFilled;
  const fill = clamp(raw / Math.max(1, cap), 0, 1);
  const pct = Math.round(fill * 100);
  const upkeep = UPKEEP[b.zone]?.[b.level] || 0;
  const color = b.zone === 'res' ? '#f0a35e' : b.zone === 'com' ? '#6fd6c4' : '#b59df5';
  const desc = res
    ? 'A home. Residents pay taxes when employed and commute to work by car or monorail.'
    : b.zone === 'com'
      ? 'Shops and offices. Every filled job earns business income and gives residents somewhere to work.'
      : 'Industry. It supplies jobs and freight traffic, but pollutes homes within six tiles.';
  const cells = res
    ? [['Residents', `${Math.floor(b.occupancy)} / ${cap}`], ['Workers', `${Math.round(b.occupancy * WORKER_RATE)}`], ['Upkeep', `${formatMoney(upkeep)}/day`], ['Tile', `${b.x}, ${b.y}`]]
    : [['Jobs filled', `${Math.round(b.jobsFilled)} / ${cap}`], ['Open jobs', `${Math.max(0, Math.round(cap - b.jobsFilled))}`], ['Upkeep', `${formatMoney(upkeep)}/day`], ['Tile', `${b.x}, ${b.y}`]];
  let tip;
  if (!b.active) tip = 'No road beside this building, so it is dormant. Draw a road on any of its four sides to wake it up.';
  else if (b.level >= 3) tip = 'Fully grown. Keep demand healthy and the block will keep humming.';
  else if (fill > 0.8) tip = 'Thriving — full and in demand, so it can level up on a good day.';
  else tip = 'Fill it up with residents or workers, keep demand positive and it will level up over time.';
  const pill = b.active ? '<span class="insp-pill">Connected</span>' : '<span class="insp-pill bad">Needs a road</span>';
  return `
    <div class="insp-title-row"><span class="insp-name">${ZONE_LABEL[b.zone]} · Level ${b.level}</span>${pill}</div>
    <div class="insp-desc">${desc}</div>
    ${grid2(cells)}
    ${inspBar(res ? 'Occupancy' : 'Staffing', pct, color, `${pct}%`)}
    <div class="insp-tip">${tip}</div>`;
}

function stationHTML(state, s) {
  const lines = state.lines.filter((l) => (l.stations || []).includes(s.id));
  const waiting = (s.waiting || []).length;
  const names = lines.length ? lines.map((l) => `${l.colorName} Line`).join(', ') : 'None yet';
  const pill = s.active ? '<span class="insp-pill">In service</span>' : '<span class="insp-pill bad">Needs a road</span>';
  let tip;
  if (!s.active) tip = 'A station needs a road on one of its four sides before trains can call here.';
  else if (!lines.length) tip = 'Place a second station, pick the Line tool (9), then click the stations in order and press Enter.';
  else tip = 'Homes within about six tiles count as transit-covered and ride the monorail instead of driving.';
  return `
    <div class="insp-title-row"><span class="insp-name">Station S${s.num}</span>${pill}</div>
    <div class="insp-desc">A monorail stop. It costs $22 a day and collects waiting passengers on its little plaza.</div>
    ${grid2([['Waiting now', String(waiting)], ['Lines', names], ['Upkeep', '$22/day'], ['Tile', `${s.x}, ${s.y}`]])}
    <div class="insp-tip">${tip}</div>`;
}

function lineHTML(state, line) {
  const train = line.train || {};
  const moving = train.state === 'moving';
  const aboard = (train.passengers || []).length;
  const desc = 'An elevated monorail loop. Trains shuttle between its stations carrying commuters and shoppers, easing the roads and lifting transit coverage.';
  return `
    <div class="insp-title-row"><span class="insp-name"><span style="color:${esc(line.color)}">●</span> ${esc(line.colorName)} Line</span><span class="insp-pill">${line.stations.length >= 2 ? 'Running' : 'Incomplete'}</span></div>
    <div class="insp-desc">${desc}</div>
    ${grid2([['Stations', String(line.stations.length)], ['Rides today', String(Math.round(line.ridershipToday || 0))], ['Aboard now', String(aboard)], ['Train', moving ? 'Moving' : 'At a platform']])}
    <button class="btn danger small insp-remove" type="button" data-insp-action="remove-line" data-line-id="${esc(line.id)}">Remove this line</button>
    <div class="insp-tip">Ridership counts reset each morning. Use the Line tool (9) to plan another route.</div>`;
}

// Inspector body for the current selection, or for the hovered tile when nothing is selected.
export function inspectorHTML(state, view) {
  const sel = view.selected;
  let meta = 'Hovering';
  let target = null;
  const NOTHING = '<div class="empty-note">Nothing selected. Click a building, station, line or tile on the diorama.</div>';
  if (sel) {
    meta = 'Selected';
    if (sel.type === 'building') {
      const b = getBuilding(state, sel.id);
      if (b) return { meta, html: buildingHTML(state, b) };
    } else if (sel.type === 'station') {
      const s = getStation(state, sel.id);
      if (s) return { meta, html: stationHTML(state, s) };
    } else if (sel.type === 'line') {
      const l = getLine(state, sel.id);
      if (l) return { meta, html: lineHTML(state, l) };
    } else if (sel.type === 'tile') {
      if (inBounds(sel.x, sel.y)) target = { x: sel.x, y: sel.y };
      else return { meta: '', html: NOTHING };
    }
    if (!target) return { meta: '', html: NOTHING };
  } else if (view.hover && inBounds(view.hover.x, view.hover.y)) {
    target = view.hover;
  }
  if (!target) {
    return { meta: '', html: '<div class="empty-note">Click anything on the diorama to see how it shapes the city — or hover a tile for a quick read.</div>' };
  }
  const t = tileType(state, target.x, target.y);
  if (t === 2) {
    const b = buildingAt(state, target.x, target.y);
    if (b) return { meta, html: buildingHTML(state, b) };
  }
  if (t === 5) {
    const s = stationAt(state, target.x, target.y);
    if (s) return { meta, html: stationHTML(state, s) };
  }
  return { meta, html: tileHTML(state, target.x, target.y) };
}

export function lineItemHTML(line, selectedId) {
  const train = line.train || {};
  const aboard = train.passengers ? train.passengers.length : 0;
  const sel = selectedId === line.id ? ' selected' : '';
  return `<div class="line-item${sel}" data-line-id="${esc(line.id)}" role="button" tabindex="0" aria-pressed="${selectedId === line.id}">
    <span class="line-swatch" style="background:${esc(line.color)}"></span>
    <div class="line-info">
      <div class="line-name">${esc(line.colorName)} Line</div>
      <div class="line-sub">${line.stations.length} stations · ${Math.round(line.ridershipToday || 0)} rides today · ${aboard} aboard</div>
    </div>
    <button class="line-x" type="button" data-remove-line="${esc(line.id)}" title="Remove line" aria-label="Remove ${esc(line.colorName)} Line">×</button>
  </div>`;
}

export function hintFor(state, view) {
  const def = TOOL_DEFS.find((d) => d.id === view.tool) || TOOL_DEFS[0];
  if (view.dragLabel) return { key: def.key, text: view.dragLabel, tone: 'ok' };
  if (view.tool === 'line') {
    const n = (view.lineDraft || []).length;
    if (n === 0) return { key: def.key, text: 'Click a station to start a line. Press Esc to leave the Line tool.', tone: '' };
    if (n === 1) return { key: def.key, text: 'Click a second station to connect it, add more stops, or press Enter to open the line.', tone: 'ok' };
    return { key: def.key, text: `${n} stops drafted — click more stations, or press Enter to open the line.`, tone: 'ok' };
  }
  if (view.hover && view.hoverValid === false && view.hoverReason) {
    return { key: '!', text: view.hoverReason, tone: 'warn' };
  }
  return { key: def.key, text: def.hint, tone: '' };
}

export function lineDraftInfo(state, draft) {
  const color = LINE_COLORS[(Math.max(0, state.nextLineNum - 1)) % LINE_COLORS.length];
  const colorName = LINE_COLOR_NAMES[(Math.max(0, state.nextLineNum - 1)) % LINE_COLOR_NAMES.length];
  const ids = draft || [];
  return { color, colorName, ids };
}
