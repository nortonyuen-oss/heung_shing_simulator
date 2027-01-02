// 模組化貨櫃碼頭 (docs/container-port-plan.md): a container port laid out over a stretch of coast, as an
// estate is over a block - a quay along the sea, rows of stacks behind it, the gate and the buildings by
// the road - and built a phase at a time as its cargo grows.
//
// The plan is made in the port's own frame: p counts tiles along the quay, q tiles in from the sea, so the
// quay is q 0-2 and the road runs past at q = depth. getPortEstateFrame turns it to the coast's side; the
// port is turned, never mirrored, so the lorries keep to the left whichever way it faces.
//
// This part is the plan alone: no scene, no map, nothing read from the city.
const PORT_ESTATE_COLS = 4;                 // a module: 4 tiles along the quay, 3 deep (80 × 60 m)
const PORT_ESTATE_ROWS = 3;
const PORT_ESTATE_MIN_LENGTH = 8;
const PORT_ESTATE_MIN_DEPTH = 6;
const PORT_ESTATE_MAX_LENGTH = 72;
const PORT_ESTATE_MAX_DEPTH = 24;
const PORT_ESTATE_GATE_MOUTH = 2;           // the gate's third tile: where its lanes draw in to meet the road
const PORT_ESTATE_BIG_BERTH = 16;           // tiles of quay a 334 m ship takes up
const PORT_ESTATE_BERTH_SPACING = 18;       // and from one such ship's middle to the next's
const PORT_ESTATE_YARD_KINDS = Object.freeze(['yard', 'yardb', 'yardc']);
const PORT_ESTATE_BACK_ORDER = Object.freeze(['office', 'cfs', 'empty', 'park']);   // out from the gate, once each…
const PORT_ESTATE_BACK_CYCLE = Object.freeze(['cfs', 'empty', 'yard']);             // …then these in turn
const PORT_ESTATE_CRANES = Object.freeze(['red', 'navy']);

// $ a module, TEU a month a crane lifts and a yard holds 〔暫定〕
const PORT_ESTATE_TUNING = Object.freeze({
  craneTeu: 2000,
  yardTeu: 1500,
  growAt: 0.7,              // the share of what it can handle that brings the next phase
  quayCost: 3000,
  yardCost: 1000,
  buildingCost: 1500,
  reclaimCost: 500,         // a tile of sea filled, as at the airport
});

function isPortEstateYard(kind) {
  return kind === 'empty' || kind.startsWith('yard');
}

// What a module costs, carries and is worth in cranes and stacks; a half module is half of it, and has no crane.
function getPortEstateModuleValue(module, tuning = PORT_ESTATE_TUNING) {
  const part = (module.w * module.h) / (PORT_ESTATE_COLS * PORT_ESTATE_ROWS);
  const kind = module.kind;
  if (kind === 'lane') return { cranes: 0, yards: 0, cost: 0 };
  if (kind.startsWith('quay')) return { cranes: part >= 1 ? 1 : 0, yards: 0, cost: tuning.quayCost * part };
  if (isPortEstateYard(kind)) return { cranes: 0, yards: part, cost: tuning.yardCost * part };
  return { cranes: 0, yards: 0, cost: tuning.buildingCost * part };
}

// The quay's length in columns: whole modules, a one-tile road in the middle where one tile is over, a half
// module at the far end where two are.
function getPortEstateColumns(length) {
  const whole = Math.floor(length / PORT_ESTATE_COLS);
  const over = length - whole * PORT_ESTATE_COLS;
  const widths = Array(whole).fill(PORT_ESTATE_COLS);
  if (over >= 2) widths.push(2);
  if (over % 2) widths.splice(Math.floor(whole / 2), 0, 1);
  let p = 0;
  return widths.map((w) => {
    const column = { p, w };
    p += w;
    return column;
  });
}

// The depth in rows: the quay, stacks, the buildings by the road; the tiles over are roads, behind the quay
// first and then before the buildings.
function getPortEstateRows(depth) {
  const middle = Math.floor((depth - 2 * PORT_ESTATE_ROWS) / PORT_ESTATE_ROWS);
  const over = (depth - 2 * PORT_ESTATE_ROWS) % PORT_ESTATE_ROWS;
  const kinds = ['quay', ...(over >= 1 ? ['lane'] : []), ...Array(middle).fill('yard'), ...(over >= 2 ? ['lane'] : []), 'back'];
  let q = 0;
  return kinds.map((kind) => {
    const row = { kind, q, h: kind === 'lane' ? 1 : PORT_ESTATE_ROWS };
    q += row.h;
    return row;
  });
}

// The whole column the gate goes in: the one nearest the middle with a road outside its mouth, or simply the
// nearest the middle when there is none (`gateRoad` then says so). `isRoadAt(p)`: a road past the back at p.
function choosePortEstateGate(columns, length, isRoadAt = null) {
  const whole = columns.map((c, i) => ({ ...c, i })).filter((c) => c.w === PORT_ESTATE_COLS);
  const off = (c) => Math.abs(c.p + PORT_ESTATE_COLS / 2 - length / 2);
  const near = whole.slice().sort((a, b) => off(a) - off(b) || a.p - b.p);
  const onRoad = isRoadAt ? near.find((c) => isRoadAt(c.p + PORT_ESTATE_GATE_MOUTH)) : null;
  return { column: (onRoad || near[0]).i, gateRoad: !!onRoad };
}

// Every module of a plot `length` tiles of coast by `depth`: [{ kind, p, q, w, h, phase }]. `gate` false is an
// extension, which shares the gate of the port it joins and is built out from the end (`near`: 'low' or 'high') that port is at. Phase 0 is the gate, the two quay modules by it and the
// stacks behind them; every column further out is a phase of its own, the nearest first.
function layOutPortEstate(length, depth, { isRoadAt = null, gate = true, near = null } = {}) {
  if (length < PORT_ESTATE_COLS || depth < PORT_ESTATE_MIN_DEPTH) return null;
  const columns = getPortEstateColumns(length);
  const rows = getPortEstateRows(depth);
  const at = choosePortEstateGate(columns, length, isRoadAt);
  const wholes = columns.map((c, i) => (c.w === PORT_ESTATE_COLS ? i : -1)).filter((i) => i >= 0);
  if (near) at.column = near === 'high' ? wholes.at(-1) : wholes[0];
  const wholeOut = columns
    .map((c, i) => ({ i, whole: c.w === PORT_ESTATE_COLS, off: Math.abs(c.p + c.w / 2 - columns[at.column].p - PORT_ESTATE_COLS / 2), p: c.p }))
    .sort((a, b) => a.off - b.off || a.p - b.p);
  const noStacks = !rows.some((r) => r.kind === 'yard');

  const back = new Map();                                    // column -> what stands by the road there
  if (gate) back.set(at.column, 'gate');
  const queue = gate ? (noStacks ? ['yard', ...PORT_ESTATE_BACK_ORDER] : [...PORT_ESTATE_BACK_ORDER]) : [];
  let turn = 0;
  wholeOut.filter((c) => c.whole && !back.has(c.i)).forEach((c) => {
    back.set(c.i, queue.length ? queue.shift() : PORT_ESTATE_BACK_CYCLE[turn++ % PORT_ESTATE_BACK_CYCLE.length]);
  });

  const phaseOf = new Map();
  let phase = 0;
  let quays = 0;
  wholeOut.forEach((c) => {
    if (quays >= 2 && c.whole) phase += 1;
    phaseOf.set(c.i, phase);
    if (c.whole) quays += 1;
  });

  const modules = [];
  columns.forEach((c, i) => rows.forEach((r, k) => {
    const add = (kind, q = r.q, h = r.h) => modules.push({ kind, p: c.p, q, w: c.w, h, phase: phaseOf.get(i) });
    if (c.w === 1 || r.kind === 'lane') {                    // roads are laid a tile at a time
      for (let p = 0; p < c.w; p += 1) for (let q = 0; q < r.h; q += 1) modules.push({ kind: 'lane', p: c.p + p, q: r.q + q, w: 1, h: 1, phase: phaseOf.get(i) });
    } else if (r.kind === 'quay') add(c.w === 2 ? 'quayhalf' : 'quay');
    else if (c.w === 2) add(r.kind === 'back' ? 'parkhalf' : 'yardhalf');
    else {
      const kind = r.kind === 'back' ? back.get(i) : 'yard';
      add(kind === 'yard' ? PORT_ESTATE_YARD_KINDS[(i * 2 + k) % PORT_ESTATE_YARD_KINDS.length] : kind);   // no two alike side by side
    }
  }));
  const gateColumn = gate ? columns[at.column] : null;
  return {
    length,
    depth,
    modules,
    phases: phase + 1,
    gate: gateColumn ? { p: gateColumn.p, mouth: gateColumn.p + PORT_ESTATE_GATE_MOUTH, road: at.gateRoad } : null,
  };
}

// What the modules come to: cranes, stacks, TEU a month (the lesser of what the cranes lift and the stacks
// hold) and $. Give it only the phases built for what the port does now.
function summarizePortEstate(modules, tuning = PORT_ESTATE_TUNING) {
  const sum = modules.reduce((total, module) => {
    const value = getPortEstateModuleValue(module, tuning);
    return { cranes: total.cranes + value.cranes, yards: total.yards + value.yards, cost: total.cost + value.cost };
  }, { cranes: 0, yards: 0, cost: 0 });
  return { ...sum, teu: Math.min(sum.cranes * tuning.craneTeu, sum.yards * tuning.yardTeu) };
}

// Where the 334 m ships lie along the quay: the middle of each, in tiles from the quay's start. A quay too
// short for one still takes it, its ends past the quay (docs §6).
function getPortEstateBerths(length) {
  if (length < PORT_ESTATE_BIG_BERTH) return [length / 2];
  const count = 1 + Math.floor((length - PORT_ESTATE_BIG_BERTH) / PORT_ESTATE_BERTH_SPACING);
  const first = (length - (count - 1) * PORT_ESTATE_BERTH_SPACING) / 2;
  return Array.from({ length: count }, (_, i) => first + i * PORT_ESTATE_BERTH_SPACING);
}

// ── the frame: the plan on the map ──
// `sea` is the side of the rectangle the water is on. Looking in from the sea, p runs to the right.
const PORT_ESTATE_AXES = Object.freeze({
  s: { along: [0, 1], inland: [-1, 0] },
  n: { along: [0, -1], inland: [1, 0] },
  e: { along: [-1, 0], inland: [0, -1] },
  w: { along: [1, 0], inland: [0, 1] },
});

// rect: { row, col, rows, cols }, row and col its north-west tile.
function getPortEstateFrame(rect, sea) {
  const bottom = rect.row + rect.rows - 1;
  const right = rect.col + rect.cols - 1;
  const origin = { s: [bottom, rect.col], n: [rect.row, right], e: [bottom, right], w: [rect.row, rect.col] }[sea];
  const across = sea === 's' || sea === 'n';
  return { sea, row: origin[0], col: origin[1], length: across ? rect.cols : rect.rows, depth: across ? rect.rows : rect.cols };
}

function getPortEstateTile(frame, p, q) {
  const { along, inland } = PORT_ESTATE_AXES[frame.sea];
  return { row: frame.row + along[0] * p + inland[0] * q, col: frame.col + along[1] * p + inland[1] * q };
}

// A module's tiles as a map rectangle { row, col, rows, cols }.
function getPortEstateLot(frame, module) {
  const a = getPortEstateTile(frame, module.p, module.q);
  const b = getPortEstateTile(frame, module.p + module.w - 1, module.q + module.h - 1);
  return {
    row: Math.min(a.row, b.row),
    col: Math.min(a.col, b.col),
    rows: Math.abs(a.row - b.row) + 1,
    cols: Math.abs(a.col - b.col) + 1,
  };
}

// The road tile outside the gate's mouth, and the port tile inside it that the road forks into.
function getPortEstateGateTiles(frame, plan) {
  if (!plan?.gate) return null;
  return {
    road: getPortEstateTile(frame, plan.gate.mouth, plan.depth),
    inside: getPortEstateTile(frame, plan.gate.mouth, plan.depth - 1),
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    PORT_ESTATE_TUNING, PORT_ESTATE_CRANES, PORT_ESTATE_MIN_LENGTH, PORT_ESTATE_MIN_DEPTH, isPortEstateYard, getPortEstateModuleValue, getPortEstateColumns,
    getPortEstateRows, layOutPortEstate, summarizePortEstate, getPortEstateBerths, getPortEstateFrame, getPortEstateTile, getPortEstateLot, getPortEstateGateTiles,
  };
}
