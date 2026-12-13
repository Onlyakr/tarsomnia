#!/bin/sh
# Builds dist/Tarsomnia.app for Apple silicon and Intel. The signature is ad hoc, so other Macs ask before opening it.
set -eu
cd "$(dirname "$0")/.."
swift build -c release --arch arm64 --arch x86_64
built="$(swift build -c release --arch arm64 --arch x86_64 --show-bin-path)"
app=dist/Tarsomnia.app
rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp "$built/Tarsomnia" "$app/Contents/MacOS/"
# The debug symbols name the folders this was built in. Nobody else should see those.
strip -S "$app/Contents/MacOS/Tarsomnia"
if strings -a - "$app/Contents/MacOS/Tarsomnia" | grep /Users/; then
  echo "The app still names folders on this Mac." >&2
  exit 1
fi
cp Resources/Info.plist "$app/Contents/"
cp -R Resources/Frames Resources/*.png Resources/*.icns "$app/Contents/Resources/"
# Sandboxed with no exceptions: the app needs no files, network or devices.
codesign --force --sign - --options runtime --entitlements Resources/Tarsomnia.entitlements "$app"
echo "Built $PWD/$app"
