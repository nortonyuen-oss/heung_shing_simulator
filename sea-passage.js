// A ship's way over the open sea, tile by tile: with few turns, off the shore where there is room, and straight across
// under a high bridge. Pure functions, shared by the 避風塘 boats (typhoon-shelter-fleet.js) and the visiting superyacht
// (visiting-yacht.js).
//
// A high road bridge (天橋, 懸索橋: road-flyovers.js) leaves the water under its deck open: `span(row, col)` is null on
// any other tile, else { axis: 'row' | 'col', tower } - the way the bridge runs, and whether a 懸索橋's tower stands
// there. A boat passes between the towers and never turns to run along under the deck.

function canSailBetweenTiles(span, r, c, nr, nc) {
  if (!span) return true;
  const to = span(nr, nc);
  if (!to) return true;
  if (to.tower) return false;
  const from = span(r, c);
  return !(from && from.axis === to.axis && (to.axis === 'row' ? nc !== c : nr !== r));
}

// How far every tile is from the nearest thing that is not sea: an Int16Array, row by row (-1: no shore anywhere).
function measureSeaRoom(isSea, width, height) {
  const room = new Int16Array(width * height).fill(-1);
  const queue = [];
  for (let i = 0; i < room.length; i++) if (!isSea(Math.floor(i / width), i % width)) { room[i] = 0; queue.push(i); }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]; const r = Math.floor(i / width); const c = i % width;
    [[-1, 0], [0, 1], [1, 0], [0, -1]].forEach(([dr, dc]) => {
      const nr = r + dr; const nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= height || nc >= width || room[nr * width + nc] >= 0) return;
      room[nr * width + nc] = room[i] + 1;
      queue.push(nr * width + nc);
    });
  }
  return room;
}

/**
 * The way from `start` [row, col] to the nearest tile `isGoal` accepts (the map's edge, when none is given): [[r, c], ...],
 * or null when there is none. `roomTiles`: the distance off the shore she keeps where she can. `startHeadings`: the only
 * ways she may set off (0 to 3: n, e, s, w). `stepCost(r, c, heading)`: what more it costs her to be there, whole numbers.
 */
function planSeaPassage({ start, isSea, span = null, isGoal = null, width, height, turnCost = 4, roomTiles = 2, room = null, startHeadings = null, stepCost = null }) {
  if (!start || !isSea(start[0], start[1])) return null;
  const goal = isGoal || ((r, c) => r === 0 || c === 0 || r === height - 1 || c === width - 1);
  const off = room || measureSeaRoom(isSea, width, height);
  const steps = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const best = new Int32Array(width * height * 4).fill(-1);
  const from = new Int32Array(width * height * 4).fill(-1);
  const buckets = [];
  const push = (cost, s) => { (buckets[cost] || (buckets[cost] = [])).push(s); };
  const s0 = start[0] * width + start[1];
  for (const d of startHeadings || [0, 1, 2, 3]) { best[s0 * 4 + d] = 0; push(0, s0 * 4 + d); }
  let end = -1;
  // the costs are small whole numbers: one list for each
  for (let cost = 0; cost < buckets.length && end < 0; cost++) {
    const list = buckets[cost];
    if (!list) continue;
    for (let q = 0; q < list.length; q++) {
      const s = list[q];
      if (best[s] !== cost) continue;
      const i = s >> 2; const d = s & 3; const r = Math.floor(i / width); const c = i % width;
      if (goal(r, c)) { end = s; break; }
      for (let nd = 0; nd < 4; nd++) {
        if (i === s0 && startHeadings ? nd !== d : ((nd + 2) & 3) === d && i !== s0) continue;
        const nr = r + steps[nd][0]; const nc = c + steps[nd][1];
        if (nr < 0 || nc < 0 || nr >= height || nc >= width || !isSea(nr, nc) || !canSailBetweenTiles(span, r, c, nr, nc)) continue;
        const ni = nr * width + nc; const n = ni * 4 + nd;
        const short = off[ni] < 0 ? 0 : Math.max(0, roomTiles - off[ni]);
        const next = cost + 1 + 2 * short + (nd === d ? 0 : turnCost) + (stepCost ? stepCost(nr, nc, nd) : 0);
        if (best[n] >= 0 && best[n] <= next) continue;
        best[n] = next; from[n] = s; push(next, n);
      }
    }
  }
  if (end < 0) return null;
  const path = [];
  for (let s = end; s >= 0; s = from[s]) path.unshift([Math.floor((s >> 2) / width), (s >> 2) % width]);
  return path;
}

const seaPassageApi = { canSailBetweenTiles, measureSeaRoom, planSeaPassage };
if (typeof module !== 'undefined' && module.exports) module.exports = seaPassageApi;
if (typeof globalThis !== 'undefined') Object.assign(globalThis, seaPassageApi);
