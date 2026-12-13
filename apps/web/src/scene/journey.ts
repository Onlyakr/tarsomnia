import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { layout, shots } from './shots'
import type { World } from './world'

gsap.registerPlugin(ScrollTrigger)

/** Pixels between the character and the words above or below it. */
const GAP = 12

/** Ties the camera to scrolling. `plan` fits it to the story again after the story or the window changes. */
export function createJourney(title: HTMLElement, story: HTMLElement, world: World, still: boolean) {
  const beats = [...story.children] as HTMLElement[]
  let timeline: gsap.core.Timeline | undefined
  /** How far down the page each shot lands, from 0 to 1. */
  let stops: number[] = []
  /** Which beat the page is at, with how far it is to the next as the fraction. */
  let place = 0
  let width = 0
  let height = 0
  let kind = layout()
  let waiting = 0

  /** Phones resize the window whenever the address bar hides, but the story keeps its height, so that changes nothing. */
  const isSameScreen = () => innerWidth === width && story.offsetHeight === height && layout() === kind

  const clear = () => {
    timeline?.scrollTrigger?.kill()
    timeline?.kill()
  }

  /** The shots for this screen. On a phone upright, each stands above its own words, however many lines they take. */
  const shotsForScreen = () => {
    const now = kind
    if (now !== 'narrow') return shots.map((shot) => shot[now])
    return shots.map(({ narrow }, i) => {
      const words = (beats[i].firstElementChild as HTMLElement).offsetTop - beats[i].offsetTop
      const top = i === 0 ? title.offsetTop + title.offsetHeight : 0
      return world.fit(narrow, top, words - GAP)
    })
  }

  const end = () => document.documentElement.scrollHeight - innerHeight

  const plan = () => {
    clear()
    width = innerWidth
    height = story.offsetHeight
    kind = layout()
    const [first, ...rest] = shotsForScreen()
    Object.assign(world.shot, first)
    // Each shot lands when its beat is in the middle of the window.
    stops = beats.map((beat) =>
      gsap.utils.clamp(0, 1, (beat.offsetTop + beat.offsetHeight / 2 - innerHeight / 2) / end()),
    )
    const current = gsap.timeline({
      defaults: { ease: 'sine.inOut' },
      scrollTrigger: {
        trigger: story,
        start: 'top top',
        end: 'bottom bottom',
        scrub: still ? true : 0.8,
        onUpdate: ({ progress }) => {
          world.daylight.release()
          // Turning the phone moves the page before it says so, and that is not the visitor scrolling.
          if (!isSameScreen()) return
          const next = Math.max(
            stops.findIndex((stop) => stop >= progress),
            1,
          )
          place = next - 1 + gsap.utils.normalize(stops[next - 1], stops[next], progress)
        },
      },
    })
    rest.forEach((shot, i) => current.to(world.shot, { ...shot, duration: stops[i + 1] - stops[i] }, stops[i]))
    // Straight to where the page is, or the scene would start again from noon.
    current.progress(gsap.utils.clamp(0, 1, scrollY / end()))
    timeline = current
  }

  const fitScreen = () => {
    if (isSameScreen()) return
    const held = place
    plan()
    // The beats have new heights, so the same one is now somewhere else on the page.
    scrollTo(0, gsap.utils.interpolate(stops, held / (stops.length - 1)) * end())
  }
  // When a phone turns, Safari says the size is new before its media queries agree. By the next frame they do.
  const resize = () => {
    cancelAnimationFrame(waiting)
    waiting = requestAnimationFrame(fitScreen)
  }
  addEventListener('resize', resize)
  plan()

  return {
    plan,
    stop: () => {
      removeEventListener('resize', resize)
      cancelAnimationFrame(waiting)
      clear()
    },
  }
}
