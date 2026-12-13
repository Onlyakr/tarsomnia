import { createJourney } from './journey'
import { layout, shots } from './shots'
import { Mood, Tarsier, texture } from './tarsier'
import { World } from './world'

type Stage = {
  canvas: HTMLCanvasElement
  /** The switch, which the scene moves and which moves the scene. */
  toggle: HTMLElement
  title: HTMLElement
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
export async function startScene({ canvas, toggle, title, story, onNight }: Stage): Promise<Scene> {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const mood = new Mood()
  const [tarsier, sun, moon, star, cloudA, cloudB] = await Promise.all([
    Tarsier.load(mood),
    texture('sun'),
    texture('moon'),
    texture('star'),
    texture('cloud-a'),
    texture('cloud-b'),
    // The shots are fitted to the words, so those have to be their real size.
    document.fonts.ready,
  ])
  const skyArt = { sun, moon, star, cloudA, cloudB }
  const world = new World({ canvas, toggle, tarsier, mood, skyArt, shot: shots[0][layout()], still, onNight })
  const journey = createJourney(title, story, world, still)
  await world.ready
  return {
    plan: journey.plan,
    stop: () => {
      journey.stop()
      world.stop()
    },
  }
}
