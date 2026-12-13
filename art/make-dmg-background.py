# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy", "pillow"]
# ///
"""Paints the DMG window's background from the landing page's pieces. Usage: make-dmg-background.py OUT.jpg

The window opens at 660 x 540 points and shows the top left of a much larger scene, so a bigger window
shows more of the branches and sky instead of bare white.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
PIECES = ROOT / "apps/web/public/scene"
WIDTH, HEIGHT = 2000, 1300  # points
SCALE = 2  # pixels per point
ART = 0.262  # points per pixel of the concept art
CENTRE, TOP = 330, 218  # where the middle and top of the art go
INK, SKY = "#42161C", "#FCADA5"
DROP = 262  # art pixels from the first branch to the second, as in make-relief.py

scene = Image.new("RGB", (WIDTH * SCALE, HEIGHT * SCALE), SKY)


def place(image, x, y, width):
    """Puts a picture down by its top left corner, all in points."""
    size = (round(width * SCALE), round(width * SCALE * image.height / image.width))
    image = image.convert("RGBA").resize(size, Image.LANCZOS)
    scene.paste(image, (round(x * SCALE), round(y * SCALE)), image)


def piece(name):
    return Image.open(PIECES / f"{name}.webp")


for name, x, y, width in (
    ("cloud-a", 520, 322, 128), ("cloud-b", 18, 352, 104),
    ("cloud-a", 1010, 150, 190), ("cloud-b", 1480, 330, 150), ("cloud-b", 800, 60, 110), ("cloud-a", 1720, 90, 170),
    ("cloud-b", 96, 742, 150), ("cloud-a", 560, 850, 210), ("cloud-b", 1120, 720, 130), ("cloud-a", 1500, 900, 180), ("cloud-a", 190, 1060, 170), ("cloud-b", 980, 1090, 150),
):
    place(piece(name), x, y, width)

# The branches beyond the art. Their strips start at its edge and can repeat, mirrored, for ever.
edge = 627 * ART
for drop, left, right in ((0, "left", "right"), (DROP, "right", "left")):
    y = TOP + (965 + drop) * ART
    for side, way in ((left, -1), (right, 1)):
        strip = piece(f"branch-{side}-asleep")
        step = strip.width * ART
        for i in range(5):
            turned = strip if (i % 2 == 0) == (way == 1) else strip.transpose(Image.FLIP_LEFT_RIGHT)
            # A point of overlap, or a hairline of sky shows between them.
            x = CENTRE + way * (edge - 1) + (i * (step - 1) if way == 1 else -(i + 1) * (step - 1) - 1)
            place(turned, x, y, step)

# The sleeper, put together as on the page: body, lids, then the head with its holes for the eyes.
left = CENTRE - edge
place(piece("body-asleep"), left, TOP + 680 * ART, 1254 * ART)
asleep = Image.open(ROOT / "art/concepts/vinyl-asleep.png").convert("RGBA")
ys, xs = np.mgrid[0:1254, 0:1254]
near_eye = np.min([np.hypot(xs - x, ys - 555) for x in (460, 801)], axis=0)
asleep.putalpha(Image.fromarray((np.clip(142 - near_eye, 0, 1) * 255).astype(np.uint8)))
place(asleep, left, TOP, 1254 * ART)
place(piece("head-asleep"), left, TOP, 1254 * ART)

# The way to go: the sun's own track, from the app to Applications.
FINE = 8  # drawn large and shrunk, for smooth edges
stencil = Image.new("L", (660 * FINE, 240 * FINE))
pen = ImageDraw.Draw(stencil)
SUN = np.array([CENTRE, 88])


def track(t):
    return np.array([236 + 188 * t, 150 - 4 * 62 * t * (1 - t)])


def dot(at, radius=3):
    pen.ellipse([*((at - radius) * FINE), *((at + radius) * FINE)], fill=255)


for t in np.arange(14) / 14:
    if np.linalg.norm(track(t) - SUN) > 54:
        dot(track(t))
tip = track(1)
way = (tip - track(0.94)) / np.linalg.norm(tip - track(0.94))
for turn in (2.45, -2.45):  # the arrow's two barbs
    c, s = np.cos(turn), np.sin(turn)
    barb = np.array([way[0] * c - way[1] * s, way[0] * s + way[1] * c]) * 18
    for step in np.linspace(0, 1, 120):
        dot(tip + barb * step)
stencil = stencil.resize((660 * SCALE, 240 * SCALE), Image.LANCZOS)
scene.paste(Image.new("RGB", stencil.size, INK), (0, 0), stencil)
place(piece("sun"), *(SUN - 41), 82)

scene.save(sys.argv[1], quality=90, subsampling=0, dpi=(72 * SCALE, 72 * SCALE))
