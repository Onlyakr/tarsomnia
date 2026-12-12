# /// script
# dependencies = ["numpy", "pillow", "scipy", "scikit-image"]
# ///
"""Turns the concept art into layers the site can light, turn and blink. Run with `uv run art/make-relief.py`.

The character is the art itself, laid over a curved surface. Writes to apps/web/public/scene/:
  head-*.webp, body-*.webp   the art cut into two layers, with transparency
  eye.webp                   an eyeball without its pupil and highlights
  lid.webp                   the closed lids
  branch-*.webp              bark that carries on from both edges of the art
  relief.json                how far each layer bulges towards the viewer
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage
from skimage.color import rgb2lab
from skimage.segmentation import watershed

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "art/concepts"
OUT = ROOT / "apps/web/public/scene"
SIDE = 1254
DROP = 262  # how far below the art's branch the second one sits: just where the art's own fur runs out
TALL = 1410  # room for that branch and the feet on it
EYES = {"left": (460, 555), "right": (801, 555)}
EYE_RADIUS = 138
STEP = 11  # pixels between relief points

ys, xs = np.mgrid[0:TALL, 0:SIDE].astype(np.float32)
random = np.random.default_rng(4)


def fade(x, low, high):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def load(name):
    return np.asarray(Image.open(ART / f"vinyl-{name}.png").convert("RGB")).astype(np.float32)


def save(name, rgb, alpha=None, quality=88):
    array = rgb if alpha is None else np.dstack([rgb, alpha * 255])
    Image.fromarray(np.clip(array, 0, 255).astype(np.uint8)).save(OUT / name, quality=quality, method=6)


awake, asleep = load("awake"), load("asleep")

# Nothing on the animal is bluer than it is red, and the night background always is.
cut = 1 - fade(awake[..., 2] - awake[..., 0], -22, 34)
# Away from the purple eye bags, anything bluer than it is green is background showing through a hair.
to_eye = np.min([np.hypot(xs[:SIDE] - x, ys[:SIDE] - y) for x, y in EYES.values()], axis=0)
cut = np.minimum(cut, np.maximum(1 - fade(awake[..., 2] - awake[..., 1], 2, 42), 1 - fade(to_eye, 185, 215)))

# Where the background shows through a hair, remove it, so the hair keeps its own colour on any sky.
def clean(art):
    back = np.median(art[:40, :40].reshape(-1, 3), axis=0)
    solid = np.maximum(cut, 0.25)[..., None]
    colour = np.clip((art - (1 - solid) * back) / solid, 0, 255)
    nearest = ndimage.distance_transform_edt(cut < 0.98, return_distances=False, return_indices=True)
    inside = colour[tuple(nearest)]
    blend = fade(cut, 0.75, 1)[..., None]
    return colour * blend + inside * (1 - blend)


def hairy(distance, length, seed):
    """A soft edge that frays into hairs. `distance` is in pixels, positive inside."""
    noise = np.random.default_rng(seed).random((TALL, SIDE)).astype(np.float32)
    strands = ndimage.gaussian_filter(noise, (6, 1.8))
    strands = (strands - strands.mean()) / strands.std()
    return fade(distance + strands * length * 0.3, -length * 0.5, length * 0.5)


def complete(art):
    """The art with room below it. The last row carries on, but only the lower branch is ever seen there."""
    return np.concatenate([art, np.repeat(art[-1:], TALL - SIDE, axis=0)])


HANDS = {  # columns and rows that hold each hand, and where its foot goes
    "right": {"box": (890, 1140, 805, 1080), "foot": 486, "tips": []},
    "left": {"box": (890, 1140, 170, 450), "foot": 770, "tips": [(83, 187, 28.5, 29.5), (154.5, 189, 28, 29.5)]},
}


def outline(hand):
    """The exact shape of a hand, from its colour and its edges in both pictures, with a one pixel soft rim."""
    top, bottom, left, right = hand["box"]
    labs = [rgb2lab(art[top:bottom, left:right] / 255) for art in (awake, asleep)]
    # Skin is redder than bark, and paler and pinker than fur.
    skin = sum((lab[..., 1] > 17) & (lab[..., 0] > 46) & (np.degrees(np.arctan2(lab[..., 2], lab[..., 1])) < 54) for lab in labs)
    skin = ndimage.gaussian_filter(skin.astype(np.float32) / 2, 1.5)
    seeds = np.zeros(skin.shape, int)
    seeds[ndimage.binary_erosion(skin < 0.2, iterations=3)] = 1
    seeds[ndimage.binary_erosion(skin > 0.75, iterations=4)] = 2
    edges = sum(ndimage.gaussian_gradient_magnitude(lab[..., c], 1.2) for lab in labs for c in range(3))
    shape = watershed(edges, seeds) == 2
    pieces, count = ndimage.label(shape)
    shape = pieces == 1 + int(np.argmax(ndimage.sum(shape, pieces, range(1, count + 1))))

    py, px = np.mgrid[0 : shape.shape[0], 0 : shape.shape[1]]
    for x, y, width, height in hand["tips"]:  # fingertips in deep shade, which the colours lose
        shape |= ((px - x) / width) ** 2 + ((py - y) / height) ** 2 < 1
    for row in range(30, 95):  # the shaded palm between the fingers, above the bark
        filled = np.flatnonzero(shape[row])
        shape[row, filled.min() : filled.max()] = True
    shape = ndimage.binary_closing(np.pad(shape, 12), iterations=7)[12:-12, 12:-12]
    return fade(ndimage.gaussian_filter(shape.astype(np.float32), 1.6), 0.3, 0.75)


def lower_branch(art):
    """A second branch with feet on it, built from the art's own branch and hands, flipped so it is no copy."""
    top, bottom = 890, 1140
    band = np.dstack([art, cut * 255])[top:bottom]
    rows = np.arange(top, bottom, dtype=np.float32)[:, None]
    plain = band[:, 445:822].copy()
    plain[..., 3] = 255 * fade(rows, 988, 994) * (1 - fade(rows, 1100, 1106))
    ends = [band[:, 1069:].copy(), band[:, :185].copy()]
    for end in ends:
        end[..., 3] *= fade(rows, 960, 972)
    row = ends[0][:, ::-1]
    over = 70
    for piece in (plain[:, ::-1], plain, plain[:, ::-1], ends[1][:, ::-1]):
        mix = fade(np.arange(over), 0, over - 1)[None, :, None]
        row = np.concatenate([row[:, :-over], row[:, -over:] * (1 - mix) + piece[:, :over] * mix, piece[:, over:]], axis=1)
    # The pieces rarely add up to the width of the art, so stretch the middle, where bark forgives it.
    squeeze = np.interp(np.arange(SIDE), [0, 140, SIDE - 140, SIDE - 1], [0, 140, row.shape[1] - 140, row.shape[1] - 1])
    gy, gx = np.mgrid[0 : bottom - top, 0:SIDE]
    row = np.dstack([ndimage.map_coordinates(row[..., c], [gy, np.broadcast_to(squeeze, gy.shape)], order=1) for c in range(4)])

    # Each foot is the opposite hand, mirrored and cut out sharply, with the shadow it throws on the bark.
    feet = np.zeros((bottom - top, SIDE), np.float32)
    skin = np.zeros((bottom - top, SIDE, 3), np.float32)
    for hand in HANDS.values():
        _, _, left, right = hand["box"]
        at = hand["foot"] - (right - left) // 2
        feet[:, at : at + right - left] = outline(hand)[:, ::-1]
        skin[:, at : at + right - left] = band[:, left:right, :3][:, ::-1]
    shadow = np.maximum(ndimage.shift(ndimage.gaussian_filter(feet, 7), (5, 3)), ndimage.gaussian_filter(feet, 2.5))
    row[..., :3] *= (1 - 0.5 * shadow * (1 - feet))[..., None]
    row[..., :3] = row[..., :3] * (1 - feet[..., None]) + skin * feet[..., None]
    row[..., 3] = np.maximum(row[..., 3], 255 * feet)
    full = np.zeros((TALL, SIDE, 4), np.float32)
    start = top + DROP
    end = min(bottom + DROP, TALL)
    full[start:end] = row[: end - start]
    return full


def chin_line():
    """The row where the head ends in each column: the dark crease under the chin, found in the art."""
    columns = np.arange(345, 910)
    top, bottom = 785, 852
    dark = sum(ndimage.gaussian_filter(art.mean(axis=2), (3, 9)) for art in (awake, asleep))[top:bottom, columns]
    found = top + dark.argmin(axis=0)
    across = (columns - 627) / 283
    powers = np.stack([np.ones_like(across), across**2, across**4], 1)
    weights = np.ones(len(columns))
    for _ in range(8):  # a smooth, even curve that ignores columns where a stray shadow was darker
        fit = np.linalg.lstsq(powers * weights[:, None], found * weights, rcond=None)[0]
        weights = 1 / (1 + (np.abs(found - powers @ fit) / 4) ** 2)
    across = np.clip((xs[0] - 627) / 283, -1.08, 1.08)
    return fit[0] + fit[1] * across**2 + fit[2] * across**4


# Cut along the crease. Both layers keep the art's own pixels around it, so at rest the join cannot be seen.
chin = chin_line()[None, :]
upper = np.zeros((TALL, SIDE), np.float32)
upper[:SIDE] = cut
head_alpha = upper * (1 - fade(ys - chin, 2, 18))
for x, y in EYES.values():
    head_alpha *= fade(np.hypot(xs - x, ys - y), EYE_RADIUS - 5, EYE_RADIUS - 2)

# The art's own fur, down to its last row, then hidden behind the lower branch.
tall_cut = upper.copy()
tall_cut[SIDE:] = upper[SIDE - 1]
body_alpha = tall_cut * (1 - fade(ys, 1040 + DROP, 1060 + DROP))


def body_layer(art):
    """Behind the chin the fur carries on as a reflection that starts at the crease, sinking into shadow."""
    tall = complete(art)
    above = np.maximum(chin - ys, 0)
    reflected = np.dstack([ndimage.map_coordinates(tall[..., c], [np.where(above > 0, 2 * chin - ys, ys), xs], order=1) for c in range(3)])
    return reflected * (1 - 0.45 * fade(above, 0, 50))[..., None]


# Above the crease the body only exists well inside the head, where it is hidden until the head turns.
inside_head = ndimage.gaussian_filter(ndimage.binary_erosion(upper > 0.9, iterations=16).astype(np.float32), 4)
behind = np.maximum(inside_head * fade(ys, 690, 740), 1 - fade(chin - ys, 0, 16))
body_alpha = np.where(ys < chin, np.minimum(body_alpha, behind), body_alpha)

for name, art in (("awake", awake), ("asleep", asleep)):
    art = clean(art)
    tall = np.zeros((TALL, SIDE, 3), np.float32)
    tall[:SIDE] = art
    save(f"head-{name}.webp", tall[:880], head_alpha[:880])
    bough = lower_branch(art)
    over = bough[..., 3:] / 255
    # The branch and feet press a soft shadow into the fur behind them.
    press = np.maximum(ndimage.gaussian_filter(over[..., 0], 14) * 0.9, ndimage.gaussian_filter(over[..., 0], 4))[..., None] * (1 - over)
    body = body_layer(art) * (1 - 0.5 * press)
    alpha = np.maximum(body_alpha, over[..., 0])
    save(f"body-{name}.webp", (body * (1 - over) + bough[..., :3] * over)[680:], alpha[680:])

    # Bark for either side: pieces of the art's own branch, overlapped so no edge shows.
    top, bottom = 965, 1125
    rows = np.arange(top, bottom, dtype=np.float32)[:, None]
    bark = np.dstack([art, cut * 255])[top:bottom]
    plain = bark[:, 445:822].copy()
    plain[..., 3] = 255 * fade(rows, 988, 994) * (1 - fade(rows, 1100, 1106))
    for side, first in (("left", bark[:, :185]), ("right", bark[:, 1069:][:, ::-1])):
        strip = first.copy()  # starts at the edge of the art and runs outwards mirrored
        for i in range(6):
            piece = plain[:, ::-1] if i % 2 else plain
            over = 70
            mix = fade(np.arange(over), 0, over - 1)[None, :, None]
            strip = np.concatenate([strip[:, :-over], strip[:, -over:] * (1 - mix) + piece[:, :over] * mix, piece[:, over:]], axis=1)
        save(f"branch-{side}-{name}.webp", strip[:, :2000, :3], strip[:, :2000, 3] / 255, quality=84)


def patch(art, centre, radius, grow=1.0):
    """The art around an eye, as a square that just holds a ball of that radius."""
    x, y = centre
    half = int(radius * grow)
    return art[y - half : y + half, x - half : x + half].copy()


# An eyeball to spin: paint over the pupil and the window highlights with the yellow around them.
eye = patch(awake, EYES["left"], EYE_RADIUS - 4)
n = eye.shape[0]
ey, ex = np.mgrid[0:n, 0:n]
hole = np.hypot(ex - (505 - 460 + n / 2), ey - (552 - 555 + n / 2)) < 21
bright = eye.min(axis=2) > 120
hole |= ndimage.binary_dilation(bright & (np.hypot(ex - n / 2, ey - n / 2) < n * 0.46), iterations=20)
hole = ndimage.binary_dilation(hole, iterations=4)
known = ndimage.distance_transform_edt(hole, return_distances=False, return_indices=True)
filled = eye[tuple(known)]
for _ in range(500):
    filled = np.where(hole[..., None], ndimage.uniform_filter(filled, (9, 9, 1)), eye)
eye = ndimage.gaussian_filter(filled, (1, 1, 0)) * hole[..., None] + eye * (1 - hole[..., None])
Image.fromarray(eye.astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(OUT / "eye.webp", quality=92)
lids = np.concatenate([patch(asleep, EYES[side], EYE_RADIUS + 4) for side in ("left", "right")], axis=1)
Image.fromarray(lids.astype(np.uint8)).resize((1024, 512), Image.LANCZOS).save(OUT / "lid.webp", quality=90)


# Relief. Units: 1 = 200 px, origin at the middle of the branch.
def unit(px, py):
    return (px - 627) / 200, (1045 - py) / 200


def dome(x, y, cx, cy, rx, ry, depth, power=2.0):
    r = np.abs((x - cx) / rx) ** power + np.abs((y - cy) / ry) ** power
    return depth * np.sqrt(np.clip(1 - r, 0, 1))


def head_depth(x, y):
    ax = np.abs(x)
    z = dome(ax, y, 0, 2.38, 1.95, 1.5, 1.15, 2.3)
    z = np.maximum(z, 0.95 * fade(-np.hypot(x / 0.75, (y - 1.72) / 0.6), -1, 0) + z * 0.45)
    ear = 0.12 + 0.22 * fade(np.hypot((ax - 2.2) / 0.75, (y - 2.95) / 0.95), 0.35, 1.0)
    z = np.where(ax > 1.35, z * (1 - fade(ax, 1.35, 1.75)) + ear * fade(ax, 1.35, 1.75), z)
    rim = np.hypot(ax - 0.853, y - 2.45)
    return z * fade(rim, 0.72, 1.1) + 1.0 * (1 - fade(rim, 0.72, 1.1))


def body_depth(x, y):
    return np.where(y < -0.85, perch_depth(x, y + DROP / 200, 0.74), perch_depth(x, y, 1.55))


def perch_depth(x, y, grip):
    ax = np.abs(x)
    z = -0.15 + dome(x, y, 0, -0.2, 1.75, 1.75, 0.75)
    bough = 0.55 + np.sqrt(np.clip(0.36**2 - y**2, 0, None)) * 0.95
    z = np.where(np.abs(y) < 0.34, bough, z)
    hand = (1 - fade(np.hypot((ax - grip) / 0.62, (y - 0.12) / 0.5), 0.75, 1.1)) * 0.13
    z = z + np.where(y > -0.42, hand, 0)
    # At the edges of the art there is only branch, and it has to meet the pieces that carry it on.
    return np.where(ax > 2.3, bough, z)


def relief(depth, top, bottom, blur):
    columns = np.linspace(0, SIDE, SIDE // STEP + 1)
    rows = np.linspace(top, bottom, (bottom - top) // STEP + 1)
    x, y = unit(*np.meshgrid(columns, rows))
    z = ndimage.gaussian_filter(depth(x, y), blur)
    return {"columns": len(columns), "rows": len(rows), "top": unit(0, top)[1], "bottom": unit(0, bottom)[1], "z": [round(float(v), 3) for v in z.ravel()]}


(OUT / "relief.json").write_text(json.dumps({"head": relief(head_depth, 0, 880, 2.2), "body": relief(body_depth, 680, TALL, 1.6)}))
for file in sorted(OUT.iterdir()):
    print(file.name, file.stat().st_size // 1024, "KB")
