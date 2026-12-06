"""Remove the pave beads along the TOP of the large marquise in the wrist photo; keep the bottom pave.

Working in the stone's own coordinates (u along it, v across it, negative v = upper side), each
slice across the upper edge is scanned outwards to find where the skin begins; the bead row is the
few pixels just inside that line. Those pixels are refilled with the surrounding skin (inpainting
plus the skin's own grain) and a hair-thin platinum edge is restored where the beads met the stone.
The setting blocks at both tips are left untouched.
Usage: python3 wrist_remove_top_pave.py <in> <out> <preview>
"""
import sys
import cv2
import numpy as np

src, out, prev = sys.argv[1:4]
img = cv2.imread(src, cv2.IMREAD_COLOR)
H, W = img.shape[:2]
CX, CY, ANG = 962.5, 697.5, np.radians(28.5)
ROW = 6.5          # thickness of the bead row, px
U0, U1 = -54, 47   # stop short of the tip settings

ca, sa = np.cos(ANG), np.sin(ANG)
to_xy = lambda u, v: (CX + u * ca - v * sa, CY + u * sa + v * ca)
f = img.astype(float)


def skin(x, y):
    b, g, r = f[int(round(y)), int(round(x))]
    return r - b > 45 and r > 120


edge = {}
for u in np.arange(U0, U1 + 0.5, 0.5):
    run = 0
    for v in np.arange(-10, -45, -0.5):
        run = run + 1 if skin(*to_xy(u, v)) else 0
        if run >= 4:  # 2 px of continuous skin
            edge[u] = v + 1.5
            break
us = np.array(sorted(edge))
vs = np.array([edge[u] for u in us])
vs = cv2.GaussianBlur(vs.reshape(1, -1), (0, 0), 3).ravel()  # smooth outline

yy, xx = np.mgrid[0:H, 0:W].astype(float)
du, dv = (xx - CX) * ca + (yy - CY) * sa, -(xx - CX) * sa + (yy - CY) * ca
sk = np.interp(du, us, vs)
inrange = (du >= U0) & (du <= U1)
taper = np.clip(np.minimum(du - U0, U1 - du) / 4, 0, 1)  # ease the cut out at both ends
row = ROW * taper
beads = inrange & (dv <= sk + row) & (dv > sk - 2.5)
mask = beads.astype(np.uint8) * 255

fill = cv2.inpaint(img, mask, 5, cv2.INPAINT_TELEA).astype(float)
grain = f - cv2.GaussianBlur(f, (0, 0), 1.2)
oy, ox = int(round(-ca * 10)), int(round(sa * 10))  # skin grain from ~10 px further out
grain = np.roll(np.roll(grain, oy, 0), ox, 1)
m3 = cv2.GaussianBlur(mask.astype(float) / 255, (0, 0), 0.6)[..., None]
res = f * (1 - m3) + (fill + grain * 0.85) * m3

# A hair-thin platinum edge where the beads met the stone.
S = 4
line = np.zeros((H * S, W * S), np.uint8)
pts = []
for u in np.arange(U0 + 2, U1 - 1, 0.5):
    v = np.interp(u, us, vs) + ROW * min(1, (min(u - U0, U1 - u)) / 4) + 0.3
    x, y = to_xy(u, v)
    pts.append([x * S, y * S])
cv2.polylines(line, [np.array(pts, np.int32)], False, 255, thickness=S, lineType=cv2.LINE_AA)
line = cv2.resize(line, (W, H), interpolation=cv2.INTER_AREA).astype(float)[..., None] / 255 * 0.55
res = res * (1 - line) + np.array([182, 180, 186], float) * line
res = np.clip(res, 0, 255).astype(np.uint8)
cv2.imwrite(out, res, [cv2.IMWRITE_WEBP_QUALITY, 96] if out.endswith(".webp") else [])
crop = lambda a: cv2.resize(a[620:760, 880:1050], None, fx=5, fy=5, interpolation=cv2.INTER_CUBIC)
cv2.imwrite(prev, np.vstack([crop(img), crop(res)]))
print("removed px", int(beads.sum()))
