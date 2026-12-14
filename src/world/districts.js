import * as T from 'three'
import { Frame, relief } from './scenery.js'
import { banks, bridges } from './layout.js'
import { structure } from './structures.js'
import { TAU } from '../core/math.js'

const vault = relief([
  [-0.5, 0],
  [-0.5, 1],
  [0.5, 1],
  [0.5, 0],
  [0.46, 0],
  [0.42, 0.22],
  [0.33, 0.42],
  [0.21, 0.56],
  [0.1, 0.61],
  [0, 0.63],
  [-0.1, 0.61],
  [-0.21, 0.56],
  [-0.33, 0.42],
  [-0.42, 0.22],
  [-0.46, 0],
])
const ruin = relief([
  [-0.5, 0],
  [0.5, 0],
  [0.4, 0.27],
  [0.46, 0.37],
  [0.26, 0.46],
  [0.15, 0.34],
  [0.04, 0.51],
  [-0.12, 0.53],
  [-0.09, 0.79],
  [-0.4, 1],
  [-0.45, 0.91],
])
function plaza(city) {
  const { m, r } = city
  const f = new Frame(city, -10, -7.6),
    b = f.main
  // Cracked fountain with a missing wedge, a tipped bowl and a dry basin.
  b.cyl(m.stone, f.x, 0.219, f.z, 3.53, 0.438, 'y', 24, 0xa69987)
  b.cyl(m.soot, f.x, 0.448, f.z, 3.09, 0.039, 'y', 24)
  for (let i = 0; i < 18; i++) {
    if (i === 7 || i === 8 || i === 9) continue
    const a = (i * TAU) / 18,
      x = f.x + Math.sin(a) * 3.235,
      z = f.z + Math.cos(a) * 3.235
    b.box(m.stone, x, 0.611, z, 1.129, r(0.43, 0.99), 0.46, 0, a, r(-0.046, 0.046), 0xc7b494)
    city.addBox(x, z, 1, 1, 1.06, 'fountain')
  }
  city.addBox(f.x, f.z, 5.47, 5.47, 0.44, 'fountain')
  for (const [y, rad, h, taper] of [
    [0.56, 1.36, 0.33, 0.89],
    [1.29, 0.775, 1.16, 0.72],
    [2, 1.237, 0.56, 1.429],
    [2.41, 0.354, 0.32, 0.63],
  ]) {
    b.cyl(m.stone, f.x, y, f.z, rad, h, 'y', 18, 0x988979, taper)
  }
  city.addBox(f.x, f.z, 1.81, 1.81, 2.57, 'fountain')
  city.mounds.push([f.x + 1, f.z + 2, 1.71])
  // Twin piers and a partly fallen arch frame the boulevard.
  const a = new Frame(city, 0, -23)
  for (const sign of [-1, 1]) {
    const x = sign * 7.96
    a.block(x, 0, 4.58, 5, 0, 11.9, 'monument')
    for (let i = 0; i < 16; i++)
      a.box(m.stone, x, i * 0.748 + 0.374, 0, 4.496, 0.737, 4.77, i % 3 ? 0xbaa990 : 0xa49784)
    for (const y of [0.475, 1.071, 8.89, 11.59]) a.box(m.stone, x, y, 0, 5.19, y < 1 ? 0.95 : 0.405, 5.29)
    for (const s of [-1, 1]) {
      for (const t of [-1, 1])
        b.cyl(m.stone, x + 1.429 * t, 5, -23 + s * 2.492, 0.446, 7.6, 'y', 14, 0xcabaac, 0.872)
      a.box(m.tracks, x, 5.46, s * 2.432, 1.83, 4.93, 0.103, 0xb7a181)
    }
    for (let i = 0; i < (sign === 1 ? 5 : 3); i++) {
      const t = (i + 0.5) * 0.244
      const px = sign * Math.cos(t) * 6.357,
        y = 8.91 + Math.sin(t) * 6.357
      a.box(m.stone, px, y, 0, 1.87, 1.512, 4.93, 0xc4b8a7, sign * t)
      a.block(px, 0, 1.43, 4.8, y - 0.74, y + 0.74, 'monument')
    }
    a.shape(ruin, m.brick, x, 11.74, 0, 4.439, sign > 0 ? 4.42 : 2.571, 4.36, 0x91796a)
  }
  a.box(m.stone, 7.83, 15.63, 0, 5.23, 0.535, 5.49, 0x988b75, -0.087)
  city.fire(-8.1, 0.18, -19.2, 1.66)
}

function canal(city) {
  const { m, scene } = city,
    [west, east] = banks
  const water = m.road.clone()
  water.color.setHex(0x4e6263)
  water.roughness = 0.29
  water.metalness = 0.47
  water.bumpMap = m.stone.bumpMap
  water.roughnessMap = water.metalnessMap = water.map = null
  water.bumpScale = 0.095
  water.envMapIntensity = 1.46
  const river = new T.Mesh(new T.PlaneGeometry(east - west, 560, 1, 1).rotateX(-Math.PI / 2), water)
  const { uv } = river.geometry.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 58)
  river.position.set(189, -2.22, 0)
  river.receiveShadow = true
  scene.add(river)
  for (const x of banks) {
    const sign = x === west ? -1 : 1
    for (let z = -275; z < 275; z += 2) {
      const f = new Frame(city, x, z)
      f.box(m.brick, sign * 0.18, -1.51, 0, 0.49, 3.022, 2, 0x786655)
      if (bridges.some((center) => Math.abs(z - center) < 8)) continue
      f.box(m.stone, sign * 0.19, 0.468, 0, 0.66, 0.944, 1.991, 0x958b7d)
      f.box(m.stone, sign * 0.19, 0.987, 0, 0.852, 0.137, 1.995, 0xb9ab99)
      f.block(sign * 0.19, 0, 0.66, 2, 0, 1.061, 'quay')
      if (z % 10 === 0) {
        f.box(m.stone, sign * 0.19, 0.65, 0, 0.889, 1.33, 0.74, 0x928979)
        f.main.cyl(m.steel, x + 0.19 * sign, 1.53, z, 0.237, 0.429, 'y', 10)
      }
    }
  }
  for (const z of bridges) {
    const f = new Frame(city, 189, z)
    f.box(m.stone, 0, -0.29, 0, 22, 0.537, 16, 0x807869)
    for (const sign of [-1, 1]) {
      f.shape(vault, m.brick, 0, -3, sign * 7.57, 22, 2.97, 0.81, 0x92816e)
      f.box(m.stone, 0, 0.239, sign * 7.624, 22, 0.507, 0.71, 0xa0988d)
      f.box(m.stone, 0, 1.098, sign * 7.624, 22, 0.179, 0.687, 0xada593)
      f.block(0, sign * 7.624, 22, 0.74, 0, 1.193, 'parapet')
      for (let i = -14; i <= 14; i++) {
        const x = i * 0.756
        if (i % 7 === 0) {
          f.box(m.stone, x, 0.731, sign * 7.624, 0.91, 1.5, 0.92, 0xa69988)
          f.box(m.stone, x, 1.451, sign * 7.624, 1.07, 0.167, 1.082, 0x9b907c)
        } else f.main.cyl(m.stone, x + 189, 0.748, z + sign * 7.624, 0.155, 0.593, 'y', 7, 0xb2a28f, 0.69)
      }
    }
    city.place('wall', 176, z - 3.47, true)
    city.place('bag', 202.3, z + 4.07, true)
    city.place('hedgehog', 195, z - 5.31)
    city.place('lamp', 179, z + 6.78)
    city.place('lamp', 199, z - 6.78)
    city.fire(202, 0.15, z - 6.72, 1.71)
    structure(f.at(-18.13, 6.29), 'hut', 5, 0, 3.44)
  }
}

function wagon(f, open) {
  const { m } = f.city
  f.block(0, 0, 12, 3.12, 0, open ? 2.47 : 4.336, 'wagon')
  f.box(m.tracks, 0, 0.846, 0, 11.91, 0.469, 3.06)
  for (const s of [-1, 1]) {
    for (const t of [-4.74, -3.296, 3.296, 4.74]) {
      f.main.cyl(m.steel, f.x + t, 0.456, f.z + s * 0.856, 0.432, 0.26, 'z', 14)
      f.box(m.soot, t, 0.693, s * 1.098, 0.91, 0.48, 0.186)
    }
    for (let j = 0; j < (open ? 5 : 11); j++)
      f.box(m.wood, 0, 1.216 + j * 0.264, s * 1.397, 11.64, 0.248, 0.146, open ? 0x735745 : 0x7e4d3c)
    for (let k = -4; k <= 4; k++)
      f.box(m.steel, k * 1.45, open ? 1.71 : 2.47, s * 1.505, 0.123, open ? 1.429 : 2.893, 0.146)
    for (const k of [-1, 1])
      f.box(
        m.steel,
        k * 3.679,
        open ? 1.717 : 2.49,
        s * 1.524,
        0.112,
        open ? 4.411 : 5.082,
        0.137,
        0x846958,
        k * (open ? 1.267 : 1.022),
      )
    f.box(m.wood, s * 5.71, open ? 1.71 : 2.476, 0, 0.189, open ? 1.33 : 2.91, 2.86, 0x633f32)
    if (!open) {
      f.box(m.tracks, 0, 4.083, s * 0.761, 12.113, 0.152, 1.609, 0x947e6d, 0, s * 0.23)
      f.box(m.wood, 0.532, 2.473, s * 1.586, 2.518, 2.739, 0.143, 0x775844)
    }
  }
  if (open)
    for (let j = 0; j < 9; j++) f.box(m.wood, j - 4, 2, 0.253, 0.84, 1.68, 1.71, 0x6e6150, j * 0.041)
}

function warehouse(f) {
  const { m, demolition } = f.city
  demolition.begin(f, 30, 12)
  for (const s of [-1, 1]) {
    const end = f.at(s * 15, 0, s)
    const gable = structure(end, 'gable', 12, 6, 3.59)
    for (const k of [-3, 3]) {
      structure(end.at(k, 0), 'masonry', 6, 0, 6).attachments = [gable]
    }
  }
  for (let x = -15; x <= 15; x += 5) {
    if (Math.abs(x) === 15 || Math.abs(x) === 5)
      for (const sign of [-1, 1]) {
        f.box(m.steel, x, 3, sign * 5.84, 0.324, 6, 0.327)
        f.block(x, sign * 5.84, 0.32, 0.32, 0, 6, 'girder')
      }
  }
  for (const x of [-12.5, -7.5, 7.5, 12.5]) {
    structure(f.at(x, -5.86, 2), 'masonry', 5, 0, 5.4)
    structure(f.at(x, 5.86), 'masonry', 5, 0, 2.58)
  }
  structure(f.at(0, 5.86), 'masonry', 9.68, 0, 4.12)
  for (let x = -15; x <= 15; x += 5) {
    demolition.floor(5.91, true, f.X(x, 0), f.Z(x, 0))
    for (const sign of [-1, 1]) {
      f.beam(m.steel, [x, 5.92, 5.84 * sign], [x, 8.52, 0], 0.243, 0.263, 0x776356, f.main)
      if (x < 0) {
        f.box(m.tracks, x + 2.48, 7.24, sign * 2.935, 5.062, 0.186, 6.413, 0x978372, 0, sign * 0.421)
        for (let k = 0; k < 7; k++) {
          const z = ((k + 0.5) * 5.86) / 7,
            y = 8.55 - 0.447 * z
          f.block(x + 2.48, z * sign, 5.06, 5.86 / 7, y - 0.26, y + 0.26, 'roof')
        }
      } else if (x < 15) f.beam(m.wood, [x, 6.51, sign * 4.71], [x + 4.75, 4.721, sign * 4.76], 0.16, 0.164)
    }
    f.box(m.steel, x, 5.91, 0, 0.24, 0.198, 12)
  }
  demolition.end()
  f.city.fire(f.x + 12, 0.12, f.z + 7, 1.542)
}

function yard(city) {
  const { m } = city
  for (const z of [-230, -242, -253]) {
    for (let x = -269; x <= 269; x += 2) {
      if ((x > 176 && x < 202) || Math.abs(x) < 12) continue
      const b = city.scenery.batch(x, z, 'ground')
      b.box(m.wood, x, 0.053, z, 0.287, 0.137, 3.37, 0, 0, 0, 0x756455)
      for (const s of [-1, 1]) b.box(m.steel, x, 0.146, z + s * 0.858, 2, 0.129, 0.137)
    }
    const positions =
      z === -230
        ? [-187, -125, -46, 37, 119, 224]
        : z === -242
          ? [-141, -92, -76, 56, 98, 142, 259]
          : [-114, -29, 42, 129]
    for (const x of positions) wagon(new Frame(city, x, z), x % 3 === 0)
  }
  for (const x of [-192, -62, 79, 231]) warehouse(new Frame(city, x, -260))
  for (const x of [-155, -34, 67, 151, 247]) {
    const f = new Frame(city, x, -239)
    for (const s of [-1, 1]) {
      f.block(0, s * 11, 1.11, 1.11, 0, 12, 'gantry')
      f.box(m.steel, 0, 6, s * 11, 0.81, 12, 0.81, 0x786151)
      f.beam(m.steel, [0, 8, s * 11], [0, 11.55, s * 7], 0.27, 0.29)
    }
    for (const y of [11, 12.6]) f.box(m.steel, 0, y, 0, 1.123, 0.21, 26)
    for (let j = -10; j <= 10; j++)
      f.box(m.steel, 0, 11.78, j * 1.192, 0.186, 2, 0.177, 0x947463, 0, j % 2 ? 0.63 : -0.63)
    f.box(m.tracks, 0, 12.81, 3, 2.176, 1.269, 3.734)
    f.box(m.steel, 0, 9.73, 3, 0.158, 4.38, 0.17)
    city.fire(x - 2, 0.15, -231, 2.37)
    city.place('bag', x + 2, -223)
  }
}

function boundaries(city) {
  const { m, r } = city
  for (let side = 0; side < 4; side++) {
    const front = new Frame(city, 0, 0, side)
    for (let i = -17; i <= 17; i++) {
      const f = front.at(i * 16, 282, 2)
      const h = r(12, 26)
      f.block(0, 0, 16, 14, 0, h, 'perimeter')
      f.box(m.brick, 0, 3, 6, 16, 6, 2, 0x837264)
      f.box(m.facade, 0, h * 0.5, -4, 16, h, 3, 0x776960)
      for (let j = 0; j < 5; j++) {
        const x = j * 3.2 - 6.4,
          y = h * r(0.63, 1.18)
        f.box(m.facade, x, y * 0.5, 5, 1.76, y, 1.37, 0x918780)
        for (let k = 6; k < y; k += 3.49) {
          f.box(m.brick, x, k, 5, 3.21, 1.23, 1.24, 0xa39589)
          f.trim(m.stone, x, k + 0.46, 5.78, 3.23, 0.22, 0.379, 0x978975)
        }
        f.shape(ruin, m.brick, x, y - 0.43, 5, 3.2, r(1, 4.5), 1.34, 0xa8958a)
        f.beam(
          m.wood,
          [x, y - 1, 4],
          [x + r(-1.73, 1.21), y + r(1, 6), 3.631],
          0.236,
          0.231,
          0x3d3630,
          f.main,
        )
      }
      for (let j = 0; j < 9; j++) {
        f.box(
          j % 3 ? m.brick : m.stone,
          r(-7.4, 7.4),
          r(0.08, 1.7),
          r(6.3, 7.47),
          r(0.83, 4.67),
          r(0.89, 2.81),
          2.76,
          0x786e63,
          r(-0.91, 0.75),
        )
      }
      if (i % 2 === 0) {
        city.fire(f.X(0, 9), 0.12, f.Z(0, 9), r(2.7, 4.2))
        city.mounds.push([f.X(2, 9), f.Z(2, 9), 2.33])
      }
    }
  }
}
export function districts(city) {
  plaza(city)
  canal(city)
  yard(city)
  boundaries(city)
}
