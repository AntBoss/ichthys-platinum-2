"""Layers for the jewellery-box hinge animation, cut from the two photographs (same camera).

box-base.webp     the open photo with its upright lid removed; behind it the closed photo's
                  background is used, and the strip hidden behind the lid is inpainted.
box-lid-in.webp   the open lid (interior and inscription), RGBA, cropped to its bounding box.
box-lid-out.webp  the closed lid (top with the Ichthys emblem and its front skirt), RGBA, cropped.
Prints the crop boxes (fractions of the photo) for the component.
Usage: python3 box_layers.py <open> <closed> <outdir> <preview.png>
"""
import json
import sys
import cv2
import numpy as np

op, cl, out, prev = sys.argv[1:5]
O = cv2.imread(op)
C = cv2.imread(cl)
H, W = O.shape[:2]
k = W / 480.0  # coordinates below were read on a 480 px wide view


def burgundy(img):
    b, g, r = [img[..., i].astype(int) for i in range(3)]
    return (r - g > 28) & (r - b > 14)


def poly(pts):
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.array([[x * k, y * k] for x, y in pts], np.int32)], 255)
    return m > 0


def solid(m):
    """Largest region, holes filled."""
    cs, _ = cv2.findContours((m > 0).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    f = np.zeros((H, W), np.uint8)
    cv2.drawContours(f, [max(cs, key=cv2.contourArea)], -1, 255, -1)
    return f


# Open lid: everything burgundy above the hinge / cushion line inside the lid's outline.
lid_zone = poly([(40, 55), (365, 50), (365, 318), (340, 312), (240, 306), (130, 316), (95, 345), (40, 395)])
lid_in = (burgundy(O) | poly([(70, 95), (330, 85), (325, 300), (95, 330)])) & lid_zone
lid_in = solid(cv2.morphologyEx(lid_in.astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)))
lid_in = cv2.GaussianBlur(cv2.erode(lid_in, np.ones((5, 5), np.uint8)), (0, 0), 1.2)

# Closed lid: burgundy above the seam between lid and base.
seam = float(sys.argv[5]) if len(sys.argv) > 5 else 425
lid_out = burgundy(C) & poly([(40, 150), (450, 150), (450, seam + 10), (40, seam - 30)])
lid_out = solid(cv2.morphologyEx(lid_out.astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)))
lid_out = cv2.GaussianBlur(cv2.erode(lid_out, np.ones((5, 5), np.uint8)), (0, 0), 1.2)

# Base plate: the open photo, with the lid replaced by what lies behind it.
hole = cv2.dilate((lid_in > 20).astype(np.uint8), np.ones((15, 15), np.uint8))
behind = C.copy()
# Behind the lid but covered by the closed lid in the other photo: carry the soft background
# down from just above, column by column, then soften (the background is out of focus anyway).
need = (hole > 0) & (cv2.dilate(lid_out, np.ones((21, 21), np.uint8)) > 20)
for x in np.nonzero(need.any(0))[0]:
    ys = np.nonzero(need[:, x])[0]
    src = max(0, ys.min() - 6)
    behind[ys, x] = behind[src, x]
soft = cv2.GaussianBlur(behind, (0, 0), 14)
nm = cv2.GaussianBlur(need.astype(float), (0, 0), 6)[..., None]
behind = (behind * (1 - nm) + soft * nm).astype(np.uint8)
a = cv2.GaussianBlur(hole.astype(float), (0, 0), 6)[..., None]
# The two photos' backgrounds differ very slightly in tone: carry the open photo's local tone
# into the patch (normalised blur of the difference just outside the lid) so no outline shows.
ring = (cv2.dilate(hole, np.ones((121, 121), np.uint8)) > 0) & (hole == 0) & ~burgundy(O) & ~burgundy(C)
ring = ring & (np.abs(O.astype(float) - C.astype(float)).max(2) < 60)
diff = (O.astype(float) - behind.astype(float)) * ring[..., None]
wt = cv2.GaussianBlur(ring.astype(float), (0, 0), 45)[..., None]
tone = cv2.GaussianBlur(diff, (0, 0), 45) / np.maximum(wt, 1e-3)
behind = np.clip(behind + tone * (wt > 0.02), 0, 255)
base = (O * (1 - a) + behind * a).astype(np.uint8)


def crop_rgba(img, alpha, name):
    ys, xs = np.nonzero(alpha > 8)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    rgba = np.dstack([img[y0:y1, x0:x1], alpha[y0:y1, x0:x1]])
    cv2.imwrite(f"{out}/{name}", rgba, [cv2.IMWRITE_WEBP_QUALITY, 92])
    return [round(x0 / W, 4), round(y0 / H, 4), round((x1 - x0) / W, 4), round((y1 - y0) / H, 4)]


cv2.imwrite(f"{out}/box-base.webp", base, [cv2.IMWRITE_WEBP_QUALITY, 90])
boxes = {"lidIn": crop_rgba(O, lid_in, "box-lid-in.webp"), "lidOut": crop_rgba(C, lid_out, "box-lid-out.webp")}
print(json.dumps(boxes))
s = 0.3
v = [cv2.resize(x, None, fx=s, fy=s) for x in (base, cv2.cvtColor(lid_in, cv2.COLOR_GRAY2BGR), cv2.cvtColor(lid_out, cv2.COLOR_GRAY2BGR))]
cv2.imwrite(prev, np.hstack(v))
