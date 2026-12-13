# Tarsomnia

A Mac app that keeps the Mac awake while its switch is on, and its landing page. See [README.md](README.md) for what it does, and [DEVELOPMENT.md](DEVELOPMENT.md) for every command.

## Layout

- `apps/mac/Sources/Tarsomnia`: the app. `AppModel` holds the power assertion, and `isOn` is computed from it. `wakefulness` in `ContentView` is the one number that moves the eyes, colours and knob together.
- `apps/web/src/components`: the page in React. It holds the words and the state.
- `apps/web/src/scene`: the 3D scene in Three.js, with no React. Enter only through `start.ts`.
  - `daylight.ts`: the time of day, which everything follows, and the hand that pulls it. Start here for how dragging feels.
  - `sky.ts`: the sun, moon, clouds and stars, and the track the first two run on.
  - `tarsier.ts`: the character. `Mood.wake` is the same number as the app's `wakefulness`.
  - `shots.ts` and `journey.ts`: the camera's places, and how scrolling moves between them.
  - `switch.ts`: the link between the scene and the React switch.
  - `touch.ts`: which way a finger is going, so a sideways drag does not scroll the page.
  - `world.ts`: the renderer, the camera and each frame.
- `apps/web/src/copy.ts`: every word on the page, in English and Thai.
- `apps/web/src/styles/global.css`: the design tokens, for Tailwind and for the scene. Name a colour here before using it twice.
- `art`: the original pictures and the scripts that generate `apps/mac/Resources` and most of `apps/web/public`. Change the script, not the generated file.

## Always

- The character must look like the art in `art/concepts`, in the app and on the page. Do not redraw it in code.
- New scenery is modelled in `art/render-props.py`, under the same lights, not with plain Three.js shapes.
- The app is one character and one switch, with no visible text. Add nothing unless the owner asks.
- Closing the lid still sleeps the Mac. Do not claim otherwise.

## The app

- It is sandboxed with no exceptions. Do not add an entitlement unless a feature the owner asked for needs it.
- There are no unit tests. Build it, try the switch, and check that `pmset -g assertions` lists Tarsomnia only while it is on.

## The page

- The character is the art laid over a relief, so it only works from the front. Keep the camera within about 0.3 radians of it.
- The sun and moon run on one fixed track (`track` in `sky.ts`). One follows the pointer along it, and has to get 70% of the way to the edge of the window, or be flicked, to bring the other one in from the opposite edge. The switch tips over at half.
- There are three layouts: `narrow` (a phone upright), `short` (a phone on its side) and `wide`. The variants in `global.css` and `layout` in `shots.ts` must ask the same questions. On `narrow`, `fit` in `world.ts` stands the character above the words.
- On a phone the canvas runs on past the bottom of the window. If it ends there, Safari paints its address bar one colour and leaves it.
- Do not send `Cross-Origin-Opener-Policy`. With it, iPhones open the page with the wrong `svh`, and the download button lands under the address bar.
- Anything that changes on every frame is set on the element, not through React state.
- Style with Tailwind. `EyeSwitch.module.css` is the exception, as nearly every line of it is worked out from `--wake`.
- Make a component reusable when a second place needs it, not before.
- It loads nothing from other sites. The Content-Security-Policy in `astro.config.mjs` and the headers in `vercel.json` enforce that.
- Run `vp run check` and `vp run build` before calling work done.
