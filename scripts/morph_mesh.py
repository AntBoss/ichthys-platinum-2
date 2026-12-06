import json, numpy as np
from PIL import Image
from scipy.spatial import Delaunay
from skimage.transform import PiecewiseAffineTransform, warp

A = (0.5078, 0.4097, 1.3)   # fish framing at the hand-off
B = (0.4398, 0.5417, 1.48)  # final pendant framing
W0, H0 = 1280, 720

pairs = [
    # fish px            pendant px
    ((878, 382), (806, 348)),   # snout -> right tip of the principal marquise
    ((820, 388), (795, 395)),   # under the head -> lower right bezel
    ((800, 240), (745, 298)),   # back of the head
    ((770, 185), (718, 288)),   # dorsal fin -> right claw
    ((690, 204), (650, 284)),   # back -> top of the marquise
    ((605, 214), (572, 290)),   # back near the tail -> left claw
    ((563, 250), (503, 345)),   # caudal peduncle -> left tip of the marquise
    ((660, 262), (650, 412)),   # belly -> lower edge of the marquise
    ((728, 330), (720, 445)),   # pectoral fin -> pave, right
    ((640, 290), (622, 458)),   # ventral fin -> pave, centre
    ((595, 262), (555, 425)),   # belly near the tail -> pave, left
    ((700, 240), (650, 345)),   # centre of the body -> centre of the marquise
    ((545, 268), (468, 360)),   # tail base -> where the two small stones meet
    ((420, 330), (302, 296)),   # upper lobe tip -> upper small marquise tip
    ((480, 280), (385, 318)),   # upper lobe middle
    ((470, 315), (395, 350)),   # upper lobe inner edge
    ((502, 412), (322, 492)),   # lower lobe tip -> lower small marquise tip
    ((530, 340), (395, 440)),   # lower lobe middle
    ((548, 300), (450, 400)),   # lower lobe inner edge
]

def to_screen(p, f):
    x, y, k = f
    return (0.5 - x * k + p[0] / W0 * k, 0.5 - y * k + p[1] / H0 * k)

def to_px(s, f):
    x, y, k = f
    return (((s[0] - 0.5 + x * k) / k) * W0, ((s[1] - 0.5 + y * k) / k) * H0)

# Fixed points: corners, edges and a loose ring around the jewel, so only the subject moves.
fixed = []
for sx in (0, 0.25, 0.5, 0.75, 1):
    fixed += [(sx, 0), (sx, 1)]
fixed += [(0, 0.5), (1, 0.5), (1, 0.25), (1, 0.75)]
for a in np.linspace(0, 2 * np.pi, 12, endpoint=False):
    if 0.3 * np.pi < a < 0.7 * np.pi or a < 0.2 * np.pi or a > 1.8 * np.pi:
        fixed.append((0.5 + 0.47 * np.cos(a), 0.5 + 0.45 * np.sin(a)))

fish_px = [p for p, _ in pairs] + [to_px(s, A) for s in fixed]
pend_px = [q for _, q in pairs] + [to_px(s, B) for s in fixed]
S0 = np.array([to_screen(p, A) for p in fish_px])
S1 = np.array([to_screen(p, B) for p in pend_px])
tri = Delaunay((S0 + S1) / 2).simplices
for t in tri:  # every triangle must keep its orientation at both ends, or the mesh folds
    def area(S):
        a, b, c = S[t]
        return (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if np.sign(area(S0)) != np.sign(area(S1)):
        print("fold", t)

out = {"fish": [[round(float(a), 1), round(float(b), 1)] for a, b in fish_px],
       "pendant": [[round(float(a), 1), round(float(b), 1)] for a, b in pend_px],
       "tris": tri.tolist()}
json.dump(out, open("/tmp/mesh.json", "w"))
print(len(fish_px), "points", len(tri), "triangles")

# Preview the morph at a few stages, as the screen would show it.
FW, FH = 800, 450
def screen_img(img, f):
    x, y, k = f
    big = img.resize((int(FW * k), int(FH * k)), Image.LANCZOS)
    l, t = int(FW * (x * k - 0.5)), int(FH * (y * k - 0.5))
    return np.asarray(big.crop((l, t, l + FW, t + FH))).astype(float) / 255
fishS = screen_img(Image.open("/tmp/f_4.9.png").convert("RGB"), A)
pendS = screen_img(Image.open("/tmp/end.png").convert("RGB"), B)
sc = np.array([FW, FH])
rows = []
for p in (0, 0.2, 0.4, 0.55, 0.7, 0.85, 1):
    e = 0.5 - 0.5 * np.cos(np.pi * p)
    D = S0 + (S1 - S0) * e
    def wp(img, S):
        tf = PiecewiseAffineTransform(); tf.estimate(D * sc, S * sc)
        return warp(img, tf, output_shape=(FH, FW))
    a, b = wp(fishS, S0), wp(pendS, S1)
    yy, xx = np.mgrid[0:FH, 0:FW]
    dy = yy / FH - 0.5
    d = np.hypot((xx / FW - 0.5) * 1.6, np.where(dy > 0, dy * 0.45, dy)) / 0.9
    al = np.clip((p - 0.1 - 0.5 * d) / 0.5, 0, 1)
    al = (al * al * (3 - 2 * al))[..., None]
    rows.append((a * (1 - al) + b * al))
sheet = np.concatenate([np.concatenate(rows[i:i + 2], 1) if i + 1 < len(rows) else np.concatenate([rows[i], np.ones_like(rows[i])], 1) for i in range(0, len(rows), 2)], 0)
Image.fromarray((sheet * 255).astype(np.uint8)).save("/app/frontend/public/_tmp/morph.png")
