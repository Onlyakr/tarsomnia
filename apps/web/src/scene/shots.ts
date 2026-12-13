/** Where the camera is, and what the sky is doing. Scrolling moves from one shot to the next. */
export type Shot = {
  /** The time of day: 0 is noon, 0.5 is midnight, 1 is the next noon. */
  turn: number
  distance: number
  yaw: number
  pitch: number
  height: number
  /** How far the character is off the middle of the screen, as a share of its size. */
  shiftX: number
  shiftY: number
  /** Where on its track the sun rests at noon and the moon at midnight, and how far the track is raised. See sky.ts. */
  restX: number
  lift: number
  /** 1 while the title is on screen, so no star lands on its letters. */
  title: number
}

type WideShot = Omit<Shot, 'shiftY' | 'title'> & { title?: number }
type ShortShot = Partial<Omit<Shot, 'turn'>>
type NarrowShot = Pick<Shot, 'restX' | 'lift'> & { shiftY?: number }

/** Phones stack the text under the character, so it moves up and further away instead of sideways. */
function shot(wide: WideShot, narrow: NarrowShot, short?: ShortShot): { wide: Shot; narrow: Shot; short: Shot } {
  const base = { title: 0, ...wide }
  return {
    wide: { ...base, shiftY: 0 },
    // On its side a phone has the wide shots, with the odd change.
    short: { ...base, shiftY: 0, ...short },
    narrow: { ...base, distance: Math.min(26, wide.distance * 1.9), height: 1.3, shiftX: 0, shiftY: 0.2, ...narrow },
  }
}

const isWide = matchMedia('(min-width: 800px)')
const isShort = matchMedia('(orientation: landscape) and (max-height: 500px)')

/** Which of its shots a screen gets. The variants in global.css are the same. */
export const layout = (): 'short' | 'wide' | 'narrow' =>
  isShort.matches ? 'short' : isWide.matches ? 'wide' : 'narrow'

/** One for each beat of the story in copy.ts. */
export const shots = [
  shot(
    { turn: 0, distance: 20, yaw: 0, pitch: 0.01, height: 1.75, shiftX: 0, restX: 0.64, lift: 0, title: 1 },
    // Lower, to leave room for the title.
    { restX: 0.82, lift: 0.5, shiftY: 0.09 },
    // Beside the title, which is on the left, and up a little as the address bar is open.
    { distance: 16, height: 1.4, shiftX: 0.2, shiftY: 0.09, restX: 0.02, lift: 0.1 },
  ),
  shot(
    { turn: 0.2, distance: 16, yaw: -0.2, pitch: 0.02, height: 1.4, shiftX: 0.2, restX: -0.02, lift: 0 },
    { restX: 0, lift: 0.4 },
  ),
  shot(
    { turn: 0.42, distance: 15.5, yaw: 0, pitch: -0.02, height: 1.4, shiftX: 0.2, restX: 0.29, lift: 0.1 },
    { restX: -0.2, lift: 0.62 },
    { restX: 0.42 },
  ),
  shot(
    { turn: 0.5, distance: 11, yaw: 0.2, pitch: 0.02, height: 2.1, shiftX: -0.28, restX: 0.36, lift: 0.17 },
    { restX: 0.75, lift: 0.75 },
    // Behind the character's ear, as the text takes the rest.
    { restX: -0.14 },
  ),
  shot(
    { turn: 0.58, distance: 16, yaw: -0.26, pitch: 0.06, height: 1.3, shiftX: 0.2, restX: -0.74, lift: 0.3 },
    { restX: -1.05, lift: 0.75 },
    { restX: -0.36 },
  ),
  shot(
    { turn: 1, distance: 16.5, yaw: 0, pitch: 0.01, height: 1.5, shiftX: 0.2, restX: -0.1, lift: 0.19 },
    { restX: -0.55, lift: 0.65 },
    { shiftY: 0.09 },
  ),
]
