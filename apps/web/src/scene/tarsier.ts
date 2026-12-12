import { gsap } from 'gsap'
import * as THREE from 'three'

/** One layer of the character: a grid of heights that the art is laid over. Made by art/make-relief.py. */
type Relief = { columns: number; rows: number; top: number; bottom: number; z: number[] }

/** Units: 1 is 200 px of the concept art, with the origin at the middle of the branch. */
const HALF_WIDTH = 627 / 200
const EYES = [
  { x: -0.835, pupil: 0.225, lidOffset: 0 },
  { x: 0.87, pupil: -0.265, lidOffset: 0.5 },
]
const EYE = { y: 2.45, z: 0.74, radius: 0.7 }
/** How far below the first branch the feet stand. DROP in make-relief.py. */
const PERCH = 262 / 200
const NECK = new THREE.Vector3(0, 1.35, 0)

/** What every painted surface needs to know about the time of day and the visitor's light. */
export class Mood {
  /** How far awake the animal is, from 0 to 1. The lids, mouth and colours all follow it. */
  readonly wake = { value: 0 }
  /** Where the light the pointer carries after dark is, and how strong. */
  readonly lamp = { value: new THREE.Vector3() }
  readonly glow = { value: 0 }
}

const loader = new THREE.TextureLoader()
export async function texture(name: string) {
  const image = await loader.loadAsync(`/scene/${name}.webp`)
  image.colorSpace = THREE.SRGBColorSpace
  image.anisotropy = 8
  return image
}

async function pair(name: string) {
  const [day, dark] = await Promise.all([texture(`${name}-asleep`), texture(`${name}-awake`)])
  return { day, dark }
}

/** Shows the art as painted, fading from the sleeping picture to the waking one. The light is already in the art. */
function painted(
  { day, dark }: { day: THREE.Texture; dark: THREE.Texture },
  mood: Mood,
  face?: { flick: { value: number }; mouth: THREE.Texture },
) {
  return new THREE.ShaderMaterial({
    uniforms: {
      day: { value: day },
      dark: { value: dark },
      night: mood.wake,
      lamp: mood.lamp,
      glow: mood.glow,
      flick: face?.flick ?? { value: 0 },
      mouth: { value: face?.mouth ?? null },
    },
    defines: face ? { FACE: '' } : {},
    transparent: true,
    side: THREE.DoubleSide,
    vertexShader: `uniform float flick;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec3 p = position;
        // The ears bend from where they meet the head.
        vec2 root = vec2(sign(p.x) * 1.5, 2.5);
        float bend = flick * sign(p.x) * smoothstep(1.45, 2.3, abs(p.x));
        vec2 arm = p.xy - root;
        if (flick != 0.0) p.xy = root + vec2(arm.x * cos(bend) - arm.y * sin(bend), arm.x * sin(bend) + arm.y * cos(bend));
        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform sampler2D day, dark, mouth;
      uniform float night, glow;
      uniform vec3 lamp;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vec2 bend = vec2(0.0);
        #ifdef FACE
          // Both mouths are bent to the same shape on the way, so the fade never shows two. See make-frames.py.
          bend = (texture2D(mouth, vUv).rg * 255.0 - 128.0) / 127.0 * 40.0 / vec2(1254.0, -880.0);
        #endif
        vec4 colour = mix(texture2D(day, vUv - bend * night), texture2D(dark, vUv + bend * (1.0 - night)), night);
        if (colour.a < 0.02) discard;
        vec3 gap = vWorld - lamp;
        colour.rgb *= 1.0 + glow * vec3(0.5, 0.4, 0.24) * exp(-dot(gap.xy, gap.xy) * 0.45);
        gl_FragColor = colour;
        #include <colorspace_fragment>
      }`,
  })
}

function reliefGeometry({ columns, rows, top, bottom, z }: Relief) {
  const geometry = new THREE.PlaneGeometry(HALF_WIDTH * 2, top - bottom, columns - 1, rows - 1)
  geometry.translate(0, (top + bottom) / 2, 0)
  const position = geometry.attributes.position as THREE.BufferAttribute
  z.forEach((depth, i) => position.setZ(i, depth))
  return geometry
}

/** The branch beyond the edge of the art, out past the side of any screen. */
function branchGeometry(side: number, drop = 0) {
  const geometry = new THREE.PlaneGeometry(1, 1, 1, 12)
  const position = geometry.attributes.position as THREE.BufferAttribute
  const uv = geometry.attributes.uv as THREE.BufferAttribute
  const length = 24
  for (let i = 0; i < position.count; i++) {
    const along = position.getX(i) + 0.5
    const y = position.getY(i) * 0.8 // the strips are 160 px tall, centred on the branch
    position.setXYZ(
      i,
      side * (HALF_WIDTH - 0.01 + along * length),
      y - drop,
      0.55 + Math.sqrt(Math.max(0.1296 - y * y, 0)) * 0.95,
    )
    uv.setX(i, (along * length) / 10)
  }
  return geometry
}

/**
 * Both lids of one eye, drawn on a shell around the ball. Each column of the shell is an arc, and a lid moves
 * along it by an angle, so shut it matches the art exactly and open it has rolled out of sight.
 */
function lidMaterial(map: THREE.Texture, offset: number, open: { value: number }) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, offset: { value: offset }, open },
    vertexShader: `varying vec3 vAt;
      void main() {
        vAt = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `uniform sampler2D map;
      uniform float offset, open;
      varying vec3 vAt;
      void main() {
        float reach = sqrt(max(0.497 - vAt.x * vAt.x, 0.00001));
        float lash = asin(clamp((-0.385 + 0.3 * vAt.x * vAt.x) / reach, -0.995, 0.995));
        float angle = atan(vAt.y, max(vAt.z, 0.0));
        float upper = angle - (1.57 - lash) * open;
        float lower = angle - (-1.57 - lash) * open;
        float shut = upper >= lash ? upper : lower;
        if (vAt.z < -0.05 || open > 0.985 || (upper < lash && lower > lash)) discard;
        vec2 at = clamp(vec2(vAt.x, sin(shut) * reach) / 1.42 + 0.5, 0.004, 0.996);
        gl_FragColor = vec4(texture2D(map, vec2(at.x * 0.5 + offset, at.y)).rgb, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

type Eye = { ball: THREE.Group; open: { value: number } }

export class Tarsier {
  readonly root = new THREE.Group()
  /** Plain shapes that stand in for the character when working out what the pointer is on. */
  readonly touch = new THREE.Group()

  private readonly body = new THREE.Group()
  private readonly head = new THREE.Group()
  private readonly eyes: Eye[]
  private readonly ears = { value: 0 }
  /** A blink shuts both eyes on top of whatever the mood says, and a peek opens one. */
  private readonly lids = { blink: 0, peek: 0 }
  private readonly look = new THREE.Vector2()
  private readonly lookTarget = new THREE.Vector2()
  private nextBlink = 3

  static async load(mood: Mood) {
    const [relief, head, body, left, right, eye, lid, mouth] = await Promise.all([
      fetch('/scene/relief.json').then((response) => response.json() as Promise<{ head: Relief; body: Relief }>),
      pair('head'),
      pair('body'),
      pair('branch-left'),
      pair('branch-right'),
      texture('eye'),
      texture('lid'),
      loader.loadAsync('/scene/mouth.png'),
    ])
    for (const side of [left, right]) for (const map of [side.day, side.dark]) map.wrapS = THREE.MirroredRepeatWrapping
    return new Tarsier(mood, relief, { head, body, left, right, eye, lid, mouth })
  }

  private constructor(
    private readonly mood: Mood,
    relief: { head: Relief; body: Relief },
    art: Record<'head' | 'body' | 'left' | 'right', { day: THREE.Texture; dark: THREE.Texture }> &
      Record<'eye' | 'lid' | 'mouth', THREE.Texture>,
  ) {
    const layer = (geometry: THREE.BufferGeometry, material: THREE.Material, order: number) => {
      const mesh = new THREE.Mesh(geometry, material)
      mesh.renderOrder = order
      return mesh
    }
    // Everything on the head keeps the art's coordinates and hangs from the neck, so it can turn.
    const face = new THREE.Group()
    face.position.copy(NECK).negate()
    this.head.position.copy(NECK)
    this.head.add(face)
    face.add(layer(reliefGeometry(relief.head), painted(art.head, mood, { flick: this.ears, mouth: art.mouth }), 3))
    this.eyes = EYES.map((eye) => this.makeEye(face, eye, art.eye, art.lid))

    this.body.add(
      layer(branchGeometry(-1), painted(art.left, mood), 1),
      layer(branchGeometry(1), painted(art.right, mood), 1),
      // The lower branch is the upper one flipped, so its ends swap sides.
      layer(branchGeometry(-1, PERCH), painted(art.right, mood), 1),
      layer(branchGeometry(1, PERCH), painted(art.left, mood), 1),
      layer(reliefGeometry(relief.body), painted(art.body, mood), 2),
    )

    const shape = new THREE.SphereGeometry(1, 16, 12)
    for (const [x, y, z, width, height, depth] of [
      [0, 2.4, 0.2, 1.8, 1.45, 1],
      [-2.2, 2.9, 0, 0.75, 0.95, 0.3],
      [2.2, 2.9, 0, 0.75, 0.95, 0.3],
      [0, 0, 0, 1.6, 1.7, 0.7],
    ]) {
      const part = new THREE.Mesh(shape)
      part.position.set(x, y, z)
      part.scale.set(width, height, depth)
      this.touch.add(part)
    }
    this.touch.visible = false
    this.root.add(this.body, this.head, this.touch)
    this.pose(0)
  }

  private makeEye(
    face: THREE.Group,
    { x, pupil, lidOffset }: (typeof EYES)[number],
    map: THREE.Texture,
    lid: THREE.Texture,
  ): Eye {
    const socket = new THREE.Group()
    socket.position.set(x, EYE.y, EYE.z)
    const ball = new THREE.Group()
    const sphere = new THREE.SphereGeometry(EYE.radius, 64, 48)
    const position = sphere.attributes.position as THREE.BufferAttribute
    const uv = sphere.attributes.uv as THREE.BufferAttribute
    const mirror = x < 0 ? 1 : -1
    for (let i = 0; i < position.count; i++) {
      const at = (value: number) => THREE.MathUtils.clamp(0.5 + value / 1.46, 0.02, 0.98)
      uv.setXY(i, at(position.getX(i) * mirror), at(position.getY(i)))
    }
    // The art supplies the colour and the scene only adds the wet shine on top.
    const wet = {
      color: '#000',
      roughness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMapIntensity: 0.22,
      toneMapped: false,
    }
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), new THREE.MeshPhysicalMaterial(wet))
    dot.position.set(pupil, 0.015, Math.sqrt(0.676 ** 2 - pupil ** 2))
    dot.lookAt(dot.position.clone().multiplyScalar(2))
    dot.scale.z = 0.45
    ball.add(
      new THREE.Mesh(sphere, new THREE.MeshPhysicalMaterial({ ...wet, emissive: '#fff', emissiveMap: map })),
      dot,
    )

    // Fills the sliver that opens between ball and rim when the head turns.
    const shade = new THREE.Mesh(
      new THREE.SphereGeometry(EYE.radius + 0.05, 32, 24),
      new THREE.MeshBasicMaterial({ color: '#2c1614', side: THREE.BackSide, toneMapped: false }),
    )
    const open = { value: 0 }
    const lids = new THREE.Mesh(new THREE.SphereGeometry(EYE.radius + 0.022, 64, 48), lidMaterial(lid, lidOffset, open))
    socket.add(shade, ball, lids)
    face.add(socket)
    return { ball, open }
  }

  /** Where to look, from -1 to 1 on each axis. */
  lookAt(x: number, y: number) {
    this.lookTarget.set(x, y)
  }

  private get isAwake() {
    return this.mood.wake.value > 0.5
  }

  poke() {
    this.squash(this.isAwake ? 0.06 : 0.03)
    this.flickEars(0.2)
    if (this.isAwake) return this.blink()
    // Asleep, it opens one eye to see who did that.
    gsap.killTweensOf(this.lids)
    gsap
      .timeline()
      .to(this.lids, { peek: 0.5, duration: 0.35, ease: 'sine.inOut' })
      .to(this.lids, { peek: 0, duration: 0.7, ease: 'sine.inOut' }, '+=0.8')
  }

  private blink() {
    gsap.killTweensOf(this.lids)
    gsap
      .timeline()
      .to(this.lids, { blink: 1, peek: 0, duration: 0.09, ease: 'sine.in' })
      .to(this.lids, { blink: 0, duration: 0.17, ease: 'sine.out' })
  }

  private squash(amount: number) {
    gsap.killTweensOf(this.head.scale)
    gsap
      .timeline()
      .to(this.head.scale, { x: 1 + amount * 0.6, y: 1 - amount, duration: 0.07 })
      .to(this.head.scale, { x: 1, y: 1, duration: 0.8, ease: 'elastic.out(1.1, 0.35)' })
  }

  flickEars(angle: number) {
    gsap.fromTo(this.ears, { value: angle }, { value: 0, duration: 0.9, ease: 'elastic.out(1, 0.3)', overwrite: true })
  }

  update(time: number, delta: number, still: boolean) {
    if (this.mood.wake.value > 0.98 && !still) {
      this.nextBlink -= delta
      if (this.nextBlink < 0) {
        this.blink()
        this.nextBlink = 3 + ((time * 7.3) % 4)
      }
    }
    this.look.lerp(this.lookTarget, 1 - Math.exp(-delta * 9))
    this.pose(still ? 0 : time)
  }

  private pose(time: number) {
    const wake = this.mood.wake.value
    const breath = Math.sin(time * 1.7) * (1 - wake) + Math.sin(time * 3.1) * 0.25 * wake
    this.head.rotation.set(
      -this.look.y * 0.09 * wake,
      this.look.x * 0.2 * wake,
      0.025 * (1 - wake) * Math.sin(time * 0.8),
    )
    this.head.position.y = NECK.y + breath * 0.022
    this.eyes.forEach(({ ball, open }, i) => {
      ball.rotation.set(-this.look.y * 0.5, this.look.x * 0.5, 0)
      open.value = Math.max(wake * (1 - this.lids.blink), i === 1 ? this.lids.peek : 0)
    })
  }
}
