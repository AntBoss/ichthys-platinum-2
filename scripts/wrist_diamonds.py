"""Diamond mask and facet highlight points for the 'On the wrist' photograph.

The three marquise stones and the pave halo are traced as lens shapes (in photo pixels), slightly
inset so the light never touches the platinum claws, chain or skin. Writes the mask (cropped to
the jewel) to /app/frontend/public/ornaments/wrist-diamonds.png and prints the bbox and the
brightest facet points (as % of the bbox) for lib/defaults.js.
"""
import json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = sys.argv[1]
BOX = (800, 580, 1040, 745)
# centre x, centre y, half length, half width, angle (deg)
STONES = [(962.5, 697.5, 59, 26, 28.5), (879, 621, 31, 12.5, 51), (852, 667, 36, 15.5, -10)]
HALO = (962.5, 697.5, 69, 36, 28.5)


def lens(cx, cy, hl, hw, ang, n=60):
    a = np.radians(ang)
    pts = []
    for t in np.concatenate([np.linspace(-1, 1, n), np.linspace(1, -1, n)]):
        side = 1 if len(pts) < n else -1
        w = hw * (1 - t * t) ** 0.75 * side
        x, y = t * hl, w
        pts.append((cx + x * np.cos(a) - y * np.sin(a) - BOX[0], cy + x * np.sin(a) + y * np.cos(a) - BOX[1]))
    return pts


S = 4  # draw large for smooth edges
W, H = BOX[2] - BOX[0], BOX[3] - BOX[1]
big = Image.new("L", (W * S, H * S), 0)
d = ImageDraw.Draw(big)
d.polygon([(x * S, y * S) for x, y in lens(*HALO)], fill=255)
hl = HALO
d.polygon([(x * S, y * S) for x, y in lens(hl[0], hl[1], hl[2] - 7, hl[3] - 6, hl[4])], fill=0)
# Only the lower pave remains in the photograph: clear the halo above the stone's long axis.
ca, sa = np.cos(np.radians(hl[4])), np.sin(np.radians(hl[4]))
top = [(hl[0] + u * ca - v * sa - BOX[0], hl[1] + u * sa + v * ca - BOX[1]) for u, v in ((-90, 1), (90, 1), (90, -60), (-90, -60))]
d.polygon([(x * S, y * S) for x, y in top], fill=0)
for st in STONES:
    d.polygon([(x * S, y * S) for x, y in lens(*st)], fill=255)
mask = big.resize((W * 2, H * 2), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.8))
# keep only the bright, colourless facets of the halo (drops claws and skin showing between beads)
photo = Image.open(SRC).convert("RGB").crop(BOX)
a = np.asarray(photo.resize((W * 2, H * 2), Image.LANCZOS)).astype(float)
m = np.asarray(mask).astype(float) / 255
rgba = np.zeros((H * 2, W * 2, 4), np.uint8)
rgba[..., 3] = (m * 255).astype(np.uint8)
Image.fromarray(rgba).save("/app/frontend/public/ornaments/wrist-diamonds.png", optimize=True)

# Facet highlights: bright local maxima inside the mask.
lum = a.mean(2) * (m > 0.6)
pts = []
order = np.dstack(np.unravel_index(np.argsort(-lum, axis=None), lum.shape))[0]
for y, x in order:
    if lum[y, x] < 175 or len(pts) >= 46:
        break
    if all((x - px) ** 2 + (y - py) ** 2 > 81 for px, py in pts):
        pts.append((x, y))
print(json.dumps({"box": [round(100 * BOX[0] / 1611, 3), round(100 * BOX[1] / 2000, 3), round(100 * W / 1611, 3), round(100 * H / 2000, 3)],
                  "points": [[round(100 * x / (W * 2), 1), round(100 * y / (H * 2), 1)] for x, y in pts]}, separators=(",", ":")))
