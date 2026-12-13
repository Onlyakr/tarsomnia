/**
 * Lets a finger scroll the page up and down from this element, and keeps the page still under one that goes sideways.
 * `touch-action: pan-y` is not enough: iPhones start scrolling on a sideways drag that is only slightly off level.
 */
export function keepSideways(element: HTMLElement, signal: AbortSignal) {
  let start: Touch | undefined
  /** Which way the finger set off. It holds until the finger lifts. */
  let isSideways: boolean | undefined
  const down = (event: TouchEvent) => {
    start = event.touches.length === 1 ? event.touches[0] : undefined
    isSideways = undefined
  }
  const move = (event: TouchEvent) => {
    if (!start) return
    const across = Math.abs(event.touches[0].clientX - start.clientX)
    const along = Math.abs(event.touches[0].clientY - start.clientY)
    if (across || along) isSideways ??= across > along
    if (isSideways && event.cancelable) event.preventDefault()
  }
  element.addEventListener('touchstart', down, { signal, passive: true })
  element.addEventListener('touchmove', move, { signal, passive: false })
}
