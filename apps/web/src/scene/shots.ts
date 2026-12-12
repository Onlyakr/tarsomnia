import type { Shot } from './world'

/** One shot for each beat of the story in copy.ts. */
export const shots: { wide: Shot; narrow: Shot }[] = [
  // Lower on a phone, to leave room for the title.
  shot({
    turn: 0,
    title: 1,
    narrowY: 0.09,
    distance: 20,
    yaw: 0,
    pitch: 0.01,
    height: 1.75,
    shiftX: 0,
    restX: 0.64,
    lift: 0,
    narrowSky: [0.82, 0.5],
  }),
  shot({
    turn: 0.2,
    title: 0,
    distance: 16,
    yaw: -0.2,
    pitch: 0.02,
    height: 1.4,
    shiftX: 0.2,
    restX: -0.02,
    lift: 0,
    narrowSky: [0, 0.4],
  }),
  shot({
    turn: 0.42,
    title: 0,
    distance: 15.5,
    yaw: 0,
    pitch: -0.02,
    height: 1.4,
    shiftX: 0.2,
    restX: 0.29,
    lift: 0.1,
    narrowSky: [-0.2, 0.62],
  }),
  shot({
    turn: 0.5,
    title: 0,
    distance: 11,
    yaw: 0.2,
    pitch: 0.02,
    height: 2.1,
    shiftX: -0.28,
    restX: 0.36,
    lift: 0.17,
    narrowSky: [0.75, 0.75],
  }),
  shot({
    turn: 0.58,
    title: 0,
    distance: 16,
    yaw: -0.26,
    pitch: 0.06,
    height: 1.3,
    shiftX: 0.2,
    restX: -0.74,
    lift: 0.3,
    narrowSky: [-1.05, 0.75],
  }),
  shot({
    turn: 1,
    title: 0,
    distance: 16.5,
    yaw: 0,
    pitch: 0.01,
    height: 1.5,
    shiftX: 0.2,
    restX: -0.1,
    lift: 0.19,
    narrowSky: [-0.55, 0.65],
  }),
]

/** Phones stack the text under the character, so it moves up and further away instead of sideways. */
function shot({
  narrowY = 0.2,
  narrowSky,
  ...values
}: Omit<Shot, 'shiftY'> & { narrowY?: number; narrowSky: [restX: number, lift: number] }) {
  const [restX, lift] = narrowSky
  const distance = Math.min(26, values.distance * 1.9)
  return {
    wide: { ...values, shiftY: 0 },
    narrow: { ...values, distance, height: 1.3, shiftX: 0, shiftY: narrowY, restX, lift },
  }
}
