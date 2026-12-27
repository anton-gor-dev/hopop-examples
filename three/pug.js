// The pug from the photo comes alive: how it behaves, where it stands and how a finger plays with it.
//   const dog = pug(ar, pugModel(), particles(ar.renderer)); ar.anchor(id).add(dog.object)
//   dog.touch(video.parentElement); dog.update(seconds) in the render loop
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const { clamp, lerp, smoothstep } = THREE.MathUtils
const SIZE = 0.37 // the height of the pug, in photo widths (the photo is 1 wide)
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const spring = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2)
const bump = (t, from, to) => (t > from && t < to ? Math.sin(((t - from) / (to - from)) * Math.PI) : 0)

// The little story: [name, seconds, pose at second t]. Poses blend into each other in about 0.3 s
const STORY = [
  ['hello', 2.2, (t) => ({ wag: 1, perk: 1, tongue: 0.6, mouth: 0.25, hop: bump(t, 0.9, 1.45) * 0.55 })],
  ['look', 3, (t) => ({ headYaw: t < 1.9 ? Math.sin(t * 2.6) * 0.65 : 0, perk: 0.6, shake: bump(t, 2, 2.9), wag: 0.3 })],
  ['sit', 5, (t) => ({ sit: 1, headTilt: t < 1.1 ? 0 : t < 2.8 ? 0.36 : t < 4.3 ? -0.36 : 0, perk: t > 1.1 ? 1 : 0, wag: 0.8, tongue: 0.9, mouth: 0.3 + Math.sin(t * 9) * 0.07 })],
  ['jump', 2, (t) => ({ hop: bump(t, 0.3, 0.85) + bump(t, 1.1, 1.65), crouch: bump(t, 0, 0.35) + bump(t, 0.85, 1.15), wag: 1, perk: 1, mouth: 0.5, tongue: 1 })],
  ['trot', 4.6, () => ({ walk: 1, wag: 0.7, tongue: 0.9, mouth: 0.3 })],
  ['lie', 5.5, (t) => ({ lie: 1, sleepy: smoothstep(t, 1.5, 3), headTilt: t > 1.5 ? 0.16 : 0, wag: t < 1.5 ? 0.5 : 0.05, tongue: 0.2 })],
]
const REACT = ['react', 1.7, (t) => ({ hop: bump(t, 0.12, 0.75) * 1.3, crouch: bump(t, 0, 0.18), mouth: 0.25 + bump(t, 0.25, 0.55) + bump(t, 0.75, 1.05), tongue: 1, perk: 1, wag: 1, headPitch: -0.25 * bump(t, 0.2, 1.1), happy: 1 })]
const REST = { sit: 0, lie: 0, walk: 0, wag: 0, perk: 0, tongue: 0.25, mouth: 0, headYaw: 0, headPitch: 0, headTilt: 0, shake: 0, sleepy: 0, happy: 0 }

function softDot() {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 })
  const g = c.getContext('2d')
  const paint = g.createRadialGradient(64, 64, 6, 64, 64, 64)
  paint.addColorStop(0, 'rgba(20,8,6,.8)')
  paint.addColorStop(0.55, 'rgba(20,8,6,.48)')
  paint.addColorStop(1, 'rgba(20,8,6,0)')
  g.fillStyle = paint
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

export function pug({ scene, camera, renderer, canvas }, model, fx) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.95
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = pmrem.fromScene(room, 0.04).texture
  scene.environmentIntensity = 0.38
  room.dispose()
  pmrem.dispose()

  const object = new THREE.Group() // photo space: the photo is 1 wide, +Z out of it
  object.name = 'pug'
  const stage = new THREE.Group() // floor space: +Y is up for the pug, +Z is towards you
  object.add(stage)
  const key = new THREE.DirectionalLight(0xfff0dc, 2.3)
  key.position.set(-1.2, 2, 1.8)
  const rim = new THREE.DirectionalLight(0xffd9a8, 2.6)
  rim.position.set(1.4, 1.2, -1.8)
  stage.add(key, rim, new THREE.HemisphereLight(0xe8f2ff, 0x5a4a34, 0.5), fx.points)

  const spot = new THREE.Group() // where the pug is on the floor
  const turner = new THREE.Group() // which way it looks
  turner.add(model.root)
  spot.add(turner)
  stage.add(spot)
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softDot(), transparent: true, depthWrite: false }))
  shadow.position.y = 0.002
  shadow.renderOrder = -1
  spot.add(shadow)

  // A pet cushion for a photo that hangs on a wall; it fades away when the photo lies on a table
  const profile = [[0, -0.085], [0.8, -0.082], [0.96, -0.066], [1, -0.042], [0.95, -0.016], [0.82, -0.002], [0, -0.004]].map(([r, y]) => new THREE.Vector2(r, y))
  const cushion = new THREE.Group()
  const velvet = new THREE.MeshPhysicalMaterial({ color: 0x7d2f3e, roughness: 0.95, sheen: 0.8, sheenColor: 0xe0808c, sheenRoughness: 0.5, transparent: true })
  const piping = new THREE.MeshStandardMaterial({ color: 0xf3e3c3, roughness: 0.7, transparent: true })
  const seam = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 72).rotateX(Math.PI / 2), piping)
  seam.position.y = -0.042
  seam.scale.y = 0.6
  const pillow = new THREE.Mesh(new THREE.LatheGeometry(profile, 72), velvet)
  pillow.renderOrder = seam.renderOrder = -2 // the shadow is drawn over it
  cushion.add(pillow, seam)
  cushion.scale.set(0.27, 1, 0.15)
  stage.add(cushion)

  // Invisible balls that a finger can hit
  const ghost = new THREE.MeshBasicMaterial({ visible: false })
  const targets = [[model.bones.chest, 0.36, [0, 0, -0.08]], [model.bones.head, 0.34, [0, 0, 0.02]]].map(([bone, r, at]) => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), ghost)
    ball.position.set(...at)
    bone.add(ball)
    return ball
  })

  const pose = { ...REST }
  let born = -1, seen = -9, last = 0, tilt = null
  let step = 0, since = 0, facing = 0, walked = 0, hearted = false, blinkAt = 2
  let spin = 0, spinSpeed = 0, held = false, touched = -9, size = 1, wanted = 1
  const eye = new THREE.Vector3(), point = new THREE.Vector3(), inverse = new THREE.Matrix4()
  const info = (object.userData = { state: 'away', events: 0, yaw: 0, spin: 0, size: 1 })
  const visible = () => !!object.parent?.visible && born >= 0

  // A phone knows which way is up: then a table is a table from any side (without a sensor we guess)
  let up = null
  const sense = ({ beta, gamma }) => {
    if (beta === null || gamma === null) return
    const b = beta * THREE.MathUtils.DEG2RAD, g = gamma * THREE.MathUtils.DEG2RAD
    const turn = (globalThis.screen?.orientation?.angle ?? 0) * THREE.MathUtils.DEG2RAD
    up = new THREE.Vector3(-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)).applyAxisAngle(new THREE.Vector3(0, 0, 1), turn)
  }
  addEventListener('deviceorientation', sense)

  const go = (next, now) => { step = next; since = now; hearted = false }
  /** A tap on the pug: it jumps and barks with joy */
  function react() {
    if (!visible() || (step === REACT && last - since < 0.6)) return
    go(REACT, last)
    info.events++
  }
  function reset() { wanted = 1; spin = angle(spin); spinSpeed = 0; touched = -9 }

  /** Drag to turn the pug, pinch or wheel to resize, double tap to reset, tap the pug to play */
  function touch(element) {
    const fingers = new Map()
    let start = null, lastTap = -9, pinch = 0
    element.style.touchAction = 'pan-y' // the page still scrolls up and down
    element.style.userSelect = element.style.webkitUserSelect = 'none'
    const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
    const down = (e) => {
      if (e.button > 0) return
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp })
      try { element.setPointerCapture(e.pointerId) } catch {}
      if (fingers.size === 1) start = { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false }
      else { pinch = spread(); if (start) start.moved = true }
    }
    const move = (e) => {
      const f = fingers.get(e.pointerId)
      if (!f) return
      const dx = e.clientX - f.x, seconds = Math.max(0.008, (e.timeStamp - f.t) / 1000)
      Object.assign(f, { x: e.clientX, y: e.clientY, t: e.timeStamp })
      if (fingers.size > 1) {
        const now = spread()
        if (pinch) wanted = clamp(wanted * (now / pinch), 0.6, 1.8)
        pinch = now
        return
      }
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) start.moved = true
      if (!start.moved) return
      const turn = (dx / element.clientWidth) * 7
      held = true
      spin += turn
      spinSpeed = clamp(turn / seconds, -12, 12)
      touched = last
    }
    const up = (e) => {
      const f = fingers.get(e.pointerId)
      if (!fingers.delete(e.pointerId) || fingers.size) return
      held = false
      // A finger that rested before lifting does not throw the pug
      if (e.timeStamp - f.t > 80) spinSpeed = 0
      if (e.type !== 'pointerup' || !start || start.moved || e.timeStamp - start.t > 400) return
      if (e.timeStamp - lastTap < 350) { lastTap = -9; return reset() }
      lastTap = e.timeStamp
      const box = canvas.getBoundingClientRect()
      const ray = new THREE.Raycaster()
      camera.updateMatrixWorld()
      ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), camera)
      if (visible() && ray.intersectObjects(targets, false).length) react()
    }
    const wheel = (e) => {
      if (!visible()) return
      e.preventDefault()
      wanted = clamp(wanted * Math.exp(-e.deltaY * 0.0015), 0.6, 1.8)
    }
    for (const [type, handler] of Object.entries({ pointerdown: down, pointermove: move, pointerup: up, pointercancel: up })) element.addEventListener(type, handler)
    element.addEventListener('wheel', wheel, { passive: false })
  }

  /** Bends the bones of the model into the current pose */
  function animate(now, t, hop, crouch) {
    const { bones, rest } = model, { sit, lie, walk, wag } = pose
    const stride = walked * 11, shake = pose.shake * Math.sin(now * 30)
    const air = clamp(hop * 2, 0, 1)
    bones.hips.rotation.set(-0.62 * sit, Math.sin(now * 17) * 0.07 * wag, 0)
    bones.hips.position.y = rest.hips.y - 0.17 * sit - 0.18 * lie + Math.abs(Math.sin(stride)) * 0.03 * walk
    bones.chest.scale.setScalar(1 + Math.sin(now * 2.6) * 0.016 * (1 + lie))
    bones.neck.rotation.x = 0.34 * sit + 0.38 * lie
    bones.head.rotation.set(0.2 * sit - 0.26 * lie + pose.headPitch + Math.sin(now * 1.7) * 0.025, pose.headYaw, pose.headTilt + shake * 0.22)
    for (const [name, phase] of [['frontL', 0], ['frontR', Math.PI], ['backL', Math.PI], ['backR', 0]]) {
      const front = name.startsWith('front'), swing = Math.sin(stride + phase) * 0.55 * walk
      bones[name].rotation.x = (front ? 0.62 * sit - 1.45 * lie - 0.45 * air : -0.75 * sit - 1.45 * lie + 0.65 * air) + swing
      bones[name].rotation.z = (name.endsWith('L') ? 1 : -1) * (front ? 0.1 * lie : 0.55 * lie + 0.45 * sit)
      bones[name].position.y = rest[name].y + Math.max(0, Math.cos(stride + phase)) * 0.035 * walk
    }
    bones.tail.rotation.set(-0.15 * pose.perk + 0.55 * sit, Math.sin(now * 17) * 0.3 * wag, Math.sin(now * 17) * 0.45 * wag)

    model.jaw.rotation.x = pose.mouth * 0.42
    model.tongue.scale.z = 0.35 + pose.tongue * 0.75
    model.tongue.rotation.x = pose.tongue * 0.22 + Math.sin(now * 9) * 0.04 * pose.tongue
    model.ears.forEach((ear, i) => {
      const s = i ? 1 : -1
      ear.rotation.z = s * (0.5 + 0.2 * pose.perk - 0.12 * lie + shake * 0.5 + hop * 0.35)
      ear.rotation.x = -0.2 - 0.22 * pose.perk + Math.sin(now * 2.2 + i) * 0.03 - Math.abs(Math.sin(stride)) * 0.2 * walk
    })
    model.tag.rotation.z = Math.sin(now * 3.4) * 0.15 + shake * 0.6 + Math.sin(stride) * 0.3 * walk
    if (now > blinkAt + 0.18) blinkAt = now + 1.8 + Math.random() * 2.6
    const blink = bump(now, blinkAt, blinkAt + 0.18)
    for (const lid of model.lids) lid.rotation.x = lerp(-0.55, 1.55, Math.max(blink, pose.sleepy * 0.93, bump(t, 0.2, 1.4) * pose.happy * 0.75))

    // Stand on the front paws, not in the floor or above it
    model.root.position.set(0, 0, 0)
    model.root.rotation.z = shake * 0.1 + Math.sin(stride) * 0.05 * walk
    model.root.scale.set(1 + crouch * 0.07, 1 - crouch * 0.13 + air * 0.05, 1 + crouch * 0.07)
    model.root.updateMatrixWorld(true)
    let low = Infinity
    for (const [bone, sole] of model.soles.slice(0, 2)) low = Math.min(low, turner.worldToLocal(bone.localToWorld(point.copy(sole))).y)
    model.root.position.y = -low * (1 - lie) * (1 - air) + lie * 0.06 + hop * 0.34
  }

  /** Call every frame. Sleeps while the photo is out of view. */
  function update(now) {
    const dt = clamp(now - last, 0, 0.05)
    last = now
    if (!object.parent?.visible) return
    if (now - seen > 2) {
      born = now
      tilt = null
      go(0, now)
      fx.clear()
      Object.assign(pose, REST)
      walked = 0
    }
    seen = now
    const age = now - born

    // A photo on a wall: the pug sits on a shelf at its lower edge. On a table: it stands on the photo
    object.parent.updateWorldMatrix(true, false)
    let lean
    if (up) {
      point.copy(up).transformDirection(inverse.copy(object.parent.matrixWorld).invert())
      lean = Math.atan2(point.z, point.y)
    } else {
      eye.setFromMatrixPosition(camera.matrixWorld)
      object.parent.worldToLocal(eye)
      lean = Math.atan2(Math.hypot(eye.x * 0.85, eye.y), eye.z) * 1.6
    }
    const want = clamp(lean, 0.12, Math.PI / 2)
    tilt = tilt === null ? want : lerp(tilt, want, 0.08)
    const flat = smoothstep(tilt, 0.4, 1.1)
    stage.rotation.x = tilt
    stage.position.set(0, lerp(-0.34, -0.2, flat), lerp(0.155, 0.005, flat))
    cushion.visible = flat < 0.95
    velvet.opacity = piping.opacity = 1 - flat
    stage.updateWorldMatrix(true, false)

    // The story goes on, unless the pug is being turned by a finger
    let [name, seconds, script] = step === REACT ? REACT : STORY[step]
    if (now - since > seconds) {
      go(step === REACT ? 2 : (step + 1) % STORY.length || 1, now)
      ;[name, , script] = STORY[step]
    }
    const t = now - since
    info.state = name
    const aim = { ...REST, hop: 0, crouch: 0, ...script(t) }
    for (const k in REST) pose[k] += (aim[k] - pose[k]) * (1 - Math.exp(-dt * 11))

    // Around in a little circle and back home
    let x = 0, z = 0, heading = null
    if (name === 'trot') {
      const round = smoothstep(t / seconds, 0, 1) * Math.PI * 2, deep = lerp(0.015, 0.07, flat)
      x = Math.sin(round) * 0.19
      z = (Math.cos(round) - 1) * deep
      heading = Math.atan2(Math.cos(round) * 0.19, -Math.sin(round) * deep)
      walked += dt * pose.walk
    }
    spot.position.x = lerp(spot.position.x, x, 1 - Math.exp(-dt * 8))
    spot.position.z = lerp(spot.position.z, z, 1 - Math.exp(-dt * 8))

    // Turns to whoever is looking; a finger turns it, it keeps going for a while and then looks back at you
    eye.setFromMatrixPosition(camera.matrixWorld)
    stage.worldToLocal(eye)
    const toYou = Math.atan2(eye.x - spot.position.x, eye.z + eye.length() * 0.12)
    const goal = heading ?? toYou + 0.12
    if (!held && Math.abs(spinSpeed) < 0.3) facing += angle(goal - facing) * (1 - Math.exp(-dt * (heading === null ? 1.8 : 9)))
    if (!held) {
      spin += spinSpeed * dt
      spinSpeed *= Math.exp(-dt * 2.8)
      if (now - touched > 3) spin = angle(spin) * Math.exp(-dt * 1.2)
    }
    turner.rotation.y = facing + spin
    size += (wanted - size) * (1 - Math.exp(-dt * 12))

    // Pops out of the photo
    const pop = Math.max(0.001, spring((age - 0.15) / 0.6))
    spot.scale.setScalar(SIZE * size * pop)
    animate(now, t, aim.hop, aim.crouch)
    const high = 1 - clamp(model.root.position.y, 0, 0.6) * 0.9
    shadow.scale.set(0.78 * high * (1 + aim.crouch * 0.15), 1, lerp(0.95, 1.2, pose.lie) * high)
    shadow.material.opacity = high
    shadow.rotation.y = turner.rotation.y

    const top = [spot.position.x, SIZE * size * (1.05 + aim.hop * 0.3), spot.position.z + 0.05]
    if (age >= 0.15 && age - dt < 0.15) fx.puff([0, 0.1, 0.02], 0.2)
    if (!hearted && ((name === 'jump' && t > 0.5) || (name === 'react' && t > 0.2))) {
      hearted = true
      fx.hearts(top, name === 'react' ? 12 : 7)
      if (name === 'react') fx.hearts(top, 8, [1, 0.8, 0.25], 2)
    }
    if (name === 'lie' && pose.sleepy > 0.8 && Math.random() < dt * 2.5) fx.hearts([top[0] + SIZE * 0.3, top[1] * 0.62, top[2]], 1, [0.85, 0.93, 1], 2)
    fx.update(dt)
    info.yaw = turner.rotation.y
    info.spin = spin
    info.size = size
  }

  function dispose() {
    removeEventListener('deviceorientation', sense)
    stage.traverse((o) => {
      if (!o.isMesh) return
      o.geometry.dispose()
      o.material.map?.dispose()
      o.material.dispose()
    })
    fx.dispose()
    scene.environment?.dispose()
    object.removeFromParent()
  }

  return { object, update, react, reset, touch, dispose }
}
