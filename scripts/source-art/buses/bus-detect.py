"""bus-detect.py: finding a bus on one view of an AI sheet - for skew-bus.py.

The slopes come from the art's own straight lines (window rows, bands, grilles), not the outline: a number
plate or a bumper's curve tilts a bottom edge, the lines inside hold true. The near corner is where the end
face's lines give way to the side's (each edge pixel votes face or side by its direction). The ends are the
body's vertical edges (mirrors skipped); the height is the back end's.
"""
import math
import numpy as np

VIEWS = {  # sheet quadrant -> game direction, which side the end face is on, which end it is
    'TL': dict(dir='ne', face='left', end='rear'),
    'TR': dict(dir='nw', face='right', end='rear'),
    'BL': dict(dir='sw', face='left', end='front'),
    'BR': dict(dir='se', face='right', end='front'),
}

def vertical_edge(mask, side):
    """The body's vertical edge at one end: the longest run of rows whose outermost pixel holds still
    (a mirror sticks out for a few rows only). Returns (x, top row, bottom row)."""
    rows = np.nonzero(mask.any(1))[0]
    xs = {int(y): int(np.nonzero(mask[y])[0][0] if side == 'left' else np.nonzero(mask[y])[0][-1]) for y in rows}
    best, start, ref, prev = (0, -1), None, None, None
    for y in rows:
        x = xs[int(y)]
        if start is not None and y == prev + 1 and abs(x - ref) <= 2:
            prev = y; continue
        if start is not None and prev - start > best[1] - best[0]: best = (start, prev)
        start, ref, prev = y, x, y
    if start is not None and prev - start > best[1] - best[0]: best = (start, prev)
    run = [xs[int(y)] for y in range(best[0], best[1] + 1)]
    return float(np.median(run)), int(best[0]), int(best[1])

def edge_pixels(img, mask):
    """Interior edge pixels (the outline left out): y, x, strength, line angle (rad, y down)."""
    a = np.asarray(img).astype(float)
    m = mask.copy()
    for _ in range(4):
        m = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)
    gray = a[..., :3] @ np.array([0.299, 0.587, 0.114])
    p = np.pad(gray, 1, mode='edge')
    gx = (p[1:-1, 2:] - p[1:-1, :-2]) * 2 + (p[:-2, 2:] - p[:-2, :-2]) + (p[2:, 2:] - p[2:, :-2])
    gy = (p[2:, 1:-1] - p[:-2, 1:-1]) * 2 + (p[2:, :-2] - p[:-2, :-2]) + (p[2:, 2:] - p[:-2, 2:])
    mag = np.hypot(gx, gy) * m
    ys, xs = np.nonzero(mag > np.percentile(mag[m], 80))
    line = np.arctan2(gy[ys, xs], gx[ys, xs]) + math.pi / 2
    return ys.astype(float), xs.astype(float), mag[ys, xs], line

def family_slope(ys, xs, w, line, lo_deg, hi_deg, min_len):
    """The slope of a family of parallel lines (window rows, bands, sills): a Hough over the edge pixels whose
    direction fits, its strongest long lines, their length-weighted median angle."""
    thetas = np.radians(np.arange(lo_deg, hi_deg + 0.001, 0.2))
    diag = int(math.hypot(xs.max() + 1, ys.max() + 1)) + 2
    acc = np.zeros((len(thetas), 2 * diag + 1))
    for i, t in enumerate(thetas):
        ok = np.abs(np.sin(line - t)) < math.sin(math.radians(6))
        rho = (-xs[ok] * math.sin(t) + ys[ok] * math.cos(t) + diag).astype(int)
        np.add.at(acc[i], rho, w[ok])
    found = []
    a = acc.copy()
    for _ in range(14):
        i, j = np.unravel_index(np.argmax(a), a.shape)
        if a[i, j] <= 0: break
        t = thetas[i]; rho = j - diag
        on = np.abs(-xs * math.sin(t) + ys * math.cos(t) - rho) < 1.5
        if on.sum() > 15:
            along = xs[on] * math.cos(t) + ys[on] * math.sin(t)
            length = np.percentile(along, 97) - np.percentile(along, 3)
            if length >= min_len:
                mm, _ = np.polyfit(xs[on], ys[on], 1, w=w[on]); found.append((math.atan(mm), length))
        a[max(0, i - 10):i + 11, max(0, j - 5):j + 6] = 0
    if not found: return math.tan(math.radians((lo_deg + hi_deg) / 2))
    found.sort(); weights = np.cumsum([f[1] for f in found])
    return math.tan(found[int(np.searchsorted(weights, weights[-1] / 2))][0])

def corner_split(xs, line, w, face_slope, side_slope, face_left, x_lo, x_hi):
    """Where the end face's lines give way to the side's: each edge pixel voted face or side by its direction,
    the column that best splits the votes."""
    tf, ts = math.atan(face_slope), math.atan(side_slope)
    tol = math.sin(math.radians(7))
    is_face = np.abs(np.sin(line - tf)) < tol
    is_side = np.abs(np.sin(line - ts)) < tol
    cols = np.arange(int(x_lo), int(x_hi) + 1)
    vote = np.zeros(len(cols))
    k = ((xs >= x_lo) & (xs <= x_hi))
    idx = (xs[k] - int(x_lo)).astype(int)
    np.add.at(vote, idx, np.where(is_face[k], w[k], 0) - np.where(is_side[k], w[k], 0))
    # face to one side, side to the other: the split maximising agreement
    if not face_left: vote = vote[::-1]
    score = np.cumsum(vote) - (np.cumsum(vote[::-1])[::-1] - vote)
    best = int(np.argmax(score))
    return float(cols[best] if face_left else cols[::-1][best])

def find_box(img, view, pins):
    """The bus on one view: A its near bottom corner, C the end face's far bottom corner, E the side's far
    bottom corner, hA/hE the body's height, and the side's and end face's slopes (positive)."""
    a = np.asarray(img); mask = a[..., 3] > 128
    H, W = mask.shape
    cols = np.nonzero(mask.any(0))[0]
    bot = np.array([H - 1 - np.argmax(mask[::-1, c]) for c in cols], float)
    left_x, l0, l1 = vertical_edge(mask, 'left')
    right_x, r0, r1 = vertical_edge(mask, 'right')
    face_left = VIEWS[view]['face'] == 'left'
    across = right_x - left_x
    # the two slopes from the art's own straight lines (window rows, bands, grilles), not the outline: a
    # number plate or a bumper's curve tilts a bottom edge, the lines inside hold true
    ys, xs, w, line = edge_pixels(img, mask)
    down = family_slope(ys, xs, w, line, 8, 42, across * 0.08)     # '\\' lines
    up = -family_slope(ys, xs, w, line, -42, -8, across * 0.08)    # '/' lines, as a positive slope
    side_s, face_s = (up, down) if face_left else (down, up)
    side_s, face_s = pins.get('sideSlope', side_s), pins.get('faceSlope', face_s)
    # the near corner: where the face's lines give way to the side's
    face_end = left_x if face_left else right_x
    lo, hi = (left_x + across * 0.06, left_x + across * 0.45) if face_left else (right_x - across * 0.45, right_x - across * 0.06)
    signed_face = face_s if face_left else -face_s       # image slope (y down) of the face lines
    signed_side = -side_s if face_left else side_s
    ax = pins.get('Ax', corner_split(xs, line, w, signed_face, signed_side, face_left, lo, hi))
    # the side's bottom line on the outline: its upper edge, the wheels below it left out
    side_lo, side_hi = (ax + across * 0.06, right_x - across * 0.04) if face_left else (left_x + across * 0.04, ax - across * 0.06)
    sel = (cols > side_lo) & (cols < side_hi)
    cx_, by_ = cols[sel].astype(float), bot[sel]
    m, b = signed_side, float(np.percentile(by_ - signed_side * cx_, 25))
    for _ in range(6):
        keep = (by_ - (m * cx_ + b)) < 3
        m, b = np.polyfit(cx_[keep], by_[keep], 1)
    mS = (float(m), float(b))
    ay = mS[0] * ax + mS[1]
    mF = (signed_face, ay - signed_face * ax)
    mL, mR = (mF, mS) if face_left else (mS, mF)
    A = (ax, ay)
    Lp = (left_x, mL[0] * left_x + mL[1])
    Rp = (right_x, mR[0] * right_x + mR[1])
    C, E = (Lp, Rp) if face_left else (Rp, Lp)
    # the body's height, for the lamps: at the back end, the bottom line up to the roof's edge just inside
    # the end (a front may be raked or slope down to the windscreen, so never the front)
    top = np.array([np.argmax(mask[:, c]) for c in cols], float)
    inset = across * 0.03
    top_at = lambda x: float(np.median(top[np.abs(cols - x) <= 2]))
    rear_is_face = VIEWS[view]['end'] == 'rear'
    end_x = lambda p: p[0] + (inset if p[0] <= left_x + 1 else -inset)
    h_face_end, h_side_end = C[1] - top_at(end_x(C)), E[1] - top_at(end_x(E))
    h_back = h_face_end if rear_is_face else h_side_end
    hA = hE = h_back
    hA, hE = pins.get('hA', hA), pins.get('hE', hE)
    if 'A' in pins: A = tuple(pins['A'])
    if 'C' in pins: C = tuple(pins['C'])
    if 'E' in pins: E = tuple(pins['E'])
    return dict(A=A, C=C, E=E, hA=float(hA), hE=float(hE), sideSlope=float(side_s), faceSlope=float(face_s),
                hFaceEnd=float(pins.get('hFaceEnd', h_face_end)), hSideEnd=float(pins.get('hSideEnd', h_side_end)))
