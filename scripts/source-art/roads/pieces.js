// Every piece of road-pieces.js, drawn: drawPiece(logical key, variant) -> what paint.js needs, as it lies on the screen.
// Drawn for traffic heading up the page (n) and turned for the rest; what lies on the ground beside the markings
// (gullies, covers, mended patches, tactile paving) turns with it.
const P = require('./plan.js');
const { ROAD_JUNCTION_ARMS, ROAD_TEE_STEM } = require('../../../road-pieces.js');
const { A, B, C } = P;
const DEG = { n: 0, e: 90, s: 180, w: 270 };
const OPP = { n: 's', e: 'w', s: 'n', w: 'e' };
const box = (fill) => (x, y, w, h, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const pad = box('#f00'), tactile = box('#0f0'), reserve = box('#00f');   // the painter's three extra layers, one colour each
const turnBox = (b, deg) => { let [x, y, w, h, ...rest] = b; for (let d = 0; d < deg; d += 90) [x, y, w, h] = [20 - y - h, x, h, w]; return [x, y, w, h, ...rest]; };
const arrowFor = { alr: P.arrowAll, al: () => P.arrowAheadTurn(-1), ar: () => P.arrowAheadTurn(1), lr: P.arrowFork, a: P.arrowAhead, l: () => P.arrowTurn(-1), r: () => P.arrowTurn(1) };
// two lanes one way: what each may do, left lane then right
const laneArrows = { alr: ['al', 'ar'], al: ['al', 'a'], ar: ['a', 'ar'], lr: ['l', 'r'], a: ['a', 'a'] };

const merge = (list) => list.reduce((a, b) => {
  Object.entries(b).forEach(([k, v]) => { a[k] = Array.isArray(v) ? [...(a[k] || []), ...v] : typeof v === 'string' ? (a[k] || '') + v : v; });
  return a;
}, {});
function turned(part, deg) {
  const out = { ...part };
  ['ground', 'marks', 'extra'].forEach((k) => { if (part[k]) out[k] = P.turn(deg, part[k]); });
  ['gullies', 'covers', 'patches', 'boxes'].forEach((k) => { if (part[k]) out[k] = part[k].map((b) => turnBox(b, deg)); });
  return out;
}

const GULLY = { l: (y) => [5.1, y, 0.55, 1.1], r: (y) => [14.35, y, 0.55, 1.1] };
const road = { ground: P.ground('ns') };
// A wide road's reserve, on the driver's right ('o', the outer tile) or both sides ('i'): flagstones right across, no back
// strip. What stands on it (planters, palms, trees, railings) is the game's own: road-medians.js.
const reserveSides = (kind) => ({ extra: reserve(15, 0, 5, 20) + (kind === 'i' ? reserve(0, 0, 5, 20) : '') });
const plainMarks = (phase, two = false) => P.kerbs(two) + P.centre(phase);

const stopHalf = (moves) => ({ marks: P.stopLine(0.4, A + 1.0, C - 0.2) + P.move(7.5, 19.4, arrowFor[moves]()) });
const busHalf = () => ({
  marks: P.yellow(A, 1, false, 0, 3.2) + P.yellow(A, 1, false, 16.8, 20) + P.busBox(), extra: pad(5, 3.3, 3.2, 13.4),
});
let clip = 0;
const parkHalf = () => {
  const id = `park${clip += 1}`;
  const bays = [2, 7, 13].map((y) => `<rect x="${A + 0.1}" y="${y}" width="2.5" height="5" fill="none" stroke="${P.WHITE}" stroke-width="0.26"/>`).join('');
  const gap = `<clipPath id="${id}"><rect x="${A + 0.1}" y="12.15" width="2.05" height="0.7"/></clipPath><g clip-path="url(#${id})" stroke="${P.YELLOW}" stroke-width="0.26">${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${A - 0.6 + i * 0.6} 13 l1 -1"/>`).join('')}</g>`;
  return { marks: bays + gap };
};
const zebra = () => {
  let marks = P.zebraBars(8.5, 11.5) + P.dashes(7.3, A, B) + P.dashes(12.7, A, B);
  for (const x of [A + 0.5, C, B - 0.5]) marks += P.zigzag(x, 0.2, 4) + P.turn(180, P.zigzag(20 - x, 0.2, 4));
  return { ...road, marks, extra: tactile(3.75, 8.4, 0.85, 3.2) + tactile(15.4, 8.4, 0.85, 3.2), gullies: [GULLY.l(16.4), GULLY.r(2.6)] };
};
const slow = (y) => P.text('SLOW', 6.4, y, 2.28, 1.6) + P.text('慢駛', 6.5, y + 1.87, 2.08, 2.7);

// the plain tile, and what has happened to it since it was laid
const PLAIN = {
  a: { gullies: [GULLY.l(6), GULLY.r(6)], boxes: [[2.2, 4.1, 0.9, 0.9]] },
  b: { gullies: [GULLY.l(16), GULLY.r(16)], boxes: [[16.9, 12.1, 0.9, 0.9], [16.9, 13.1, 0.9, 0.9]] },
  a2: { gullies: [GULLY.l(6), GULLY.r(6)], covers: [[7, 12.6, 0.9, 1.3]], patches: [[11.4, 11.2, 1.3, 6.4, -0.35]] },
  b2: { gullies: [GULLY.l(16), GULLY.r(16)], covers: [[12.1, 7.4, 0.9, 1.3]], patches: [[6.3, 2.4, 2.2, 3.2, 0.35]], boxes: [[16.9, 12.1, 0.9, 1.8]] },
};

// a straight tile's variant (its plain picture: null), drawn heading n or s on a 'v' road; an 'h' road's is the same turned a quarter
function drawStraight(key, variant) {
  const h = key === 'road_straight_h', base = h ? 90 : 0, v = variant || 'a';
  if (PLAIN[v]) return turned({ ...road, marks: plainMarks(v[0]), ...PLAIN[v] }, base);
  const [kind, ...args] = v.split('_');
  const first = h ? 'e' : 'n', second = OPP[first];
  const half = (part, to) => turned(part, DEG[to]);
  if (kind.startsWith('busStop')) {
    const towards = { NE: ['n'], SW: ['s'], SE: ['e'], NW: ['w'], Both1: ['e', 'w'], Both2: ['n', 's'] }[kind.slice(7)];
    const quiet = [first, second].filter((d) => !towards.includes(d));
    return merge([turned({ ...road, marks: P.centre('a') }, base), ...towards.map((d) => half(busHalf(), d)),
      ...quiet.map((d) => half({ marks: P.yellow(A, 1, false), gullies: [GULLY.l(9)] }, d))]);
  }
  if (kind.startsWith('zebraCrossing')) return turned(zebra(), base);
  if (kind === 'park') {
    // (the kerb on the left of traffic heading n is the w one, and so on round)
    const towards = [...args[0]].map((side) => ({ w: 'n', n: 'e', e: 's', s: 'w' }[side]));
    return merge([turned({ ...road, marks: P.centre('a') }, base), ...[first, second].map((d) => half(towards.includes(d)
      ? parkHalf() : { marks: P.yellow(A, 1, false), gullies: [GULLY.l(6)] }, d))]);
  }
  if (kind === 'stop' || kind === 'stopBoth') {
    const stops = kind === 'stop' ? [[args[0], args[1]]] : [[first, args[0]], [second, args[1]]];
    return merge([turned({ ...road, marks: P.kerbs(true) + P.warning(), gullies: [GULLY.l(14), GULLY.r(9)], covers: [[12, 15, 0.9, 1.3]], boxes: [[2.1, 9, 0.9, 1.8]] }, DEG[stops[0][0]]),
      ...stops.map(([to, moves]) => half(stopHalf(moves), to))]);
  }
  if (kind === 'giveWay') {
    return turned({ ...road, marks: P.kerbs(true) + P.warning() + P.giveWaySign(7.5, 0.9) + slow(10.2), gullies: [GULLY.l(14), GULLY.r(9)] }, DEG[args[0]]);
  }
  if (kind === 'shared') return merge([turned({ ...road, marks: plainMarks('a') }, base), turned(reserveSides('i'), base)]);
  // one way of a wide road
  const [to, side = 'o', more] = args, lane = (m) => ({ ...road, marks: m });
  const one = {
    dual: () => merge([lane(P.kerbs() + P.laneLine()), reserveSides(side), { gullies: [GULLY.l(6)], covers: [[11.6, 12.6, 0.9, 1.3]] }]),
    dualBus: () => merge([lane(P.yellow(B, -1, false) + P.laneLine()), busHalf(), reserveSides(side)]),
    dualStop: () => merge([lane(P.kerbs(true) + P.warning() + P.stopLine(0.4, A + 1.0, B - 1.0) + P.move(7.5, 19.4, arrowFor[laneArrows[more][0]]()) + P.move(12.5, 19.4, arrowFor[laneArrows[more][1]]())),
      reserveSides(side), { gullies: [GULLY.l(12)] }]),
    // lights halfway along: the crossing and its stop line
    dualCross: () => merge([lane(P.kerbs(true, 0, 7.4) + P.kerbs(true, 12.6, 20) + P.signalBars(8, 12) + P.stopLine(13.2, A + 0.9, B - 0.9) + P.warning(C, 13.6, 20) + P.laneLine(C, 0, 7)),
      reserveSides(side), { extra: tactile(3.75, 8, 0.85, 4) + tactile(15.4, 8, 0.85, 4), gullies: [GULLY.l(4)] }]),
  }[kind];
  return turned(one(), DEG[to]);
}

let boxes = 0;
function drawJunction(key, variant) {
  const arms = ROAD_JUNCTION_ARMS[key];
  if (variant === 'giveWay') {
    const stem = ROAD_TEE_STEM[key];   // drawn with the side street at the foot of the page
    return turned({ ground: P.ground('esw'), marks: P.cornerYellow('esw') + P.turn(90, P.warning()) + P.giveWay(15.25, A, C - 0.1) + P.edgeDash(15.1) + P.vline(C, 15.1, 19.4),
      gullies: [[6.2, 5.1, 1.1, 0.55]], covers: [[12.5, 11.6, 1.3, 0.9]], fade: 's' }, (DEG[stem] + 180) % 360);
  }
  const open = variant ? variant.slice(5) : '';
  const shut = [...arms].filter((a) => !open.includes(a));
  // tactile paving at the kerbs each crossing lands on
  const drops = shut.map((a) => P.turn(DEG[a], tactile(3.75, 1.4, 0.85, 2.6) + tactile(15.4, 1.4, 0.85, 2.6))).join('');
  return { ground: P.ground(arms, open), marks: P.signalJunction(arms, open, `box${boxes += 1}`), extra: drops, covers: [[9.2, 12.5, 1.3, 0.9]], fade: 'nesw' };
}

const arc = (r, w, colour) => `<path d="M${20 - r} 0 A${r} ${r} 0 0 0 20 ${r}" fill="none" stroke="${colour}" stroke-width="${w}"/>`;
function drawCorner(key, variant) {
  const arms = key.slice(12), deg = { ne: 0, se: 90, sw: 180, nw: 270 }[arms];
  const marks = [5.3, 14.7, 5.78, 14.22].map((r) => arc(r, 0.26, P.YELLOW)).join('') + [10.24, 9.76].map((r) => arc(r, 0.3, P.WHITE)).join('');
  const stops = variant ? [...variant.slice(5)].map((to) => P.turn(DEG[to], P.stopLine(0.4, A + 1.0, C - 0.5))).join('') : '';
  return merge([turned({ ground: P.ground('bend'), marks, covers: [[11.4, 6.4, 1.3, 0.9]] }, deg), { marks: stops }]);
}

const WALL = { road_hill: 13, road_hill2: 15 };   // a step of the ground (HEIGHT_STEP_PIXELS) and a bridge's deck (BRIDGE_DECK_VISUAL_LIFT), pixels at zoom 1
function drawSlope(key, variant) {
  const [, kind, down] = key.split('_'), bridge = kind === 'hill2';
  // (named by the way down; the high side is the other)
  const marks = bridge ? P.vline(A + 0.35, 0, 20) + P.vline(B - 0.35, 0, 20) + P.doubleWhite() : P.kerbs() + P.doubleWhite() + slow(7.5);
  return { ...turned({ ...road, marks }, DEG[down]), high: OPP[down], rise: WALL[`road_${kind}`], concrete: bridge, top: variant === 'top' };
}

function drawPiece(key, variant = null) {
  if (key.startsWith('road_straight')) return drawStraight(key, variant);
  if (ROAD_JUNCTION_ARMS[key]) return drawJunction(key, variant);
  if (key.startsWith('road_corner')) return drawCorner(key, variant);
  if (key.startsWith('road_hill')) return drawSlope(key, variant);
  if (key.startsWith('road_bridge')) {
    return { ...turned({ ...road, marks: P.vline(A + 0.35, 0, 20) + P.vline(B - 0.35, 0, 20) + P.doubleWhite() }, key.endsWith('h') ? 90 : 0), concrete: true, deck: 7 };
  }
  if (key.startsWith('road_end')) { // road_end_n: the street comes from the s and stops
    return turned({ ground: P.ground('s'), marks: P.yellow(A, 1, false, 5) + P.yellow(B, -1, false, 5) + P.hline(5.3, A + 0.17, B - 0.17, 100, P.YELLOW) + P.vline(C, 13, 16) + P.vline(C, 19, 20),
      gullies: [[9.4, 5.1, 1.1, 0.55]], fade: 'S' }, DEG[key.slice(9)]);
  }
  return { ground: P.ground(''), marks: '', gullies: [[9.4, 5.1, 1.1, 0.55]], tracks: false };   // a tile of road on its own
}

module.exports = { drawPiece };
