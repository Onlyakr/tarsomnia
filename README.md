# Tarsomnia

A macOS app that keeps your Mac awake while AI agents work and you are away. It is one tarsier and one switch.

**[tarsomnia.vercel.app](https://tarsomnia.vercel.app)**

- **On**: the tarsier stares, and the screen and the Mac do not sleep when idle.
- **Off**: the tarsier sleeps, and the Mac sleeps as usual.

Click the switch, slide it, or press Space. The app always starts off, and quitting turns it off. Closing the window leaves the switch as it is, and the Dock icon brings the window back and shows whether it is on.

Closing the lid still puts the Mac to sleep. On battery, the Mac stays awake until the battery runs out.

## What is where

| Folder | What it is |
| --- | --- |
| [`apps/mac`](apps/mac) | The app: Swift and SwiftUI |
| [`apps/web`](apps/web) | The landing page: Astro, React, Tailwind and Three.js, with Vite+ |
| [`art`](art) | The two original pictures, and the scripts that turn them into everything both apps show |

The two apps share the art and nothing else, so each is built on its own.

## The Mac app

Needs Xcode with Swift 6.2 or later, and [uv](https://docs.astral.sh/uv/) for the DMG. Runs on macOS 15 or later.

```sh
cd apps/mac
./scripts/build-app.sh   # builds dist/Tarsomnia.app
./scripts/build-dmg.sh   # builds the app and the DMG that the page serves
```

The app is signed ad hoc, not notarized by Apple. On another Mac, the first open has to be allowed in System Settings > Privacy & Security > Open Anyway.

## The landing page

Needs [Vite+](https://viteplus.dev).

```sh
cd apps/web
vp install
vp run dev      # open the page
vp run check    # format, lint and type-check
vp run build    # build to dist/
```

Keep the `run`: these are Astro's scripts. Plain `vp dev` and `vp build` start Vite alone.

One value, the time of day, drives the scene: scrolling, dragging the sun or moon, and the switch all move it, and the tarsier wakes at night and sleeps by day.

## The art

Only needed to change how something looks. Run from this folder; each script says what it writes.

```sh
uv run art/make-frames.py    # the app's pictures between asleep and awake
swift art/make-icons.swift   # the app's icons
uv run art/make-relief.py    # the page's character, cut into layers
sh art/render-props.sh       # the page's sun, moon, clouds, star and title (Blender, ImageMagick)
```

## Releasing

A push to `main` publishes the page. To release the app:

1. Raise `CFBundleShortVersionString` and `CFBundleVersion` in `apps/mac/Resources/Info.plist`.
2. Run `./scripts/build-dmg.sh` in `apps/mac`. It replaces `apps/web/public/Tarsomnia.dmg`.
3. Commit and push.

The DMG is in git while this repository is private, because nobody else can download from its GitHub releases. Once it is public, move the DMG to releases and point `DOWNLOAD` in `apps/web/src/components/Story.tsx` at the newest one.
