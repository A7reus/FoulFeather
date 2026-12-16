#!/usr/bin/env python3
"""Turns the raw images in assets-raw/ into real pixel sprites in public/art/.

Removes the magenta backdrop, cuts sheets into equal frames and samples each
image on its own pixel grid. Run again after replacing a raw image:
    python3 scripts/build-assets.py        (needs pillow, numpy and scipy)
"""
import json
import re
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / "assets-raw", ROOT / "public/art"
OUT.mkdir(parents=True, exist_ok=True)
manifest = {}


def load(name):
    return np.asarray(Image.open(RAW / f"{name}.png").convert("RGB")).astype(int)


def magentaness(a):
    return np.minimum(a[..., 0], a[..., 2]) - a[..., 1]


def pixelate(a, cell):
    """Median of the middle of every cell, so blurry cell edges are ignored."""
    h, w = int(a.shape[0] / cell), int(a.shape[1] / cell)
    out = np.zeros((h, w, 4), np.uint8)
    m = max(1, cell * 0.28)
    for y in range(h):
        y0, y1 = int((y + .5) * cell - m), int((y + .5) * cell + m) + 1
        for x in range(w):
            x0, x1 = int((x + .5) * cell - m), int((x + .5) * cell + m) + 1
            p = a[max(0, y0):y1, max(0, x0):x1].reshape(-1, 3)
            key = magentaness(p) > 60
            if key.mean() > .5:
                continue
            c = np.median(p[~key], axis=0)
            # leftover pink fringe becomes outline colour
            if min(c[0], c[2]) - c[1] > 14:
                c = np.array([26, 14, 8])
            out[y, x] = (*c.astype(int), 255)
    return out


def bbox(m):
    ys, xs = np.where(m)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def save(name, arr, colors=48, **meta):
    im = Image.fromarray(arr)
    alpha = im.getchannel("A")
    q = im.convert("RGB").quantize(colors, dither=Image.Dither.NONE).convert("RGB")
    q.putalpha(alpha)
    q = Image.composite(q, Image.new("RGBA", q.size, (0, 0, 0, 0)), alpha)
    q.save(OUT / f"{name}.webp", lossless=True, quality=100, method=6)
    frames = meta.get("frames", 1)
    manifest[name] = {"w": im.width // frames, "h": im.height, "frames": frames, **{k: v for k, v in meta.items() if k != "frames"}}


def cut(a, n):
    """Split n sprites by shape, not by column: rackets may overlap sideways."""
    labels, count = ndimage.label(ndimage.binary_closing(magentaness(a) <= 60, iterations=2))
    size = ndimage.sum(np.ones_like(labels), labels, range(1, count + 1))
    big = sorted(np.argsort(size)[-n:] + 1, key=lambda l: np.where(labels == l)[1].mean())
    dist = np.stack([ndimage.distance_transform_edt(labels != l) for l in big])
    owner = dist.argmin(0)
    return [np.where((owner == i)[..., None], a, (255, 0, 255)) for i in range(n)]


def sheet(name, n, cell, anchor="center", colors=48, out=None, pick=None, after=None):
    frames = [pixelate(f, cell) for f in cut(load(name), n)]
    if after:
        frames = [after(f) for f in frames]
    if pick is not None:
        frames = [frames[i] for i in pick]
    boxes = [bbox(f[..., 3] > 0) for f in frames]
    top, bot = min(b[1] for b in boxes), max(b[3] for b in boxes)
    anchors = []
    for f, b in zip(frames, boxes):
        if anchor == "torso":      # orange jersey
            c = f.astype(int)
            o = (f[..., 3] > 0) & (c[..., 0] > 200) & (c[..., 1] > 90) & (c[..., 1] < 175) & (c[..., 2] < 60)
            anchors.append(int(np.median(np.where(o)[1])))
        else:
            anchors.append({"left": b[0], "right": b[2], "center": (b[0] + b[2]) // 2}[anchor])
    L = max(a - b[0] for a, b in zip(anchors, boxes)) + 1
    R = max(b[2] - a for a, b in zip(anchors, boxes)) + 1
    out_arr = np.zeros((bot - top, (L + R) * len(frames), 4), np.uint8)
    for i, (f, a) in enumerate(zip(frames, anchors)):
        for x in range(L + R):
            sx = a - L + x
            if 0 <= sx < f.shape[1]:
                out_arr[:, i * (L + R) + x] = f[top:bot, sx]
    save(out or name, out_arr, colors, frames=len(frames), ax=int(L))


def tile_tree(p):
    """The campus strip ends mid-tree. Finish the tree on the next repeat by mirroring its left side."""
    w = p.shape[1]
    for i in range(13):
        col = p[:64, 291 - i]
        dark = np.where((col[:, 3] > 0) & (col[:, 0] < 115))[0]
        if not len(dark):
            break
        end = next((y for y in range(dark[0], 64) if col[y, 3] == 0 or col[y, 0] >= 115), 64)
        p[dark[0]:end, i] = col[dark[0]:end]
    return p


def light_marks(p):
    """Loose all-dark doodles (dizzy swirl, jump lines) vanish on the dark pages, so draw them in amber."""
    labels, count = ndimage.label(ndimage.binary_dilation(p[..., 3] > 0, iterations=2))
    for l in range(1, count + 1):
        m = (labels == l) & (p[..., 3] > 0)
        if m.any() and p[m][:, 0].max() < 110:
            p[m] = (234, 179, 93, 255)
    return p


def single(name, cell, out=None, region=None, colors=48, after=None):
    a = load(name)
    if region:
        a = a[region[1]:region[3], region[0]:region[2]]
    p = pixelate(a, cell)
    x0, y0, x1, y1 = bbox(p[..., 3] > 0)
    p = p[y0:y1, x0:x1]
    save(out or name, after(p) if after else p, colors)


for who in "mf":
    single(f"player-{who}-idle", 10.2)
    sheet(f"player-{who}-poses", 4, 5.35, "torso")
sheet("mascot", 4, 4.1, after=light_marks)
sheet("umpire", 3, 6.7, "left")
sheet("bird-fly", 4, 9.2, "right", 16)
single("campus-skyline", 4.6, after=tile_tree)
single("foliage", 6.05, colors=24)
single("crowd", 5.2)
W = H = 1254 // 2
for i, n in enumerate(["register", "bracket", "certificates", "news"]):
    x, y = (i % 2) * W, (i // 2) * H
    single("hub-stations", 5.8, f"station-{n}", (x, y, x + W, y + H))
items = cut(load("items"), 4)
for i, (n, cell) in enumerate([("shuttle", 7.4), ("feather", 7.4), ("racket", 7.4), ("emblem", 7.4)]):
    for suffix, c in [("", cell), ("-s", cell * 2.2)]:
        if suffix and n not in ("shuttle", "feather"):
            continue
        p = pixelate(items[i], c)
        x0, y0, x1, y1 = bbox(p[..., 3] > 0)
        save(n + suffix, p[y0:y1, x0:x1], 24)
tro = cut(load("trophies"), 3)
for i, n in enumerate(["cup", "medal-men", "medal-women"]):
    p = pixelate(tro[i], 6.8)
    x0, y0, x1, y1 = bbox(p[..., 3] > 0)
    save(n, p[y0:y1, x0:x1], 40)

for n in ["announcement", "schedule", "results"]:
    im = Image.open(RAW / f"news-{n}.png").convert("RGB")
    im.resize((1200, 800), Image.LANCZOS).save(OUT / f"news-{n}.webp", quality=78, method=6)
    im.resize((600, 400), Image.LANCZOS).save(OUT / f"news-{n}-sm.webp", quality=74, method=6)
Image.open(RAW / "certificate-frame.png").convert("RGB").save(OUT / "certificate-frame.webp", quality=90, method=6)

(ROOT / "src/art.json").write_text(json.dumps(manifest, indent=1) + "\n")
for k, v in manifest.items():
    print(k, v, (OUT / f"{k}.webp").stat().st_size)

# icons and link preview
sh = Image.open(OUT / "shuttle.webp").convert("RGBA").rotate(90, expand=True)
for name, size, k in [("favicon", 48, 1), ("icon-192", 192, 4), ("icon-512", 512, 10)]:
    im = Image.new("RGBA", (size, size), (7, 3, 1, 255))
    s = sh.resize((sh.width * k, sh.height * k), Image.NEAREST)
    im.alpha_composite(s, ((size - s.width) // 2, (size - s.height) // 2))
    im.convert("RGB").save(ROOT / f"public/{name}.png", optimize=True)

glyphs = dict(re.findall(r"\b([A-Z0-9]): '([0-9A-F]{14})'", (ROOT / "src/scripts/pixelfont.ts").read_text()))
config = (ROOT / "src/config.ts").read_text()
lines = re.findall(r"'([A-Z0-9]+)'", re.search(r"titleLines: \[(.*?)\]", config).group(1))
year = re.search(r"year: '(\d+)'", config).group(1)
im = Image.open(RAW / "key-art.png").convert("RGB").resize((1200, 800), Image.LANCZOS).crop((0, 0, 1200, 630))
k = min(8, 380 // (max(map(len, lines)) * 6))
small = k // 2
rows = [(text, k, 22 + row * 8 * k, (246, 147, 8)) for row, text in enumerate(lines)]
rows.append((year, small, 22 + len(lines) * 8 * k + 6, (252, 234, 190)))
for dx, dy, shade in [(4, 5, (122, 67, 16)), (0, 0, None)]:
    for text, k, top, face in rows:
        colour = shade or face
        x0 = 878 - len(text) * 3 * k
        for n, ch in enumerate(text):
            for y in range(7):
                bits = int(glyphs[ch][y * 2:y * 2 + 2], 16)
                for x in range(5):
                    if bits & (16 >> x):
                        px, py = x0 + (n * 6 + x) * k + dx, top + y * k + dy
                        im.paste(colour, (px, py, px + k, py + k))
im.save(ROOT / "public/share.jpg", quality=84)
