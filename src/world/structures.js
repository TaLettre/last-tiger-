import { Slots, relief } from './scenery.js'

const peaks = [
  relief([
    [-0.5, 0],
    [0.5, 0],
    [0.5, 0.93],
    [0.19, 0.74],
    [0.16, 0.61],
    [-0.2, 0.55],
    [-0.5, 0.19],
  ]),
  relief([
    [-0.5, 0],
    [0.5, 0],
    [0.5, 0.27],
    [0.31, 0.24],
    [0.3, 0.53],
    [0.06, 0.57],
    [-0.17, 0.94],
    [-0.5, 0.88],
  ]),
]

// Each sub-piece owns all its trim. AP opens a local aperture. HE releases
// all the remaining pieces in one transaction before splash and LOS tests.
export function section(f, type, x, w, bottom, height, d = 1.8) {
  const b = f.block(x, 0, w, d, bottom, bottom + height, type)
  Object.assign(b, { tier: 2, breakable: true, obj: { visible: true }, parts: [], hp: 1, turn: f.turn })
  f.city.covers.push(b)
  return {
    block: b,
    piece(px, py, pz, width, h, depth) {
      const a = f.volume(px, pz, width, depth, py, py + h)
      b.parts.push(a)
      a.obj = f.main.owner = f.detail.owner = new Slots()
      return a
    },
    finish() {
      f.main.owner = f.detail.owner = null
      return b
    },
  }
}

export function structure(frame, type, width = 6.8, base = 0, height = 4.12) {
  const { city } = frame,
    { m } = city
  const hut = type === 'hut',
    balcony = type === 'balcony',
    column = type === 'column',
    gable = type === 'gable'
  const depth = hut ? 3.8 : balcony ? 1.3 : column ? 0.83 : 0.56
  const whole = frame.block(0, 0, width, depth, base, base + height, type)
  Object.assign(whole, { breakable: true, tier: 2, parts: [], obj: { visible: true }, hp: 1 })
  const batch = city.scenery.batch(frame.x, frame.z, 'props')
  function piece(x, y, z, w, h, d) {
    const a = frame.volume(x, z, w, d, y, y + h)
    a.obj = batch.owner = new Slots()
    whole.parts.push(a)
  }
  function box(mat, x, y, z, w, h, d, tint, roll = 0) {
    frame.box(mat, x, y, z, w, h, d, tint, roll, 0, batch)
  }
  if (hut) {
    for (const sign of [-1, 1]) {
      piece(sign * (width / 2 - 0.13), base, 0, 0.26, 3.12, depth)
      box(m.wood, sign * (width / 2 - 0.13), base + 1.56, 0, 0.26, 3.12, depth, 0x727263)
      for (let i = -1; i <= 1; i++) {
        const x = (i * (width - 0.52)) / 3,
          w = (width - 0.52) / 3,
          z = sign * 1.77
        if (i === 0 && sign === 1) continue
        const h = i === 0 ? 1.43 : 3.12
        piece(x, base, z, w, h, 0.26)
        box(m.facade, x, base + h / 2, z, w, h, 0.26, 0xb2a693)
        box(m.steel, x, base + 0.3, z, w, 0.41, 0.33)
        box(m.wood, x, base + h - 0.14, z, w, 0.22, 0.35)
      }
    }
    piece(0, base + 3.12, 0, width + 0.6, 0.32, depth + 0.6)
    box(m.tracks, 0, base + 3.28, 0, width + 0.6, 0.32, depth + 0.6)
  } else if (balcony) {
    piece(0, base, 0, width, 0.22, depth)
    box(m.stone, 0, base + 0.11, 0, width, 0.22, depth, 0xad9d8d)
    for (const sign of [-1, 1]) {
      piece(sign * (width / 2 - 0.035), base + 0.22, 0, 0.07, 1.01, depth)
      box(m.steel, sign * (width / 2 - 0.035), base + 1.2, 0, 0.087, 0.066, depth)
      for (let i = -2; i <= 2; i++)
        box(m.steel, sign * (width / 2 - 0.035), base + 0.72, i * 0.264, 0.041, 0.98, 0.041)
    }
    for (let k = -1; k <= 1; k++) {
      const x = (width * k) / 3
      piece(x, base + 0.22, 0.6, width / 3, 1.02, 0.065)
      for (const y of [0.35, 1.05, 1.2]) box(m.steel, x, base + y, 0.6, width / 3, 0.056, 0.079)
      for (let j = -2; j <= 2; j++)
        box(m.steel, x + (width * j) / 15, base + 0.71, 0.6, 0.044, 0.98, 0.041, 0x988f7d, j * 0.025)
      for (const sign of [-1, 1])
        box(m.steel, x, base + 0.69, 0.603, 0.035, 0.81, 0.03, 0x988f7d, sign * 0.52)
    }
  } else {
    const cols = column ? 1 : Math.max(3, Math.floor(width / 2.76) * 2 + 1),
      rows = gable ? 1 : 3
    const w = width / cols,
      h = height / rows
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const x = (i + 0.5 - cols * 0.5) * w,
          y = base + j * h
        if (gable) {
          const rise = height * (1 - Math.abs((i + 0.5) / cols - 0.5) * 1.43)
          piece(x, y, 0, w, rise, 0.41)
          frame.shape(peaks[i < cols / 2 ? 0 : 1], m.brick, x, y, 0, w, rise, 0.41, 0xab9284, batch)
          continue
        }
        piece(x, y, 0, w, h, depth)
        const tint = (i + j) % 3 === 0 ? 0xbdafa5 : 0xd7c3ab
        if (column) {
          box(m.stone, 0, y + h / 2, 0, w, h, depth, tint)
          for (let r = 0; r < 3; r++)
            box(m.stone, 0, y + 0.1 + (r * h) / 3, 0, w + 0.12, 0.14, depth + 0.12, 0xb09b82)
        } else {
          box(m.brick, x, y + h / 2, 0, w, h, depth, tint)
          if (j === rows - 1) box(m.stone, x, y + h - 0.123, 0, w, 0.241, depth + 0.205, 0xb6a892)
          if (j === 0) box(m.stone, x, y + 0.18, 0, w, 0.36, depth + 0.095, 0x897769)
          if (i === 0 || i === cols - 1)
            box(
              m.brick,
              x + Math.sign(x) * (w * 0.5 - 0.16),
              y + h / 2,
              0,
              0.321,
              h,
              depth + 0.18,
              0xa59c8a,
            )
          if (type === 'masonry' && j === rows - 1)
            box(m.stone, x, y + h - 0.362, 0, w, 0.122, depth + 0.067, 0x928270)
        }
      }
  }
  batch.owner = null
  city.covers.push(whole)
  return whole
}

export function collapse(city, block, part = null) {
  if (!block.active || (part && (!part.active || !block.parts?.includes(part)))) return false
  if (block.parts) {
    for (const a of block.parts) {
      if (part && part !== a) {
        // Boards and nearby fragments in the struck course shear together.
        if (a.base !== part.base || Math.hypot(a.x - part.x, a.z - part.z) > 1.51) continue
      }
      a.active = false
      a.obj.show(false)
    }
    block.active = block.obj.visible = block.parts.some((a) => a.active)
  } else {
    block.active = false
    block.obj.show(false)
    block.cable?.show(false)
  }
  city.onChange?.(block)
  return true
}
export function restore(city) {
  let dirty = false
  for (const b of city.covers) {
    b.hp = 1
    if (b.parts) {
      for (const a of b.parts)
        if (!a.active) {
          dirty = a.active = true
          a.obj.show(true)
        }
      b.obj.visible = true
    } else if (!b.active) {
      dirty = true
      b.obj.show(true)
      b.cable?.show(true)
    }
    b.active = true
  }
  if (dirty) city.onChange?.()
}
