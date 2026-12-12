import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { shots } from './shots'
import { Mood, Tarsier, texture } from './tarsier'
import { World } from './world'

gsap.registerPlugin(ScrollTrigger)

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

/** How far the switch's knob can go, in pixels. */
const KNOB_TRAVEL = 52
/** Pictures in knob.webp, from shut to open. */
const KNOB_PICTURES = 24

/** Loads everything and starts drawing. Throws where there is no WebGL. */
export async function startScene({ canvas, toggle, story, onNight }: Stage): Promise<Scene> {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const wide = matchMedia('(min-width: 800px)')
  const layout = () => (wide.matches ? 'wide' : 'narrow')

  const mood = new Mood()
  const [tarsier, sun, moon, star, cloudA, cloudB] = await Promise.all([
    Tarsier.load(mood),
    texture('sun'),
    texture('moon'),
    texture('star'),
    texture('cloud-a'),
    texture('cloud-b'),
  ])
  const world = new World(canvas, tarsier, mood, still, shots[0][layout()], { sun, moon, star, cloudA, cloudB })
  world.onNight = onNight
  world.attachSwitch(toggle, KNOB_TRAVEL)

  // Set on the element itself: this runs on every frame, far too often to go through React.
  let shownWake = -1
  world.onWake = (wake) => {
    if (wake === shownWake) return
    shownWake = wake
    toggle.style.setProperty('--wake', wake.toFixed(4))
    toggle.style.setProperty('--frame', String(Math.round(wake * (KNOB_PICTURES - 1))))
  }

  let journey: gsap.core.Timeline | undefined
  const clear = () => {
    journey?.scrollTrigger?.kill()
    journey?.kill()
  }
  const plan = () => {
    clear()
    const path = shots.map((entry) => entry[layout()])
    Object.assign(world.shot, path[0])
    // Each shot lands when its beat is in the middle of the window.
    const end = document.documentElement.scrollHeight - innerHeight
    const stops = ([...story.children] as HTMLElement[]).map((beat) =>
      gsap.utils.clamp(0, 1, (beat.offsetTop + beat.offsetHeight / 2 - innerHeight / 2) / end),
    )
    journey = gsap.timeline({
      defaults: { ease: 'sine.inOut' },
      scrollTrigger: {
        trigger: story,
        start: 'top top',
        end: 'bottom bottom',
        scrub: still ? true : 0.8,
        onUpdate: () => world.releaseSky(),
      },
    })
    for (let i = 1; i < path.length; i++)
      journey.to(world.shot, { ...path[i], duration: stops[i] - stops[i - 1] }, stops[i - 1])
  }
  plan()

  // Phones resize the height whenever the address bar hides. Only a new width changes the layout.
  let width = innerWidth
  const resize = () => {
    if (innerWidth === width) return
    width = innerWidth
    plan()
  }
  addEventListener('resize', resize)

  await world.ready
  return {
    plan,
    stop: () => {
      removeEventListener('resize', resize)
      clear()
      world.stop()
    },
  }
}
