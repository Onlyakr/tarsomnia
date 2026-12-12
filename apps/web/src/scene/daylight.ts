import { gsap } from 'gsap'
import { MathUtils } from 'three'
import type { Shot } from './shots'
import type { Sky } from './sky'

/** Where a pointer is, and when. */
type Touch = { x: number; y: number; time: number }

/**
 * A hand on the sky or on the switch. `progress` is how much of the way from day to night, or back, it has covered.
 * It only goes there if the hand lets go past `ENOUGH`, or with a flick.
 */
type Pull = {
  kind: 'sky' | 'switch'
  fromNight: boolean
  /** The turn it began at, the one to fall back to, and the one it is making for. */
  from: number
  home: number
  goal: number
  /** How far the hand itself has taken the sky. */
  reached: number
  progress: number
  start: Touch
  last: Touch
  /** Pixels along the track, left being negative. */
  moved: number
  /** Pixels a second, positive when it is making progress. */
  speed: number
}

/** The sun or moon has to get most of the way off the screen, so a small nudge swings back. The switch tips over in the middle. */
const ENOUGH = { sky: 0.7, switch: 0.5 }
/** Pixels a second. The switch is short, so a flick on it never gets as fast. */
const FLICK = { sky: 420, switch: 200 }

const nightAt = (turn: number) => 0.5 - 0.5 * Math.cos(turn * Math.PI * 2)

/** The next noon or midnight after this turn. */
function next(turn: number, night: boolean) {
  const offset = night ? 0.5 : 0
  return Math.ceil(turn - offset + 0.001) + offset
}

const touchAt = ({ clientX, clientY, timeStamp }: PointerEvent): Touch => ({ x: clientX, y: clientY, time: timeStamp })

/**
 * The time of day, which everything else follows. Scrolling sets it, through `shot.turn`, and the visitor can take
 * it somewhere else by pulling the sky or the switch. A turn of 0 is noon, 0.5 is midnight and 1 is the next noon.
 */
export class Daylight {
  isNight = false
  /** How dark it looks, which trails a little behind the time of day so nothing jumps. */
  dark = 0
  /** How far the visitor has turned the sky away from where scrolling put it. */
  private readonly visitor = { turn: 0 }
  private pull?: Pull
  /** Where the sky is going by itself, until it gets there. */
  private heading?: { turn: number; isNight: boolean }
  private wakeSpeed = 0

  constructor(
    private readonly shot: Shot,
    private readonly sky: Sky,
    /** How far awake the animal is, from 0 to 1. */
    private readonly wake: { value: number },
    private readonly still: boolean,
  ) {}

  get turn() {
    return this.shot.turn + this.visitor.turn
  }

  get isPulled() {
    return this.pull !== undefined
  }

  grab(kind: Pull['kind'], event: PointerEvent) {
    gsap.killTweensOf(this.visitor)
    const from = this.turn
    const home = this.heading?.turn ?? from
    this.heading = undefined
    this.pull = {
      kind,
      fromNight: this.isNight,
      from,
      home,
      goal: next(from, !this.isNight),
      reached: from,
      progress: 0,
      start: touchAt(event),
      last: touchAt(event),
      moved: 0,
      speed: 0,
    }
  }

  /**
   * Moves the sun or moon along the track with the hand. Left and right keep it level with the pointer. Up pushes it
   * over the top and down lets it set on its own side. Only where the hand is matters, not the way it got there.
   */
  pullSky(event: PointerEvent) {
    const { pull } = this
    if (pull?.kind !== 'sky') return
    const { start, last } = pull
    const [width, height] = [document.documentElement.clientWidth, innerHeight]
    const body = this.sky.bodyAt(pull.from, pull.fromNight)

    // All the way is the edge of this window: for the body, or for the hand if that took hold nearer to it.
    // A pull that begins beside an edge still has to be a proper one.
    const toSide = (way: number) =>
      Math.max(Math.min(((1 - way * body) * width) / 2, way < 0 ? start.x : width - start.x), 0.175 * width)
    const [dx, dy] = [event.clientX - start.x, event.clientY - start.y]
    const toTopOrBottom = Math.max(dy < 0 ? start.y : height - start.y, 0.175 * height)
    const rise = Math.sign(dy) * (body < 0 ? -1 : 1)
    const steepness = (dy * dy) / Math.max(dx * dx + dy * dy, 1)
    const moved = dx + (steepness ** 2 * rise * Math.abs(dy) * toSide(rise)) / toTopOrBottom

    // The speed of the hand itself, so a flick feels the same in every direction.
    const step = Math.hypot(event.clientX - last.x, event.clientY - last.y) * Math.sign((moved - pull.moved) * moved)
    pull.moved = moved
    this.advance(pull, Math.abs(moved) / toSide(Math.sign(moved) || 1), step, event)

    const ahead = next(pull.from, !pull.fromNight)
    pull.goal = moved < 0 ? ahead - 1 : ahead
    pull.reached = MathUtils.clamp(pull.from + moved / width / this.sky.span, ahead - 1, ahead)
  }

  /** Slides the switch to where the hand is. `travel` is how far its knob can go, in pixels. */
  pullSwitch(event: PointerEvent, travel: number) {
    const { pull } = this
    if (pull?.kind !== 'switch') return
    const way = pull.fromNight ? -1 : 1
    this.advance(pull, ((event.clientX - pull.start.x) * way) / travel, (event.clientX - pull.last.x) * way, event)
    pull.reached = pull.from + (pull.goal - pull.from) * pull.progress
  }

  private advance(pull: Pull, progress: number, pixels: number, event: PointerEvent) {
    const seconds = Math.max(event.timeStamp - pull.last.time, 1) / 1000
    pull.speed = MathUtils.lerp(pull.speed, pixels / seconds, Math.min(seconds / 0.025, 1))
    pull.last = touchAt(event)
    pull.progress = MathUtils.clamp(progress, 0, 1)
  }

  letGo(kind: Pull['kind'], event: PointerEvent) {
    const { pull } = this
    if (pull?.kind !== kind) return
    this.pull = undefined
    const isFlick =
      event.type === 'pointerup' && event.timeStamp - pull.last.time < 120 && Math.abs(pull.speed) > FLICK[pull.kind]
    const goes = isFlick ? pull.speed > 0 : pull.progress >= ENOUGH[pull.kind]
    if (!goes) return this.head(pull.home, pull.fromNight, 'back.out(1.2)', 0.55)
    // Leaves the hand at the speed it was going.
    const left = Math.abs(pull.goal - pull.reached) * this.sky.span * document.documentElement.clientWidth
    const duration = MathUtils.clamp((3 * left) / Math.max(pull.speed, 1), 0.5, 0.85)
    this.head(pull.goal, !pull.fromNight, 'power2.out', duration)
  }

  /** Runs the sky forward to the next midnight by day, or the next noon by night. */
  flip() {
    this.head(next(this.turn, !this.isNight), !this.isNight, 'sine.inOut', 0.65)
  }

  private head(turn: number, isNight: boolean, ease: string, duration: number) {
    this.heading = { turn, isNight }
    gsap.to(this.visitor, {
      turn: turn - this.shot.turn,
      duration: this.still ? 0 : duration,
      ease,
      overwrite: true,
      onComplete: () => (this.heading = undefined),
    })
  }

  /** Scrolling takes the sky back from the visitor, by whole days so nothing jumps. */
  release() {
    const rest = Math.round(this.visitor.turn)
    if (this.pull || this.heading || Math.abs(this.visitor.turn - rest) < 0.001) return
    gsap.to(this.visitor, { turn: rest, duration: this.still ? 0 : 0.8, ease: 'power2.out', overwrite: true })
  }

  update(delta: number) {
    if (this.pull) this.visitor.turn = this.pull.reached - this.shot.turn
    this.isNight = this.decide()
    this.dim(delta)
    this.rouse(delta)
  }

  private decide() {
    if (this.pull) return this.pull.progress >= ENOUGH[this.pull.kind] !== this.pull.fromNight
    if (this.heading) return this.heading.isNight
    // Two thresholds, so scrolling to a stop at dusk cannot flicker between awake and asleep.
    return nightAt(this.turn) > (this.isNight ? 0.4 : 0.6)
  }

  private dim(delta: number) {
    const { pull, heading } = this
    let goal = nightAt(heading?.turn ?? this.turn)
    // Goes by how near the change is, as a body beside an edge has only a short way to go.
    if (pull) goal = MathUtils.lerp(nightAt(pull.from), nightAt(pull.goal), pull.progress)
    this.dark += (goal - this.dark) * (this.still ? 1 : 1 - Math.exp(-delta * (heading ? 9 : 18)))
  }

  /** Wakes or settles the animal. A hand on the switch moves the lids directly, and one on the sky makes them stir. */
  private rouse(delta: number) {
    const { wake, pull } = this
    const goal = this.isNight ? 1 : 0
    if (pull?.kind === 'switch') {
      const before = wake.value
      const held = Math.abs((pull.fromNight ? 1 : 0) - pull.progress)
      wake.value += (held - before) * (1 - Math.exp(-delta * 45))
      this.wakeSpeed = delta > 0 ? (wake.value - before) / delta : 0
    } else if (this.still) {
      wake.value = goal
    } else {
      const stir = pull && pull.progress < ENOUGH.sky ? (0.3 * pull.progress) / ENOUGH.sky : 0
      this.spring(Math.abs(goal - stir), delta)
    }
  }

  /** The app's spring: a small bounce, cut off at either end, so the knob runs into its stop instead of creeping up to it. */
  private spring(goal: number, delta: number) {
    const { wake } = this
    const pace = (Math.PI * 2) / (this.isNight ? 0.56 : 0.64)
    for (let left = delta; left > 0; left -= 0.004) {
      const step = Math.min(left, 0.004)
      this.wakeSpeed += (pace * pace * (goal - wake.value) - 2 * 0.85 * pace * this.wakeSpeed) * step
      wake.value += this.wakeSpeed * step
    }
    if (wake.value > 0 && wake.value < 1) return
    wake.value = MathUtils.clamp(wake.value, 0, 1)
    this.wakeSpeed = 0
  }
}
