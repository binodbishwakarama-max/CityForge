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
  { t: 0, top: '#0d0c20', mid: '#1a1a3e', bot: '#161028', tint: 'rgba(10,8,24,0.55)', night: 1, warm: 0.02, phase: 'Deep night' },
  { t: 20, top: '#1a1a42', mid: '#24246a', bot: '#1d1738', tint: 'rgba(15,10,30,0.5)', night: 0.95, warm: 0.05, phase: 'Late night' },
  { t: 5 * 60, top: '#1e215a', mid: '#2d3a7a', bot: '#20204a', tint: 'rgba(20,18,45,0.45)', night: 0.85, warm: 0.10, phase: 'Pre-dawn' },
  { t: 7 * 60, top: '#2a357a', mid: '#3a4a9a', bot: '#25255a', tint: 'rgba(25,35,100,0.35)', night: 0.70, warm: 0.15, phase: 'Dawn' },
  { t: 12 * 60, top: '#3d50a0', mid: '#4a6aa8', bot: '#303a6a', tint: 'rgba(35,55,130,0.25)', night: 0.50, warm: 0.25, phase: 'Morning' },
  { t: 14 * 60, top: '#4a68c0', mid: '#5a88d8', bot: '#355090', tint: 'rgba(45,75,155,0.18)', night: 0.35, warm: 0.35, phase: 'Mid-morning' },
  { t: 16 * 60, top: '#5280d8', mid: '#6aa8f0', bot: '#3870c0', tint: 'rgba(50,100,200,0.12)', night: 0.25, warm: 0.40, phase: 'Late morning' },
  { t: 18 * 60, top: '#5aa0f8', mid: '#7ac8f8', bot: '#4290d0', tint: 'rgba(65,140,220,0.08)', night: 0.15, warm: 0.45, phase: 'Midday' },
  { t: 20 * 60, top: '#7ac8f8', mid: '#a8e0f8', bot: '#52b0f0', tint: 'rgba(80,160,230,0.04)', night: 0.10, warm: 0.50, phase: 'Afternoon' },
  { t: 22 * 60, top: '#98d0fc', mid: '#c8e8fc', bot: '#6ab0e8', tint: 'rgba(100,180,230,0.02)', night: 0.08, warm: 0.60, phase: 'Evening' },
  { t: 23 * 60, top: '#c8a080', mid: '#d8b898', bot: '#b08868', tint: 'rgba(150,130,95,0.25)', night: 0.45, warm: 0.85, phase: 'Golden hour' },
  { t: 23 * 60 + 30, top: '#e8c8a0', mid: '#f8d0b8', bot: '#d8c090', tint: 'rgba(200,160,110,0.4)', night: 0.65, warm: 0.92, phase: 'Golden hour peak' },
  { t: 23 * 60 + 60, top: '#f5c880', mid: '#f8d0a8', bot: '#e8b870', tint: 'rgba(220,150,50,0.55)', night: 0.75, warm: 0.95, phase: 'Sunset' },
  { t: 23 * 60 + 90, top: '#e89868', mid: '#f8b880', bot: '#e08850', tint: 'rgba(220,130,40,0.7)', night: 0.80, warm: 0.97, phase: 'Dusk' },
  { t: 24 * 60, top: '#0d0c20', mid: '#1a1a3e', bot: '#161028', tint: 'rgba(10,8,24,0.55)', night: 1, warm: 0.02, phase: 'Midnight' },
];

export const SAVE_PREFIX = 'cityforge.';
export const SAVE_VERSION = 1;
