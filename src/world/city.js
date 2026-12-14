import * as T from 'three'
import { buildings, monuments } from './architecture.js'
import { Batch } from '../assets/geometry.js'
import { random, v3, TAU } from '../core/math.js'

import { BlockGrid, Veils } from './grid.js'
import { Slots, Scenery } from './scenery.js'
import { restore } from './structures.js'
import { streetLife } from './streets.js'
import { districts } from './districts.js'
import { pavement } from './pavement.js'
import { inRiver } from './layout.js'
import { Demolition } from './collapse.js'

function tram(world, x, z, angle = 0) {
  const { scene, m } = world,
    b = new Batch()
  for (let i = -5; i <= 5; i++) {
    const offset = i * 1.054
    world.addBox(
      x + Math.sin(angle) * offset,
      z + Math.cos(angle) * offset,
      2.76 + Math.abs(angle),
      1.081,
      3.71,
      'tram',
    )
  }
  b.box(m.tracks, x, 0.599, z, 2.147, 0.68, 11.08)
  b.box(m.solid, x, 1.415, z, 2.628, 1.24, 11.48, 0, 0, 0, 0x702f21)
  b.box(m.steel, x, 1.94, z, 2.68, 0.17, 11.529)
  b.box(m.tracks, x, 3.532, z, 2.776, 0.302, 11.838)
  b.box(m.soot, x, 3.753, z, 1.983, 0.178, 9.188)
  for (const s of [-1, 1]) {
    for (let j = -5; j <= 5; j++)
      b.box(m.tracks, x + s * 1.297, 2.692, z + j * 1.115, 0.114, 1.524, 0.102, 0, 0, 0.022 * j)
    for (let j = -2; j <= 2; j++) b.box(m.steel, x + j * 0.596, 2.693, z + s * 5.698, 0.09, 1.459, 0.093)
    b.box(m.wood, x, 3.169, z + s * 5.754, 2.609, 0.479, 0.093)
    b.plane(m.tram, x, 3.195, z + s * 5.804, 1.564, 0.433, 0, s < 0 ? Math.PI : 0)
    b.cyl(m.steel, x, 1.285, z + s * 5.785, 0.272, 0.262, 'z')
    for (const t of [-1, 1]) {
      b.cyl(m.steel, x + s * 0.987, 0.439, z + t * 3.36, 0.433, 0.269, 'x')
      b.box(m.wood, x + s * 0.915, 2.209, z + t * 1.48, 0.413, 0.391, 2.121)
      b.box(m.steel, x + s * 0.44, 4.403, z + t * 1.29, 0.053, 2.968, 0.076, t * 1.125)
      b.box(m.steel, x + s * 0.44, 5.625, z + t * 1.29, 0.053, 2.968, 0.076, -t * 1.125)
    }
  }
  const car = b.build()
  for (const mesh of car.children) mesh.geometry.translate(-x, 0, -z)
  car.rotation.y = angle
  car.rotation.z = angle * 0.31
  car.position.set(x, 0.03, z)
  scene.add(car)
  world.trams.push({x,z,angle,car})
  world.fire(x + 0.9, 0.94, z - 2, 1.5)
}

function streets(world) {
  const { scene, m, r } = world,
    b = new Batch(true)
  for (const s of [-1, 1]) {
    for (let j = -27; j < 27; j++) {
      const z = j * 10 + 5,
        shift = j === 2 && s === -1 ? 0.49 : j % 9 === 4 ? -0.68 : 0
      for (const t of [-1, 1]) {
        const x = s * 4.59 + t * 0.762
        const b = world.scenery.batch(x, z, 'ground')
        for (let k = -4.5; k < 5; k++)
          if (t === 1) b.box(m.wood, x - 0.762, 0.012, z + k, 2.37, 0.039, 0.231, 0, 0.03, 0, 0x6a594b)
        b.box(m.steel, x + shift * 0.5, 0.024, z, 0.158, 0.037, 10.026, 0, shift * 0.1)
        b.box(m.silver, x + shift * 0.5, 0.051, z, 0.075, 0.032, 10.026, 0, shift * 0.1)
        for (let k = -4; k <= 4; k += 2)
          b.box(m.steel, x + shift * (k / 10 + 0.5), 0.031, z + k, 0.36, 0.031, 0.18)
      }
    }
    for (const x of [10.3, 46.4, 61.3, 100.6])
      for (let z = -100; z <= 100; z += 2) {
        if (Math.abs(z) < 11 || Math.abs(Math.abs(z) - 54) < 7) continue
        const shade = r() < 0.5 ? 0x9f9c90 : 0x827e71
        b.box(m.stone, s * x, 0.066, z, 0.359, 0.161, 1.986, 0, 0, 0, shade)
        b.box(m.stone, z, 0.074, s * x, 1.986, 0.159, 0.369, 0, 0, 0, shade)
      }
  }
  // Low, scattered masonry and larger accumulations along pavement edges.
  function stones(x, z, n, scale) {
    const rubble = world.scenery.batch(x, z, 'ground')
    for (let i = 0; i < n; i++) {
      const a = r(0, TAU),
        d = Math.sqrt(r()),
        w = scale * r(0.035, 0.386) * (1.25 - d * 0.66)
      const dx = x + Math.cos(a) * d * 3.7,
        dz = z + Math.sin(a) * d * 2.7
      const lift = scale > 1.4 ? Math.pow(1 - d, 2) * scale * 0.085 : 0
      rubble.box(
        r() < 0.47 ? m.stone : m.brick,
        dx,
        lift + w * 0.13,
        dz,
        w * 1.46,
        w * r(0.5, 0.94),
        w * r(0.6, 1.77),
        r(-0.51, 0.51),
        a,
        r(-0.59, 0.59),
        r() < 0.5 ? 0xbba999 : 0x8d8275,
      )
    }
    if (scale > 1) b.plane(m.shade, x, 0.019, z, 10, 7, -Math.PI / 2)
  }
  for (let i = 0; i < 275; i++) {
    let x = r(-108, 108),
      z = r(-108, 108)
    if (i < 145) {
      x = [-99, -62, -46, -11, 11, 46, 62, 99][Math.floor(r(0, 8))]
      if (r() < 0.5) [x, z] = [z, x]
    }
    stones(x, z, i < 145 ? 46 : 17, i < 145 ? r(1.17, 2.25) : 0.749)
  }
  for (const [x, z, size] of [
    [-2, 50.3, 0.55],
    [-3.7, 56.5, 0.752],
    [-6, 54, 0.67],
    [3.8, 50, 1.28],
    [5, 59, 2.22],
    [1.4, 61, 1.63],
    [7, 54, 1.05],
    [-8, 60, 1.21],
  ]) {
    stones(x, z, 72, size)
  }
  for (let i = 0; i < 25; i++) {
    const x = i < 4 ? r(-13, 13) : r(-83, 83),
      z = i < 4 ? r(-12, 12) : r(-87, 87),
      size = r(1.34, 3.84)
    world.pits.push({ x, z, size })
    for (let j = 0; j < 26; j++) {
      const a = (j / 26) * TAU
      b.box(
        m.stone,
        x + size * Math.cos(a),
        0.08,
        z + size * Math.sin(a),
        size * 0.27,
        r(0.09, 0.38),
        size * 0.29,
        r(-0.35, 0.29),
        -a,
        r(-0.47, 0.12),
        0x796857,
      )
    }
  }
  pavement(world)
  for (const [x, z, s] of world.mounds) {
    if (inRiver(x, z)) continue
    const mound = world.scenery.batch(x, z, 'ground')
    mound.plane(m.shade, x, 0.023, z, 6 * s, 4 * s, -Math.PI / 2)
    for (let i = 0; i < 38; i++) {
      const angle = r(0, TAU),
        d = r(),
        size = (1 - 0.75 * d) * s
      const rad = d * 2.462 * s
      const lift = (1 - d) ** 2 * s * 0.55
      mound.box(
        i % 3 ? m.brick : m.stone,
        x + Math.sin(angle) * rad,
        lift,
        z + Math.cos(angle) * rad,
        r(0.29, 0.74) * size,
        r(0.21, 0.49) * size,
        r(0.29, 0.61) * size,
        r(-0.7, 0.7),
        angle,
        r(-0.493, 0.55),
        0x997f69,
      )
    }
  }
  b.build(scene, false)

  tram(world, 4.59, 23)
  tram(world, -4.59, -58, 0.134)
  tram(world, 5.91, -156, -0.24)
  tram(world, -5.84, 116, 0.225)
  tram(world, 6.12, 212, -0.132)
}

function coverModel(m, type) {
  const b = new Batch()
  if (type === 'lamp') {
    b.cyl(m.steel, 0, 0.52, 0, 0.228, 1.04, 'y', 10, 0xffffff, 0.69)
    b.cyl(m.steel, 0, 3.041, 0, 0.122, 5.5, 'y', 10, 0xffffff, 0.498)
    for (const h of [0.214, 1.02, 4.76, 5.77, 6.53])
      b.cyl(m.steel, 0, h, 0, h === 0.214 ? 0.29 : 0.202, 0.099)
    b.cyl(m.glass, 0, 6.131, 0, 0.279, 0.844, 'y', 6, 0xffffff, 1.236)
    b.cyl(m.steel, 0, 6.677, 0, 0.476, 0.306, 'y', 6, 0xffffff, 0.244)
    b.cyl(m.steel, 0, 6.927, 0, 0.075, 0.39, 'y', 6)
    for (const s of [-1, 1]) b.box(m.steel, s * 0.197, 6.139, 0, 0.047, 0.869, 0.44, 0, 0, -s * 0.083)
  } else if (type === 'fence') {
    for (const x of [-1.84, 0, 1.84]) b.box(m.wood, x, 0.87, 0, 0.183, 1.74, 0.177)
    for (const y of [0.37, 1.13]) b.box(m.wood, 0, y, 0, 4.4, 0.145, 0.109)
    for (let j = -6; j <= 6; j++)
      b.box(m.wood, j * 0.333, 0.781, 0.128, 0.219, 1.56, 0.096, 0, 0, j * 0.018, 0xba9466)
  } else if (type === 'wire') {
    for (const x of [-1.7, 0, 1.7])
      for (const s of [-1, 1]) b.box(m.steel, x, 0.644, 0, 0.12, 1.726, 0.12, s * 0.65)
    for (const y of [0.344, 0.833, 1.061]) b.box(m.steel, 0, y, 0, 4.217, 0.037, 0.033)
    for (let j = -5; j <= 5; j++) b.ring(m.steel, j * 0.361, 0.616, 0, 0.54, 0.021, 'x')
  } else if (type === 'sign') {
    b.cyl(m.steel, 0, 1.693, 0, 0.065, 3.386, 'y', 8)
    b.plane(m.signs[0], 0.472, 3.121, 0, 2.21, 0.387)
    b.plane(m.signs[1], 0, 2.672, -0.547, 2.19, 0.393, 0, Math.PI / 2)
  } else if (type === 'pole') {
    b.cyl(m.steel, 0, 4.4, 0, 0.088, 8.8, 'y', 8)
    b.box(m.steel, 0, 7.9, 0, 4.19, 0.09, 0.09)
    for (const s of [-1, 1]) b.box(m.steel, s * 0.785, 7.43, 0, 1.86, 0.064, 0.07, 0, 0, s * 0.539)
  } else if (type === 'kiosk') {
    b.box(m.wood, 0, 0.621, 0, 2.74, 1.242, 2.06, 0x625a4c)
    for (const s of [-1, 1]) {
      b.box(m.wood, 1.286 * s, 1.84, 0, 0.132, 1.298, 2.049, 0x625a4c)
      b.box(m.tracks, 0, 2.673, 0.481 * s, 3.173, 0.179, 1.31, 0.25 * s)
      b.box(m.steel, 0, 1.213, 1.124 * s, 2.833, 0.09, 0.428)
      b.plane(m.news, 0, 2.411, 1.147 * s, 2.9, 0.451, 0, s === 1 ? 0 : Math.PI)
      for (let j = 0; j < 5; j++)
        b.box(m.stone, j * 0.475 - 0.966, 1.326, 1.07 * s, 0.311, 0.154, 0.36, 0, j * 0.127)
    }
  } else if (type === 'hedgehog') {
    for (const [x, z] of [
      [0, 0.83],
      [0, -0.83],
      [1.47, 0.15],
    ]) {
      b.box(m.steel, 0, 0.895, 0, 0.216, 2.749, 0.193, x, 0, z)
      for (const s of [-1, 1]) b.box(m.tracks, 0, 0.895 + s * 0.071, 0, 0.312, 2.69, 0.043, x, 0, z)
    }
    b.box(m.steel, 0, 0.928, 0, 0.414, 0.451, 0.421)
  } else if (type === 'wall') {
    for (let j = 0; j < 5; j++)
      for (let k = 0; k < 6; k++) {
        if (j >= [3, 5, 4, 4, 3, 2][k]) continue
        b.box(
          (k + j) % 4 ? m.brick : m.stone,
          (k - 2.5) * 0.71 + 0.16 * (j % 2),
          0.16 + j * 0.314,
          0,
          0.704,
          0.305,
          0.652,
          0,
          0,
          0,
          j % 2 ? 0x948376 : 0xb19784,
        )
      }
    const rng = random(771)
    for (let i = 0; i < 26; i++) {
      const x = rng(-2.09, 2.09)
      b.box(
        i % 2 ? m.brick : m.stone,
        x,
        0.106,
        rng(-0.541, 0.56),
        0.431,
        0.204,
        0.291,
        rng(-0.64, 0.55),
        rng(-0.5, 0.59),
        rng(-0.52, 0.67),
        0xa99683,
      )
    }
    b.box(m.stone, -1.943, 0.607, 0, 0.447, 1.22, 0.771, 0, 0, 0.079, 0x938272)
  } else if (type === 'bag') {
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 5; k++)
        b.plate(
          m.mud,
          (k - 2.1) * 0.776 + 0.191 * (j % 2),
          0.151 + j * 0.313,
          0,
          0.811,
          0.331,
          0.691,
          0.082 * k,
          0.07 * j,
          0.031 * (j - 1),
          0xc5b795,
        )
  } else {
    b.box(m.wood, 0, 0.56, 0, 1.31, 1.12, 1.166)
    for (const s of [-1, 1]) {
      b.box(m.steel, 0.49 * s, 0.562, 0, 0.087, 1.174, 1.21)
      b.box(m.wood, 0, 0.563, 0.607 * s, 1.47, 0.14, 0.066, 0, 0, 0.72)
      for (const t of [-1, 1]) b.box(m.wood, 0, 0.559 + 0.48 * t, s * 0.611, 1.282, 0.123, 0.093)
    }
  }
  return b.build()
}
function streetFurniture(world) {
  const { m, r, scene } = world,
    models = {}
  const dims = {
    lamp: [0.45, 0.45, 6.9],
    pole: [0.197, 0.197, 8.8],
    fence: [4.39, 0.26, 1.63],
    sign: [0.159, 0.159, 3.356],
    wire: [4.11, 1.03, 1.26],
    kiosk: [2.76, 2.129, 2.79],
    wall: [4.31, 0.72, 1.58],
    bag: [3.9, 0.76, 1.27],
    crate: [1.31, 1.18, 1.16],
    hedgehog: [1.81, 1.61, 1.878],
  }
  function place(type, x, z, turn = false) {
    models[type] ??= coverModel(m, type)
    const obj = new Slots(),
      [w, d, h] = dims[type],
      batch = world.scenery.batch(x, z, 'street')
    batch.owner = obj
    const tilt = type === 'lamp' ? r(-0.143, 0.143) : type === 'sign' ? r(-0.19, 0.19) : 0
    for (const part of models[type].children)
      batch.add(part.geometry, part.material, x, 0, z, 1, 1, 1, 0, turn ? Math.PI / 2 : 0, tilt)
    batch.owner = null
    const b = world.addBox(x, z, turn ? d : w, turn ? w : d, h, type)
    Object.assign(b, { obj, breakable: true, tier: 1, hp: 1 })
    world.covers.push(b)
    return b
  }
  world.place = place
  for (const [type, x, z, t] of [
    ['wall', -5.8, 40],
    ['bag', 6, 43],
    ['crate', 1.06, 42],
    ['crate', -7.7, 43],
    ['hedgehog', -3.8, 33],
    ['hedgehog', 8.14, 48],
    ['hedgehog', 4.9, 63],
    ['bag', -7.1, 61],
    ['crate', -8.64, 73],
    ['wall', -7.7, 20, true],
    ['bag', 7.8, -6, true],
    ['crate', -6, 9],
    ['crate', -7.283, 9.35],
    ['hedgehog', 4, 4],
    ['wall', -5, -14],
    ['bag', 2, -24],
    ['hedgehog', -3, -36],
    ['crate', 4, -46],
    ['wall', 3, -65],
    ['bag', -5.4, -81],
    ['lamp', -7.7, 57.5],
    ['lamp', 8.8, 57.4],
    ['lamp', -9, 35],
    ['lamp', 8.6, 36],
  ])
    place(type, x, z, t)
  const types = ['hedgehog', 'crate', 'fence', 'bag']
  for (const axis of [-103, -53, 53, 103]) {
    for (let n = -96; n <= 99; n += 17) {
      const t = types[Math.floor(r(0, 4))],
        side = r() < 0.5 ? -1 : 1
      if (Math.abs(n) > 11) {
        place(t, n, axis + side * r(1, 5.2), true)
        place(types[Math.floor(r(0, 4))], axis + side * r(1, 4.3), n)
      }
    }
  }
  for (let z = -93; z < 102; z += 21) if (z < 30 || z > 60) for (const s of [-1, 1]) place('lamp', s * 9, z)
  // Overhead tram wire, broken spans droop into the street.
  const wires = new Batch(true)
  for (const s of [-1, 1]) {
    for (let j = -12; j <= 11; j++) {
      if (r() < 0.245) continue
      const x = s * 5.7,
        z = j * 22 + 3,
        y = 7.4 + r(-0.4, 1.2)
      const pole = place('pole', x, z)
      wires.owner = pole.cable = new Slots()
      let prev = v3(x - s * 1.923, y, z)
      const broken = r() < 0.41
      for (let k = 1; k <= 12; k++) {
        const t = k / 12,
          next = v3(
            x - s * 1.923 + t * 0.23,
            y - (broken ? 4.89 * t * t : Math.sin(t * 3.142) * 1.11),
            z + t * (broken ? 9 : 22),
          )
        wires.beam(m.soot, prev, next, 0.031)
        prev = next
      }
    }
  }
  for (let j = -12; j <= 12; j++) {
    const z = j * 22 + 1
    const anchors = world.demolition.houses.filter(
      (h) => Math.abs(h.x) < 21 && Math.abs(h.z - z) < h.width * 0.5,
    )
    if (!anchors.length) continue
    wires.owner = new Slots()
    for (const house of anchors) (house.cables ??= []).push(wires.owner)
    let prev = v3(-15, 10, z)
    for (let k = 1; k <= 13; k++) {
      const t = k / 13,
        next = v3(-15 + 30 * t, 10 - Math.sin(t * 3.14159) * 3.141 + t * 1.37, z + 2 * t)
      wires.beam(m.soot, prev, next, 0.036)
      prev = next
    }
  }
  wires.build(scene, false)
}

export class City {
  constructor(scene, m) {
    Object.assign(this, { scene, m, r: random(237), blocks: [], covers: [], fires: [], pits: [] })
    this.scenery = new Scenery(scene)
    this.demolition = new Demolition(this)
    this.veils = new Veils()
    this.mounds = []
    this.trams = []
    buildings(this)
    monuments(this)
    streetFurniture(this)
    districts(this)
    streetLife(this)
    streets(this)
    for (const [x, z, s] of [
      [-4.9, 60.21, 0.91],
      [6.5, 51.2, 1.25],
      [5.3, 60.99, 1.08],
      [9.6, 46.4, 2.37],
      [12, 64, 3.13],
      [-11, 36, 1.83],
      [-9.4, 13, 2.37],
      [18, -5, 1.87],
      [8, -23, 2.68],
      [-22, -13, 2.64],
      [1.9, -74, 2.16],
      [-29, 47, 3.38],
      [45, 57, 2.87],
      [-49, -39, 2.17],
      [55, -62, 3.6],
      [-25, 61, 2.15],
      [34, -46, 3.33],
      [-62, 24, 3.1],
      [61, 1.9, 3.82],
    ])
      this.fire(x, 0.15, z, s)
    this.burnSites()
    this.grid = new BlockGrid(this.blocks)
    this.scenery.build()
  }
  heightAt(x, z) {
    let y = 0
    for (const pit of this.pits) {
      const dx = x - pit.x,
        dz = z - pit.z
      if (Math.abs(dx) > pit.size || Math.abs(dz) > pit.size) continue
      const q = 1 - (dx * dx + dz * dz) / (pit.size * pit.size)
      if (q > 0) y = Math.min(y, -0.136 * pit.size * q * q)
    }
    return y
  }
  burnSites() {
    const { m, r } = this
    for (const { x, y, z, size: s } of this.fires) {
      if (y > 0.3) continue
      const b = this.scenery.batch(x, z, 'ground')
      b.plane(m.shade, x, 0.08, z, s * 4.16, s * 4.16, -Math.PI / 2)
      for (let j = 0; j < 30; j++) {
        const a = r(0, TAU),
          distance = r(0.09, 1.41) * s
        const h = r(0.13, 0.44) * s
        b.box(
          j % 2 ? m.soot : m.brick,
          x + Math.sin(a) * distance,
          h * 0.23,
          z + Math.cos(a) * distance,
          h * r(0.72, 2.91),
          h * 0.63,
          h,
          r(-0.31, 0.38),
          r(0, TAU),
          r(-0.51, 0.51),
          0x766557,
        )
      }
      for (let j = 0; j < 4; j++) {
        b.box(
          m.tracks,
          x + r(-0.4, 0.4) * s,
          s * 0.25,
          z + r(-0.27, 0.41) * s,
          0.121,
          s * 0.23,
          s * r(1.37, 2.01),
          r(-0.61, 0.36),
          r(-1.1, 1),
          r(-0.17, 0.21),
        )
      }
    }
  }
  addBox(x, z, w, d, h, type, base = 0) {
    const box = { x, z, h, base, hx: w / 2, hz: d / 2, type, active: true, breakable: false }
    this.blocks.push(box)
    if (this.house) {
      this.house.blocks.push(box)
      box.house = this.house
    }
    return box
  }
  fire(x, y, z, size) {
    this.fires.push({ x, y, z, size })
  }
  reset() {
    this.demolition.reset()
    restore(this)
    this.veils.reset()
  }
}
