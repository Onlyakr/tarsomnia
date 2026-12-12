import '@fontsource/bagel-fat-one/latin-400.css'
import '@fontsource/mitr/400.css'
import '@fontsource/mitr/600.css'
import './style.css'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { copy, type Language } from './copy'
import { Mood, Tarsier, texture } from './tarsier'
import { World, type Shot } from './world'

gsap.registerPlugin(ScrollTrigger)

const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const wide = matchMedia('(min-width: 800px)')
const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!

/** Always the newest release. See "Release" in the README. */
const DOWNLOAD = 'https://github.com/Onlyakr/tarsomnia/releases/latest/download/Tarsomnia.dmg'

/** One shot per section in copy.ts. */
const shots: { wide: Shot; narrow: Shot }[] = [
  // Lower on a phone, to leave room for the title.
  shot({ turn: 0, title: 1, narrowY: 0.09, distance: 20, yaw: 0, pitch: 0.01, height: 1.75, shiftX: 0, restX: 0.64, lift: 0, narrowSky: [0.82, 0.5] }),
  shot({ turn: 0.2, title: 0, distance: 16, yaw: -0.2, pitch: 0.02, height: 1.4, shiftX: 0.2, restX: -0.02, lift: 0, narrowSky: [0, 0.4] }),
  shot({ turn: 0.42, title: 0, distance: 15.5, yaw: 0, pitch: -0.02, height: 1.4, shiftX: 0.2, restX: 0.29, lift: 0.1, narrowSky: [-0.2, 0.62] }),
  shot({ turn: 0.5, title: 0, distance: 11, yaw: 0.2, pitch: 0.02, height: 2.1, shiftX: -0.28, restX: 0.36, lift: 0.17, narrowSky: [0.75, 0.75] }),
  shot({ turn: 0.58, title: 0, distance: 16, yaw: -0.26, pitch: 0.06, height: 1.3, shiftX: 0.2, restX: -0.74, lift: 0.3, narrowSky: [-1.05, 0.75] }),
  shot({ turn: 1, title: 0, distance: 16.5, yaw: 0, pitch: 0.01, height: 1.5, shiftX: 0.2, restX: -0.1, lift: 0.19, narrowSky: [-0.55, 0.65] }),
]

/** Phones stack the text under the character, so it moves up and further away instead of sideways. */
function shot({ narrowY = 0.2, narrowSky, ...values }: Omit<Shot, 'shiftY'> & { narrowY?: number; narrowSky: [restX: number, lift: number] }) {
  const [restX, lift] = narrowSky
  const distance = Math.min(26, values.distance * 1.9)
  return { wide: { ...values, shiftY: 0 }, narrow: { ...values, distance, height: 1.3, shiftX: 0, shiftY: narrowY, restX, lift } }
}

function render(language: Language) {
  const words = copy[language]
  document.documentElement.lang = language
  find('main').replaceChildren(
    ...words.sections.map(({ heading, text, download }) => {
      const section = document.createElement('section')
      if (heading) section.append(Object.assign(document.createElement('h2'), { textContent: heading }))
      section.append(Object.assign(document.createElement('p'), { textContent: text }))
      if (download) section.append(Object.assign(document.createElement('a'), { textContent: words.download, href: DOWNLOAD }))
      return section
    }),
  )
  const hint = Object.assign(document.createElement('p'), { className: 'hint', textContent: words.hint })
  find('main section').append(hint)
  find('#switch').setAttribute('aria-label', words.night)
  find('#note strong').textContent = words.blocked
  find('#note span').textContent = words.allow
  find('#note button').setAttribute('aria-label', words.close)
  const other = find<HTMLButtonElement>('#language')
  other.textContent = words.other
  other.lang = language === 'en' ? 'th' : 'en'
}

let language: Language = navigator.language.startsWith('th') ? 'th' : 'en'
render(language)
find('#language').addEventListener('click', () => {
  language = language === 'en' ? 'th' : 'en'
  render(language)
  replan()
})

// macOS stops an app that Apple has not checked. The way past that only matters once someone has the app.
const note = find('#note')
find('main').addEventListener('click', (event) => {
  if ((event.target as Element).closest('a')) note.classList.add('open')
})
find('#note button').addEventListener('click', () => note.classList.remove('open'))

/** Fits the journey to the length of the text again. Nothing to fit until the scene is there. */
let replan = () => {}

async function start() {
  const mood = new Mood()
  const [tarsier, sun, moon, star, cloudA, cloudB] = await Promise.all([
    Tarsier.load(mood),
    ...['sun', 'moon', 'star', 'cloud-a', 'cloud-b'].map(texture),
  ] as const)
  const layout = () => (wide.matches ? 'wide' : 'narrow')
  const world = new World(find<HTMLCanvasElement>('#world'), tarsier, mood, still, shots[0][layout()], { sun, moon, star, cloudA, cloudB })

  const toggle = find<HTMLButtonElement>('#switch')
  const showNight = (isNight: boolean) => {
    toggle.setAttribute('aria-checked', String(isNight))
    document.documentElement.classList.toggle('night', isNight)
  }
  showNight(false)
  world.onNight = showNight
  let shownWake = -1
  world.onWake = (wake) => {
    if (wake === shownWake) return
    shownWake = wake
    toggle.style.setProperty('--wake', wake.toFixed(4))
    toggle.style.setProperty('--frame', String(Math.round(wake * 23)))
  }
  world.attachSwitch(toggle, 52)

  let journey: gsap.core.Timeline | undefined
  function plan() {
    journey?.scrollTrigger?.kill()
    journey?.kill()
    const path = shots.map((entry) => entry[layout()])
    Object.assign(world.shot, path[0])
    // Each shot lands when its section is in the middle of the window.
    const end = document.documentElement.scrollHeight - innerHeight
    const stops = [...document.querySelectorAll('section')].map((section) =>
      gsap.utils.clamp(0, 1, (section.offsetTop + section.offsetHeight / 2 - innerHeight / 2) / end),
    )
    journey = gsap.timeline({
      defaults: { ease: 'sine.inOut' },
      scrollTrigger: { trigger: 'main', start: 'top top', end: 'bottom bottom', scrub: still ? true : 0.8, onUpdate: () => world.releaseSky() },
    })
    for (let i = 1; i < path.length; i++) journey.to(world.shot, { ...path[i], duration: stops[i] - stops[i - 1] }, stops[i - 1])
  }
  plan()
  replan = plan

  let width = innerWidth
  addEventListener('resize', () => {
    // Phones resize the height whenever the address bar hides. Only a new width changes the layout.
    if (innerWidth === width) return
    width = innerWidth
    plan()
  })
  await world.ready
}

// Without WebGL the words, the download and a still picture are left.
start().then(
  () => document.documentElement.classList.add('ready'),
  (error: unknown) => {
    console.warn('The 3D scene could not start.', error)
    document.documentElement.classList.add('still')
  },
)
