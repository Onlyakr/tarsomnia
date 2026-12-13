#!/bin/sh
# Builds the app and packs it into dist/Tarsomnia.dmg: open it, then drag the app onto Applications.
# Needs uv.
set -eu
cd "$(dirname "$0")/.."
./scripts/build-app.sh
work="$(mktemp -d)"
out=dist/Tarsomnia.dmg

uv run --python 3.14 --locked ../../art/make-dmg-background.py "$work/back.jpg"
rm -f "$out"
uv run --python 3.14 --locked scripts/pack-dmg.py "$work/back.jpg" "$out"
hdiutil verify -quiet "$out"
ls -l "$out"
