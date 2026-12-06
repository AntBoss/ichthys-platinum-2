"""Clean the large marquise in the wrist photo and give it four claws.

Input: the photo, plus an AI retouch of the jewel crop (clean facets, two upper claws) that is
registered back onto the crop with SIFT + RANSAC. Only the stone itself and its claws are taken
from the retouch (feathered lens mask). The two lower claws are the retouch's own upper claw heads,
placed mirror-wise across the stone's axis on its lower edge. Everything else stays the original.
Usage: python3 wrist_clean_stone.py <photo> <ai_jpg> <out.webp> <preview.png>
"""
import sys
import cv2
import numpy as np

photo_p, ai_p, out_p, prev_p = sys.argv[1:5]
photo = cv2.imread(photo_p)
X0, Y0, X1, Y1 = 872, 624, 1052, 759
CW, CH = 1024, 768
sx, sy = CW / (X1 - X0), CH / (Y1 - Y0)
crop = cv2.resize(photo[Y0:Y1, X0:X1], (CW, CH), interpolation=cv2.INTER_LANCZOS4)
ai = cv2.imread(ai_p)

sift = cv2.SIFT_create(4000)
ka, da = sift.detectAndCompute(cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY), None)
kb, db = sift.detectAndCompute(cv2.cvtColor(ai, cv2.COLOR_BGR2GRAY), None)
good = [m for m, n in cv2.BFMatcher().knnMatch(db, da, k=2) if m.distance < 0.75 * n.distance]
M, _ = cv2.estimateAffine2D(np.float32([kb[g.queryIdx].pt for g in good]), np.float32([ka[g.trainIdx].pt for g in good]), ransacReprojThreshold=4)
reg = cv2.warpAffine(ai, M, (CW, CH), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE).astype(float)

# The retouched stone and its claws, traced in crop pixels (the stone sits a touch larger here).
OUTLINE = [(195, 255), (300, 205), (390, 192), (480, 196), (600, 230), (700, 288), (760, 340), (808, 420), (832, 500), (826, 545),
           (770, 598), (640, 610), (520, 588), (420, 548), (330, 482), (262, 402), (212, 322)]
HEADS = [(395, 178), (712, 306)]
stone = np.zeros((CH, CW), np.uint8)
cv2.fillPoly(stone, [np.array(OUTLINE, np.int32)], 255)
for hx, hy in HEADS:
    cv2.circle(stone, (hx, hy), 24, 255, -1)
m = cv2.GaussianBlur(stone.astype(float) / 255, (0, 0), 2.5)
sel = cv2.erode(stone, np.ones((25, 25), np.uint8)) > 0
for c in range(3):
    reg[..., c] = reg[..., c] - 0.6 * (reg[..., c][sel].mean() - crop[..., c].astype(float)[sel].mean())
res = crop.astype(float) * (1 - m[..., None]) + reg * m[..., None]
# A clean stone: smooth the photo's grain inside the diamond while keeping its facet edges.
inner = cv2.GaussianBlur(cv2.erode(stone, np.ones((15, 15), np.uint8)).astype(float) / 255, (0, 0), 4)[..., None]
smooth = cv2.bilateralFilter(np.clip(res, 0, 255).astype(np.uint8), 11, 28, 6).astype(float)
res = res * (1 - inner * 0.85) + smooth * inner * 0.85

# Lower claws: small polished platinum claw heads on the lower edge, opposite the upper ones
# (across the long axis), lit from above like them.
LOWER = [(285, 423), (583, 595)]
for tx, ty in LOWER:
    R = 24
    yy2, xx2 = np.mgrid[-R:R, -R:R].astype(float)
    rr = np.hypot(xx2, yy2) / 16
    alpha = np.clip((1 - rr) * 6, 0, 1)[..., None]
    hl = np.exp(-(((xx2 + 5) ** 2 + (yy2 + 5) ** 2) / 22))
    shade = 112 + 70 * np.clip(1 - rr, 0, 1) ** 0.7 + 85 * hl
    rim = np.clip((rr - 0.55) * 3, 0, 1) * (55 + 45 * np.clip(yy2 / 12, 0, 1))
    metal = np.dstack([shade - rim, shade - rim, shade - rim + 3])  # BGR, neutral platinum
    ox, oy = int(round(tx)) - R, int(round(ty)) - R
    res[oy:oy + 2 * R, ox:ox + 2 * R] = res[oy:oy + 2 * R, ox:ox + 2 * R] * (1 - alpha) + metal * alpha
    m[oy:oy + 2 * R, ox:ox + 2 * R] = np.maximum(m[oy:oy + 2 * R, ox:ox + 2 * R], alpha[..., 0])

res = np.clip(res, 0, 255).astype(np.uint8)
back = cv2.resize(res, (X1 - X0, Y1 - Y0), interpolation=cv2.INTER_AREA)
# Only pixels the edit touched are replaced, so the rest of the photograph is bit-for-bit original.
touch = cv2.resize(np.clip(m * 1.0, 0, 1), (X1 - X0, Y1 - Y0), interpolation=cv2.INTER_AREA)
touch = np.maximum(touch, cv2.resize((np.abs(res.astype(int) - crop.astype(int)).max(2) > 6).astype(float), (X1 - X0, Y1 - Y0), interpolation=cv2.INTER_AREA))
touch = np.clip(touch * 1.5, 0, 1)[..., None]
out = photo.copy().astype(float)
out[Y0:Y1, X0:X1] = out[Y0:Y1, X0:X1] * (1 - touch) + back.astype(float) * touch
# Clean the stone at the photo's own scale: calm the grain, keep the facets.
sm = cv2.resize(stone, (X1 - X0, Y1 - Y0), interpolation=cv2.INTER_AREA)
for tx, ty in LOWER:  # keep the new claws crisp
    cv2.circle(sm, (int(tx / sx), int(ty / sy)), 5, 0, -1)
sm = cv2.GaussianBlur(cv2.erode(sm, np.ones((5, 5), np.uint8)).astype(float) / 255, (0, 0), 1.2)[..., None]
reg_c = np.clip(out[Y0:Y1, X0:X1], 0, 255).astype(np.uint8)
clean = cv2.bilateralFilter(cv2.bilateralFilter(reg_c, 7, 34, 3), 5, 22, 2).astype(float)
out[Y0:Y1, X0:X1] = out[Y0:Y1, X0:X1] * (1 - sm * 0.9) + clean * sm * 0.9
out = np.clip(out, 0, 255).astype(np.uint8)
cv2.imwrite(out_p, out, [cv2.IMWRITE_WEBP_QUALITY, 96])
big = lambda a: cv2.resize(a[Y0:Y1, X0:X1], (720, 540), interpolation=cv2.INTER_CUBIC)
cv2.imwrite(prev_p, np.hstack([big(photo), big(out)]))
print("done")
