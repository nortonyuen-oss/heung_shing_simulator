// The road's markings and kerbs as plan drawings (SVG), in metres on a 20 m square: x to the right, y down. A road running up the
// page is the game's 'v': the top of the page is the tile's upper right edge (n), its right the lower right (e).
// Traffic keeps left: on a 'v' tile the left half goes up the page, the right half down.
// Lengths, gaps and letter sizes: Transport Planning & Design Manual, vol. 3, ch. 5 (December 2026), RM = road marking number.
// Line WIDTHS are drawn wider than the road's 100-200 mm (WIDE below): at 6.4 pixels a metre the true ones vanish.
const A = 5, B = 15, C = 10;               // the carriageway's kerbs and its centre
const WHITE = '#e9e6da', YELLOW = '#d9a827';
const wide = { 100: 0.26, 150: 0.3, 200: 0.36, 300: 0.46 };  // mm on the road -> metres drawn
const n = (v) => +v.toFixed(3);
const rect = (x, y, w, h, fill = WHITE) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"/>`;
const vline = (x, y0, y1, mm = 100, fill = WHITE) => rect(x - wide[mm] / 2, Math.min(y0, y1), wide[mm], Math.abs(y1 - y0), fill);
const hline = (y, x0, x1, mm = 100, fill = WHITE) => rect(Math.min(x0, x1), y - wide[mm] / 2, Math.abs(x1 - x0), wide[mm], fill);
const poly = (pts, fill = WHITE) => `<polygon points="${pts.map((p) => p.map(n).join(',')).join(' ')}" fill="${fill}"/>`;
const turn = (deg, body) => (deg ? `<g transform="rotate(${deg} 10 10)">${body}</g>` : body);
const move = (x, y, body, deg = 0) => `<g transform="translate(${n(x)} ${n(y)})${deg ? ` rotate(${deg})` : ''}">${body}</g>`;

// ---- lines along a 'v' road
// RM 1103 centre line: 3 m mark, 5 m gap. 8 m does not go into 20: two tiles hold five of them, so there is a tile 'a' and a tile 'b'.
const CENTRE = { a: [[0, 3], [8, 11], [16, 19]], b: [[4, 7], [12, 15]] };
const centre = (phase, from = 0, to = 20) => CENTRE[phase].map(([p, q]) => [Math.max(p, from), Math.min(q, to)]).filter(([p, q]) => q - p > 0.4).map(([p, q]) => vline(C, p, q)).join('');
// RM 1101 lane line (both lanes the same way): 1 m mark, 5 m gap. 20 m = 3 modules and a bit: 1 m and 5.67.
const laneLine = (x = C, from = 0, to = 20) => [2.83, 9.5, 16.17].filter((p) => p >= from && p + 1 <= to).map((p) => vline(x, p, p + 1)).join('');
// RM 1104 warning line (the last stretch before a junction, bends): 4 m mark, 2 m gap (2.67 here, three to a tile).
const warning = (x = C, from = 0, to = 20) => [1.33, 8, 14.67].map((p) => [Math.max(p, from), Math.min(p + 4, to)]).filter(([p, q]) => q - p > 0.6).map(([p, q]) => vline(x, p, q)).join('');
// RM 1001 double white line: two 150 mm lines 100 mm apart.
const doubleWhite = (x = C, from = 0, to = 20) => vline(x - 0.24, from, to, 150) + vline(x + 0.24, from, to, 150);
// RM 1041 / 1040: one yellow line at the kerb (some hours), two (24 hours).
const yellow = (x, side, two, from = 0, to = 20) => vline(x + side * 0.3, from, to, 100, YELLOW) + (two ? vline(x + side * 0.78, from, to, 100, YELLOW) : '');
const kerbs = (two = false, from = 0, to = 20) => yellow(A, 1, two, from, to) + yellow(B, -1, two, from, to);

// ---- letters. Words stretched to the manual's height and width.
const WORDS = require('./words.json');
const text = (str, x, y, w, h, fill = WHITE) => `<path transform="translate(${n(x)} ${n(y)}) scale(${n(w / WORDS[str].w)} ${n(h / WORDS[str].h)})" d="${WORDS[str].d}" fill="${fill}"${/[a-z]/i.test(str) ? '' : ` stroke="${fill}" stroke-width="${str === '慢駛' ? 0.03 : 0.12}" stroke-linejoin="round"`}/>`;
// RM 1047/1048 a bus stop 13 m x 3 m against the left kerb of traffic going UP the page. Its words, from the top: see busBox.
const busBox = (y = 3.5) => {
  const YELLOW = WHITE;  // Cap. 374G reg. 9(2): white unless the Schedule says otherwise, and it does not
  const x0 = A + 0.55, x1 = A + 3, out = [];
  const word = (s, at, w, h) => out.push(text(s, x0 + (x1 - x0 - w) / 2 - 0.05, y + at, w, h));
  word('BUS', 0.7, 1.575, 1.6); word('STOP', 3.3, 2.0, 1.6); word('巴士', 5.9, 2.08, 2.7, true); word('站', 9.6, 1.0, 2.7, true);
  // dashes of a metre, corners closed
  for (let p = 0; p < 13; p += 2) out.push(vline(x1, y + p, y + Math.min(13, p + 1), 100, YELLOW));
  out.push(hline(y + 0.13, x1 - 1, x1 + 0.13, 100, YELLOW), hline(y + 12.87, x1 - 1, x1 + 0.13, 100, YELLOW), hline(y + 0.13, x0, x0 + 0.7, 100, YELLOW), hline(y + 12.87, x0, x0 + 0.7, 100, YELLOW));
  return out.join('');
};
// Arrows RM 1017.. 4 m long, pointing up the page, their foot at 0,0
const head = (x, y, deg, s = 1) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${deg}) scale(${s})">${poly([[0, -1.25], [0.5, 0.05], [0.13, -0.1], [-0.13, -0.1], [-0.5, 0.05]])}</g>`;
const branch = (side, from, up) => `<path d="M0 ${from} C0 ${n(from - up * 0.7)} ${n(side * 0.25)} ${n(from - up)} ${n(side * 0.75)} ${n(from - up)}" fill="none" stroke="${WHITE}" stroke-width="0.26"/>` + head(side * 0.62, from - up, side * 90, 0.72);
const arrowAhead = () => rect(-0.14, -2.85, 0.28, 2.85) + head(0, -2.75, 0);
const arrowTurn = (side) => rect(-0.14, -2.2, 0.28, 2.2) + branch(side, -2.15, 1.1);
const arrowAheadTurn = (side) => arrowAhead() + branch(side, -0.35, 1.0);
const arrowAll = () => arrowAhead() + branch(-1, -0.35, 1.0) + branch(1, -0.35, 1.0);
// RM 1023 left or right
const arrowFork = () => rect(-0.14, -2.2, 0.28, 2.2) + branch(-1, -2.15, 1.1) + branch(1, -2.15, 1.1);
// RM 1115 give-way triangle 3.6 x 1.2 m, its point away from the junction (foot down the page)
const giveWaySign = (x, y) => `<path transform="translate(${n(x)} ${n(y)})" fill="${WHITE}" fill-rule="evenodd" d="M-0.6 0 H0.6 L0 3.6 Z M-0.33 0.6 L0 2.55 L0.33 0.6 Z"/>`;

// ---- across the road
// RM 1011 stop line over the half coming towards y from below
const stopLine = (y, x0 = A + 0.5, x1 = C - 0.15) => hline(y, x0, x1, 200);
// RM 1013 give way: two rows, 0.6 m marks, 0.3 m gaps (drawn 0.9/0.45)
const giveWay = (y, x0 = A, x1 = C) => { let s = ''; for (let p = x0 + 0.15; p + 0.8 <= x1 + 0.1; p += 1.2) s += hline(y, p, p + 0.8, 200) + hline(y + 0.72, p, p + 0.8, 200); return s; };
// RM 1106 the main road's edge over the other half: one row
const edgeDash = (y, x0 = C, x1 = B) => { let s = ''; for (let p = x0 + 0.25; p + 0.8 <= x1 + 0.1; p += 1.2) s += hline(y, p, p + 0.8, 100); return s; };
// RM 1070/1071/1075 zebra: bars 0.6 wide, 3 m long, the give-way dashes 1 m off
const zebraBars = (y0, y1) => { let s = ''; for (let p = A + 0.2; p < B - 0.3; p += 1.2) s += rect(p, y0, 0.66, y1 - y0); return s; };
const dashes = (y, x0, x1) => { let s = ''; for (let p = x0 + 0.1; p < x1 - 0.3; p += 0.9) s += hline(y, p, p + 0.5, 150); return s; };
// RM 1072 zigzags: marks of 1.59 m in a strip half a metre wide, 0.15 m apart
const zigzag = (x, y0, count, step = 1.74) => { let s = ''; for (let i = 0; i < count; i++) { const p = y0 + i * step, l = i % 2 ? 0.25 : -0.25; s += `<line x1="${n(x + l)}" y1="${n(p)}" x2="${n(x - l)}" y2="${n(p + 1.59)}" stroke="${WHITE}" stroke-width="0.2"/>`; } return s; };
// signal crossing: yellow bars 0.3 wide 0.7 apart between two rows of studs (RM 1075)
const signalBars = (y0, y1, x0 = A, x1 = B) => { let s = ''; for (let p = x0 + 0.55; p < x1 - 0.4; p += 1.0) s += rect(p, y0 + 0.28, 0.36, y1 - y0 - 0.56, YELLOW); for (let p = x0 + 0.3; p < x1; p += 0.94) s += rect(p, y0 - 0.1, 0.22, 0.22) + rect(p, y1 - 0.12, 0.22, 0.22); return s; };

// ---- the ground: which sides the road leaves by ('nesw'), which of those open straight into another junction tile
const ARM = { n: 0, e: 90, s: 180, w: 270 };
const R = 1.6;
// One path, the carriageway with its rounded corners. Corner squares run clockwise from the top right: between n and e, e and s, s and w, w and n.
function carriageway(arms, open = '') {
  let d = `M${A} ${A}H${B}V${B}H${A}Z`;
  const has = (a) => arms.includes(a), rot = (k, x, y) => { let p = [x - 10, y - 10]; for (let i = 0; i < k; i++) p = [-p[1], p[0]]; return `${n(p[0] + 10)} ${n(p[1] + 10)}`; };
  ['n', 'e', 's', 'w'].forEach((a, k) => {
    const next = 'nesw'[(k + 1) % 4];
    if (has(a)) d += `M${rot(k, 5, 0)}L${rot(k, 15, 0)}L${rot(k, 15, 5.01)}L${rot(k, 5, 5.01)}Z`;
    if (has(a) && has(next)) {
      if (open.includes(a) && open.includes(next)) d += `M${rot(k, 15, 0)}L${rot(k, 20, 0)}L${rot(k, 20, 5)}L${rot(k, 15, 5)}Z`;
      else d += `M${rot(k, 15, 5 - R)}A${R} ${R} 0 0 0 ${rot(k, 15 + R, 5)}L${rot(k, 15, 5)}Z`;
    }
  });
  return d;
}
// The carriageway alone, as the painter reads it: one flat shape (its kerb, flagstones and back strip are worked out from it).
const BEND = 'M5 0 A15 15 0 0 0 20 15 V5 A5 5 0 0 1 15 0Z';   // from the top side round to the right side
const ground = (arms, open = '') => `<path d="${arms === 'bend' ? BEND : carriageway(arms, open)}" fill="#f00"/>`;
// Double yellow lines at a junction. With lights: only from the tile's edge to the crossing, for the box and the crossing are yellow
// enough; without: round the corners and along the far side.
function cornerYellow(arms, open = '', signals = false) {
  let s = '';
  ['n', 'e', 's', 'w'].forEach((a, k) => {
    const next = 'nesw'[(k + 1) % 4];
    if (!arms.includes(a)) { s += turn(k * 90, signals ? [0, 19].map((x) => rect(x, 5.17, 1.0, wide[100], YELLOW) + rect(x, 5.65, 1.0, wide[100], YELLOW)).join('') : rect(0, 5.17, 20, wide[100], YELLOW) + rect(0, 5.65, 20, wide[100], YELLOW)); return; }
    if (signals) { if (!open.includes(a)) s += turn(k * 90, [5.3, 5.78, 14.7, 14.22].map((x) => vline(x, 0, 1.0, 100, YELLOW)).join('')); return; }
    if (arms.includes(next) && !(open.includes(a) && open.includes(next))) s += turn(k * 90, [0.3, 0.78].map((g) => `<path d="M${15 - g} 0V${5 - R}A${R + g} ${R + g} 0 0 0 ${15 + R} ${5 + g}H20" fill="none" stroke="${YELLOW}" stroke-width="${wide[100]}"/>`).join(''));
  });
  return s;
}
// One signal-controlled arm at the top of the tile: the crossing and its studs. The stop line is 1 m and a half off, on the tile before.
const signalArm = () => signalBars(1.25, 4.45);
function signalJunction(arms, open = '', id = 'bx') {
  const o = (a) => open.includes(a);
  // the yellow box takes in the open arms, and the corner between two of them
  let area = `M${A} ${A}H${B}V${B}H${A}Z`, edge = '';
  'nesw'.split('').forEach((a, k) => {
    const next = 'nesw'[(k + 1) % 4], r = (x, y) => { let p = [x - 10, y - 10]; for (let i = 0; i < k; i++) p = [-p[1], p[0]]; return `${n(p[0] + 10)} ${n(p[1] + 10)}`; };
    if (o(a)) area += `M${r(5, -0.1)}L${r(15, -0.1)}L${r(15, 5.1)}L${r(5, 5.1)}Z`;
    if (o(a) && o(next)) area += `M${r(14.9, -0.1)}L${r(20.1, -0.1)}L${r(20.1, 5.1)}L${r(14.9, 5.1)}Z`;
    // its border: along every side that is not open
    if (!o(a)) edge += `M${r(o('nesw'[(k + 3) % 4]) ? 0 : 5, 5.2)}L${r(o(next) ? 20 : 15, 5.2)}`;
    if (o(a) && !o(next)) edge += `M${r(14.8, 0)}L${r(14.8, 5.2)}`;
    if (o(a) && !o('nesw'[(k + 3) % 4])) edge += `M${r(5.2, 0)}L${r(5.2, 5.2)}`;
  });
  let hatch = '';
  // one grid for the whole junction: the lines meet at the tiles' edges (20 m is not a whole number of pitches, so it is cut to fit: 20 / 6)
  const g = 20 / 6;
  for (let i = -7; i < 14; i++) hatch += `M${n(i * g)} 0l20 20M${n(20 - i * g)} 0l-20 20`;
  let s = `<clipPath id="${id}"><path d="${area}"/></clipPath><g clip-path="url(#${id})"><path d="${hatch}" stroke="${YELLOW}" stroke-width="0.3" fill="none"/></g><path d="${edge}" stroke="${YELLOW}" stroke-width="0.4" fill="none"/>`;
  for (const a of arms) if (!o(a)) s += turn(ARM[a], signalArm());
  return cornerYellow(arms, open, true) + s;
}
module.exports = { ground, cornerYellow, signalJunction, A, B, C, WHITE, YELLOW, rect, vline, hline, turn, move, centre, laneLine, warning, doubleWhite, yellow, kerbs, text, busBox,
  arrowAhead, arrowAll, arrowFork, arrowTurn, arrowAheadTurn, giveWaySign, stopLine, giveWay, edgeDash, zebraBars, dashes, zigzag, signalBars };
