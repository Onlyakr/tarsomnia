import { createJourney, shotsForScreen } from './journey'
import { Mood, Tarsier, texture } from './tarsier'
import { World } from './world'

type Stage = {
  canvas: HTMLCanvasElement
  /** The switch, which the scene moves and which moves the scene. */
  toggle: HTMLElement
  /** The scrolling text, with one child for each shot. */
  story: HTMLElement
  onNight: (isNight: boolean) => void
}

export type Scene = {
  /** Fits the camera's journey to the story again, after its length changes. */
  plan: () => void
  stop: () => void
}

/** Loads everything and starts drawing. The only way into this folder. Throws where there is no WebGL. */
export async function startScene({ canvas, toggle, story, onNight }: Stage): Promise<Scene> {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const mood = new Mood()
  const [tarsier, sun, moon, star, cloudA, cloudB] = await Promise.all([
    Tarsier.load(mood),
    texture('sun'),
    texture('moon'),
    texture('star'),
    texture('cloud-a'),
    texture('cloud-b'),
  ])
  const skyArt = { sun, moon, star, cloudA, cloudB }
  const world = new World({ canvas, toggle, tarsier, mood, skyArt, shot: shotsForScreen()[0], still, onNight })
  const journey = createJourney(story, world, still)
  await world.ready
  return {
    plan: journey.plan,
    stop: () => {
      journey.stop()
      world.stop()
    },
  }
}
