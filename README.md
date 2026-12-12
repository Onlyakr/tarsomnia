# Tarsomnia

A macOS app that keeps the Mac awake while AI agents work and you are away. It is one character and one switch.

- **On**: the tarsier stares, and the screen and the Mac do not sleep when idle.
- **Off**: the tarsier sleeps, and the Mac sleeps as usual.

Click the switch, slide it, or press Space. The eyes open as far as the switch is slid. The app always starts off. Closing the window leaves the switch as it is, and clicking the Dock icon brings the window back. The Dock icon shows whether it is on. Quitting turns it off.

Closing the lid still puts the Mac to sleep. On battery, the Mac stays awake until the battery runs out.

## Develop

Needs Xcode with Swift 6.2 or later. Runs on macOS 15 or later.

```sh
./scripts/build-app.sh         # builds dist/Tarsomnia.app
swift scripts/make-art.swift   # rebuilds the icons from design/concepts
uv run scripts/make-frames.py  # rebuilds the pictures between asleep and awake
```

## Landing page

`site/` is a Vite page with Three.js and GSAP ScrollTrigger. One value, the time of day, drives everything: scrolling, dragging the sky and the switch all turn the same wheel, and the tarsier wakes at night and sleeps by day.

```sh
cd site
pnpm install
pnpm dev     # open the page
pnpm build   # type-check and build to site/dist
pnpm art     # recut the character from design/concepts (needs uv)
pnpm props   # render the sun, moon, clouds, star and title (needs Blender and ImageMagick)
```

Vercel builds `site/` and publishes it on every push to `main`.

## Release

The page's download button always points at the newest GitHub release.

1. Raise `CFBundleShortVersionString` and `CFBundleVersion` in `Resources/Info.plist`, commit and push.
2. Build and publish, with the new version in place of `1.0.1`:

```sh
./scripts/build-dmg.sh
gh release create v1.0.1 dist/Tarsomnia.dmg --generate-notes
```

The app is signed ad hoc, not notarized by Apple. On another Mac, the first open has to be allowed in System Settings > Privacy & Security > Open Anyway.
