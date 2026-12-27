// The pug itself, built in code: no model files. Smooth shapes are blended into one skin and
// rigged with bones, so it bends like a soft toy. It stands on y = 0, looks along +Z, about 1 tall.
//   const model = pugModel(); scene.add(model.root); model.bones.head.rotation.z = 0.3
import * as THREE from 'three'

const { clamp, smoothstep } = THREE.MathUtils
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const C = (hex) => new THREE.Color(hex)
const FAWN = C(0xcf9350), CREAM = C(0xeccb97), MASK = C(0x241815), EAR = C(0x2c1c17), SHADE = C(0x955d2c)

// ---------- soft shapes: signed distance to a blend of ellipsoids and cones ----------

/** An ellipsoid: centre, radii */
const ball = (c, r, bone) => ({ bone, d: (x, y, z) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], e = (z - c[2]) / r[2]
  // (Math.sqrt: Math.hypot is several times slower, and this runs a million times)
  const k0 = Math.sqrt(a * a + b * b + e * e), k1 = Math.sqrt((a / r[0]) ** 2 + (b / r[1]) ** 2 + (e / r[2]) ** 2)
  return k1 ? (k0 * (k0 - 1)) / k1 : -Math.min(...r)
} })

/** A rounded cone from a to b */
const limb = (a, b, ra, rb, bone) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = d[0] ** 2 + d[1] ** 2 + d[2] ** 2
  return { bone, d: (x, y, z) => {
    const t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / len, 0, 1)
    const u = x - a[0] - d[0] * t, v = y - a[1] - d[1] * t, w = z - a[2] - d[2] * t
    return Math.sqrt(u * u + v * v + w * w) - ra - (rb - ra) * t
  } }
}

const blend = (parts, k) => (x, y, z) => {
  let d = parts[0].d(x, y, z)
  for (let i = 1; i < parts.length; i++) {
    const e = parts[i].d(x, y, z), h = clamp(0.5 + (0.5 * (d - e)) / k, 0, 1)
    d = d + (e - d) * h - k * h * (1 - h)
  }
  return d
}

const gradient = (f, p, e = 0.004) => V(
  f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z),
  f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z),
  f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e),
).normalize()

/** The surface of f inside a box as a mesh ("surface nets"), painted by paint(point, normal) */
function skinOf(f, min, max, cell, paint) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / cell) + 1)
  const at = (i, j, k) => i + n[0] * (j + n[1] * k)
  const value = new Float32Array(n[0] * n[1] * n[2])
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++)
    value[at(i, j, k)] = f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell)
  const vertex = new Int32Array(value.length).fill(-1)
  const points = [], normals = [], colors = [], index = []
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const p = V(0, 0, 0)
    let count = 0
    for (let a = 0; a < 3; a++) for (let e = 0; e < 4; e++) {
      const from = [i, j, k], to = [i, j, k], u = (a + 1) % 3, w = (a + 2) % 3
      from[u] += e & 1; from[w] += e >> 1; to[u] = from[u]; to[w] = from[w]; to[a]++
      const x = value[at(...from)], y = value[at(...to)]
      if (x < 0 === y < 0) continue
      const t = x / (x - y)
      p.x += from[0] + (a === 0) * t; p.y += from[1] + (a === 1) * t; p.z += from[2] + (a === 2) * t
      count++
    }
    if (!count) continue
    p.multiplyScalar(cell / count).add(V(...min))
    const normal = gradient(f, p)
    vertex[at(i, j, k)] = points.length
    points.push(p)
    normals.push(normal)
    colors.push(paint(p, normal))
  }
  // A face for every grid edge that crosses the surface
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++)
    for (let a = 0; a < 3; a++) {
      const next = [i, j, k]
      next[a]++
      const inside = value[at(i, j, k)] < 0
      const u = (a + 1) % 3, w = (a + 2) % 3, from = [i, j, k]
      if (!from[u] || !from[w] || inside === value[at(...next)] < 0) continue
      const q = [[1, 1], [0, 1], [0, 0], [1, 0]].map(([du, dw]) => { const c = [i, j, k]; c[u] -= du; c[w] -= dw; return vertex[at(...c)] })
      if (!inside) q.reverse()
      index.push(q[0], q[1], q[2], q[0], q[2], q[3])
    }
  const geometry = new THREE.BufferGeometry().setFromPoints(points)
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals.flatMap((v) => v.toArray()), 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors.flatMap((c) => c.toArray()), 3))
  geometry.setIndex(index)
  return geometry
}

// ---------- materials ----------

// Short fur: a soft velvet edge (sheen) and a fine grain in the colour
function fur(options) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.82, sheen: 0.7, sheenRoughness: 0.45, sheenColor: C(0xffd9a0), ...options })
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vFur;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFur = position;')
    s.fragmentShader = `varying vec3 vFur;
float furHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float furNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(furHash(i), furHash(i + vec3(1,0,0)), f.x), mix(furHash(i + vec3(0,1,0)), furHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(furHash(i + vec3(0,0,1)), furHash(i + vec3(1,0,1)), f.x), mix(furHash(i + vec3(0,1,1)), furHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
` + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.9 + 0.2 * furNoise(vFur * vec3(150.0, 70.0, 150.0));')
  }
  return m
}

const glossy = (color, roughness = 0.12) => new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: 1, clearcoatRoughness: 0.05 })
const mesh = (geometry, material, parent, position, name) => {
  const m = new THREE.Mesh(geometry, material)
  if (position) m.position.set(...position)
  if (name) m.name = name
  parent.add(m)
  return m
}
const oval = (rx, ry, rz, detail = 24) => new THREE.SphereGeometry(1, detail, detail * 0.7).scale(rx, ry, rz)
const line = (points, radius) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), 24, radius, 6)

// The blanket from the photo: cream wool with pink, green and grey stripes
function plaid() {
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 })
  const g = c.getContext('2d')
  g.fillStyle = '#eadfc2'
  g.fillRect(0, 0, 256, 256)
  const stripes = [[14, 22, '#e2808c'], [52, 6, '#4f8a68'], [96, 30, '#8b918e'], [134, 8, '#8b918e'], [170, 6, '#4f8a68'], [206, 18, '#e2808c']]
  for (const [at, width, color] of stripes) {
    g.fillStyle = color
    g.globalAlpha = 0.85
    g.fillRect(at, 0, width, 256)
    g.fillRect(0, at, 256, width)
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  return map
}

// ---------- the dog ----------

// Bones: [name, parent, position in the standing pose]
const RIG = [
  ['hips', null, [0, 0.33, -0.19]], ['chest', 'hips', [0, 0.4, 0.02]], ['neck', 'chest', [0, 0.51, 0.14]], ['head', 'neck', [0, 0.7, 0.23]],
  ['frontL', 'chest', [0.14, 0.34, 0.13]], ['frontR', 'chest', [-0.14, 0.34, 0.13]],
  ['backL', 'hips', [0.16, 0.3, -0.19]], ['backR', 'hips', [-0.16, 0.3, -0.19]],
  ['tail', 'hips', [0, 0.53, -0.36]],
]
const BONE = Object.fromEntries(RIG.map(([name], i) => [name, i]))

export function pugModel() {
  const root = new THREE.Group()
  root.name = 'pug-body'
  const bones = {}
  const home = Object.fromEntries(RIG.map(([name, , at]) => [name, V(...at)]))
  for (const [name, parent] of RIG) {
    const bone = (bones[name] = new THREE.Bone())
    bone.name = name
    bone.position.copy(home[name])
    if (parent) bone.position.sub(home[parent])
    ;(parent ? bones[parent] : root).add(bone)
  }
  root.updateMatrixWorld(true)
  const skeleton = new THREE.Skeleton(RIG.map(([name]) => bones[name]))

  // Body and legs are one skin
  const parts = [
    ball([0, 0.4, 0.04], [0.235, 0.215, 0.23], BONE.chest), ball([0, 0.375, -0.17], [0.21, 0.2, 0.21], BONE.hips),
    limb([0, 0.44, 0.12], [0, 0.64, 0.2], 0.17, 0.13, BONE.neck),
  ]
  for (const [s, f, b] of [[1, 'frontL', 'backL'], [-1, 'frontR', 'backR']]) parts.push(
    limb([s * 0.13, 0.34, 0.13], [s * 0.145, 0.07, 0.17], 0.1, 0.067, BONE[f]), ball([s * 0.147, 0.048, 0.2], [0.082, 0.05, 0.1], BONE[f]),
    ball([s * 0.15, 0.3, -0.19], [0.105, 0.14, 0.14], BONE[b]), limb([s * 0.17, 0.24, -0.2], [s * 0.175, 0.06, -0.2], 0.083, 0.062, BONE[b]),
    ball([s * 0.175, 0.047, -0.165], [0.077, 0.048, 0.1], BONE[b]),
  )
  const trunk = blend(parts, 0.055)
  const coat = (p) => {
    const chest = smoothstep(p.z, 0.02, 0.2) * smoothstep(0.55 - p.y, 0, 0.16) * smoothstep(p.y, 0.08, 0.2) * smoothstep(0.17 - Math.abs(p.x), 0, 0.1)
    const paw = smoothstep(0.11 - p.y, 0, 0.07)
    const back = smoothstep(p.y, 0.5, 0.62) * smoothstep(0.1 - Math.abs(p.x), 0, 0.1) * smoothstep(-p.z, -0.05, 0.1)
    const c = FAWN.clone().lerp(CREAM, Math.max(chest, paw * 0.7)).lerp(SHADE, back * 0.6)
    // Toes
    if (p.y < 0.075 && p.z > 0.23) c.lerp(SHADE, smoothstep(Math.cos(p.x * 190), 0.75, 1) * 0.8)
    return c
  }
  const weigh = (geometry) => {
    const p = geometry.attributes.position, index = [], weight = [], sum = new Float32Array(RIG.length)
    for (let i = 0; i < p.count; i++) {
      sum.fill(0)
      for (const part of parts) sum[part.bone] += Math.exp(-Math.max(-0.05, part.d(p.getX(i), p.getY(i), p.getZ(i))) / 0.022)
      const top = [...sum.keys()].sort((a, b) => sum[b] - sum[a]).slice(0, 4), total = top.reduce((a, b) => a + sum[b], 0)
      index.push(...top)
      weight.push(...top.map((b) => sum[b] / total))
    }
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4))
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4))
    return geometry
  }
  const skinned = (geometry, material, name) => {
    const m = new THREE.SkinnedMesh(weigh(geometry), material)
    m.name = name
    m.frustumCulled = false
    root.add(m)
    m.bind(skeleton)
    return m
  }
  const coatMaterial = fur({ vertexColors: true })
  skinned(skinOf(trunk, [-0.32, -0.02, -0.44], [0.32, 0.82, 0.38], 0.018, coat), coatMaterial, 'coat')

  blanket(trunk, skinned)

  // Head: its own skin, finer, with wrinkles and the dark mask
  const skull = blend([
    ball([0, 0.015, -0.01], [0.285, 0.25, 0.245]), ball([0.13, -0.085, 0.07], [0.16, 0.135, 0.14]), ball([-0.13, -0.085, 0.07], [0.16, 0.135, 0.14]),
    ball([0.075, -0.105, 0.21], [0.098, 0.085, 0.085]), ball([-0.075, -0.105, 0.21], [0.098, 0.085, 0.085]), ball([0, -0.065, 0.23], [0.085, 0.085, 0.075]),
  ], 0.045)
  // Folds of skin: arcs over the brow and across the nose [height, half width, sag, depth]
  const folds = [[0.19, 0.075, -0.022, 0.6], [0.135, 0.12, -0.035, 1], [-0.012, 0.105, 0.05, 1.2]]
  const foldAt = (x, y, z) => {
    let k = 0
    for (const [h, half, sag, depth] of folds) {
      const d = y - h - sag * (x / half) ** 2
      if (z > 0.08 && Math.abs(x) < half) k = Math.max(k, depth * Math.exp(-((d / 0.011) ** 2)) * (1 - (x / half) ** 4))
    }
    return k
  }
  const head = (x, y, z) => skull(x, y, z) + foldAt(x, y, z) * 0.009
  const face = (p) => {
    const muzzle = smoothstep(1.2 - Math.hypot(p.x / 0.172, (p.y + 0.11) / 0.12, (p.z - 0.25) / 0.15), 0, 0.3)
    const eyes = Math.max(...[-1, 1].map((s) => smoothstep(1.3 - Math.hypot((p.x - s * 0.125) / 0.1, (p.y - 0.012) / 0.092, (p.z - 0.22) / 0.14), 0, 0.55)))
    const brow = smoothstep(1 - Math.hypot(p.x / 0.035, (p.y - 0.12) / 0.11), 0, 0.8) * smoothstep(p.z, 0.1, 0.2)
    const c = FAWN.clone()
    c.lerp(CREAM, smoothstep(-p.y, 0.1, 0.22) * smoothstep(p.z, -0.1, 0.1) * 0.7)
    c.lerp(SHADE, smoothstep(p.y, 0.1, 0.27) * smoothstep(-p.z, -0.1, 0.1) * 0.5)
    c.lerp(MASK, Math.max(muzzle, eyes * 0.9, brow * 0.55, foldAt(p.x, p.y, p.z) * 0.65))
    return c
  }
  const skullBone = bones.head
  mesh(skinOf(head, [-0.32, -0.26, -0.29], [0.32, 0.29, 0.34], 0.011, face), coatMaterial, skullBone, null, 'face')

  /** A point on the face seen from the front, a little proud of it */
  const onFace = (x, y, out = 0) => {
    let z = 0.42
    while (z > 0 && head(x, y, z) > 0) z -= 0.002
    return [x, y, z + out]
  }

  // Eyes: large, dark and wet, with two catchlights each
  const eyeMaterial = glossy(0x1a0d08, 0.06), iris = glossy(0x4a2410, 0.1)
  const glint = new THREE.MeshBasicMaterial({ color: 0xffffff }), white = glossy(0xe9ded2, 0.3)
  const lidMaterial = new THREE.MeshStandardMaterial({ color: 0x4d3125, roughness: 0.9, envMapIntensity: 0.6 }), lash = new THREE.MeshBasicMaterial({ color: 0x140b08 })
  const eyes = [], lids = []
  for (const s of [-1, 1]) {
    const eye = new THREE.Group()
    const surface = onFace(s * 0.118, 0.014)
    eye.position.set(surface[0], surface[1], surface[2] - 0.035)
    eye.rotation.set(0, s * 0.3, 0)
    skullBone.add(eye)
    mesh(oval(0.066, 0.066, 0.053), white, eye)
    mesh(oval(0.062, 0.063, 0.025), eyeMaterial, eye, [-s * 0.002, 0, 0.0345])
    mesh(new THREE.TorusGeometry(0.038, 0.007, 8, 32), iris, eye, [-s * 0.002, -0.001, 0.0565])
    mesh(new THREE.CircleGeometry(0.0145, 20), glint, eye, [s * -0.004 + 0.02, 0.023, 0.064])
    mesh(new THREE.CircleGeometry(0.0065, 12), glint, eye, [-0.022, -0.02, 0.0635])
    // The lid: a cap that rolls down over the eye
    const lid = new THREE.Group()
    lid.name = 'lid'
    lid.scale.set(1.17, 1.17, 1.15)
    eye.add(lid)
    mesh(new THREE.SphereGeometry(0.068, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), lidMaterial, lid)
    // The line of a closed eye: it comes to the front together with the lid
    mesh(line([-0.05, -0.028, 0, 0.028, 0.05].map((x) => { const z = 0.02 - 9 * x * x; return [x, Math.sqrt(0.0693 ** 2 - x * x - z * z), z] }), 0.0056), lash, lid)
    lid.rotation.x = -0.55
    eyes.push(eye)
    lids.push(lid)
  }

  // Nose, mouth and whisker dots
  const black = glossy(0x120c0b, 0.28), lips = new THREE.MeshStandardMaterial({ color: 0x0f0908, roughness: 0.6 })
  const nose = onFace(0, -0.047, 0.002)
  mesh(oval(0.058, 0.036, 0.03), black, skullBone, nose, 'nose')
  for (const s of [-1, 1]) mesh(oval(0.012, 0.009, 0.006), lips, skullBone, [s * 0.026, nose[1] - 0.004, nose[2] + 0.027])
  mesh(line([[0, nose[1] - 0.033, nose[2] + 0.012], onFace(0, -0.105, 0.004), onFace(0, -0.132, 0.004)], 0.0042), lips, skullBone)
  for (const s of [-1, 1]) mesh(line([onFace(0, -0.132, 0.004), onFace(s * 0.04, -0.152, 0.004), onFace(s * 0.085, -0.147, 0.004), onFace(s * 0.108, -0.125, 0.003)], 0.0042), lips, skullBone)

  // The jaw opens to bark and to pant
  const jaw = new THREE.Group()
  jaw.position.set(0, -0.13, 0.1)
  skullBone.add(jaw)
  mesh(oval(0.082, 0.038, 0.098), fur({ color: MASK }), jaw, [0, -0.028, 0.072])
  const pink = new THREE.MeshPhysicalMaterial({ color: 0xf0707f, roughness: 0.45, clearcoat: 0.5 })
  const tongue = new THREE.Group()
  tongue.position.set(0, -0.012, 0.135)
  jaw.add(tongue)
  mesh(oval(0.042, 0.014, 0.07), pink, tongue, [0, 0, 0.035])
  mesh(line([[0, 0.0125, 0], [0, 0.014, 0.055], [0, 0.011, 0.085]], 0.0025), new THREE.MeshStandardMaterial({ color: 0xc94b5e }), tongue)

  // Ears: soft dark triangles folded forward
  const earShape = new THREE.SphereGeometry(1, 28, 20)
  const ep = earShape.attributes.position
  for (let i = 0; i < ep.count; i++) {
    const x = ep.getX(i), y = ep.getY(i), z = ep.getZ(i), down = (1 - y) / 2 // 0 at the root, 1 at the tip
    ep.setXYZ(i, x * 0.125 * (1 - 0.72 * down ** 2), -down * 0.25 + 0.025, z * 0.03 + 0.11 * down ** 2 - 1.6 * (x * 0.125) ** 2)
  }
  earShape.computeVertexNormals()
  const earMaterial = fur({ color: EAR, sheenColor: C(0x8a6650) })
  const ears = [-1, 1].map((s) => {
    const ear = new THREE.Group()
    ear.position.set(s * 0.185, 0.195, 0.025)
    ear.rotation.set(-0.2, s * 0.55, s * 0.5, 'ZYX')
    skullBone.add(ear)
    mesh(earShape, earMaterial, ear)
    return ear
  })

  // The curly tail
  const curl = new THREE.CatmullRomCurve3([V(0, -0.03, 0.03), V(0, 0.06, -0.045), V(0.015, 0.145, -0.03), V(0.035, 0.155, 0.045), V(0.055, 0.1, 0.07), V(0.07, 0.065, 0.025), V(0.08, 0.095, -0.005)])
  const tube = new THREE.TubeGeometry(curl, 48, 1, 14)
  const tp = tube.attributes.position, tc = []
  for (let i = 0; i < tp.count; i++) {
    const t = Math.floor(i / 15) / 48, centre = curl.getPointAt(t), r = 0.056 * (1 - 0.55 * t)
    const v = V().fromBufferAttribute(tp, i).sub(centre).multiplyScalar(r).add(centre)
    tp.setXYZ(i, v.x, v.y, v.z)
    tc.push(...FAWN.clone().lerp(SHADE, smoothstep(t, 0.3, 1) * 0.7).toArray())
  }
  tube.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3))
  mesh(tube, coatMaterial, bones.tail, null, 'curl')
  mesh(oval(0.026, 0.026, 0.026, 12), fur({ color: SHADE }), bones.tail, curl.getPointAt(1).toArray())

  // Collar with a golden tag
  const collar = new THREE.Group()
  collar.position.set(0, 0.035, 0.012)
  collar.rotation.x = 0.42
  bones.neck.add(collar)
  mesh(new THREE.TorusGeometry(0.163, 0.022, 10, 40).rotateX(Math.PI / 2).scale(1.04, 1, 1), new THREE.MeshStandardMaterial({ color: 0xd8344a, roughness: 0.45 }), collar)
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc64d, metalness: 0.85, roughness: 0.25 })
  const tag = new THREE.Group()
  tag.position.set(0, -0.015, 0.182)
  collar.add(tag)
  mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.012, 28).rotateX(Math.PI / 2), gold, tag, [0, -0.028, 0.006])

  // Soles of the paws, to stand exactly on the ground: [bone, point in the bone]
  const soles = ['frontL', 'frontR', 'backL', 'backR'].map((name, i) => [bones[name], V((i % 2 ? -1 : 1) * (i < 2 ? 0.147 : 0.175), 0, i < 2 ? 0.2 : -0.165).sub(home[name])])

  return { root, bones, soles, ears, lids, jaw, tongue, tag, rest: Object.fromEntries(Object.entries(bones).map(([n, b]) => [n, b.position.clone()])) }
}

// A little plaid blanket thrown over the back, as in the photo. It moves with the body
function blanket(trunk, skinned) {
  const U = 48, W = 26, positions = [], uvs = [], index = []
  const axis = (z) => V(0, 0.385, z)
  for (let j = 0; j <= W; j++) {
    const v = j / W, z = 0.07 - v * 0.41
    for (let i = 0; i <= U; i++) {
      const u = i / U, side = u * 2 - 1
      // Lower at the sides, rounded corners, a wavy hem
      const reach = 2.25 - 0.45 * Math.abs(v * 2 - 1) ** 3 + 0.07 * Math.sin(v * 17 + side * 3) * Math.abs(side)
      const a = side * reach, dir = V(Math.sin(a), Math.cos(a), 0), p = axis(z)
      let r = 0.42
      while (r > 0.02 && trunk(p.x + dir.x * r, p.y + dir.y * r, z) > 0) r -= 0.004
      r += 0.024 + 0.006 * Math.sin(side * 19 + v * 9) * Math.abs(side)
      positions.push(dir.x * r, p.y + dir.y * r, z - (v > 0.8 ? (v - 0.8) * 0.06 : 0))
      uvs.push(u * 1.9, v * 1.15)
      if (i < U && j < W) {
        const q = j * (U + 1) + i
        index.push(q, q + 1, q + U + 1, q + 1, q + U + 2, q + U + 1)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  const wool = new THREE.MeshPhysicalMaterial({ map: plaid(), roughness: 0.95, side: THREE.DoubleSide, sheen: 0.5, sheenColor: C(0xffffff), sheenRoughness: 0.7 })
  skinned(geometry, wool, 'blanket')

  // Hem and fringe
  const fringe = []
  const at = (i, j) => V().fromArray(positions, (j * (U + 1) + i) * 3)
  for (const i of [0, U]) for (let j = 1; j < W; j += 0.5) {
    const p = at(i, Math.floor(j)).lerp(at(i, Math.ceil(j)), j % 1)
    const down = V(Math.sign(p.x) * 0.012, -0.045 - (j % 1) * 0.012, 0)
    fringe.push(p, p.clone().add(down))
  }
  const threads = []
  for (let k = 0; k < fringe.length; k += 2) {
    const t = new THREE.CylinderGeometry(0.0035, 0.0022, fringe[k].distanceTo(fringe[k + 1]), 4, 1)
    t.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), fringe[k].clone().sub(fringe[k + 1]).normalize()))
    const mid = fringe[k].clone().add(fringe[k + 1]).multiplyScalar(0.5)
    threads.push(t.translate(mid.x, mid.y, mid.z))
  }
  const all = new THREE.BufferGeometry()
  const pos = [], nor = []
  for (const t of threads) {
    const flat = t.toNonIndexed()
    pos.push(...flat.attributes.position.array)
    nor.push(...flat.attributes.normal.array)
  }
  all.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  all.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  skinned(all, new THREE.MeshStandardMaterial({ color: 0xe7ddc2, roughness: 1 }), 'fringe')
}
