// Modal content builders: welcome, new city, save, load, help.
import { formatTime, formatMoney, weekday } from '../core/util.js';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

export function timeAgo(iso) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return 'saved recently';
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const ARROW = '<span class="m-card-arrow"><svg viewBox="0 0 24 24"><path d="M5 12h13M12.5 6.5L18 12l-5.5 5.5"/></svg></span>';

const ICON = {
  home: '<svg viewBox="0 0 24 24"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5.2h4v5.2"/></svg>',
  crane: '<svg viewBox="0 0 24 24"><path d="M4 20.5h16M6 20.5V5.5h11l-3.5 4h3.5"/><path d="M9.5 5.5v4M17 5.5v9M14.5 14.5h5v3.5h-5z"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5l11 6.5-11 6.5z"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M3.5 7.5h6l2 2.2h9v9.8h-17z"/><path d="M3.5 7.5V5.8h5.2l1.6 1.7"/></svg>',
  floppy: '<svg viewBox="0 0 24 24"><path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/></svg>',
  city: '<svg viewBox="0 0 24 24"><path d="M3.5 20.5h17"/><path d="M6 20.5V9.5h5v11M11 20.5V4.5h7v16"/><path d="M13.5 8h2M13.5 11.5h2M13.5 15h2M8 13h1.2M8 16.2h1.2"/></svg>',
};

function metaTags(meta) {
  if (!meta) return '';
  return `
    <div class="slot-tags">
      <span class="m-tag ${meta.mode === 'free' || meta.unlimited ? 'teal' : 'amber'}">${meta.mode === 'free' ? 'Free build' : 'Starter'}</span>
      <span class="m-tag">Day ${meta.day} · ${formatTime(meta.minutes)}</span>
      <span class="m-tag">${Math.round(meta.population || 0).toLocaleString('en-US')} residents</span>
      ${meta.unlimited ? '<span class="m-tag teal">Unlimited funds</span>' : `<span class="m-tag">${formatMoney(meta.money || 0, true)}</span>`}
    </div>`;
}

function thumb(meta, cls = 'm-thumb') {
  if (meta?.thumbnail) return `<img class="${cls}" src="${meta.thumbnail}" alt="" draggable="false" />`;
  return `<span class="${cls} ph">${ICON.city}</span>`;
}

function newCityCards(autosave, withBack = false) {
  const cont = autosave ? `
    <button class="m-card continue" type="button" data-action="continue-autosave">
      ${thumb(autosave)}
      <span class="m-card-copy">
        <strong>Continue · ${esc(autosave.name || 'Saved city')}</strong>
        <span>Day ${autosave.day} at ${formatTime(autosave.minutes)} · ${Math.round(autosave.population || 0).toLocaleString('en-US')} residents · autosaved ${timeAgo(autosave.savedAt)}</span>
      </span>
      ${ARROW}
    </button>` : '';
  return `
    <div class="m-cards">
      ${cont}
      <button class="m-card" type="button" data-action="start" data-mode="starter">
        <span class="m-card-ico">${ICON.home}</span>
        <span class="m-card-copy">
          <strong>Aurora Bay · starter city</strong>
          <span>A living town with roads, 60 buildings, five monorail stations and a \$180,000 budget. Perfect for learning the rhythm or growing a metropolis.</span>
        </span>
        ${ARROW}
      </button>
      <button class="m-card" type="button" data-action="start" data-mode="free">
        <span class="m-card-ico teal">${ICON.crane}</span>
        <span class="m-card-copy">
          <strong>New Haven · free build</strong>
          <span>An empty 32×32 plot ringed with forest, a \$250,000 purse and unlimited sandbox funds. Draw every road and skyline yourself.</span>
        </span>
        ${ARROW}
      </button>
      ${withBack ? `
      <button class="m-card" type="button" data-action="close">
        <span class="m-card-ico iris">${ICON.play}</span>
        <span class="m-card-copy">
          <strong>Keep my current city</strong>
          <span>Close this dialog and return to what you were building.</span>
        </span>
        ${ARROW}
      </button>` : ''}
    </div>`;
}

export function welcomeHTML(ctx) {
  const auto = ctx.autosave;
  return `
    <div class="m-eyebrow">Welcome to CityForge</div>
    <h2 class="m-title" id="modalTitle">Build a little city that breathes.</h2>
    <p class="m-lead">A golden-hour papercraft diorama where every road, park bench and train line feeds a real simulation. Residents commute to work, cars queue at rush hour, buildings grow, and the budget is settled at midnight.</p>
    ${auto ? '<div class="m-h">Pick up where you left off</div>' : ''}
    ${newCityCards(auto)}
    <div class="m-foot">
      <span class="m-note">No account, no server — your city lives in this browser and can be exported any time.</span>
      <div class="m-actions">
        <button class="btn ghost" type="button" data-action="open-help">How to play</button>
      </div>
    </div>`;
}

export function newCityHTML(ctx) {
  return `
    <div class="m-eyebrow">New city</div>
    <h2 class="m-title" id="modalTitle">Where shall we build next?</h2>
    <p class="m-lead">Starting over autosaves your current city first, so you can always come back to it from the Load menu.</p>
    ${newCityCards(ctx.autosave, true)}
    <div class="m-foot">
      <span class="m-note">Tip: free build cities include a sandbox switch in the Budget panel.</span>
      <div class="m-actions">
        <button class="btn ghost" type="button" data-action="open-help">How to play</button>
      </div>
    </div>`;
}

function slotRow(slot, mode, autosaveLabel) {
  const { index, meta } = slot;
  if (!meta) {
    if (mode === 'save') {
      return `
        <div class="slot empty">
          <span class="m-thumb ph">${ICON.floppy}</span>
          <div class="slot-info">
            <div class="slot-name">Slot ${index + 1} <span class="m-tag">Empty</span></div>
            <div class="slot-sub">Nothing saved here yet.</div>
          </div>
          <div class="slot-actions">
            <button class="btn primary small" type="button" data-action="save-slot" data-slot="${index}">Save here</button>
          </div>
        </div>`;
    }
    return `
      <div class="slot empty">
        <span class="m-thumb ph">${ICON.folder}</span>
        <div class="slot-info">
          <div class="slot-name">Slot ${index + 1} <span class="m-tag">Empty</span></div>
          <div class="slot-sub">Save a city here from the Save menu.</div>
        </div>
      </div>`;
  }
  const actions = mode === 'save'
    ? `<button class="btn primary small" type="button" data-action="save-slot" data-slot="${index}">${autosaveLabel ? 'Save' : 'Overwrite'}</button>`
    : `
      <button class="btn primary small" type="button" data-action="load-slot" data-slot="${index}">Load</button>
      <button class="btn danger small" type="button" data-action="delete-slot" data-slot="${index}" title="Delete this save" aria-label="Delete slot ${index + 1}">Delete</button>`;
  return `
    <div class="slot">
      ${thumb(meta)}
      <div class="slot-info">
        <div class="slot-name">${esc(meta.name || 'Unnamed city')} <span class="m-tag">Slot ${index + 1}</span></div>
        <div class="slot-sub">Saved ${timeAgo(meta.savedAt)} · ${weekday(meta.day)} · ${meta.minutes != null ? formatTime(meta.minutes) : ''}</div>
        ${metaTags(meta)}
      </div>
      <div class="slot-actions">${actions}</div>
    </div>`;
}

export function saveHTML(ctx) {
  const rows = ctx.slots.map((s) => slotRow(s, 'save')).join('');
  return `
    <div class="m-eyebrow">Save city</div>
    <h2 class="m-title" id="modalTitle">Keep ${esc(ctx.cityName)} safe.</h2>
    <p class="m-lead">Three local slots live in this browser with a snapshot of your skyline. Export a file from the Load menu to move a city between browsers.</p>
    ${rows}
    <div class="m-foot">
      <span class="m-note">Autosave is always on and runs every 20 seconds, and when you leave the page.</span>
      <div class="m-actions"><button class="btn ghost" type="button" data-action="close">Done</button></div>
    </div>`;
}

export function loadHTML(ctx) {
  const rows = ctx.slots.map((s) => slotRow(s, 'load')).join('');
  const auto = ctx.autosave;
  const autoBlock = auto ? `
    <div class="m-h">Autosave</div>
    <div class="slot">
      ${thumb(auto)}
      <div class="slot-info">
        <div class="slot-name">${esc(auto.name || 'Autosave')} <span class="m-tag teal">Autosave</span></div>
        <div class="slot-sub">Saved ${timeAgo(auto.savedAt)} · ${weekday(auto.day)} · ${formatTime(auto.minutes)}</div>
        ${metaTags(auto)}
      </div>
      <div class="slot-actions">
        <button class="btn primary small" type="button" data-action="load-autosave">Load</button>
      </div>
    </div>` : '';
  return `
    <div class="m-eyebrow">Load &amp; transfer</div>
    <h2 class="m-title" id="modalTitle">Bring a city back.</h2>
    <p class="m-lead">Loading replaces the city on screen. If you have unsaved changes, the autosave still holds your latest version.</p>
    ${rows}
    ${autoBlock}
    <div class="m-h">Import &amp; export</div>
    <div class="slot">
      <span class="m-thumb ph">${ICON.floppy}</span>
      <div class="slot-info">
        <div class="slot-name">City files</div>
        <div class="slot-sub">Download the current city as JSON, or restore one from a file.</div>
      </div>
      <div class="slot-actions">
        <button class="btn ghost small" type="button" data-action="export">Export</button>
        <button class="btn ghost small" type="button" data-action="import">Import</button>
      </div>
    </div>
    <div class="m-foot">
      <span class="m-note">Saves are versioned JSON and never leave your device unless you export them.</span>
      <div class="m-actions"><button class="btn ghost" type="button" data-action="close">Done</button></div>
    </div>`;
}

export function helpHTML() {
  return `
    <div class="m-eyebrow">Field guide</div>
    <h2 class="m-title" id="modalTitle">How CityForge works</h2>
    <p class="m-lead">Everything you place is part of one simulation. Buildings need a road on one of their four sides to wake up; roads and rails move real commuters between homes, jobs and stations.</p>
    <div class="help-loop">
      <div class="help-step"><b>1 · Draw roads</b>Pick <em>Road</em> <kbd>2</kbd> and drag across open ground. Roads cost \$30 each, and every building needs one beside it.</div>
      <div class="help-step"><b>2 · Zone the blocks</b>Place <em>homes</em> <kbd>3</kbd>, <em>shops</em> <kbd>4</kbd> and <em>industry</em> <kbd>5</kbd> next to roads. Parks and trees keep residents happy.</div>
      <div class="help-step"><b>3 · Connect transit</b>Place two or more <em>stations</em> <kbd>8</kbd>, then pick <em>Line</em> <kbd>9</kbd>, click stations in order and press <kbd>Enter</kbd>.</div>
      <div class="help-step"><b>4 · Balance the budget</b>Each midnight, taxes and sales pay for upkeep. Tune the tax rate and watch demand bars before adding more.</div>
      <div class="help-step"><b>5 · Grow</b>Full, thriving buildings level up automatically. Watch happiness, congestion and transit coverage in the Pulse panel.</div>
      <div class="help-step"><b>6 · Feel free to rewind</b>A snapshot is kept every 2 in-game hours. <em>Rewind</em> pauses the clock so you can undo a bad decision.</div>
    </div>
    <div class="m-h">Controls</div>
    <div class="help-grid">
      <div class="help-item"><span class="help-keys"><kbd>1</kbd>–<kbd>0</kbd></span><span class="help-copy"><b>Choose a tool</b>Inspect, Road, Residential, Commercial, Industrial, Park, Tree, Station, Line, Bulldoze.</span></div>
      <div class="help-item"><span class="help-keys"><kbd>Space</kbd></span><span class="help-copy"><b>Pause / resume</b>Simulation speed buttons switch between 1×, 2× and 4×.</span></div>
      <div class="help-item"><span class="help-keys"><kbd>R</kbd></span><span class="help-copy"><b>Rewind</b>Jump back 2 in-game hours. Press again to step further back; return to the present from the banner.</span></div>
      <div class="help-item"><span class="help-keys"><kbd>Enter</kbd></span><span class="help-copy"><b>Open a line</b>While drafting a transit line, opens it between the chosen stations.</span></div>
      <div class="help-item"><span class="help-keys"><kbd>Esc</kbd></span><span class="help-copy"><b>Cancel</b>Clears the line draft, switches to Inspect, or closes a dialog.</span></div>
      <div class="help-item"><span class="help-keys"><kbd>Left drag</kbd></span><span class="help-copy"><b>Build or select</b>Drag to paint roads and trees, or drag empty tiles with Inspect to pan.</span></div>
      <div class="help-item"><span class="help-keys"><kbd>Right drag</kbd><kbd>WASD</kbd></span><span class="help-copy"><b>Pan the camera</b>Arrow keys work too, or hold and drag with the middle mouse button.</span></div>
      <div class="help-item"><span class="help-keys"><kbd>Wheel</kbd><kbd>+</kbd><kbd>−</kbd></span><span class="help-copy"><b>Zoom</b>Zooms toward the cursor. <kbd>Home</kbd> resets the view.</span></div>
    </div>
    <div class="m-h">What moves the numbers</div>
    <div class="help-grid">
      <div class="help-item"><span class="help-copy"><b>Homes &amp; jobs</b>Residents fill beds and become workers; shops and industry provide jobs. Workers without a job lower happiness, and unfilled jobs slow growth.</span></div>
      <div class="help-item"><span class="help-copy"><b>Happiness</b>Parks, transit coverage, low taxes, low congestion and a healthy balance help. Pollution from industry near homes, unemployment and congestion hurt.</span></div>
      <div class="help-item"><span class="help-copy"><b>Traffic</b>Cars slow down on busy tiles and brake visibly. Monorail lines give commuters a faster alternative and cut road congestion.</span></div>
      <div class="help-item"><span class="help-copy"><b>Money</b>Each day pays taxes and business income minus the upkeep of every road, building, park, tree, station and line. Bulldozing refunds 40%.</span></div>
    </div>
    <div class="m-foot">
      <span class="m-note">Your city autosaves every 20 seconds and is kept locally in this browser.</span>
      <div class="m-actions">
        <button class="btn ghost" type="button" data-action="new-city">Start a new city</button>
        <button class="btn primary" type="button" data-action="close">Back to the city</button>
      </div>
    </div>`;
}
