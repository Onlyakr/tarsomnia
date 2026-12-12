import { gsap } from 'gsap'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Mood, Tarsier } from './tarsier'

/** Everything scrolling controls. */
export type Shot = {
  /** The time of day: 0 is noon, 0.5 is midnight, 1 is the next noon. */
  turn: number
  distance: number
  yaw: number
  pitch: number
  height: number
  shiftX: number
  shiftY: number
  /** 1 while the title is on screen, so no star lands on its letters. */
  title: number
  /** Where on the track the sun rests at noon and the moon at midnight, and how far the track is raised. See `track`. */
  restX: number
  lift: number
}

export type Sky = Record<'sun' | 'moon' | 'star' | 'cloudA' | 'cloudB', THREE.Texture>

/** x, y, width and tilt. A few big ones, mostly high, with the small ones filling in. */
const STARS = [
  [-11.8, 4.7, 0.5, 0.15],
  [10.4, 4.4, 0.42, -0.2],
  [-11.5, 7.6, 0.75, 0.2],
  [-7.2, 5.4, 0.4, -0.3],
  [-3.6, 8.3, 0.5, 0.4],
  [1.4, 6.9, 0.36, 0],
  [5.2, 8.2, 0.7, -0.25],
  [9.4, 6.2, 0.45, 0.3],
  [13.2, 7.8, 0.6, 0.1],
  [12.2, 2.6, 0.38, -0.2],
  [10.8, -3.6, 0.5, 0.35],
] as const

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
  /** How far the sky has been taken by the hand itself. */
  reached: number
  start: { x: number; y: number }
  /** Pixels along the track, left being negative. */
  moved: number
  progress: number
  last: { x: number; y: number; time: number }
  /** Pixels a second, positive when it is making progress. */
  speed: number
}

/** The sun or the moon. The moon runs half a day behind. */
type Body = { sprite: THREE.Sprite; phase: number; radius: number }

/**
 * The one path across the sky: a low arch from edge to edge, in screen units from -1 to 1. The sun and moon only
 * ever move along it, so a hand decides how far they go, and never where.
 */
const track = (x: number, lift: number) => 0.25 - 0.56 * x * x + lift
/** How far behind the character the sky is. */
const SKY_Z = -9

/** The sun or moon has to get most of the way off the screen, so a small nudge swings back. The switch tips over in the middle. */
const ENOUGH = { sky: 0.7, switch: 0.5 }
/** Pixels a second. The switch is short, so a flick on it never gets as fast. */
const FLICK = { sky: 420, switch: 200 }

const FULL_TURN = Math.PI * 2

const nightAt = (turn: number) => 0.5 - 0.5 * Math.cos(turn * FULL_TURN)

export class World {
  readonly shot: Shot
  readonly ready: Promise<void>
  onNight: (isNight: boolean) => void = () => {}
  onWake: (wake: number) => void = () => {}

  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(28, 1, 0.1, 120)
  private readonly timer = new THREE.Timer()
  private readonly key = new THREE.DirectionalLight('#fff', 2)
  private readonly clouds = new THREE.Group()
  private readonly stars = new THREE.Group()
  private readonly ray = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2(0, 0.2)
  /** How far the visitor has turned the sky away from where scrolling put it. */
  private readonly hand = { turn: 0 }
  private pull?: Pull
  private sun!: Body
  private moon!: Body
  /** How dark it looks, which trails a little behind the time of day so nothing jumps. */
  private gloom = 0
  private sky = ''
  private readonly ending = new AbortController()
  /** Where the sky is heading by itself, until it gets there. */
  private heading?: { isNight: boolean; turn: number }
  private wakeSpeed = 0
  private isNight = false

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly tarsier: Tarsier,
    private readonly mood: Mood,
    private readonly still: boolean,
    first: Shot,
    sky: Sky,
  ) {
    this.shot = { ...first }
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    // Checking makes the page wait for every shader.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV
    this.renderer.toneMapping = THREE.NeutralToneMapping
    const environment = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = environment.fromScene(new RoomEnvironment(), 0.04).texture

    this.hangSky(sky)
    this.scene.add(this.key, this.clouds, this.stars, tarsier.root)

    this.listen()
    const size = new ResizeObserver(() => this.resize())
    size.observe(canvas)
    this.ending.signal.addEventListener('abort', () => size.disconnect())
    this.resize()
    // Compiling first, off the main thread, keeps the page responsive while the graphics card gets ready.
    this.ready = this.renderer.compileAsync(this.scene, this.camera).then(() => {
      if (!this.ending.signal.aborted) this.renderer.setAnimationLoop(() => this.frame())
    })
    // A phone can take the graphics card away from a page in the background. Starting again is the sure way back.
    canvas.addEventListener('webglcontextrestored', () => location.reload(), { signal: this.ending.signal })
  }

  /** A prop rendered in Blender. A sprite always faces the viewer, so it never looks stretched at the edges. */
  private prop(map: THREE.Texture, width: number) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, toneMapped: false, depthWrite: false }))
    const image = map.image as HTMLImageElement
    sprite.scale.set(width, (width * image.height) / image.width, 1)
    return sprite
  }

  private hangSky({ sun, moon, star, cloudA, cloudB }: Sky) {
    const body = (map: THREE.Texture, width: number, phase: number, light: [number, number, number]): Body => {
      const sprite = this.prop(map, width)
      sprite.material.color.setRGB(...light)
      this.scene.add(sprite)
      return { sprite, phase, radius: width / 2 }
    }
    this.sun = body(sun, 4.6, 0, [1.16, 1.16, 1.12])
    this.moon = body(moon, 3.5, 0.5, [1.08, 1.05, 1.16])

    for (const [x, y, width, map] of [
      [8.6, 0.2, 3.4, cloudA],
      [-12, 5, 2.6, cloudB],
    ] as const) {
      const cloud = this.prop(map, width)
      cloud.position.set(x, y, -7)
      cloud.userData.x = x
      this.clouds.add(cloud)
    }
    for (const [x, y, width, tilt] of STARS) {
      const light = this.prop(star, width)
      light.position.set(x, y, -13)
      light.material.rotation = tilt
      light.userData.width = width
      this.stars.add(light)
    }
  }

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  private aim(event: PointerEvent) {
    this.pointer.set(
      (event.clientX / this.canvas.clientWidth) * 2 - 1,
      1 - (event.clientY / this.canvas.clientHeight) * 2,
    )
    this.ray.setFromCamera(this.pointer, this.camera)
  }

  private touchesTarsier() {
    return this.ray.intersectObject(this.tarsier.touch).length > 0
  }

  /** Stops drawing and lets go of the page and the graphics card. */
  stop() {
    this.ending.abort()
    this.renderer.setAnimationLoop(null)
    this.renderer.dispose()
  }

  private listen() {
    const move = (event: PointerEvent) => {
      this.aim(event)
      if (this.pull?.kind === 'sky') this.carry(event)
      else if (!this.pull) this.canvas.style.cursor = this.touchesTarsier() ? 'pointer' : 'grab'
    }
    addEventListener('pointermove', move, { signal: this.ending.signal })
    this.canvas.addEventListener('pointerdown', (event) => {
      this.aim(event)
      if (this.touchesTarsier()) return this.tarsier.poke()
      this.grab('sky', event)
      this.canvas.setPointerCapture(event.pointerId)
      this.canvas.style.cursor = 'grabbing'
    })
    // On a phone, up and down scroll the page, unless the finger is on the sun or moon.
    this.canvas.addEventListener(
      'touchstart',
      (event) => {
        if (event.touches.length === 1 && this.pull && this.touchesBody()) event.preventDefault()
      },
      { passive: false },
    )
    const drop = (event: PointerEvent) => {
      if (this.pull?.kind !== 'sky') return
      this.letGo(event.type === 'pointerup' ? event.timeStamp : undefined)
      this.canvas.style.cursor = 'grab'
    }
    this.canvas.addEventListener('pointerup', drop)
    this.canvas.addEventListener('pointercancel', drop)
  }

  private grab(kind: Pull['kind'], { clientX: x, clientY: y, timeStamp: time }: PointerEvent) {
    gsap.killTweensOf(this.hand)
    const from = this.shot.turn + this.hand.turn
    const home = this.heading?.turn ?? from
    this.heading = undefined
    const fromNight = this.isNight
    this.pull = {
      kind,
      fromNight,
      from,
      home,
      goal: this.next(from, !fromNight),
      reached: from,
      start: { x, y },
      moved: 0,
      progress: 0,
      last: { x, y, time },
      speed: 0,
    }
  }

  /** The next noon or midnight after this turn. */
  private next(turn: number, night: boolean) {
    const offset = night ? 0.5 : 0
    return Math.ceil(turn - offset + 0.001) + offset
  }

  /** Half the width of the sky that is in view, in world units. */
  private get halfSky() {
    return (
      (this.camera.position.z - SKY_Z) * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect
    )
  }

  /** How far apart the sun and moon run on the track: as one slips off one edge, the other appears at the other. */
  private get span() {
    return 2 + (2 * this.sun.radius) / this.halfSky
  }

  private along({ phase }: Body, turn: number) {
    const ahead = turn + phase
    return this.shot.restX + (ahead - Math.round(ahead)) * 2 * this.span
  }

  /**
   * Moves the sun or moon along the track with the hand. Left and right keep it level with the pointer. Up pushes it
   * over the top and down lets it set on its own side. Only where the hand is matters, not the way it got there.
   */
  private carry({ clientX, clientY, timeStamp }: PointerEvent) {
    const pull = this.pull!
    const { start } = pull
    const [width, height] = [this.canvas.clientWidth, innerHeight]
    const body = this.along(pull.fromNight ? this.moon : this.sun, pull.from)

    // All the way is the edge of this window: for the body, or for the hand if that took hold nearer to it.
    // A pull that begins beside an edge still has to be a proper one.
    const toSide = (way: number) =>
      Math.max(Math.min(((1 - way * body) * width) / 2, way < 0 ? start.x : width - start.x), 0.175 * width)
    const [dx, dy] = [clientX - start.x, clientY - start.y]
    const rise = Math.sign(dy) * (body < 0 ? -1 : 1)
    const toTopOrBottom = Math.max(dy < 0 ? start.y : height - start.y, 0.175 * height)
    const steepness = (dy * dy) / Math.max(dx * dx + dy * dy, 1)
    const moved = dx + (steepness ** 2 * rise * Math.abs(dy) * toSide(rise)) / toTopOrBottom

    const ahead = this.next(pull.from, !pull.fromNight)
    pull.goal = moved < 0 ? ahead - 1 : ahead
    pull.reached = THREE.MathUtils.clamp(pull.from + moved / width / this.span, ahead - 1, ahead)
    // The speed of the hand itself, so a flick feels the same in every direction.
    const step = Math.hypot(clientX - pull.last.x, clientY - pull.last.y) * Math.sign((moved - pull.moved) * moved)
    pull.moved = moved
    this.advance(Math.abs(moved) / toSide(Math.sign(moved) || 1), step, clientX, clientY, timeStamp)
  }

  private touchesBody() {
    const body = this.isNight ? this.moon : this.sun
    const seen = body.sprite.position.clone().project(this.camera)
    const reach = (1.3 * body.radius) / this.halfSky
    return Math.hypot(seen.x - this.pointer.x, (seen.y - this.pointer.y) / this.camera.aspect) < reach
  }

  private advance(progress: number, pixels: number, x: number, y: number, time: number) {
    const pull = this.pull!
    const seconds = Math.max(time - pull.last.time, 1) / 1000
    pull.speed = THREE.MathUtils.lerp(pull.speed, pixels / seconds, Math.min(seconds / 0.025, 1))
    pull.last = { x, y, time }
    pull.progress = THREE.MathUtils.clamp(progress, 0, 1)
  }

  private letGo(time?: number) {
    const { pull } = this
    if (!pull) return
    this.pull = undefined
    const isFlick = time !== undefined && time - pull.last.time < 120 && Math.abs(pull.speed) > FLICK[pull.kind]
    const goes = isFlick ? pull.speed > 0 : pull.progress >= ENOUGH[pull.kind]
    if (!goes) return this.settle(pull.home, pull.fromNight, 'back.out(1.2)', 0.55)
    // Leaves the hand at the speed it was going.
    const left = (Math.abs(pull.goal - pull.reached) * 2 * this.span * this.canvas.clientWidth) / 2
    this.settle(
      pull.goal,
      !pull.fromNight,
      'power2.out',
      THREE.MathUtils.clamp((3 * left) / Math.max(pull.speed, 1), 0.5, 0.85),
    )
  }

  private settle(turn: number, isNight: boolean, ease: string, duration: number) {
    this.heading = { isNight, turn }
    gsap.to(this.hand, {
      turn: turn - this.shot.turn,
      duration: this.still ? 0 : duration,
      ease,
      overwrite: true,
      onComplete: () => (this.heading = undefined),
    })
  }

  /** Runs the sky forward to the next noon or midnight. */
  setNight(night: boolean) {
    this.settle(this.next(this.shot.turn + this.hand.turn, night), night, 'sine.inOut', 0.65)
  }

  /** Lets a button be slid by hand, taking the sky with it. `travel` is how far its knob can go, in pixels. */
  attachSwitch(button: HTMLElement, travel: number) {
    let press: PointerEvent | undefined
    let moved = false
    button.addEventListener('pointerdown', (event) => {
      press = event
      moved = false
      button.setPointerCapture(event.pointerId)
    })
    button.addEventListener('pointermove', (event) => {
      if (!press || !button.hasPointerCapture(event.pointerId)) return
      if (!moved) {
        if (Math.abs(event.clientX - press.clientX) < 4) return
        moved = true
        // From the press, so a short flick counts from its first pixel.
        this.grab('switch', press)
      }
      const pull = this.pull
      if (!pull) return
      // Sliding towards the other side runs the sky forward. Past either end the knob just stops.
      const way = pull.fromNight ? -1 : 1
      this.advance(
        ((event.clientX - press.clientX) * way) / travel,
        (event.clientX - pull.last.x) * way,
        event.clientX,
        0,
        event.timeStamp,
      )
      pull.reached = pull.from + (pull.goal - pull.from) * pull.progress
    })
    const drop = (event: PointerEvent) => {
      if (moved && this.pull) this.letGo(event.type === 'pointerup' ? event.timeStamp : undefined)
    }
    button.addEventListener('pointerup', drop)
    button.addEventListener('pointercancel', drop)
    button.addEventListener('click', () => {
      // A slide ends in a click too, and has already been dealt with.
      if (!moved) this.setNight(!this.isNight)
      moved = false
    })
  }

  /** Scrolling takes the sky back from the visitor, by whole days so nothing jumps. */
  releaseSky() {
    const rest = Math.round(this.hand.turn)
    if (this.pull || this.heading || Math.abs(this.hand.turn - rest) < 0.001) return
    gsap.to(this.hand, { turn: rest, duration: this.still ? 0 : 0.8, ease: 'power2.out', overwrite: true })
  }

  private frame() {
    this.timer.update()
    const time = this.timer.getElapsed()
    const delta = Math.min(this.timer.getDelta(), 0.05)
    const { pull, heading } = this
    if (pull) this.hand.turn = pull.reached - this.shot.turn
    const turn = this.shot.turn + this.hand.turn
    const night = nightAt(turn)
    // The light goes by how near the change is, as a body beside an edge has only a short way to go.
    const dark = pull
      ? THREE.MathUtils.lerp(nightAt(pull.from), nightAt(pull.goal), pull.progress)
      : heading
        ? nightAt(heading.turn)
        : night
    this.gloom += (dark - this.gloom) * (this.still ? 1 : 1 - Math.exp(-delta * (heading ? 9 : 18)))

    const isNight = this.decide(night)
    if (isNight !== this.isNight) {
      this.isNight = isNight
      if (isNight) this.tarsier.flickEars(0.1)
      this.onNight(isNight)
    }
    this.rouse(delta)

    this.placeCamera()
    this.placeBodies(turn)
    this.paintSky(this.gloom, time)
    this.tarsier.lookAt(
      THREE.MathUtils.clamp(this.pointer.x - this.shot.shiftX * 2, -1, 1),
      THREE.MathUtils.clamp(this.pointer.y - this.shot.shiftY * 2 - 0.15, -1, 1),
    )
    this.tarsier.update(time, delta, this.still)
    this.renderer.render(this.scene, this.camera)
  }

  private decide(night: number) {
    if (this.pull) return this.pull.progress >= ENOUGH[this.pull.kind] !== this.pull.fromNight
    if (this.heading) return this.heading.isNight
    // Two thresholds, so scrolling to a stop at dusk cannot flicker between awake and asleep.
    return this.isNight ? night > 0.4 : night > 0.6
  }

  /** Wakes or settles the animal. A hand on the switch moves the lids directly, and one on the sky makes them stir. */
  private rouse(delta: number) {
    const { wake } = this.mood
    const { pull } = this
    const before = wake.value
    let goal = this.isNight ? 1 : 0
    if (pull?.kind === 'sky' && pull.progress < ENOUGH.sky) goal = Math.abs(goal - (0.3 * pull.progress) / ENOUGH.sky)
    if (pull?.kind === 'switch') {
      goal = Math.abs((pull.fromNight ? 1 : 0) - pull.progress)
      wake.value += (goal - before) * (1 - Math.exp(-delta * 45))
      this.wakeSpeed = delta > 0 ? (wake.value - before) / delta : 0
    } else if (this.still) {
      wake.value = goal
    } else {
      // The app's spring: a small bounce, cut off at either end, so the knob runs into its stop instead of creeping up to it.
      const pace = FULL_TURN / (this.isNight ? 0.56 : 0.64)
      for (let left = delta; left > 0; left -= 0.004) {
        const step = Math.min(left, 0.004)
        this.wakeSpeed += (pace * pace * (goal - wake.value) - 2 * 0.85 * pace * this.wakeSpeed) * step
        wake.value += this.wakeSpeed * step
      }
      if (wake.value <= 0 || wake.value >= 1) {
        wake.value = THREE.MathUtils.clamp(wake.value, 0, 1)
        this.wakeSpeed = 0
      }
    }
    this.onWake(wake.value)
  }

  private placeBodies(turn: number) {
    this.camera.updateMatrixWorld()
    const eye = this.camera.position
    for (const body of [this.sun, this.moon]) {
      const x = this.along(body, turn)
      const way = new THREE.Vector3(x, track(x, this.shot.lift), 0.5).unproject(this.camera).sub(eye)
      body.sprite.position.copy(eye).addScaledVector(way, (SKY_Z - eye.z) / way.z)
    }
  }

  private paintSky(night: number, time: number) {
    const sky = gsap.utils.interpolate(['#fcada5', '#e07f86', '#5c49a0'], night) as string
    if (sky !== this.sky) document.documentElement.style.setProperty('--sky', (this.sky = sky))

    for (const cloud of this.clouds.children as THREE.Sprite[]) {
      const x = cloud.userData.x as number
      cloud.position.x = x + (this.still ? 0 : Math.sin(time * 0.15 + x) * 0.5)
      cloud.material.opacity = 1 - THREE.MathUtils.smoothstep(night, 0.3, 0.6)
    }
    // Stars pop out one after another as it gets dark.
    ;(this.stars.children as THREE.Sprite[]).forEach((star, i) => {
      const late = (i % 5) * 0.05
      const out = THREE.MathUtils.smoothstep(night, 0.55 + late, 0.75 + late)
      const clear = star.position.y > 5 ? 1 - this.shot.title : 1
      const twinkle = this.still ? 1 : 1 + Math.sin(time * 1.3 + i * 2) * 0.06
      star.scale.setScalar(Math.max((star.userData.width as number) * out * clear * twinkle, 0.0001))
    })

    this.key.color.set('#fff1dc').lerp(new THREE.Color('#efe2ff'), night)
    this.key.intensity = 2.1 - night * 0.35
    this.key.position.set(5 - night * 8, 9, 9)
    this.scene.environmentIntensity = 0.6 - night * 0.08

    // After dark the pointer carries a warm light.
    const reach = this.ray.ray.at(
      (3 - this.camera.position.z) / Math.min(this.ray.ray.direction.z, -0.1),
      new THREE.Vector3(),
    )
    this.mood.lamp.value.lerp(reach, 0.2)
    this.mood.glow.value = THREE.MathUtils.smoothstep(night, 0.5, 1)
  }

  private placeCamera() {
    const { distance, yaw, pitch, height, shiftX, shiftY } = this.shot
    const flat = Math.cos(pitch) * distance
    this.camera.position.set(Math.sin(yaw) * flat, height + Math.sin(pitch) * distance, Math.cos(yaw) * flat)
    this.camera.lookAt(0, height, 0)
    const { clientWidth: width, clientHeight: tall } = this.canvas
    this.camera.setViewOffset(width, tall, -shiftX * width, shiftY * tall, width, tall)
  }
}
