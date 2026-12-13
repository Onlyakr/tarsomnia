import type { Daylight } from './daylight'
import { keepSideways } from './touch'

/** How far the knob can go, in pixels, and how many pictures of the eye there are. Both as in EyeSwitch.module.css. */
const TRAVEL = 52
const PICTURES = 24

/** Lets the switch be clicked or slid. A slide takes the sky with it. */
export function connectSwitch(button: HTMLElement, daylight: Daylight, signal: AbortSignal) {
  let press: PointerEvent | undefined
  let hasMoved = false

  const down = (event: PointerEvent) => {
    press = event
    hasMoved = false
    button.setPointerCapture(event.pointerId)
  }
  const move = (event: PointerEvent) => {
    if (!press || !button.hasPointerCapture(event.pointerId)) return
    if (!hasMoved) {
      if (Math.abs(event.clientX - press.clientX) < 4) return
      hasMoved = true
      // From the press, so a short flick counts from its first pixel.
      daylight.grab('switch', press)
    }
    daylight.pullSwitch(event, TRAVEL)
  }
  const drop = (event: PointerEvent) => {
    if (hasMoved) daylight.letGo('switch', event)
    // A mouse clicks straight after this and a finger does not. Any later click is a new one, perhaps from a keyboard.
    setTimeout(() => (hasMoved = false))
  }
  const click = () => {
    // A slide with a mouse ends in a click too, and has already been dealt with.
    if (!hasMoved) daylight.flip()
  }
  keepSideways(button, signal)
  button.addEventListener('pointerdown', down, { signal })
  button.addEventListener('pointermove', move, { signal })
  button.addEventListener('pointerup', drop, { signal })
  button.addEventListener('pointercancel', drop, { signal })
  button.addEventListener('click', click, { signal })
}

/** Moves the knob. Set on the element itself: this runs on every frame, far too often to go through React. */
export function showSwitch(button: HTMLElement, wake: number) {
  const value = wake.toFixed(4)
  if (button.style.getPropertyValue('--wake') === value) return
  button.style.setProperty('--wake', value)
  button.style.setProperty('--frame', String(Math.round(wake * (PICTURES - 1))))
}
