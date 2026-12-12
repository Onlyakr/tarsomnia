# Tarsomnia

A small macOS app (SwiftUI, Swift Package Manager) that keeps the screen and the Mac awake while its switch is on. See [README.md](README.md) for behavior.

## Layout

- `Sources/Tarsomnia`: the app. `AppModel` holds the power assertion, and `isOn` is computed from it. `wakefulness` in `ContentView` is the one number that moves the eyes, colours and knob together.
- `design/concepts`: the original art and its prompts. `scripts/make-frames.py` draws every moment between its two pictures, and `scripts/make-art.swift` makes the icons, so do not edit `Resources` by hand.
- `site`: the landing page. The character is the concept art laid over a relief, made by `site/scripts/make-relief.py`. It only works from the front, so keep the camera within about 0.3 radians of it.
- On the site, `Mood.wake` is that same number, sprung in `World.rouse`. The sun and moon run on one fixed track (`track` in `world.ts`). One follows the pointer along it, and has to get 70% of the way to the edge of the window, or be flicked, to bring the other one in from the opposite edge. The switch tips over at half.
- `site/scripts/render-props.py`: the sun, moon, clouds, star and title, modelled as vinyl toys in Blender. New scenery is made there, under the same lights, not with plain Three.js shapes.

## Always

- The character must look like the art in `design/concepts`, on the page as in the app. Do not redraw it in code.
- Home is one character and one switch. Add nothing unless the owner asks.
- No visible text. The switch has an accessibility label in English and Thai.
- Closing the lid still sleeps the Mac. Do not claim otherwise.
- Run `./scripts/build-app.sh` and try the switch in the real app before calling work done. `pmset -g assertions` must list Tarsomnia only while it is on. There are no unit tests.
- The app is sandboxed with no exceptions. Do not add an entitlement unless a feature the owner asked for needs it.
- The page loads nothing from other sites, and the Content-Security-Policy in `site/vercel.json` enforces that. New assets are served from `site/public`.
- A push to `main` publishes the page at https://tarsomnia.vercel.app. The app itself is published only by a GitHub release (README, Release).
