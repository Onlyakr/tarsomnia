# /// script
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Draws every moment between the sleeping picture and the waking one. Run with `uv run art/make-frames.py`.

A plain fade shows two mouths at once and lids that melt. Here the lids roll over the eyeballs,
the mouth bends from a smile to a frown, and only the colours fade.

Writes Resources/Frames/00.jpg (asleep) to 47.jpg (awake) for apps/mac, and for apps/web
public/knob.webp, the same eye in 24 steps, and public/scene/mouth.png, how far the mouth bends.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.interpolate import RBFInterpolator

ROOT = Path(__file__).resolve().parents[1]
FRAMES, PIXELS = 48, 680  # twice the 340 points the app shows
KNOB_FRAMES, KNOB = 24, 100
SIDE = 1254
EYES = [(460, 555), (801, 555)]
UNIT = 200  # pixels, the unit the site uses too
RADIUS = 141 / UNIT

ys, xs = np.mgrid[0:SIDE, 0:SIDE].astype(np.float32)


def load(name):
    return np.asarray(Image.open(ROOT / "art/concepts" / f"vinyl-{name}.png").convert("RGB")).astype(np.float32)


def fade(x, low, high):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def sample(art, y, x):
    return np.dstack([ndimage.map_coordinates(art[..., c], [y, x], order=1, mode="nearest") for c in range(3)])


awake, asleep = load("awake"), load("asleep")

# The same five points along each mouth, measured on the art, left corner to right corner.
FROWN = np.array([(595.3, 729), (610.8, 717), (627.5, 714.5), (644.5, 717), (659.5, 729)])
SMILE = np.array([(588.8, 695.5), (604.5, 708.8), (628.8, 716.3), (654.5, 708.8), (668.3, 695.5)])
ring = np.array([(629 + 82 * np.cos(a), 722 + 62 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 16, endpoint=False)])
still = np.concatenate([ring, [(609, 669), (646, 669), (628, 684), (600, 662), (656, 662)]])
centres = np.concatenate([(FROWN + SMILE) / 2, still])
moves = np.concatenate([FROWN - SMILE, np.zeros_like(still)])
bend = np.zeros((SIDE, SIDE, 2), np.float32)
box = np.s_[650:790, 540:720]
spots = np.stack([xs[box], ys[box]], -1).reshape(-1, 2)
bend[box] = RBFInterpolator(centres, moves, smoothing=0.5)(spots).reshape(140, 180, 2)
bend *= (1 - fade(np.hypot((xs - 629) / 84, (ys - 720) / 64), 0.72, 1))[..., None]


def frame(wake):
    """The picture when the animal is this far awake, from 0 to 1."""
    sleepy = sample(asleep, ys - wake * bend[..., 1], xs - wake * bend[..., 0])
    alert = sample(awake, ys + (1 - wake) * bend[..., 1], xs + (1 - wake) * bend[..., 0])
    picture = sleepy * (1 - wake) + alert * wake
    for cx, cy in EYES:
        x, y = (xs - cx) / UNIT, (cy - ys) / UNIT
        inside = 1 - fade(np.hypot(x, y) * UNIT, 137, 140)
        # Each column of the eyeball is a circle seen from the side. A lid moves along it by an angle.
        reach = np.sqrt(np.maximum(RADIUS**2 - x * x, 1e-5))
        angle = np.arcsin(np.clip(y / reach, -1, 1))
        lash = np.arcsin(np.clip((-0.385 + 0.3 * x * x) / reach, -0.995, 0.995))
        eye = awake.copy()
        gap = np.full_like(x, 9.0)
        covers = []
        for edge, side in ((1.57, 1), (-1.57, -1)):
            shut = angle - (edge - lash) * wake
            beyond = (shut - lash) * side * reach * UNIT  # roughly pixels past the edge of the lid
            covers.append((sample(asleep, cy - np.sin(shut) * reach * UNIT, xs), fade(beyond, -0.8, 0.8)))
            gap = np.minimum(gap, np.where(beyond < 0, -beyond / 14, 9))
        eye *= (1 - 0.5 * np.exp(-gap * 1.6) * (1 - fade(wake, 0.85, 1)))[..., None]  # the lids shade the eye
        for lid, cover in covers:
            cover = (cover * (1 - fade(wake, 0.94, 1)))[..., None]
            eye = eye * (1 - cover) + lid * cover
        picture = picture * (1 - inside[..., None]) + eye * inside[..., None]
    return Image.fromarray(np.clip(picture, 0, 255).astype(np.uint8))


folder = ROOT / "apps/mac/Resources/Frames"
folder.mkdir(exist_ok=True)
for i in range(FRAMES):
    frame(i / (FRAMES - 1)).resize((PIXELS, PIXELS), Image.LANCZOS).save(folder / f"{i:02}.jpg", quality=86, subsampling=0)

strip = Image.new("RGB", (KNOB * KNOB_FRAMES, KNOB))
cx, cy = EYES[1]
for i in range(KNOB_FRAMES):
    eye = frame(i / (KNOB_FRAMES - 1)).crop((cx - 136, cy - 136, cx + 136, cy + 136))
    strip.paste(eye.resize((KNOB, KNOB), Image.LANCZOS), (i * KNOB, 0))
strip.save(ROOT / "apps/web/public/knob.webp", quality=88)

# The site bends the mouth in its shader. Red and green hold the move in art pixels, 128 being none, 40 at most.
# It covers the head picture, which is the top 880 rows of the art.
small = np.dstack([ndimage.zoom(bend[:880, :, c], 0.5, order=1) for c in range(2)])
coded = np.dstack([np.round(small / 40 * 127 + 128), np.zeros(small.shape[:2])])
Image.fromarray(np.clip(coded, 0, 255).astype(np.uint8)).save(ROOT / "apps/web/public/scene/mouth.png", optimize=True)
