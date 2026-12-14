import * as T from 'three'
import { Batch, group } from './geometry.js'
import { TAU } from '../core/math.js'
import {
  bedroll,
  casting,
  crossPanel,
  grille,
  half,
  handle,
  hinge,
  pipe,
  sides,
  spareShoe,
} from './vehicle-parts.js'

export function guardsHull(b, m, heavy) {
  const a = m.guards,
    w = heavy ? 1.54 : 1.385,
    front = heavy ? 3.47 : 3.17,
    rear = heavy ? 3.33 : 3.05
  const chin = heavy ? 1.04 : 0.91,
    shoulder = heavy ? 1.987 : 1.825
  crossPanel(
    b,
    a,
    [
      [0.436, -front + 0.374],
      [chin, -front],
      [1.47, -front + 0.75],
      [1.44, rear - 0.08],
      [0.471, rear - 0.462],
    ],
    heavy ? 2.44 : 2.11,
    0,
    0,
    0,
    0.042,
  )
  crossPanel(
    b,
    a,
    [
      [chin, -front],
      [1.885, -shoulder],
      [1.885, rear - 0.46],
      [1.376, rear],
      [chin, rear - 0.21],
    ],
    2 * w,
    0,
    0,
    0,
    heavy ? 0.092 : 0.034,
  )
  b.cyl(m.steel, 0, 1.913, heavy ? -0.23 : -0.5, heavy ? 1.414 : 1.172, 0.12, 'y', 44)
  b.box(m.steel, 0, chin, -front - 0.033, 2 * w - 0.076, 0.064, 0.058)
  const rake = Math.atan2(front - shoulder, 1.885 - chin)
  const onSlope = (x, u) => [x, chin + (1.885 - chin) * u + 0.045, -front + (front - shoulder) * u - 0.034]
  if (heavy) {
    // Uneven whitewash continues over both front shoulders and across the deck.
    for (const s of sides) {
      const x = s * 0.864
      b.plate(
        m.chalk,
        ...onSlope(x, 0.5),
        0.346,
        Math.hypot(front - shoulder, 1.885 - chin) + 0.05,
        0.088,
        rake,
      )
      b.box(m.chalk, x, 1.983, -1.643, 0.35, 0.022, 0.727)
      b.box(m.chalk, x, 1.981, 2.197, 0.35, 0.025, 1.265)
      b.box(m.chalk, s * (w + 0.002), 1.567, -0.226, 0.026, 0.286, 4.355)
    }
    b.plate(a, 0, 1.834, -2.284, 0.711, 0.229, 0.44, 0.2)
    b.plate(m.steel, 0, 1.913, -2.481, 0.453, 0.107, 0.134)
    b.box(m.glass, 0, 1.927, -2.558, 0.369, 0.062, 0.032)
  } else {
    b.plate(a, ...onSlope(-0.55, 0.68), 0.835, 0.81, 0.123, rake)
    for (const x of [-0.76, -0.34]) b.box(m.glass, ...onSlope(x, 0.795), 0.272, 0.113, 0.217, rake)
    b.ball(m.steel, ...onSlope(0.622, 0.59), 0.224, 0.178, 0.219)
    b.ball(a, ...onSlope(0.622, 0.59), 0.194, 0.194, 0.234)
    b.cyl(m.soot, 0.622, 1.531, -2.654, 0.047, 0.477, 'z')
  }
  for (const s of sides) {
    const x = s * (w - 0.106),
      edge = s * (w + 0.246)
    for (let j = 0; j < 6; j++) {
      const z = (j - 2.5) * (heavy ? 1.039 : 0.952)
      b.plate(a, x, 1.318, z, 0.734, 0.075, heavy ? 1.032 : 0.944)
      b.box(m.steel, edge, 1.289, z, 0.043, 0.116, heavy ? 1.034 : 0.948)
      b.box(a, edge, 1.304, z + 0.4, 0.059, 0.139, 0.052)
      b.cyl(m.silver, edge + s * 0.038, 1.325, z + 0.4, 0.022, 0.02, 'x', 6)
      b.box(a, s * w, 1.797, z * 0.752, 0.078, 0.116, 0.142)
    }
    for (const f of sides) {
      b.plate(a, x, 1.168, f * (front - 0.145), 0.737, 0.091, 0.709, f * 0.438)
      hinge(b, m, a, x, 1.354, f * (front - 0.455), 0.624)
      b.ring(m.tracks, s * 0.926, 0.769, f * (front - 0.017), 0.138, 0.048, 'z')
      b.cyl(m.steel, s * 0.926, 0.871, f * (front - 0.02), 0.04, 0.313, 'x', 10)
    }
    const lamp = s * (heavy ? 1.222 : 1.024)
    b.cyl(a, lamp, 1.515, -front + 0.526, 0.182, 0.393, 'z', 20)
    b.cyl(m.glass, lamp, 1.515, -front + 0.32, 0.151, 0.044, 'z', 24)
    b.ring(m.steel, lamp, 1.515, -front + 0.292, 0.163, 0.022, 'z')
    pipe(
      b,
      m.steel,
      [
        [lamp - 0.233, 1.304, -front + 0.26],
        [lamp - 0.198, 1.697, -front + 0.26],
        [lamp, 1.762, -front + 0.269],
        [lamp + 0.202, 1.697, -front + 0.26],
        [lamp + 0.233, 1.306, -front + 0.26],
      ],
      0.018,
    )
    handle(b, a, s * 1.104, 1.91, -1.795, 0.238, 0.148, 'x', 0.036)
    for (let i = 0; i < 2; i++)
      grille(b, m, a, s * 0.775, heavy ? 1.981 : 1.924, 1.663 + i * 0.646, 1.085, 0.571, 9)
    b.cyl(m.soot, s * 0.684, 1.338, rear, 0.16, 0.417, 'z', 18)
    b.ring(m.steel, s * 0.684, 1.338, rear + 0.207, 0.154, 0.033, 'z')
    for (let j = 0; j < 5; j++)
      b.cyl(m.steel, s * (0.15 + j * 0.213), 1.137, rear - 0.037, 0.029, 0.09, 'z', 6)
    if (heavy) {
      for (let j = 0; j < 7; j++)
        spareShoe(b, m, s * (w + 0.049), 1.567, -1.432 + j * 0.222, s * half, 0.216, 0.54)
      b.box(m.steel, s * (w + 0.101), 1.849, -0.765, 0.097, 0.04, 1.719)
      b.plate(a, s * (w + 0.104), 1.561, 0.906, 0.279, 0.474, 1.26)
      for (const z of [0.42, 1.37]) b.box(m.tracks, s * (w + 0.128), 1.563, z, 0.269, 0.507, 0.047)
    }
    // Stowage drums with rolled rims, recessed end caps and retaining bands.
    const length = heavy ? 1.052 : 1.556,
      z = heavy ? 2.29 : 1.869,
      dx = s * (w + 0.181),
      y = 1.662,
      r = heavy ? 0.252 : 0.291
    b.cyl(a, dx, y, z, r, length, 'z', 32, 0xd6d7bc)
    for (const f of sides) {
      const end = z + f * length * 0.5
      b.ring(m.steel, dx, y, end, r - 0.008, 0.014, 'z')
      b.ring(a, dx, y, end, 0.73 * r, 0.013, 'z')
      b.cyl(m.steel, dx, y, z + length * 0.31 * f, r + 0.008, 0.059, 'z', 28)
      b.box(m.steel, dx, y - r, z + length * 0.31 * f, 0.35, 0.065, 0.112)
    }
    b.cyl(m.steel, dx, y + r, z + 0.132, 0.069, 0.037, 'y', 10)
    pipe(
      b,
      m.steel,
      [
        [s * (w + 0.04), 1.728, -1.916],
        [s * (w + 0.156), 1.526, -1.554],
        [s * (w + 0.183), 1.501, -0.161],
        [s * (w + 0.064), 1.775, 0.365],
      ],
      0.031,
    )
  }
  b.plate(a, 0, 0.834, rear - 0.196, 2.01, 0.55, 0.207)
  bedroll(b, m, 0, heavy ? 2.088 : 2.023, rear - 0.588, 1.784, 0.163, false, 0xb6b798)
}

export function guardsTurret(b, m, heavy) {
  const a = m.guards,
    w = heavy ? 1.492 : 1.208
  b.cyl(m.tracks, 0, -0.421, 0, w * 0.945, 0.102, 'y', 44)
  b.cyl(a, 0, -0.361, 0, w * 0.975, 0.085, 'y', 44)
  const shape = heavy
    ? [
        [-0.457, 1.226, 1.359, 0.147, 0.799],
        [-0.37, 1.394, 1.557, 0.184, 0.762],
        [-0.264, 1.477, 1.719, 0.234, 0.744],
        [-0.116, 1.492, 1.823, 0.289, 0.726],
        [0.067, 1.478, 1.839, 0.305, 0.73],
        [0.199, 1.431, 1.814, 0.324, 0.752],
        [0.316, 1.371, 1.75, 0.327, 0.78],
        [0.44, 1.29, 1.596, 0.318, 0.809],
        [0.533, 1.176, 1.47, 0.301, 0.848],
        [0.606, 0.99, 1.344, 0.284, 0.861],
        [0.627, 0.886, 1.277, 0.29, 0.884],
        [0.627, 0, 0, 0.27, 1],
      ]
    : [
        [-0.435, 0.963, 1.123, 0.053, 0.97],
        [-0.361, 1.132, 1.301, 0.159, 0.871],
        [-0.199, 1.206, 1.465, 0.23, 0.872],
        [-0.062, 1.208, 1.568, 0.305, 0.876],
        [0.192, 1.176, 1.566, 0.322, 0.88],
        [0.398, 1.11, 1.462, 0.329, 0.891],
        [0.516, 1.003, 1.322, 0.317, 0.909],
        [0.587, 0.911, 1.217, 0.312, 0.93],
        [0.613, 0.781, 1.08, 0.32, 0.944],
        [0.613, 0, 0, 0.337, 1],
      ]
  casting(b, a, shape, 64)
  if (heavy) {
    casting(
      b,
      m.chalk,
      shape.slice(3, 6).map(([y, x, z, c, p]) => [y, x + 0.008, z + 0.008, c, p]),
      64,
    )
    b.box(m.chalk, 0, 0.633, 0.329, 0.364, 0.019, 2.461)
    b.box(m.chalk, 0, 0.634, 0.23, 1.779, 0.018, 0.32)
  }
  for (const s of sides) {
    if (!heavy) {
      const g = new T.PlaneGeometry(1.356, 0.584, 28, 10),
        p = g.attributes.position
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) + 0.049,
          z = 0.314 - s * p.getX(i)
        const x =
          (1.21 - 0.145 * Math.max(0, y + 0.047) - 0.332 * Math.max(0, y - 0.192)) *
          (1 - Math.abs((z - 0.3) / 1.55) ** 2.28) ** 0.439
        p.setXYZ(i, s * (x + 0.017), y, z)
      }
      g.computeVertexNormals()
      b.add(g, m.insignia, 0, 0, 0, 1, 1, 1)
    } else {
      for (let j = 0; j < 4; j++) {
        const q = 0.552 + j * 0.154
        spareShoe(
          b,
          m,
          s * 1.516 * Math.sin(q) ** 0.73,
          0.02,
          0.31 + 1.855 * Math.cos(q) ** 0.73,
          s * q,
          0.22,
          0.577,
        )
      }
    }
    for (const z of [-0.581, 0.799]) {
      handle(b, a, s * w * 0.698, 0.422, z, 0.224, 0.182, 'z', 0.035)
      b.plate(a, s * w * 0.683, 0.456, z, 0.183, 0.051, 0.315)
    }
    for (const y of heavy ? [-0.206, 0.283] : [-0.21]) {
      pipe(
        b,
        a,
        [
          [s * (w - 0.203), y, -0.791],
          [s * (w + 0.043), y, -0.668],
          [s * (w + 0.089), y, 0.233],
          [s * (w + 0.064), y, 1.018],
          [s * (w - 0.19), y, 1.186],
        ],
        0.024,
        24,
      )
    }
    b.cyl(a, s * 0.401, 0.666, 1.126, 0.176, 0.085, 'y', 20)
    b.cyl(m.steel, s * 0.401, 0.711, 1.126, 0.147, 0.029, 'y', 20)
    b.cyl(a, s * 0.401, 0.748, 1.126, 0.168, 0.049, 'y', 20)
    b.ring(m.steel, s * 0.401, 0.752, 1.126, 0.161, 0.015)
    b.plate(a, s * 0.478, 0.651, -0.532, 0.297, 0.126, 0.179)
    b.box(m.glass, s * 0.478, 0.676, -0.63, 0.184, 0.055, 0.028)
  }
  b.cyl(m.steel, 0.476, 0.637, 0.329, 0.393, 0.085, 'y', 32)
  b.cyl(a, 0.476, 0.69, 0.329, 0.362, 0.046, 'y', 32)
  hinge(b, m, a, 0.476, 0.721, 0.613, 0.217)
  handle(b, a, 0.482, 0.703, 0.263, 0.209, 0.078)
  b.cyl(m.steel, 0.812, 1.38, 0.818, 0.013, 1.964, 'y', 6, 0x918272, 0.216)
  for (let i = 0; i < 6; i++) b.cyl(a, 0.812, 0.584 + i * 0.037, 0.818, 0.078 - i * 0.008, 0.031)
  b.cyl(a, 0, 0.019, heavy ? 2.107 : 1.836, 0.202, 0.184, 'z', 24)
}

export function guardsGun(turret, m, heavy) {
  const a = m.guards,
    pivot = group(turret, 0, 0.016, heavy ? -1.316 : -1.021),
    gun = group(pivot)
  pivot.name = 'pivot'
  gun.name = 'gun'
  const b = new Batch(),
    w = heavy ? 0.791 : 0.617
  b.ball(a, 0, 0, -0.165, w + 0.089, 0.498, 0.447, 0xffffff, 32)
  b.cyl(a, 0, 0, -0.193, 0.476, 2 * w, 'x', 28)
  for (const s of sides) {
    b.cyl(m.steel, s * w, 0, -0.195, 0.267, 0.077, 'x', 20)
    b.ring(a, s * w, 0, -0.195, 0.25, 0.037, 'x')
    b.plate(a, s * (w - 0.093), 0, -0.627, 0.096, 0.528, 0.079)
    b.cyl(m.glass, s * (w - 0.169), 0.104, -0.674, 0.07, 0.081, 'z', 20)
  }
  const r = heavy ? 0.182 : 0.104,
    collar = heavy ? 0.463 : 0.33
  b.cyl(a, 0, 0, -0.656, collar, 0.416, 'z', 36, 0xffffff, 1.108)
  b.cyl(m.steel, 0, 0, -0.882, collar * 0.784, 0.065, 'z', 36)
  b.cyl(a, 0, 0, -0.954, collar * 0.71, 0.172, 'z', 32)
  for (let j = 0; j < 12; j++) {
    const q = (j * TAU) / 12
    b.cyl(m.steel, Math.cos(q) * collar * 0.903, Math.sin(q) * collar * 0.903, -0.876, 0.03, 0.057, 'z', 6)
  }
  b.build(pivot)
  const end = heavy ? 5.18 : 4.51
  b.cyl(a, 0, 0, -(end + 0.79) * 0.5, r, end - 0.79, 'z', 32, 0xffffff, 1.36)
  b.cyl(a, 0, 0, -1.397, r * 1.51, 0.74, 'z', 32)
  b.cyl(m.steel, 0, 0, -1.779, r * 1.436, 0.044, 'z', 32)
  b.cyl(m.soot, 0, 0, -end + 0.116, r * 1.068, 0.327, 'z', 32)
  if (heavy) {
    b.cyl(m.steel, 0, 0, -end + 0.154, 0.235, 0.157, 'z', 32)
    // Two open side ports, dark bore and worn rims read even in silhouette.
    for (let j = 0; j < 3; j++) {
      const z = -end - j * 0.414
      b.cyl(m.soot, 0, 0, z, 0.328 - j * 0.009, 0.153, 'z', 36)
      b.ring(m.steel, 0, 0, z - 0.065, 0.296 - j * 0.009, 0.022, 'z')
      if (j < 2)
        for (const s of sides) {
          b.plate(m.steel, 0, s * 0.236, z - 0.205, 0.403, 0.143, 0.397)
          b.box(m.soot, 0, s * 0.157, z - 0.205, 0.349, 0.016, 0.296)
        }
    }
    b.cyl(m.black, 0, 0, -end - 0.91, 0.194, 0.017, 'z', 36)
    b.ring(m.silver, 0, 0, -end - 0.92, 0.197, 0.012, 'z', 0x9a9081)
    b.ring(m.steel, 0, 0, -end - 0.922, 0.228, 0.022, 'z')
  } else {
    b.cyl(m.black, 0, 0, -end - 0.052, 0.086, 0.021, 'z', 24)
    b.ring(m.steel, 0, 0, -end - 0.062, 0.099, 0.018, 'z')
  }
  b.build(gun)
  group(gun, 0, 0, -end - (heavy ? 0.954 : 0.076)).name = 'muzzle'
}
