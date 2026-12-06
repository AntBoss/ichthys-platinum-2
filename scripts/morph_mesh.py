import json, os, numpy as np
from PIL import Image
from scipy.spatial import Delaunay
from skimage.transform import PiecewiseAffineTransform, warp

A = (0.5078, 0.4097, 1.3)   # fish framing at the hand-off
B = (0.4398, 0.5417, 1.48)  # final pendant framing
W0, H0 = 1280, 720

pairs = [
    # fish px            pendant px
    ((770, 180), (686, 252)),   # dorsal fin tip -> just above the crown, clear of the head
    ((685, 195), (640, 287)),   # front of the dorsal fin -> crown of the marquise
    ((600, 210), (570, 290)),   # small back fin -> upper left claw
    ((560, 240), (505, 342)),   # caudal peduncle -> left tip of the marquise
    ((575, 270), (515, 410)),   # under the peduncle -> pave, left end
    ((700, 275), (640, 410)),   # belly -> lower edge of the marquise
    ((685, 322), (630, 450)),   # pectoral fin tip -> pave, centre
    ((647, 295), (580, 405)),   # ventral fin tip -> lower left claw
    ((700, 240), (650, 345)),   # centre of the body -> centre of the marquise
    ((525, 285), (465, 365)),   # tail fork -> where the two small stones meet
    ((420, 330), (315, 300)),   # upper lobe tip -> upper small marquise, outer tip
    ((490, 252), (390, 295)),   # upper lobe, top edge
    ((465, 290), (395, 360)),   # upper lobe, lower edge
    ((500, 412), (330, 475)),   # lower lobe tip -> lower small marquise, outer tip
    ((525, 325), (350, 410)),   # lower lobe, left edge
    ((555, 325), (435, 445)),   # lower lobe, right edge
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
fixed += [(1, 0.5), (1, 0.25), (1, 0.75)]
for a in np.linspace(0, 2 * np.pi, 12, endpoint=False):
    if 0.3 * np.pi < a < 0.7 * np.pi or a < 0.2 * np.pi or a > 1.8 * np.pi:
        fixed.append((0.5 + 0.47 * np.cos(a), 0.5 + 0.45 * np.sin(a)))

fish_px = [p for p, _ in pairs] + [to_px(s, A) for s in fixed]
pend_px = [q for _, q in pairs] + [to_px(s, B) for s in fixed]

# The face never changes: the head moves as one rigid piece (a gentle levelling turn and a slight
# scale), its snout arriving at the right tip of the principal marquise, while the body morphs.
head = [(877, 382), (852, 397), (820, 389), (795, 372), (798, 288), (842, 318), (850, 352), (862, 368)]
turn = np.radians(float(os.environ.get("TURN", "-18")))
grow = 1.05
sn0 = np.array(to_screen(head[0], A))
sn1 = np.array(to_screen((800, 342), B))
R = np.array([[np.cos(turn), -np.sin(turn)], [np.sin(turn), np.cos(turn)]]) * grow
AR = np.array([16, 9])  # rotate in true screen proportions
for p in head:
    d = (np.array(to_screen(p, A)) - sn0) * AR
    fish_px.append(p)
    pend_px.append(to_px(sn1 + (R @ d) / AR, B))
HEAD = list(range(len(fish_px) - len(head), len(fish_px)))
S0 = np.array([to_screen(p, A) for p in fish_px])
S1 = np.array([to_screen(p, B) for p in pend_px])
tri = Delaunay((S0 + S1) / 2).simplices
print("head", HEAD)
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
for p in (0.2, 0.35, 0.5, 0.65, 0.8, -1):
    diag = p < 0
    p = 1 if diag else p
    e = 0.5 - 0.5 * np.cos(np.pi * min(1, p / 0.8))
    D = S0 + (S1 - S0) * e
    def wp(img, S):
        tf = PiecewiseAffineTransform(); tf.estimate(D * sc, S * sc)
        return warp(img, tf, output_shape=(FH, FW))
    a, b = wp(fishS, S0), wp(pendS, S1)
    if diag:  # the fish carried fully onto the pendant's geometry, laid over the pendant
        rows.append(np.minimum(a, b * 0.5 + 0.5))
        continue
    yy, xx = np.mgrid[0:FH, 0:FW]
    d = np.hypot((xx / FW - 0.5) * 1.6, yy / FH - 0.56) / 0.9
    al = np.clip((1.5 * p - 0.25 - 0.45 * d) / 0.6, 0, 1)
    al = (al * al * (3 - 2 * al))[..., None]
    rows.append((a * (1 - al) + b * al))
sheet = np.concatenate([np.concatenate(rows[i:i + 2], 1) if i + 1 < len(rows) else np.concatenate([rows[i], np.ones_like(rows[i])], 1) for i in range(0, len(rows), 2)], 0)
Image.fromarray((sheet * 255).astype(np.uint8)).save("/app/frontend/public/_tmp/morph.png")
