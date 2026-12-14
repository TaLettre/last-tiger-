import { Frame, relief } from './scenery.js'
import { section, structure } from './structures.js'
import { lots } from './layout.js'
import { random } from '../core/math.js'

const base = 4.32,
  story = 3.56
const archPoints = [
  [-0.5, 0],
  [-0.5, 1],
  [0.5, 1],
  [0.5, 0],
]
for (let i = 0; i <= 12; i++) {
  const a = (Math.PI * i) / 12
  archPoints.push([Math.cos(a) * 0.364, Math.sin(a) * 0.81])
}
const arch = relief(archPoints)
const cut = relief([
  [-0.5, 0],
  [0.5, 0],
  [0.41, 0.13],
  [0.27, 0.14],
  [0.31, 0.22],
  [0.08, 0.31],
  [0.13, 0.43],
  [-0.16, 0.54],
  [-0.04, 0.65],
  [-0.23, 0.69],
  [-0.23, 0.81],
  [-0.39, 0.86],
  [-0.45, 1],
  [-0.5, 0.94],
])
const tints = [0xdbc9ac, 0xc2c2b4, 0x998272, 0xada296, 0xe4ddc4, 0x928981, 0xc4b7ac]
const char = 0x4f413a

function arcade(f, w, tint, shop) {
  const { m, r } = f.city
  const n = Math.max(1, Math.round(w / 3.92)),
    bay = w / n
  // A blast brings down one or two joined arches. Pier, glazing and lintel
  // remain separate ray targets, so a smaller opening only takes its trim.
  const sections = []
  const sign = shop ? m.shops[Math.floor(r(0, m.shops.length))] : null
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5 - n * 0.5) * bay
    if (i % 2 === 0) {
      const width = Math.min(n - i, 2) * bay
      sections.push(section(f, 'arcade', x + (width - bay) / 2, width, 0, base, 2.24))
    }
    const wall = sections.at(-1)
    for (const s of [-1, 1]) {
      const u = x + s * 0.432 * bay
      wall.piece(u, 0, 0, 0.136 * bay, 2.44, 0.86)
      f.box(m.stone, u, 1.22, 0, bay * 0.136, 2.44, 0.78, tint)
      for (let j = 0; j < 6; j++)
        f.trim(m.stone, u, 0.197 + 0.405 * j, 0.4, bay * 0.135, 0.376, 0.19, j % 2 ? tint : 0xb5a590)
      f.trim(m.stone, u, 0.26, 0.13, bay * 0.158, 0.52, 1, 0x9e9085)
      f.trim(m.stone, u, 2.38, 0.1, bay * 0.161, 0.153, 1, tint)
    }
    wall.piece(x, 2.44, 0, bay, base - 2.44, 1.06)
    f.shape(arch, m.facade, x, 2.44, 0, bay, 1.57, 0.78, tint)
    for (let j = 0; j < 11; j++) {
      const a = ((j + 0.5) * Math.PI) / 11
      f.trim(
        m.stone,
        x + Math.cos(a) * bay * 0.391,
        2.44 + Math.sin(a) * 1.398,
        0.415,
        j === 5 ? 0.39 : 0.288,
        0.386,
        0.206,
        j === 5 ? 0xe0d2b3 : tint,
        a,
      )
    }
    f.box(m.stone, x, 4.132, 0.134, bay, 0.282, 1.14, tint)
    f.trim(m.stone, x, 3.976, 0.297, bay, 0.095, 0.799, 0x8a8271)
    if (sign && i === 0) {
      const sw = Math.min(5.5, w - 0.5)
      f.plane(sign, -w * 0.5 + sw * 0.5 + 0.23, 3.8, 0.73, sw, 0.737, 0xd3c5ac, r(-0.035, 0.035), f.detail)
      f.trim(m.wood, x, 2.62, 1, bay * 0.92, 0.143, 1.48, 0x6a5041, 0, 0.26)
    }
    wall.piece(x, 0, -0.646, bay * 0.728, 2.44, 0.281)
    f.plane(r() < 0.085 ? m.litWindow : m.window, x, 1.71, -0.72, bay * 0.74, 3.63, 0xaba59c)
    f.trim(m.wood, x, 1.62, -0.667, 0.09, 3.25, 0.11, char)
    f.trim(m.wood, x, 2.31, -0.663, bay * 0.74, 0.121, 0.12, char)
    if (r() < 0.68) {
      for (let j = 0; j < 3; j++)
        f.trim(m.wood, x, 0.47 + j * 0.394, -0.487, bay * 0.8, 0.19, 0.08, 0x9f8d71, r(-0.28, 0.36))
    }
    wall.finish()
  }
  return sections.map((a) => a.block)
}

function portal(f, w, tint) {
  const { m } = f.city
  const front = section(f, 'shop', 0, w, 0, base, 1.6)
  const span = w * 0.724
  for (const s of [-1, 1]) {
    const x = s * (span + w) * 0.25
    front.piece(x, 0, 0, (w - span) * 0.5, 2.44, 0.88)
    for (let j = 0; j < 6; j++)
      f.box(m.stone, x, 0.201 + j * 0.407, 0, (w - span) * 0.5, 0.4, 0.917, j % 2 ? tint : 0xb9ac96)
    for (const y of [0.25, 2.31]) f.box(m.stone, x, y, 0, (w - span) * 0.55, 0.31, 1.06, 0xbfae95)
  }
  front.piece(0, 2.44, 0, w, base - 2.44, 0.89)
  f.shape(arch, m.facade, 0, 2.44, 0, w, 1.708, 0.76, tint)
  f.box(m.stone, 0, 4.162, 0.134, w, 0.316, 1.14, tint)
  for (let j = 0; j < 15; j++) {
    const a = ((j + 0.5) * Math.PI) / 15
    f.trim(
      m.stone,
      Math.cos(a) * w * 0.38,
      2.44 + Math.sin(a) * 1.54,
      0.419,
      j === 7 ? 0.55 : 0.32,
      0.515,
      0.234,
      tint,
      Math.atan2(Math.sin(a) * 1.65, Math.cos(a)),
    )
  }
  f.plane(m.window, 0, 3.147, -0.286, span, 1.419, 0x68605b)
  // A recessed timber carriage door with iron straps and a glazed transom.
  for (let i = -2; i <= 2; i++)
    for (let j = 0; j < 2; j++) {
      const x = (i * span) / 5,
        y = j * 1.22
      front.piece(x, y, -0.244, span / 5, 1.22, 0.249)
      f.box(m.wood, x, y + 0.61, -0.244, span / 5, 1.22, 0.229, 0x705c48)
      for (const sign of [-1, 1]) {
        const u = x + (sign * span) / 20
        f.trim(m.wood, u, y + 0.61, -0.105, span * 0.086, 1.071, 0.094, 0x908675)
        f.trim(m.steel, u, y + 0.213, -0.038, 0.062, 0.061, 0.045)
      }
      f.box(m.steel, x, y + 0.187, -0.066, span / 5, 0.084, 0.067, 0x766453)
      if (i === 0) f.box(m.wood, 0, y + 0.61, -0.071, 0.11, 1.22, 0.146, 0x4e3f31)
    }
  return front.finish()
}

function rebar(f, x, y, z) {
  const { m, r } = f.city
  for (let j = 0; j < 3; j++) {
    const a = [x, y, z + j * 0.109],
      b = [x + r(0.29, 0.46), y + r(0.28, 0.94), z + r(-0.22, 0.19)]
    const c = [b[0] + r(0.15, 0.67), b[1] + r(-0.49, 0.35), b[2] + r(-0.21, 0.28)]
    f.beam(m.steel, a, b, 0.045)
    f.beam(m.steel, b, c, 0.043)
  }
}

function brokenEdge(f, x, y, w, level) {
  const { m, r } = f.city
  f.shape(cut, m.brick, x + w * 0.5, y, 0, w, story, 0.421, 0xb49583)
  // A stepped approximation follows the diagonally sheared face.
  for (let k = 0; k < 6; k++) {
    const width = w * (1 - (k + 0.45) / 6)
    f.block(x + width * 0.5, 0, width, 0.42, y + (story * k) / 6, y + (story * (k + 1)) / 6)
    for (let j = 0; j < 3; j++) {
      f.trim(
        j === 2 ? m.stone : m.brick,
        x + width + r(-0.18, 0.18),
        y + (story * (k + 0.33 * j)) / 6,
        0.09,
        r(0.24, 0.57),
        r(0.14, 0.29),
        r(0.32, 0.61),
        j === 2 ? 0xa7947d : 0xc39783,
        r(-0.29, 0.21),
      )
    }
  }
  if (level % 2 === 0) rebar(f, x + w * 0.27, y + story * 0.7, 0.17)
}

function elevation(f, w, level, count, tint, damage, burnt) {
  const { m, r } = f.city,
    y = base + level * story
  const bays = Math.max(2, Math.round(w / 3.46)),
    bay = w / bays
  const missing = damage ? Math.min(bays - 1, Math.floor((((level + 1) * bays) / (count + 1)) * damage)) : 0
  const n = bays - missing,
    pane = bay * 0.49,
    side = (bay - pane) * 0.5
  const corn = level === count - 1 || level === 1
  const walls = []
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * bay - w * 0.5,
      fire = r() < (burnt ? 0.16 : 0.026),
      black = fire || r() < (burnt ? 0.55 : 0.138)
    const color = black ? 0x73665c : tint
    const wall = section(f, 'facade', x, bay, y, story, 1.08)
    // Real returns around the opening. Every stone, mullion and soot layer
    // follows its host part, including decorations in the near-only batch.
    wall.piece(x, y, 0, bay, 0.772, 0.53)
    f.box(m.facade, x, y + 0.386, 0, bay, 0.772, 0.53, tint)
    f.box(m.stone, x, y + 0.756, 0.29, pane + 0.36, 0.162, 0.445, color)
    wall.piece(x, y + 2.854, 0, bay, 0.706, 0.53)
    f.box(m.facade, x, y + 3.207, 0, bay, 0.706, 0.53, tint)
    f.trim(m.stone, x, y + 2.907, 0.331, pane + 0.41, 0.187, 0.308, color)
    if (corn) {
      f.box(m.stone, x, y + 3.456, 0.288, bay, 0.216, 0.477, tint)
      f.trim(m.stone, x, y + 3.22, 0.222, bay, 0.081, 0.346, tint)
    }
    if (black) f.plane(m.plume, x, y + 3.672, 0.295, pane * 2.14, 1.843, 0xffffff, 0, f.detail)
    for (const s of [-1, 1]) {
      const u = x + (s * (bay - side)) / 2
      wall.piece(u, y + 0.772, 0, side, 2.082, 0.53)
      f.box(m.facade, u, y + 1.813, 0, side, 2.082, 0.53, tint)
      f.trim(m.stone, x + s * (pane / 2 + 0.072), y + 1.835, 0.268, 0.144, 2.143, 0.178, color)
    }
    if (fire || r() < 0.33) {
      wall.piece(x, y + 0.772, -0.238, pane, 2.082, 0.04)
      f.plane(fire ? m.litWindow : m.window, x, y + 1.8, -0.238, pane, 2.11, black ? 0xad8677 : 0xe7dfcc)
    }
    if (r() < 0.66) {
      f.trim(m.wood, x, y + 1.83, -0.063, 0.063, 2.133, 0.124, char, r(-0.16, 0.13))
      f.trim(m.wood, x, y + 2.178, -0.074, pane, 0.084, 0.121, char, r(-0.08, 0.08))
    } else if (r() < 0.39)
      f.trim(m.wood, x, y + 1.502, 0.021, pane * 1.17, 0.13, 0.092, 0x605449, r(-0.82, 0.74))
    walls.push(wall.finish())
  }
  if (missing) brokenEdge(f, -w * 0.5 + bay * n, y, bay * 0.875, level)
  if (level === 0 && w > 14) {
    const i = Math.floor(n * 0.39)
    walls[i].attachments = [
      structure(f.at((i + 0.5) * bay - w * 0.5, 0.916), 'balcony', 3.21, base + 0.41, 1.24),
    ]
  }
  return walls
}

function upstairs(f, w, d, count, tint, supports) {
  const { m, r } = f.city,
    burnt = r() < 0.41
  const face = f.at(0, d / 2),
    back = f.at(0, -d / 2, 2)
  const deep = r(0.48, 0.94)
  for (let j = 0; j < count; j++) {
    const y = base + j * story
    f.city.demolition.floor(y)
    // Floors retreat into the section, leaving stairs, partitions and joists.
    const len = w * (1 - (j * 0.38) / count)
    f.box(m.stone, (len - w) / 2, y - 0.116, 0, len, 0.232, d, 0x7c7165)
    f.block((len - w) / 2, 0, len, d, y - 0.232, y, 'floor')
    if (j > 0) {
      f.box(m.brick, -w * 0.247, y + 1.738, 0, 0.31, 3.476, d - 0.2, 0x806255)
      f.block(-w * 0.247, 0, 0.31, d - 0.2, y, y + 3.476)
    }
    for (let i = 0; i < 4; i++) {
      f.trim(
        m.wood,
        len - w / 2 - 1.59,
        y - 0.23,
        (i - 1.5) * d * 0.225,
        r(2.91, 6.14),
        0.245,
        0.195,
        char,
        r(-0.15, 0.08),
      )
    }
    for (let k = 0; k < 14; k++)
      f.trim(
        k % 3 ? m.brick : m.stone,
        r(-0.09, 0.43) * len,
        y + r(0.02, 0.26),
        r(0.18, 0.44) * d,
        r(0.22, 0.56),
        0.191,
        0.314,
        0x9d8977,
        r(-0.55, 0.42),
        r(-0.47, 0.68),
      )
    const faces = [
      elevation(face, w, j, count, tint, deep, burnt),
      elevation(back, w, j, count, tint, 0.32, !burnt),
      elevation(f.at(-w / 2, 0, 3), d, j, count, tint, 0, burnt),
      j < count - 1 ? elevation(f.at(w / 2, 0, 1), d, j, count, tint, 0.72, burnt) : [],
    ]
    if (!j)
      for (let k = 0; k < 4; k++)
        for (const lower of supports[k]) {
          lower.attachments = faces[k].filter(
            (b) => Math.abs(b.x - lower.x) <= lower.hx + 0.28 && Math.abs(b.z - lower.z) <= lower.hz + 0.28,
          )
        }
    if (j === 0 || (j === 1 && count > 3)) {
      const x = w * 0.23
      for (let k = 0; k < 12; k++)
        f.trim(m.stone, x - k * 0.322, y + 0.127 + k * 0.258, d * 0.23, 0.341, 0.226, 1.66, 0x887967)
      f.beam(m.wood, [x + 0.17, y - 0.02, d * 0.23], [x - 3.97, y + 3.14, d * 0.23], 0.21, 1.49, char)
      f.beam(m.steel, [x, y + 0.92, d * 0.32], [x - 2.89, y + 3.35, d * 0.32], 0.059)
      for (let k = 0; k < 10; k += 2)
        f.trim(m.steel, x - k * 0.322, y + 0.63 + k * 0.26, d * 0.32, 0.047, 0.883, 0.048)
    }
  }
  const y = base + count * story,
    rise = r(2.3, 3.71),
    left = -w / 2
  f.city.demolition.floor(y, true)
  const width = w * r(0.27, 0.47)
  for (const sign of [-1, 1]) {
    const run = sign * d * 0.5
    if (sign < 0 || r() < 0.57) {
      f.box(
        m.tracks,
        left + width / 2,
        y + rise / 2,
        run / 2,
        width,
        0.17,
        Math.hypot(run, rise),
        0x675e59,
        0,
        Math.atan(rise / run),
      )
      for (let k = 0; k < 8; k++) {
        const t = (k + 0.5) / 8
        f.block(
          left + width / 2,
          run * t,
          width,
          Math.abs(run) / 8,
          y + rise * (1 - t) - 0.26,
          y + rise * (1 - t) + 0.26,
          'roof',
        )
      }
    }
    for (let j = 0; j < 7; j++) {
      const x = left + w * (j + 0.1) * 0.113
      f.beam(
        m.wood,
        [x, y, run],
        [x + r(-0.34, 0.31), y + rise * (j > 3 ? r(0.25, 1.16) : 1), j > 4 ? run * 0.33 : 0],
        0.159,
        0.193,
        char,
        f.main,
      )
    }
    f.beam(
      m.wood,
      [left, y + rise, 0.03],
      [left + width + 1, y + rise - 0.164, 0.05],
      0.24,
      0.21,
      char,
      f.main,
    )
  }
  f.box(m.brick, left + width * 0.68, y + 1.627, -d * 0.213, 0.86, 3.54, 0.773, 0x806c60)
  f.box(m.stone, left + width * 0.68, y + 3.376, -d * 0.213, 1.041, 0.164, 0.918, 0x847a6d)
  structure(f.at(left, 0, 3), 'gable', d, y, rise)
  rebar(face, left + width, y, 0.014)
}

// Sheared masonry ribs of the surviving stairwell. Discontinuous heights
// are used by rays as well as the rendered brickwork after a collapse.
function spine(f, centre, width, depth, side) {
  const { m } = f.city
  const r = random(Math.round(231 * f.x + 372 * f.z + centre * 701))
  const ribs = Math.max(3, Math.ceil(width / 0.71)),
    step = width / ribs
  for (let j = 0; j < ribs; j++) {
    const t = (j + 0.5) / ribs,
      x = centre + side * (t - 0.5) * width
    const h =
      j === ribs - 1
        ? base
        : Math.floor((1.24 + t * 2.3 + 0.36 * Math.sin(t * 9) + r(-0.42, 0.36)) / 0.19) * 0.19
    const thick = depth * r(0.84, 1)
    f.block(x, 0, step, thick, 0, h, 'core')
    f.box(m.brick, x, h / 2, 0, step, h, thick, j % 3 ? 0xb9a08b : 0x978272)
    for (const sign of [-1, 1]) {
      const z = (sign * thick) / 2
      const height = h * r(0.32, 0.91)
      f.trim(m.facade, x, height / 2, z, step, height, 0.13, 0x968c7b)
      for (const k of [-1, 1]) {
        f.trim(
          m.brick,
          x + step * 0.234 * k,
          h + r(-0.079, 0.121),
          z * 0.95,
          step * 0.54,
          r(0.15, 0.31),
          0.34,
          0xbda89b,
          r(-0.32, 0.32),
        )
      }
      if (r() < 0.31) {
        const bent = [x + 0.13, h + 0.46, z + 0.12]
        f.beam(m.steel, [x, h - 0.14, z], bent, 0.051)
        f.beam(m.steel, bent, [x + r(-0.09, 0.57), h + r(0.62, 1.24), z + r(-0.32, 0.36)], 0.048)
      }
    }
  }
}

function tenement(f, w, d, floors) {
  f.city.demolition.begin(f, w, d)
  const { m, r } = f.city
  const tint = tints[Math.floor(r(0, tints.length))]
  const opening = 6.8
  // Split ground-level cores leave a real passage all the way through.
  // The only solid in the centre is the independently destructible infill.
  const wing = (w - opening) * 0.5
  const supports = [[], [], [], []]
  for (const s of [-1, 1]) {
    const x = s * (w - wing) * 0.5
    // Leave burned-out rooms behind the storefront, not a flush backing box.
    const coreW = Math.max(0.74, wing - 3.5),
      coreD = Math.max(0.86, d - 7.8)
    spine(f, x, coreW, coreD, s)
    for (const t of [-1, 1]) {
      const front = f.at(x, t * d * 0.5, t < 0 ? 2 : 0)
      supports[t > 0 ? 0 : 1].push(...arcade(front, wing, tint, t === 1))
      for (let k = -1; k <= 1; k++)
        front.trim(m.wood, k * 0.94, 1.168, -2.98, 0.176, 2.74, 0.189, 0x4c3b2b, 0.35 + k * 0.19)
    }
    const side = f.at((s * w) / 2, 0, s)
    supports[s < 0 ? 2 : 3].push(...arcade(side, d, tint, false))
  }
  const front = f.at(0, d * 0.5)
  supports[0].push(portal(front, opening, tint))
  f.city.demolition.floor(base - 0.43)
  f.box(m.stone, 0, base - 0.293, -d * 0.5, opening, 0.371, 0.81, tint)
  f.block(0, -d * 0.5, opening, 0.81, base - 0.478, base)
  if (w > 23 && r() < 0.54) {
    structure(front.at(-w / 2 + 1, 1.83), 'column', 0.699, 0, 3.54)
    front.box(m.wood, -w * 0.5 + 2.63, 3.51, 1.2, 5.29, 0.183, 2.318, 0x62564a, 0, 0.083)
  }
  upstairs(f, w, d, floors - 1, tint, supports)
  f.city.demolition.end()
}

// The plot axes alternate. Cross-passages link the long street to a court,
// and broken perimeter walls offer shorter routes out to the next block.
export function neighborhoods(city) {
  const { r, m } = city
  for (const [a, b] of lots)
    for (const [c, d] of lots) {
      if (c < -216 || a === 171) continue
      const x = (a + b) / 2,
        z = (c + d) / 2
      const vertical = Math.abs(x) < 33 || (Math.abs(z) > 33 && r() < 0.52)
      const court = new Frame(city, x, z, vertical ? 1 : 0)
      const w = vertical ? d - c : b - a,
        depth = vertical ? b - a : d - c
      const lane = depth >= 34 ? 11.2 : 9.2
      const thick = (depth - lane) / 2
      for (const s of [-1, 1]) {
        const corner = Math.abs(x) < 33 && Math.abs(z) < 33 && Math.sign(x) === -s
        const offset = corner ? -Math.sign(z) * 8.5 : 0
        const width = w - Math.abs(offset) * 2 - r(0.04, 0.79)
        const f = court.at(offset, s * (depth + lane) * 0.25, s > 0 ? 0 : 2)
        const height = Math.floor(r(3.2, 6.93))
        tenement(f, width, thick, height)
        if (r() < 0.46)
          city.fire(f.X(width * 0.27, thick * 0.55), 0.24, f.Z(width * 0.27, thick * 0.55), r(1.07, 2.19))
        for (let j = 0; j < 3; j++) {
          const px = (j === 0 ? 1 : -1) * (width / 2 - r(1, 3))
          const pz = (j === 1 ? -1 : 1) * (thick / 2 + 0.63)
          city.mounds.push([f.X(px, pz), f.Z(px, pz), r(0.83, 1.81)])
        }
      }
      if (Math.abs(x) > 33 || Math.abs(z) > 33) {
        const sign = r() < 0.5 ? -1 : 1
        const gate = court.at(sign * (w / 2 - 1.14), 0, sign)
        if (r() < 0.32) {
          structure(gate, 'masonry', lane, 0, 2.81)
          for (const k of [-1, 1]) {
            gate.box(m.stone, k * lane * 0.5, 1.51, 0, 0.737, 3.02, 0.815, 0x9e9288)
            gate.block(k * lane * 0.5, 0, 0.737, 0.815, 0, 3.02, 'pier')
          }
        }
      }
    }
}
