import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { Daylight } from './daylight'
import type { Shot } from './shots'
import { Sky, type SkyArt } from './sky'
import { connectSwitch, showSwitch } from './switch'
import type { Mood, Tarsier } from './tarsier'
import { keepSideways } from './touch'

type WorldOptions = {
  canvas: HTMLCanvasElement
  toggle: HTMLElement
  tarsier: Tarsier
  mood: Mood
  skyArt: SkyArt
  /** Where the camera starts. Scrolling then moves `world.shot`. */
  shot: Shot
  /** Nothing moves by itself, for visitors who asked for that. */
  still: boolean
  onNight: (isNight: boolean) => void
}

/** How much the camera sees from top to bottom, in degrees. */
const FOV = 28
/** The top of the character's head and the underside of the lower branch. */
const REACH = { top: 4.6, bottom: -1.75 }

/** Draws the scene on every frame, and passes the pointer on to whatever it is on. */
export class World {
  readonly shot: Shot
  readonly daylight: Daylight
  readonly ready: Promise<void>

  private readonly canvas: HTMLCanvasElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120)
  private readonly timer = new THREE.Timer()
  private readonly light = new THREE.DirectionalLight('#fff', 2)
  private readonly sky: Sky
  private readonly ray = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2(0, 0.2)
  private readonly ending = new AbortController()

  constructor(private readonly options: WorldOptions) {
    const { canvas, toggle, tarsier, mood, skyArt, shot, still } = options
    this.canvas = canvas
    this.shot = { ...shot }
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    // Checking makes the page wait for every shader.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV
    this.renderer.toneMapping = THREE.NeutralToneMapping
    const environment = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = environment.fromScene(new RoomEnvironment(), 0.04).texture

    this.sky = new Sky(skyArt, this.shot, this.camera, still)
    this.daylight = new Daylight(this.shot, this.sky, mood.wake, still)
    this.scene.add(this.light, this.sky.root, tarsier.root)

    const { signal } = this.ending
    this.listen(signal)
    connectSwitch(toggle, this.daylight, signal)
    const size = new ResizeObserver(() => this.resize())
    size.observe(canvas)
    signal.addEventListener('abort', () => size.disconnect())
    this.resize()

    // Compiling first, off the main thread, keeps the page responsive while the graphics card gets ready.
    this.ready = this.renderer.compileAsync(this.scene, this.camera).then(() => {
      if (!signal.aborted) this.renderer.setAnimationLoop(() => this.frame())
    })
  }

  /** Stops drawing and lets go of the page and the graphics card. */
  stop() {
    this.ending.abort()
    this.renderer.setAnimationLoop(null)
    this.renderer.dispose()
  }

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  private listen(signal: AbortSignal) {
    const { canvas, daylight } = this
    const { tarsier } = this.options
    const isOnTarsier = () => this.ray.intersectObject(tarsier.touch).length > 0

    const move = (event: PointerEvent) => {
      this.aim(event)
      daylight.pullSky(event)
      if (!daylight.isPulled) canvas.style.cursor = isOnTarsier() ? 'pointer' : 'grab'
    }
    const down = (event: PointerEvent) => {
      this.aim(event)
      if (isOnTarsier()) return tarsier.poke()
      daylight.grab('sky', event)
      canvas.setPointerCapture(event.pointerId)
      canvas.style.cursor = 'grabbing'
    }
    const drop = (event: PointerEvent) => {
      if (!daylight.isPulled) return
      daylight.letGo('sky', event)
      canvas.style.cursor = 'grab'
    }
    // On a phone, up and down scroll the page, unless the finger is on the sun or moon.
    const keepScrolling = (event: TouchEvent) => {
      const isOnBody = daylight.isPulled && this.sky.isOnBody(this.pointer, daylight.isNight)
      if (event.touches.length === 1 && isOnBody) event.preventDefault()
    }
    keepSideways(canvas, signal)
    addEventListener('pointermove', move, { signal })
    canvas.addEventListener('pointerdown', down, { signal })
    canvas.addEventListener('pointerup', drop, { signal })
    canvas.addEventListener('pointercancel', drop, { signal })
    canvas.addEventListener('touchstart', keepScrolling, { signal, passive: false })
    // A phone can take the graphics card away from a page in the background. Starting again is the sure way back.
    canvas.addEventListener('webglcontextrestored', () => location.reload(), { signal })
  }

  private aim({ clientX, clientY }: PointerEvent) {
    const { clientWidth: width, clientHeight: height } = this.canvas
    this.pointer.set((clientX / width) * 2 - 1, 1 - (clientY / height) * 2)
    this.ray.setFromCamera(this.pointer, this.camera)
  }

  private frame() {
    const { tarsier, toggle, mood, still, onNight } = this.options
    const { daylight, pointer, shot } = this
    this.timer.update()
    const time = this.timer.getElapsed()
    const delta = Math.min(this.timer.getDelta(), 0.05)

    const wasNight = daylight.isNight
    daylight.update(delta)
    if (daylight.isNight !== wasNight) {
      if (daylight.isNight) tarsier.flickEars(0.1)
      onNight(daylight.isNight)
    }
    showSwitch(toggle, mood.wake.value)

    this.placeCamera()
    this.sky.update(daylight.turn, daylight.dark, time)
    this.setLight(daylight.dark)
    tarsier.lookAt(
      THREE.MathUtils.clamp(pointer.x - shot.shiftX * 2, -1, 1),
      THREE.MathUtils.clamp(pointer.y - shot.shiftY * 2 - 0.15, -1, 1),
    )
    tarsier.update(time, delta, still)
    this.renderer.render(this.scene, this.camera)
  }

  /** The shot, moved back until the character fits between two heights on the screen, and up until it is clear of the lower. */
  fit(shot: Shot, top: number, bottom: number): Shot {
    const tall = this.canvas.clientHeight
    const view = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    // In a tiny window there may be no room at all, and the character still has to be seen.
    const room = Math.max(bottom - top, tall / 5)
    const distance = Math.max(shot.distance, ((REACH.top - REACH.bottom) * tall) / (room * view))
    const shiftY = 0.5 - bottom / tall - (REACH.bottom - shot.height) / (distance * view)
    return { ...shot, distance, shiftY: Math.max(shot.shiftY, shiftY) }
  }

  private placeCamera() {
    const { distance, yaw, pitch, height, shiftX, shiftY } = this.shot
    const flat = Math.cos(pitch) * distance
    this.camera.position.set(Math.sin(yaw) * flat, height + Math.sin(pitch) * distance, Math.cos(yaw) * flat)
    this.camera.lookAt(0, height, 0)
    const { clientWidth: width, clientHeight: tall } = this.canvas
    this.camera.setViewOffset(width, tall, -shiftX * width, shiftY * tall, width, tall)
  }

  private setLight(dark: number) {
    this.light.color.set('#fff1dc').lerp(new THREE.Color('#efe2ff'), dark)
    this.light.intensity = 2.1 - dark * 0.35
    this.light.position.set(5 - dark * 8, 9, 9)
    this.scene.environmentIntensity = 0.6 - dark * 0.08

    // After dark the pointer carries a warm light.
    const { mood } = this.options
    const { ray } = this.ray
    const reach = (3 - this.camera.position.z) / Math.min(ray.direction.z, -0.1)
    mood.lamp.value.lerp(ray.at(reach, new THREE.Vector3()), 0.2)
    mood.glow.value = THREE.MathUtils.smoothstep(dark, 0.5, 1)
  }
}
