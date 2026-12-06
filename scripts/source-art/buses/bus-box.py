"""bus-box.py: a view warped onto ONE box - for skew-bus.py, a sheet with "method": "box".

The skew (skew-bus.py) keeps the art's own proportions; art drawn from a low eye then comes out tall. Here
each view is cut in three - the end face, the side, the roof - and each mapped onto the same box (the bus's
length, width, and the game's height for a double-decker), so the bus stands as tall as the others (Norton
2026-12-06: the white CMB "用呢個比例啱啲"). The face and the side go by columns - x straight across, down each
column the art's height there onto the box's - and the roof by one affine. The art's two ends are measured
apart (a near end drawn taller): with one height for both, the back's roof rose above the box in the views
that look at the front (his red rings); measured apart, the roof keeps its own rounded line (cutting it
straight instead looked chopped - 硬chop左個頂). The pieces
meet along the box's edges, where the maps agree; verticals stay vertical.
"""
import numpy as np
from PIL import Image

def affine_from(points_dst, points_src):
    M = np.array([[x, y, 1] for x, y in points_dst], float)
    sx = np.linalg.solve(M, [p[0] for p in points_src])
    sy = np.linalg.solve(M, [p[1] for p in points_src])
    return (*sx, *sy)

def sample(src, xs, ys):
    """Bilinear samples of a premultiplied RGBA array; outside it, clear."""
    H, W = src.shape[:2]
    x0 = np.floor(xs).astype(int); y0 = np.floor(ys).astype(int)
    fx, fy = xs - x0, ys - y0
    out = np.zeros(xs.shape + (4,), float)
    for dx, dy, w in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
        xi, yi = x0 + dx, y0 + dy
        ok = (xi >= 0) & (xi < W) & (yi >= 0) & (yi < H)
        out[ok] += src[yi[ok], xi[ok]] * w[ok][:, None]
    return out

def target_box(face_left, anchor, length_px, width_px, height_px):
    ax, ay = anchor
    C = (ax - width_px, ay - width_px / 2) if face_left else (ax + width_px, ay - width_px / 2)
    E = (ax + length_px, ay - length_px / 2) if face_left else (ax - length_px, ay - length_px / 2)
    return dict(A=(ax, ay), C=C, E=E, h=height_px)

def warp(img, box, target, out_size):
    """img: the view; box: its art corners A, C, E and end heights hFaceEnd (A and C, one end of the bus)
    and hSideEnd (E); target: the box's corners and height on the output."""
    A, C, E = box['A'], box['C'], box['E']
    hA = hC = box['hFaceEnd']; hE = box['hSideEnd']
    B, D, F = (A[0], A[1] - hA), (C[0], C[1] - hC), (E[0], E[1] - hE)
    tA, tC, tE, th = target['A'], target['C'], target['E'], target['h']
    up = lambda p: (p[0], p[1] - th)
    tB, tD, tF = up(tA), up(tC), up(tE)
    a = np.asarray(img.convert('RGBA')).astype(float)
    src = a.copy(); src[..., :3] *= a[..., 3:4] / 255.0
    W, H = out_size
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    line_y = lambda p, q, x: p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0])
    face_side = (xx < tA[0]) if tC[0] < tA[0] else (xx >= tA[0])
    roof_edge = np.where(face_side, line_y(tB, tD, xx), line_y(tB, tF, xx))
    region = np.where(yy < roof_edge, 2, np.where(face_side, 0, 1))
    out = np.zeros((H, W, 4), float)
    for index, (P, tP, hP) in ((0, (C, tC, hC)), (1, (E, tE, hE))):
        k = region == index
        X, Y = xx[k], yy[k]
        u = (X - tA[0]) / (tP[0] - tA[0])
        x = A[0] + u * (P[0] - A[0])
        bot_src = A[1] + u * (P[1] - A[1])
        bot_tgt = tA[1] + u * (tP[1] - tA[1])
        h_src = hA + u * (hP - hA)
        out[k] = sample(src, x, bot_src - (bot_tgt - Y) * h_src / th)
    k = region == 2
    co = affine_from([tB, tD, tF], [B, D, F])
    X, Y = xx[k], yy[k]
    out[k] = sample(src, co[0] * X + co[1] * Y + co[2], co[3] * X + co[4] * Y + co[5])
    alpha = out[..., 3:4]
    rgb = np.where(alpha > 0, out[..., :3] * 255.0 / np.maximum(alpha, 1e-6), 0)
    return Image.fromarray(np.clip(np.concatenate([rgb, alpha], -1), 0, 255).astype(np.uint8), 'RGBA')
