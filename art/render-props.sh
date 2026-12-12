#!/bin/sh
# Renders the sky and the title in Blender, then writes them to apps/web/public as WebP. Run from the top folder. Takes a few minutes.
set -eu
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
work="$(mktemp -d)"
curl -sfL https://raw.githubusercontent.com/google/fonts/main/ofl/bagelfatone/BagelFatOne-Regular.ttf -o "$work/title.ttf"
mkdir "$work/out"
"$blender" -b --factory-startup --python art/render-props.py -- "$work/out" "$work/title.ttf" "$@"
for file in "$work"/out/*.png; do
  folder=apps/web/public/scene
  [ "$(basename "$file")" = title.png ] && folder=apps/web/public
  # Spread the colour out under the transparent part, or the edges pick up a dark line when scaled.
  magick "$file" \( +clone -channel RGBA -blur 0x6 -alpha off \) +swap -compose over -composite \
    \( "$file" -alpha extract \) -alpha off -compose CopyOpacity -composite \
    -quality 88 -define webp:exact=true "$folder/$(basename "$file" .png).webp"
done
