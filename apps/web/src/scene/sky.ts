import { gsap } from 'gsap'
import * as THREE from 'three'
import type { Shot } from './shots'

export type SkyArt = Record<'sun' | 'moon' | 'star' | 'cloudA' | 'cloudB', THREE.Texture>

/** The sun or the moon. The moon runs half a day behind. */
type Body = { sprite: THREE.Sprite; phase: number; radius: number }

/** How far behind the character the sun and moon are. */
const DEPTH = -9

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
 * The one path across the sky: a low arch from edge to edge, in screen units from -1 to 1. The sun and moon only
 * ever move along it, so a hand decides how far they go, and never where.
 */
const track = (x: number, lift: number) => 0.25 - 0.56 * x * x + lift

/** A colour by its name in global.css. */
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim()

/** Everything behind the character: the sun, the moon, the clouds, the stars and the colour of the page. */
export class Sky {
  readonly root = new THREE.Group()
  private readonly sun: Body
  private readonly moon: Body
  private readonly clouds: { sprite: THREE.Sprite; x: number }[]
  private readonly stars: { sprite: THREE.Sprite; width: number }[]
  private readonly colours = ['day', 'dusk', 'night'].map(token)
  private shownColour = ''

  constructor(
    { sun, moon, star, cloudA, cloudB }: SkyArt,
    private readonly shot: Shot,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly still: boolean,
  ) {
    this.sun = { sprite: this.hang(sun, 4.6, 0, 0, DEPTH), phase: 0, radius: 2.3 }
    this.sun.sprite.material.color.setRGB(1.16, 1.16, 1.12)
    this.moon = { sprite: this.hang(moon, 3.5, 0, 0, DEPTH), phase: 0.5, radius: 1.75 }
    this.moon.sprite.material.color.setRGB(1.08, 1.05, 1.16)
    this.clouds = [
      { sprite: this.hang(cloudA, 3.4, 8.6, 0.2, -7), x: 8.6 },
      { sprite: this.hang(cloudB, 2.6, -12, 5, -7), x: -12 },
    ]
    this.stars = STARS.map(([x, y, width, tilt]) => {
      const sprite = this.hang(star, width, x, y, -13)
      sprite.material.rotation = tilt
      return { sprite, width }
    })
  }

  /** Puts up a picture rendered in Blender. A sprite faces the viewer, so it never looks stretched at the edges. */
  private hang(map: THREE.Texture, width: number, x: number, y: number, z: number) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, toneMapped: false, depthWrite: false }))
    const image = map.image as HTMLImageElement
    sprite.scale.set(width, (width * image.height) / image.width, 1)
    sprite.position.set(x, y, z)
    this.root.add(sprite)
    return sprite
  }

  /** Half the width of the sky that is in view, in world units. */
  private get halfWidth() {
    const { position, fov, aspect } = this.camera
    return (position.z - DEPTH) * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect
  }

  /** How high the middle of a body can go with all of it in view. iPhones cut the scene off below the clock. */
  private ceiling({ radius }: Body) {
    return 1 - (radius * this.camera.aspect) / this.halfWidth
  }

  /** How far apart the sun and moon run on the track: as one slips off one edge, the other appears at the other. */
  get span() {
    return 2 + (2 * this.sun.radius) / this.halfWidth
  }

  private along({ phase }: Body, turn: number) {
    const ahead = turn + phase
    return this.shot.restX + (ahead - Math.round(ahead)) * 2 * this.span
  }

  /** Where on the track the sun is by day, or the moon by night. */
  bodyAt(turn: number, isNight: boolean) {
    return this.along(isNight ? this.moon : this.sun, turn)
  }

  /** Whether a point on the screen is on the sun by day, or the moon by night. */
  isOnBody(point: THREE.Vector2, isNight: boolean) {
    const { sprite, radius } = isNight ? this.moon : this.sun
    const seen = sprite.position.clone().project(this.camera)
    return Math.hypot(seen.x - point.x, (seen.y - point.y) / this.camera.aspect) < (1.3 * radius) / this.halfWidth
  }

  update(turn: number, dark: number, time: number) {
    this.placeBodies(turn)

    const colour = gsap.utils.interpolate(this.colours, dark) as string
    if (colour !== this.shownColour) document.documentElement.style.setProperty('--sky', colour)
    this.shownColour = colour

    for (const { sprite, x } of this.clouds) {
      sprite.position.x = x + (this.still ? 0 : Math.sin(time * 0.15 + x) * 0.5)
      sprite.material.opacity = 1 - THREE.MathUtils.smoothstep(dark, 0.3, 0.6)
    }
    // Stars pop out one after another as it gets dark.
    this.stars.forEach(({ sprite, width }, i) => {
      const late = (i % 5) * 0.05
      const out = THREE.MathUtils.smoothstep(dark, 0.55 + late, 0.75 + late)
      const clearOfTitle = sprite.position.y > 5 ? 1 - this.shot.title : 1
      const twinkle = this.still ? 1 : 1 + Math.sin(time * 1.3 + i * 2) * 0.06
      sprite.scale.setScalar(Math.max(width * out * clearOfTitle * twinkle, 0.0001))
    })
  }

  private placeBodies(turn: number) {
    this.camera.updateMatrixWorld()
    const eye = this.camera.position
    for (const body of [this.sun, this.moon]) {
      const x = this.along(body, turn)
      const y = Math.min(track(x, this.shot.lift), this.ceiling(body))
      const way = new THREE.Vector3(x, y, 0.5).unproject(this.camera).sub(eye)
      body.sprite.position.copy(eye).addScaledVector(way, (DEPTH - eye.z) / way.z)
    }
  }
}
