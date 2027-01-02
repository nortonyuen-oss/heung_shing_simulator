// Paints a road piece (pieces.js) as the game shows it: the carriageway's shape and its markings come as plan drawings, and everything
// else - asphalt worn by wheels, kerb stones, flagstones, the brick strip at the back, stains, ironwork - is worked out from
// how far a point is from the kerb. Seen from the game's angle, lit as its buildings are (the lower right side in shade).
const sharp = require('sharp');
const N = 800, PX = N / 20;                // the plan's raster
const CANVAS = 256, TILE = 254;            // the picture, and the tile in it (road-pieces.js ROAD_PIECE_WIDTH_TILES)
const UNIT = TILE / 100;                   // its pixels to one of the game's at zoom 1
const BASE = 15;                           // the earth under a tile, game px (the old tiles' own)
const SUPER = 4;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scale = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const hash = (i, j, s) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s, 506952119); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// noise that comes round every 20 m, so that it runs on over the edge into the next tile
function noise(x, y, perTile, seed) {
  const f = perTile / 20, X = x * f, Y = y * f, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, m = (a) => ((a % perTile) + perTile) % perTile;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (p, q) => hash(m(p), m(q), seed);
  return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
}
const fbm = (x, y, n, s) => (noise(x, y, n, s) * 4 + noise(x, y, n * 2, s + 1) * 2 + noise(x, y, n * 4, s + 2)) / 7;

// how far every cell is from the nearest set one, metres
function distance(set) {
  const INF = 1e9, d = new Float32Array(N * N), f = new Float32Array(N), v = new Int32Array(N), z = new Float32Array(N + 1);
  const pass = (get, put) => {
    for (let q = 0; q < N; q++) f[q] = get(q);
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < N; q++) { let s; do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0;
    for (let q = 0; q < N; q++) { while (z[k + 1] < q) k++; put(q, (q - v[k]) ** 2 + f[v[k]]); }
  };
  for (let i = 0; i < N * N; i++) d[i] = set[i] ? 0 : 1e7;
  for (let x = 0; x < N; x++) pass((q) => d[q * N + x], (q, r) => { d[q * N + x] = r; });
  for (let y = 0; y < N; y++) { const o = y * N; pass((q) => d[o + q], (q, r) => { d[o + q] = r; }); }
  for (let i = 0; i < N * N; i++) d[i] = Math.sqrt(d[i]) / PX;
  return d;
}

// Hong Kong's streets in the photographs, warmed to the ground of the game's own lots
const C = {
  road: [84, 82, 78], roadDark: [66, 64, 61], roadPale: [103, 100, 94], slab: [156, 147, 132], joint: [104, 95, 82], back: [134, 112, 98], backJoint: [92, 76, 66],
  kerb: [204, 197, 181], kerbJoint: [122, 113, 99], line: [55, 51, 47], white: [226, 221, 207], yellow: [209, 160, 52], iron: [70, 68, 66], ironEdge: [44, 42, 40],
  concrete: [140, 134, 124], tactile: [196, 160, 78], wall: [168, 160, 146], wallStain: [116, 106, 92], earth: [132, 98, 68], earthDark: [104, 76, 54],
};
const raster = (body) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}" viewBox="0 0 20 20"><rect width="20" height="20" fill="#000"/>${body}</svg>`)).removeAlpha().raw().toBuffer();
// how high the ground stands at a point of a tile that rises to one side, game px
const HEIGHT = { n: (x, y) => 1 - y / 20, s: (x, y) => y / 20, w: (x) => 1 - x / 20, e: (x) => x / 20 };

async function paint(o, seed = 1) {
  const [plain, lines, extra] = await Promise.all([raster(o.ground), raster(o.marks || ''), raster(o.extra || '')]);
  const isRoad = new Uint8Array(N * N), isNot = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) { isRoad[i] = plain[i * 3] > 127 ? 1 : 0; isNot[i] = 1 - isRoad[i]; }
  const out = distance(isRoad), inn = distance(isNot);
  const cell = (x, y) => clamp(Math.floor(y * PX), 0, N - 1) * N + clamp(Math.floor(x * PX), 0, N - 1);
  const dist = (d, x, y) => d[cell(x, y)];
  const inBox = (b, x, y) => x > b[0] && x < b[0] + b[2] && y > b[1] && y < b[1] + b[3];
  const rim = (b, x, y) => Math.min(x - b[0], b[0] + b[2] - x, y - b[1], b[1] + b[3] - y);
  // stains: every piece's the same along its edges, where it meets any other, and its own inside
  const stain = (x, y, n, s) => {
    const edge = Math.min(x, y, 20 - x, 20 - y), w = smooth(0, 4, edge);
    return w <= 0 ? fbm(x, y, n, s) : w >= 1 ? fbm(x, y, n, s + seed * 131) : fbm(x, y, n, s) * (1 - w) + fbm(x, y, n, s + seed * 131) * w;
  };
  // wheels keep to their lanes up to a junction and go every way in it
  const keep = (x, y) => {
    if (o.tracks === false) return 0;
    if (!o.fade) return 1;
    const arm = { n: y, e: 20 - x, s: 20 - y, w: x }, arms = o.fade === 'nesw' ? 'nesw' : o.fade.toLowerCase();
    return Math.max(...[...arms].map((a) => smooth(6, 1, arm[a])));
  };
  const carriageway = (x, y, i) => {
    const e = inn[i], pad = extra[i * 3] / 255;
    let c = mix(C.road, C.roadPale, clamp(stain(x, y, 7, 1) * 1.5 - 0.55) * 0.5);
    if (pad > 0.5) c = mix(C.concrete, C.roadDark, clamp(stain(x, y, 9, 20) * 1.6 - 0.6) * 0.45);
    // tyres 0.95 m either side of a lane's middle (lanes 5 m wide from the kerb), a drip of oil between
    const k = keep(x, y);
    if (k > 0) { const w = Math.abs(((e % 5) + 5) % 5 - 2.5), t = Math.exp(-(((w - 0.95) / 0.42) ** 2)), oil = Math.exp(-((w / 0.35) ** 2)); c = mix(c, C.roadDark, k * (t * 0.34 + oil * 0.16) * (0.55 + 0.6 * noise(x, y, 11, 3))); }
    for (const p of o.patches || []) if (inBox(p, x, y)) { c = mix(c, p[4] < 0 ? C.roadDark : C.roadPale, Math.abs(p[4])); if (rim(p, x, y) < 0.1) c = mix(c, C.line, 0.5); }
    c = scale(c, 0.955 + hash(Math.floor(x * 9), Math.floor(y * 9), seed + 7) * 0.09);
    // the gutter: a paler channel, grime at the kerb
    if (e < 0.5) c = mix(c, C.roadPale, 0.28);
    c = mix(c, C.line, 0.3 * (1 - smooth(0, 0.9, e)) * (0.4 + noise(x, y, 13, 5)));
    for (const g of o.covers || []) if (inBox(g, x, y)) { const mid = g[2] > g[3] ? Math.abs(x - g[0] - g[2] / 2) < 0.05 : Math.abs(y - g[1] - g[3] / 2) < 0.05; c = rim(g, x, y) < 0.1 || mid ? C.ironEdge : mix(C.iron, C.roadPale, 0.45); }
    // the paint, worn
    const r = lines[i * 3], g = lines[i * 3 + 1], lit = Math.max(r, g) / 235;
    if (lit > 0.3) c = mix(c, lines[i * 3 + 2] < r * 0.55 ? C.yellow : C.white, clamp(lit) * (0.95 - 0.34 * smooth(0.5, 0.85, fbm(x, y, 90, 9)) - 0.16 * noise(x, y, 9, 11)));
    for (const q of o.gullies || []) if (inBox(q, x, y)) { const along = q[2] > q[3] ? x - q[0] : y - q[1]; c = (along % 0.24) < 0.12 ? C.ironEdge : mix(C.iron, C.roadPale, 0.3); }
    // the kerb's upright face shows on the far side; on the near side only its shadow
    if (e < 0.24) {
      const gx = dist(inn, x + 0.12, y) - dist(inn, x - 0.12, y), gy = dist(inn, x, y + 0.12) - dist(inn, x, y - 0.12);
      c = gx + gy > 0 ? mix(gx > gy ? [118, 110, 98] : [150, 141, 126], C.line, smooth(0.15, 0.24, e) * 0.55) : mix(c, C.line, 0.55);
    }
    return c;
  };
  const kerbstone = (x, y, i) => { // granite, a metre a stone
    const gx = Math.abs(dist(out, x + 0.1, y) - dist(out, x - 0.1, y)), gy = Math.abs(dist(out, x, y + 0.1) - dist(out, x, y - 0.1)), along = gx > gy ? y : x;
    let c = scale(C.kerb, 0.93 + hash(Math.floor(along), gx > gy ? 3 : 5, 30) * 0.12);
    if (((along % 1) + 1) % 1 < 0.09) c = mix(c, C.kerbJoint, 0.75);
    if (out[i] > 0.34) c = mix(c, C.joint, 0.7);
    return mix(c, C.joint, 0.3 * smooth(0.5, 0.85, fbm(x, y, 16, 31)));
  };
  const pavement = (x, y, i) => {
    const q = out[i];
    if (o.concrete) { // a bridge's: cast, a joint every 5 m
      let c = scale(C.slab, 0.97 + hash(Math.floor(x * 9), Math.floor(y * 9), seed + 7) * 0.06);
      if (Math.min(((x % 5) + 5) % 5, ((y % 5) + 5) % 5) < 0.09) c = mix(c, C.joint, 0.6);
      return mix(c, C.joint, 0.4 * smooth(0.52, 0.8, stain(x, y, 8, 50)));
    }
    const back = q > 2.9 && extra[i * 3 + 2] < 127, m = back ? 0.5 : 1;
    // bricks laid two and two at the back, flagstones a metre square in front
    let a = Math.floor(x / m), b = Math.floor(y / m), fx = x / m - a, fy = y / m - b;
    if (back) { if ((a + b) & 1) { b = b * 2 + (fy > 0.5 ? 1 : 0); fy = (fy * 2) % 1; } else { a = a * 2 + (fx > 0.5 ? 1 : 0); fx = (fx * 2) % 1; } }
    const tone = hash(a, b, seed + (back ? 41 : 40));
    let c = scale(back ? C.back : C.slab, 0.9 + tone * 0.17);
    if (!back && tone > 0.94) c = mix(c, [178, 170, 155], 0.6);
    if (!back && tone < 0.05) c = mix(c, C.joint, 0.35);
    const jw = back ? 0.12 : 0.075;
    if (fx < jw || fy < jw) c = mix(c, back ? C.backJoint : C.joint, back ? 0.55 : 0.7); else if (fx < jw * 2.4 || fy < jw * 2.4) c = scale(c, 1.035);
    if (back && q < 3.08) c = C.joint;
    // light ageing: damp, grime, chewing gum
    c = mix(c, C.joint, 0.4 * smooth(0.52, 0.8, stain(x, y, 8, 50)));
    if (!back && hash(Math.floor(x * 3.2), Math.floor(y * 3.2), seed + 60) > 0.975) c = mix(c, C.joint, 0.55);
    for (const g of o.boxes || []) if (inBox(g, x, y)) c = rim(g, x, y) < 0.1 ? C.ironEdge : mix(C.iron, C.slab, 0.55);
    if (extra[i * 3 + 1] > 127) c = mix(C.tactile, C.joint, (x * 2.5) % 1 < 0.25 || (y * 2.5) % 1 < 0.25 ? 0.4 : 0.05 + 0.25 * noise(x, y, 20, 70));
    return c;
  };
  const surface = (x, y) => {
    const i = cell(x, y);
    return out[i] <= 0.001 ? carriageway(x, y, i) : out[i] < 0.42 ? kerbstone(x, y, i) : pavement(x, y, i);
  };
  // ---- seen as in the game. y down from the tile's top corner, game px; the picture's foot is the earth's.
  const rise = o.high ? o.rise : 0, lift = (x, y) => (rise ? rise * HEIGHT[o.high](x, y) : 0);
  const over = 20 * (CANVAS / TILE - 1) / 2;   // past the edges, so that no seam shows
  const floor = o.deck || BASE;
  // the plan point seen at (u = (x - y) / 20, v = px down): the surface is a plane, so two of its heights say where
  const point = (u, v) => {
    const at = (s) => s * 1.25 - lift((s + u * 20) / 2, (s - u * 20) / 2), z0 = at(0), s = (v - z0) / (at(1) - z0);
    return [(s + u * 20) / 2, (s - u * 20) / 2];
  };
  const shade = (u, v) => {
    const [x, y] = point(u, v);
    if (x >= -over && y >= -over && x <= 20 + over && y <= 20 + over) {
      if (o.top && HEIGHT[o.high](x, y) < 0.475) return null;
      return surface(clamp(x, 0, 19.999), clamp(y, 0, 19.999));
    }
    if (Math.abs(u) > 1 + over / 20) return null;
    // the sides below the near edges: left the s one (y = 20), right the e one (x = 20)
    const left = u < 0, along = clamp(left ? (1 + u) * 20 : (1 - u) * 20, 0, 19.999), edge = 50 - Math.abs(u) * 25, up = left ? lift(along, 20) : lift(20, along);
    const drop = v - edge;
    if (drop < -up - 1 || drop > floor) return null;
    if (o.top && (drop > 0 || HEIGHT[o.high](left ? along : 20, left ? 20 : along) < 0.475)) return null;
    const light = left ? 1 : 0.8, roadEnd = out[left ? cell(along, 19.99) : cell(19.99, along)] < 0.01;
    let c;
    if (drop < 0 || o.deck) { // a wall under what is raised: cast concrete, streaked
      c = mix(C.wall, C.wallStain, 0.28 * smooth(0.5, 0.85, noise(along, (drop + up) * 0.16, 40, 90) * 0.7 + noise(along, 3, 90, 91) * 0.3));
      if (drop + up < 1.1) c = mix(c, C.kerb, 0.5);
      if (((along % 5) + 5) % 5 < 0.1) c = mix(c, C.joint, 0.6);
      if (o.deck && drop > floor - 1.4) c = mix(c, C.line, 0.45);
    } else if (drop < 5.1) c = roadEnd && !rise ? [70, 68, 65] : [158, 149, 134];
    else c = mix(C.earth, C.earthDark, noise(along, drop * 0.5, 20, 80));
    if (drop > 4.7 && drop < 5.5 && !o.deck) c = C.line;
    return scale(c, light);
  };
  const size = CANVAS * SUPER, sum = new Float32Array(CANVAS * CANVAS * 4), top = CANVAS - (50 + BASE) * UNIT;
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const c = shade(((px + 0.5) / SUPER - CANVAS / 2) / (TILE / 2), ((py + 0.5) / SUPER - top) / UNIT);
    if (!c) continue;
    const k = (Math.floor(py / SUPER) * CANVAS + Math.floor(px / SUPER)) * 4;
    sum[k] += c[0]; sum[k + 1] += c[1]; sum[k + 2] += c[2]; sum[k + 3] += 1;
  }
  const img = Buffer.alloc(CANVAS * CANVAS * 4);
  for (let k = 0; k < img.length; k += 4) {
    const n = sum[k + 3];
    if (!n) continue;
    for (let j = 0; j < 3; j++) img[k + j] = clamp(Math.round(sum[k + j] / n), 0, 255);
    img[k + 3] = Math.round(n / (SUPER * SUPER) * 255);
  }
  return sharp(img, { raw: { width: CANVAS, height: CANVAS, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer();
}

module.exports = { paint, CANVAS, TILE };
