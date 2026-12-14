import { Frame, Slots } from './scenery.js'
import { streets, inRiver } from './layout.js'
import { TAU } from '../core/math.js'

function truck(f) {
  const { m } = f.city
  f.block(0, 0, 2.526, 6.55, 0, 1.946, 'truck')
  f.block(0, -1.42, 2.373, 1.766, 1.945, 2.768, 'truck')
  f.box(m.tracks, 0, 0.749, 0, 2.114, 0.311, 6.38, 0x69594b)
  f.box(m.soot, 0, 1.314, -2.58, 1.89, 0.877, 1.52)
  f.box(m.tracks, 0, 1.438, -1.32, 2.381, 1.095, 1.66)
  f.box(m.steel, 0, 2.782, -1.31, 2.439, 0.165, 1.762, 0x76604e, 0.054)
  f.box(m.wood, 0, 1.129, 1.379, 2.395, 0.141, 3.887, 0x6d5c49)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) f.box(m.steel, s * 1.087, 2.266, -1.32 + t * 0.76, 0.107, 0.915, 0.13)
    for (let i = 0; i < 4; i++)
      f.box(m.wood, s * 1.155, 1.296 + i * 0.216, 1.426, 0.113, 0.18, 3.741, 0x796553, i * 0.042)
    for (let k = 0; k < 5; k++) f.box(m.steel, s * 1.201, 1.614, k * 0.925 - 0.471, 0.063, 1.117, 0.097)
    for (const z of [-2.278, 1.338, 2.532]) {
      const p = f.vec(s * 1.092, 0.493, z),
        axis = f.s ? 'z' : 'x'
      f.main.cyl(m.soot, p.x, p.y, p.z, 0.51, 0.352, axis, 16)
      f.main.cyl(m.steel, p.x, p.y, p.z, 0.294, 0.384, axis, 12, 0x876f5b)
    }
  }
  for (let i = -5; i <= 5; i++) f.trim(m.steel, i * 0.151, 1.31, -3.366, 0.043, 0.752, 0.055)
  f.city.fire(f.X(0.308, -1.7), 1.19, f.Z(0.308, -1.7), 1.28)
}
function wreck(f) {
  const { m } = f.city
  f.block(0, 0, 3.29, 2.26, 0, 1.721, 'wreck')
  for (const s of [-1, 1]) {
    const p = f.vec(s * 1.41, 0.741, 0),
      axis = f.s ? 'z' : 'x'
    f.main.cyl(m.tracks, p.x, p.y, p.z, 0.766, 0.29, axis, 16)
    f.main.cyl(m.steel, p.x, p.y, p.z, 0.571, 0.369, axis, 12)
    f.beam(m.steel, [s * 0.68, 0.83, 0], [s * 1.78, 0.143, 2.67], 0.218, 0.168)
  }
  f.box(m.tracks, 0, 0.887, 0, 2.329, 0.413, 0.414)
  f.box(m.steel, 0, 1.304, -0.396, 2.36, 1.11, 0.182, 0x7b6655, 0.164)
  f.box(m.soot, 0, 1.16, -1.5, 0.293, 0.27, 3.514, 0x736554, 0, -0.287)
  f.city.mounds.push([f.x, f.z, 1.33])
}

function shelter(f) {
  const { m } = f.city
  f.block(0, 0, 5.978, 4.132, 0, 3.23, 'shelter')
  f.box(m.stone, 0, 0.896, 0, 5.979, 1.793, 4.12, 0x837e76)
  f.box(m.stone, 0, 2.843, 0, 6.417, 0.79, 4.55, 0x726b61)
  f.box(m.black, 0, 2.104, 0, 5.12, 0.68, 3.415)
  for (const sign of [-1, 1]) {
    f.box(m.stone, sign * 2.407, 2.076, 0, 1.157, 0.833, 4.106, 0x908579)
    f.box(m.steel, sign * 1.144, 2.128, 2, 0.096, 0.67, 0.107)
  }
}
function lime(f) {
  const { m, r } = f.city
  const b = f.main,
    x = f.x,
    z = f.z
  const tree = f.block(0, 0, 0.53, 0.53, 0, 4.76, 'tree')
  b.owner = new Slots()
  Object.assign(tree, { obj: b.owner, breakable: true, tier: 1, hp: 1 })
  f.city.covers.push(tree)
  b.cyl(m.wood, x, 2.584, z, 0.323, 5.178, 'y', 8, 0x544a43, 0.5)
  for (let i = 0; i < 6; i++) {
    const angle = (i * TAU) / 6,
      bend = r(1.2, 2.51)
    const tip = [Math.sin(angle) * bend, r(5.3, 8.48), Math.cos(angle) * bend]
    f.beam(m.wood, [0, r(3.1, 4.7), 0], tip, 0.137, 0.161, 0x483e36, b)
    for (let k = 0; k < 4; k++) {
      const end = [tip[0] + r(-1.26, 1.26), tip[1] + r(0.375, 2.16), tip[2] + r(-1.26, 1.26)]
      f.beam(m.wood, tip, end, 0.063, 0.07, 0x4f4334, b)
      for (let j = 0; j < 3; j++)
        f.beam(
          m.wood,
          end,
          [end[0] + r(-0.58, 0.58), end[1] + r(0.14, 0.95), end[2] + r(-0.58, 0.58)],
          0.029,
          0.035,
          0x504031,
        )
    }
  }
  b.owner = null
}
export function streetLife(city) {
  const { r, place } = city
  // Sparse street trees and burned vehicles leave a continuous central lane.
  for (const z of [-246, -197, -181, -138, -92, -71, -42, 31, 77, 94, 123, 146, 182, 207, 237, 251]) {
    for (const sign of [-1, 1]) {
      const x = sign * 10.47
      lime(new Frame(city, x, z + sign * 1.637))
      if (r() < 0.6) place('lamp', x, z + 5.6)
    }
  }
  for (const z of [-183, -124, 133, 231]) shelter(new Frame(city, z % 2 ? 8.5 : -8.5, z, 1))
  for (const [x, z, t] of [
    [-35, 59, 1],
    [59, -33, 0],
    [-11, -86, 0],
    [11, 192, 0],
    [-113, -77, 0],
    [-188, 113, 1],
    [129, 168, 1],
    [245, -113, 1],
    [-172, -221, 1],
    [156, 72, 0],
    [-24, -156, 1],
    [-72, 211, 1],
  ])
    truck(new Frame(city, x, z, t))
  for (const [x, z] of [
    [9, -11],
    [-44, 5],
    [77, -60],
    [114, 79],
    [-88, -102],
    [-210, -33],
    [139, -211],
    [7, 166],
    [-8, -206],
    [235, -48],
  ])
    wreck(new Frame(city, x, z, 1))
  for (const z of [-193, -82, 32, 134, 202]) place('kiosk', z > 100 ? -10.1 : 10.1, z)
  for (const z of [-145, -97, 84, 144]) place('fence', -6.6, z)
  for (const z of [-242, -161, -104, -36, 44, 97, 157, 211, 260]) {
    place('sign', z % 2 ? -9.36 : 9.36, z)
  }
  // Cross streets carry debris on alternating pavements, with open junctions.
  for (const u of streets)
    for (let i = 0; i < streets.length - 1; i++) {
      const mid = (streets[i] + streets[i + 1]) * 0.5
      for (const t of [0, 1]) {
        if (t && u === 0) continue
        const x = t ? u : mid,
          z = t ? mid : u
        if (Math.max(Math.abs(x), Math.abs(z)) < 104 || z <= -216 || (x > 161 && x < 217)) continue
        const sign = (i + (u < 0 ? 1 : 0) + t) % 2 ? 1 : -1
        const f = new Frame(city, x, z, t)
        const kind = ['wire', 'crate', 'bag', 'fence', 'hedgehog', 'bag', 'kiosk'][Math.floor(r(0, 7))]
        const dist = kind === 'kiosk' ? 6.6 : r(2.7, 5.84)
        place(kind, f.X(2, dist * sign), f.Z(2, dist * sign), !t)
        const px = f.X(-9, -6.76 * sign),
          pz = f.Z(-9, -6.76 * sign)
        place(i % 3 ? 'lamp' : 'sign', px, pz, !!t)
        if (r() < 0.42 && !inRiver(px, pz)) city.fire(px - 1.45, 0.16, pz + 1.54, r(0.97, 2.24))
        city.mounds.push([f.X(7, 5.7 * sign), f.Z(7, 5.7 * sign), 1.06])
      }
    }
}
