#!/bin/sh
# Builds the app and packs it as site/public/Tarsomnia.dmg: open it, then drag the app onto Applications.
# Needs uv and ImageMagick.
set -eu
cd "$(dirname "$0")/.."
./scripts/build-app.sh
work="$(mktemp -d)"
out=site/public/Tarsomnia.dmg

# The background, at 1x and 2x: the app's pink, with an arrow between the two icons.
for scale in 1 2; do
  magick -size 560x340 -density "$((72 * scale))" xc:'#FCADA5' -resize "${scale}00%" \
    -scale "$((560 * scale))x$((340 * scale))!" -stroke '#42161C' -strokewidth "$((7 * scale))" -fill none \
    -draw "stroke-linecap round stroke-linejoin round path 'M $((244 * scale)),$((160 * scale)) L $((316 * scale)),$((160 * scale)) M $((294 * scale)),$((138 * scale)) L $((316 * scale)),$((160 * scale)) L $((294 * scale)),$((182 * scale))'" \
    -units PixelsPerInch -density "$((72 * scale))" "$work/back$scale.png"
done
tiffutil -cathidpicheck "$work/back1.png" "$work/back2.png" -out "$work/back.tiff" >/dev/null 2>&1

rm -f "$out"
uvx dmgbuild -s scripts/dmg-settings.py -D "work=$work" Tarsomnia "$out" >/dev/null
hdiutil verify -quiet "$out"
ls -l "$out"
