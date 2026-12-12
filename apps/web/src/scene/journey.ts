import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { shots } from './shots'
import type { World } from './world'

gsap.registerPlugin(ScrollTrigger)

const wide = () => matchMedia('(min-width: 800px)').matches

/** Phones have shots of their own. */
export const shotsForScreen = () => shots.map((shot) => (wide() ? shot.wide : shot.narrow))

/** Ties the camera to scrolling. `plan` fits it to the story again after the story or the window changes. */
export function createJourney(story: HTMLElement, world: World, still: boolean) {
  let timeline: gsap.core.Timeline | undefined
  const clear = () => {
    timeline?.scrollTrigger?.kill()
    timeline?.kill()
  }

  const plan = () => {
    clear()
    const [first, ...rest] = shotsForScreen()
    Object.assign(world.shot, first)
    // Each shot lands when its beat is in the middle of the window.
    const end = document.documentElement.scrollHeight - innerHeight
    const stops = ([...story.children] as HTMLElement[]).map((beat) =>
      gsap.utils.clamp(0, 1, (beat.offsetTop + beat.offsetHeight / 2 - innerHeight / 2) / end),
    )
    const current = gsap.timeline({
      defaults: { ease: 'sine.inOut' },
      scrollTrigger: {
        trigger: story,
        start: 'top top',
        end: 'bottom bottom',
        scrub: still ? true : 0.8,
        onUpdate: () => world.daylight.release(),
      },
    })
    rest.forEach((shot, i) => current.to(world.shot, { ...shot, duration: stops[i + 1] - stops[i] }, stops[i]))
    timeline = current
  }

  // Phones resize the height whenever the address bar hides. Only a new width changes the layout.
  let width = innerWidth
  const resize = () => {
    if (innerWidth === width) return
    width = innerWidth
    plan()
  }
  addEventListener('resize', resize)
  plan()

  return {
    plan,
    stop: () => {
      removeEventListener('resize', resize)
      clear()
    },
  }
}
