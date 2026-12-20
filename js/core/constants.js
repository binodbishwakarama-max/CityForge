// Shared constants for CityForge's single source of truth.
export const GRID_W = 32;
export const GRID_H = 32;
export const TILE_W = 64;
export const TILE_H = 32;

// One in-game day lasts this many real seconds at 1x speed.
export const DAY_SECONDS = 120;
export const MINUTES_PER_REAL_SECOND = 1440 / DAY_SECONDS;
// Snapshot the simulation every two in-game hours for rewind.
export const SNAPSHOT_MINUTES = 120;
export const MAX_SNAPSHOTS = 72;
export const MAX_SIM_DT = 0.1;

export const TILE = {
  GRASS: 0,
  ROAD: 1,
  BUILDING: 2,
  PARK: 3,
  TREE: 4,
  STATION: 5,
};

export const ZONE = {
  RES: 'res',
  COM: 'com',
  IND: 'ind',
};

export const ZONE_LABEL = {
  res: 'Residential',
  com: 'Commercial',
  ind: 'Industrial',
};

export const TOOL_DEFS = [
  { id: 'inspect', name: 'Inspect', key: '1', hint: 'Click any tile to see how it shapes the city.' },
  { id: 'road', name: 'Road', key: '2', cost: 30, hint: 'Click and drag across the grid to draw a road. Drag pans with right mouse.' },
  { id: 'res', name: 'Residential', key: '3', cost: 250, hint: 'Place a home beside a road. Residents bring taxes and commute demand.' },
  { id: 'com', name: 'Commercial', key: '4', cost: 520, hint: 'Place shops and offices beside a road to create jobs.' },
  { id: 'ind', name: 'Industrial', key: '5', cost: 680, hint: 'Place industry beside a road. Jobs and freight, but it pollutes nearby homes.' },
  { id: 'park', name: 'Park', key: '6', cost: 120, hint: 'Parks lift the happiness of nearby homes and cost a little upkeep.' },
  { id: 'tree', name: 'Tree', key: '7', cost: 20, hint: 'Plant trees for a tiny happiness boost and a softer skyline.' },
  { id: 'station', name: 'Station', key: '8', cost: 3200, hint: 'Place a monorail station beside a road, then connect stations with the Line tool.' },
  { id: 'line', name: 'Transit Line', key: '9', cost: 1400, hint: 'Click stations in order to plan a line. Press Enter or click Finish to open it.' },
  { id: 'bulldoze', name: 'Bulldoze', key: '0', cost: 0, hint: 'Click or drag to clear roads, buildings, parks, trees, and stations.' },
];

export const COSTS = {
  road: 30,
  res: 250,
  com: 520,
  ind: 680,
  park: 120,
  tree: 20,
  station: 3200,
  line: 1400,
  linePerStation: 120,
  upgrade: { res: [0, 700, 2200], com: [0, 900, 2800], ind: [0, 800, 2400] },
  bulldozeRefund: 0.4,
};

// Capacity by level (index 0 unused). Residential = beds, others = jobs.
export const CAPACITY = {
  res: [0, 8, 22, 44],
  com: [0, 5, 12, 22],
  ind: [0, 7, 16, 26],
};

export const BUILDINGS_META = {
  res: { label: 'Residential', capacityLabel: 'Beds' },
  com: { label: 'Commercial', capacityLabel: 'Jobs' },
  ind: { label: 'Industrial', capacityLabel: 'Jobs' },
};

export const UPKEEP = {
  road: 1.2,
  res: [0, 3, 5, 8],
  com: [0, 4, 7, 11],
  ind: [0, 5, 8, 12],
  park: 6,
  tree: 0.25,
  station: 22,
  line: 90,
};

export const TAX_BASE = 9;
export const WORKER_RATE = 0.66;

export const LINE_COLORS = ['#f0a35e', '#6fd6c4', '#ef7d6d', '#b59df5', '#8fd06a', '#f2d05c'];
export const LINE_COLOR_NAMES = ['Amber', 'Teal', 'Coral', 'Iris', 'Fern', 'Sun'];

export const STARTER_MONEY = 180000;
export const FREE_MONEY = 250000;

export const SKY_KEYS = [
  { t: 0, top: '#0a1326', mid: '#102038', bot: '#1a2b3f', tint: 'rgba(18,28,60,0.44)', night: 1, warm: 0 },
  { t: 5 * 60, top: '#14243e', mid: '#3d3550', bot: '#8a5a52', tint: 'rgba(60,42,60,0.26)', night: 0.78, warm: 0.25 },
  { t: 7 * 60, top: '#4f7ea3', mid: '#e0a47a', bot: '#f3cf9b', tint: 'rgba(255,190,130,0.10)', night: 0.08, warm: 0.55 },
  { t: 12 * 60, top: '#5f9fc4', mid: '#9ec8d9', bot: '#e6d9ba', tint: 'rgba(255,244,220,0)', night: 0, warm: 0 },
  { t: 17 * 60, top: '#4b7aa0', mid: '#d99b76', bot: '#f2c48d', tint: 'rgba(255,170,110,0.08)', night: 0.06, warm: 0.5 },
  { t: 19 * 60 + 30, top: '#27345e', mid: '#9a5a68', bot: '#e08a5c', tint: 'rgba(90,50,70,0.2)', night: 0.55, warm: 0.35 },
  { t: 21 * 60, top: '#0c172d', mid: '#14243e', bot: '#24364b', tint: 'rgba(16,26,56,0.4)', night: 1, warm: 0 },
  { t: 24 * 60, top: '#0a1326', mid: '#102038', bot: '#1a2b3f', tint: 'rgba(18,28,60,0.44)', night: 1, warm: 0 },
];

export const SAVE_PREFIX = 'cityforge.';
export const SAVE_VERSION = 1;
