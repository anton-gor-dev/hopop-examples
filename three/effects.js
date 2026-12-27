// Sparkles, hearts and stars around the pug: one draw call for all of them.
//   const fx = particles(renderer); group.add(fx.points); fx.update(seconds since the last frame)
import * as THREE from 'three'

const MAX = 400
export const PINK = [1, 0.33, 0.5], GOLD = [1, 0.8, 0.25], WHITE = [1, 0.97, 0.9]
const spread = (n) => (Math.random() - 0.5) * 2 * n

// Every particle is a point; the shader draws its shape inside: 0 - a glow, 1 - a heart, 2 - a star
const VERTEX = `
attribute vec3 tint; attribute vec4 look; // size, alpha, shape, angle
uniform float height;
varying vec3 vTint; varying vec4 vLook;
void main() {
  vTint = tint; vLook = look;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = look.x * length(modelMatrix[0].xyz) * height * projectionMatrix[1][1] * 0.5 / gl_Position.w;
}`
const FRAGMENT = `
varying vec3 vTint; varying vec4 vLook;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  p.y = -p.y;
  float s = sin(vLook.w), k = cos(vLook.w);
  p = mat2(k, -s, s, k) * p;
  float a, d = length(p); vec3 c = vTint;
  if (vLook.z < 0.5) {
    a = pow(max(0.0, 1.0 - d), 1.5);
    c = mix(c, vec3(1.0), smoothstep(0.4, 0.0, d));
  } else if (vLook.z < 1.5) {
    vec2 q = vec2(abs(p.x), p.y) * 1.25; q.y += 0.55;
    float h = q.y + q.x > 1.0 ? length(q - vec2(0.25, 0.75)) - 0.3536 : min(length(q - vec2(0.0, 1.0)), length(q - 0.5 * max(q.x + q.y, 0.0)));
    if (q.y + q.x <= 1.0) h *= sign(q.x - q.y);
    a = smoothstep(0.06, -0.02, h - 0.02);
    c = mix(c, vec3(1.0), smoothstep(0.22, 0.05, length(p - vec2(-0.3, 0.25))) * 0.8);
  } else {
    float star = pow(abs(p.x), 0.55) + pow(abs(p.y), 0.55);
    a = smoothstep(1.05, 0.75, star);
    c = mix(c, vec3(1.0), smoothstep(0.7, 0.2, star));
  }
  a *= vLook.y;
  if (a < 0.02) discard;
  gl_FragColor = vec4(c * a, a);
}`

export function particles(renderer) {
  const position = new Float32Array(MAX * 3), tint = new Float32Array(MAX * 3), look = new Float32Array(MAX * 4)
  const geometry = new THREE.BufferGeometry()
  const attribute = (name, array, size) => geometry.setAttribute(name, new THREE.BufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage))
  attribute('position', position, 3)
  attribute('tint', tint, 3)
  attribute('look', look, 4)
  geometry.setDrawRange(0, 0)
  const size = new THREE.Vector2()
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { height: { value: 480 } }, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  })
  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false
  points.renderOrder = 10
  points.name = 'particles'
  points.onBeforeRender = () => (material.uniforms.height.value = renderer.getDrawingBufferSize(size).y)

  let live = []
  /** at, velocity: [x, y, z]; y is up */
  function emit(at, velocity, color, o = {}) {
    if (live.length < MAX) live.push({ p: [...at], v: [...velocity], color, age: 0, life: 1, size: 0.04, gravity: 0, drag: 0, shape: 0, angle: 0, delay: 0, ...o })
  }

  /** A ring of sparkles: somebody has just appeared */
  function puff(at, radius) {
    for (let i = 0; i < 46; i++) {
      const a = i * 2.39996, v = radius * (1.6 + Math.random() * 2)
      emit(at, [Math.cos(a) * v, spread(radius * 1.6) + radius, Math.sin(a) * v * 0.6], i % 3 ? GOLD : WHITE,
        { size: 0.028 + Math.random() * 0.03, life: 0.6 + Math.random() * 0.6, drag: 3, gravity: 0.05, shape: i % 2 ? 2 : 0 })
    }
  }

  /** Hearts floating up */
  function hearts(at, count, color = PINK, shape = 1) {
    for (let i = 0; i < count; i++)
      emit([at[0] + spread(0.1), at[1] + spread(0.04), at[2] + spread(0.03)], [spread(0.1), 0.12 + Math.random() * 0.14, spread(0.05)], color,
        { size: 0.035 + Math.random() * 0.03, life: 1.1 + Math.random() * 0.6, drag: 1, shape, angle: spread(0.4), delay: i * 0.07 })
  }

  function update(dt) {
    let n = 0
    live = live.filter((q) => {
      if (q.delay > 0) return (q.delay -= dt), true
      q.age += dt
      if (q.age >= q.life) return false
      const slow = Math.exp(-q.drag * dt)
      q.v[1] -= q.gravity * dt
      for (let i = 0; i < 3; i++) { q.v[i] *= slow; q.p[i] += q.v[i] * dt }
      const k = q.age / q.life
      position.set(q.p, n * 3)
      tint.set(q.color, n * 3)
      look.set([q.size * Math.min(1, 0.4 + q.age * 5), Math.min(1, (1 - k) * 2.5), q.shape, q.angle], n * 4)
      n++
      return true
    })
    geometry.setDrawRange(0, n)
    for (const a of Object.values(geometry.attributes)) a.needsUpdate = true
    points.userData.alive = n
  }

  const clear = () => (live = [])
  const dispose = () => { geometry.dispose(); material.dispose() }
  return { points, emit, puff, hearts, update, clear, dispose }
}
