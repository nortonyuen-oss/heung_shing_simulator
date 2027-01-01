"""Puts the town's flag over a flag painted in one of the hand drawn pictures, in the same folds.

A flag is two lines of points, its upper and its lower edge, from the staff outwards, the same number in each; the cloth between two pairs is one fold."""
import cv2
import numpy as np

def smooth(line, by, n=25):
    """the same edge as an even curve through its points, both edges paced by the upper one."""
    p = np.float64(line); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.float64(by), axis=0), axis=1))]; t /= t[-1]; d = np.gradient(p, t, axis=0); u = np.linspace(0, 1, n); i = np.clip(np.searchsorted(t, u, 'right') - 1, 0, len(t) - 2); h = (t[i + 1] - t[i])[:, None]; s = ((u - t[i]) / h[:, 0])[:, None]
    return np.float32((1 + 2 * s) * (1 - s) ** 2 * p[i] + s * (1 - s) ** 2 * h * d[i] + s * s * (3 - 2 * s) * p[i + 1] + s * s * (s - 1) * h * d[i + 1])


K = 4                                                       # drawn this many times over, then reduced


def swap(im, top, low, flag, clear=2.2, dim=.80):
    """im and flag as cv2 reads them (im with its alpha); `clear` widens what is wiped of the old flag."""
    top, low = smooth(top, top), smooth(low, top); fh, fw = flag.shape[:2]; x0, y0 = np.floor(np.vstack([top, low]).min(0)).astype(int) - 6; x1, y1 = np.ceil(np.vstack([top, low]).max(0)).astype(int) + 6
    size = ((x1 - x0) * K, (y1 - y0) * K); cloth = np.zeros((size[1], size[0], 3), np.float32); cover = np.zeros(size[::-1], np.uint8); o = np.float32([x0, y0])
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(top, axis=0), axis=1))]; run /= run[-1]; slope = np.diff(top[:, 1]) / np.diff(top[:, 0]); light = 1 + np.clip((slope.mean() - slope) * .55, -.20, .16)
    for i in range(len(top) - 1):
        q = (np.float32([top[i], top[i + 1], low[i + 1], low[i]]) - o + .5) * K; a, b = run[i] * fw, run[i + 1] * fw
        M = cv2.getPerspectiveTransform(np.float32([[a, 0], [b, 0], [b, fh], [a, fh]]), q); w = cv2.warpPerspective(cv2.GaussianBlur(flag, (0, 0), 3), M, size, flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); m = np.zeros(size[::-1], np.uint8); cv2.fillConvexPoly(m, np.int32(q.round()), 255)
        cloth[m > 0] = w[m > 0] * light[i] * dim; cover |= m
    soft = cv2.GaussianBlur(cloth, (0, 0), 1.2); rim = (cover > 0) & (cv2.erode(cover, np.ones((3, 3), np.uint8), iterations=2) == 0); soft[rim] = soft[rim] * .45
    a = cover.astype(np.float32) / 255; small = lambda v: cv2.resize(v, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA); A = small(a)[..., None]; C = small(soft * a[..., None]); out = im.copy(); P = out[y0:y1, x0:x1].astype(np.float32)
    old = cv2.resize(cv2.dilate(cover, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(clear * K) * 2 + 1,) * 2)), (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA) > 90; old[:, :max(0, int(round(top[0][0])) - x0)] = False
    hole = old.astype(np.uint8); pre = P.copy(); pre[..., :3] *= P[..., 3:] / 255; pre = pre.clip(0, 255).astype(np.uint8)      # what stood behind it, guessed from round about: wall, tree or open air
    full = np.dstack([cv2.inpaint(pre[..., :3], hole, 3, cv2.INPAINT_TELEA), cv2.inpaint(pre[..., 3], hole, 3, cv2.INPAINT_TELEA)]).astype(np.float32); full[full[..., 3] < 40] = 0
    full[..., :3] = np.where(full[..., 3:] > 0, full[..., :3] * 255 / np.maximum(full[..., 3:], 1), 0).clip(0, 255); P[old] = full[old]
    pa = P[..., 3:] / 255; oa = A + pa * (1 - A); P[..., :3] = np.where(oa > 0, (C + P[..., :3] * pa * (1 - A)) / np.maximum(oa, 1e-4), P[..., :3]); P[..., 3:] = oa * 255; out[y0:y1, x0:x1] = np.clip(P, 0, 255).round().astype(np.uint8); return out
