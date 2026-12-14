import { clamp } from '../core/math.js'

export const LIMIT = 275
const step = 12
const side = Math.ceil((LIMIT * 2) / step)
const cell = (x) => clamp(Math.floor((x + LIMIT) / step), 0, side - 1)

// A query owns its result array so destroying a prop inside a vehicle query
// may safely run a second query for the navigation grid.
export class BlockGrid {
  constructor(blocks) {
    this.cells = Array.from({ length: side * side }, () => [])
    this.stamp = 0
    for (const b of blocks) this.insert(b)
  }
  insert(b) {
    for (let z = cell(b.z - b.hz); z <= cell(b.z + b.hz); z++)
      for (let x = cell(b.x - b.hx); x <= cell(b.x + b.hx); x++) this.cells[z * side + x].push(b)
  }
  remove(b) {
    for (let z = cell(b.z - b.hz); z <= cell(b.z + b.hz); z++)
      for (let x = cell(b.x - b.hx); x <= cell(b.x + b.hx); x++) {
        const list = this.cells[z * side + x],
          i = list.indexOf(b)
        if (i >= 0) list.splice(i, 1)
      }
  }
  query(x0, z0, x1, z1, out) {
    x0 -= 1e-6
    z0 -= 1e-6
    x1 += 1e-6
    z1 += 1e-6
    const mark = ++this.stamp,
      right = cell(x1),
      end = cell(z1)
    out.length = 0
    for (let z = cell(z0); z <= end; z++)
      for (let x = cell(x0); x <= right; x++) {
        for (const b of this.cells[z * side + x]) {
          if (b.mark === mark || !b.active) continue
          b.mark = mark
          if (b.x + b.hx >= x0 && b.x - b.hx <= x1 && b.z + b.hz >= z0 && b.z - b.hz <= z1) out.push(b)
        }
      }
    return out
  }
}

// A single shared source of blocking volumes for traffic, rays and paths.
// Parts are in world coordinates and have absolute bottom/top elevations.
export function volumes(b) {
  return b.parts || [b]
}
export function solidAtGround(b) {
  return b.active !== false && !(b.base >= 3.28)
}

export class Veils {
  constructor() {
    this.pool = Array.from({ length: 24 }, () => ({ life: 0 }))
    this.index = 0
  }
  reset() {
    for (const v of this.pool) v.life = 0
    this.index = 0
  }
  add(pos, size, life, smoke = false) {
    const v = this.pool[this.index++ % this.pool.length]
    Object.assign(v, {
      x: pos.x,
      y: Math.max(1.4, pos.y),
      z: pos.z,
      life,
      start: life,
      size,
      r: size * 0.43,
      smoke,
    })
  }
  update(dt) {
    for (const v of this.pool)
      if (v.life > 0) {
        v.life -= dt
        v.x += dt * 0.53
        v.y += dt * 0.18
        v.r = v.size * (0.43 + 0.73 * Math.min(1, (v.start - v.life) * 1.25))
      }
  }
  between(a, b) {
    const x = b.x - a.x,
      y = b.y - a.y,
      z = b.z - a.z,
      len = x * x + y * y + z * z || 1
    for (const v of this.pool) {
      if (v.life < 0.25 * v.start) continue
      const t = clamp(((v.x - a.x) * x + (v.y - a.y) * y + (v.z - a.z) * z) / len)
      if ((a.x + x * t - v.x) ** 2 + (a.y + y * t - v.y) ** 2 + (a.z + z * t - v.z) ** 2 < v.r * v.r)
        return true
    }
    return false
  }
}
