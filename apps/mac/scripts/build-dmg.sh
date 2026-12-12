#!/bin/sh
# Builds the app and packs it where the web page serves it: open it, then drag the app onto Applications.
# Needs uv.
set -eu
cd "$(dirname "$0")/.."
./scripts/build-app.sh
work="$(mktemp -d)"
out=../web/public/Tarsomnia.dmg

uv run ../../art/make-dmg-background.py "$work/back.jpg"
rm -f "$out"
uvx dmgbuild -s scripts/dmg-settings.py -D "work=$work" Tarsomnia "$out" >/dev/null
hdiutil verify -quiet "$out"
ls -l "$out"
