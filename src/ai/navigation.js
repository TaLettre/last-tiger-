import { clamp } from '../core/math.js'

import { LIMIT, solidAtGround, volumes } from '../world/grid.js'
import { inRiver } from '../world/layout.js'

const step = 2,
  N = Math.floor(LIMIT / step) * 2 + 1,
  edge = ((N - 1) * step) / 2
const index = (x, z) => z * N + x
const world = (i) => i * step - edge
const cell = (x) => clamp(Math.round((x + edge) / step), 0, N - 1)
const dirs = [-1, 1, -N, N, -N - 1, -N + 1, N - 1, N + 1]
export class Navigation {
  constructor(city) {
    const size = N * N
    this.wall = new Uint8Array(size)
    this.extra = new Float32Array(size)
    this.shelter = new Uint8Array(size)
    this.cost = new Float32Array(size)
    this.rank = new Float32Array(size)
    this.parent = new Int32Array(size)
    this.open = new Int32Array(size)
    this.state = new Uint8Array(size)
    this.city = city
    this.local = []
    this.version = 0
    city.onChange = (box) => this.refresh(box)
    this.refresh()
  }
  refresh(box) {
    // Only restamp cells whose clearance or cover cost could have changed.
    if (box?.base >= 3.28) return
    const left = box ? cell(box.x - box.hx - 6) : 0,
      right = box ? cell(box.x + box.hx + 6) : N - 1
    const top = box ? cell(box.z - box.hz - 6) : 0,
      bottom = box ? cell(box.z + box.hz + 6) : N - 1
    for (let z = top; z <= bottom; z++) {
      const a = index(left, z),
        end = index(right, z) + 1
      this.wall.fill(0, a, end)
      this.shelter.fill(0, a, end)
      this.extra.fill(0, a, end)
      if (this.city.grid)
        for (let x = left; x <= right; x++) if (inRiver(world(x), world(z))) this.wall[index(x, z)] = 1
    }
    const blocks =
      box && this.city.grid
        ? this.city.grid.query(
            world(left) - 6,
            world(top) - 6,
            world(right) + 6,
            world(bottom) + 6,
            this.local,
          )
        : this.city.blocks
    for (const b of blocks) {
      if (!solidAtGround(b)) continue
      for (const part of volumes(b)) {
        if (!solidAtGround(part)) continue
        const x0 = Math.max(left, cell(part.x - part.hx - 6)),
          x1 = Math.min(right, cell(part.x + part.hx + 6))
        const z0 = Math.max(top, cell(part.z - part.hz - 6)),
          z1 = Math.min(bottom, cell(part.z + part.hz + 6))
        for (let z = z0; z <= z1; z++)
          for (let x = x0; x <= x1; x++) {
            const gap = Math.max(
              Math.abs(world(x) - part.x) - part.hx,
              Math.abs(world(z) - part.z) - part.hz,
            )
            const i = index(x, z)
            if (gap < 5.51) this.shelter[i] = 1
            if (b.tier === 1) {
              if (gap < 1.87) this.extra[i] = 1.6
            } else if (gap < 2.16) this.wall[i] = 1
          }
      }
    }
    this.version++
  }
  nearest(x, z) {
    const a = cell(x),
      b = cell(z)
    if (!this.wall[index(a, b)]) return index(a, b)
    for (let r = 1; r < N; r++) {
      let best = Infinity,
        k = -1
      for (let v = Math.max(0, b - r); v <= Math.min(N - 1, b + r); v++)
        for (let u = Math.max(0, a - r); u <= Math.min(N - 1, a + r); u++) {
          if (this.wall[index(u, v)]) continue
          const d = (u - a) ** 2 + (v - b) ** 2
          if (d < best) {
            best = d
            k = index(u, v)
          }
        }
      if (k >= 0) return k
    }
    return 0
  }
  point(x, z) {
    const i = this.nearest(x, z)
    return { x: world(i % N), z: world(Math.floor(i / N)) }
  }
  route(start, tx, tz, units = []) {
    const { state, cost, rank, parent, open, wall, extra } = this
    state.fill(0)
    cost.fill(Infinity)
    const a = this.nearest(start.x, start.z),
      end = this.nearest(tx, tz)
    for (const tank of units) {
      if (!tank.dead) continue
      const u = cell(tank.pos.x),
        v = cell(tank.pos.z)
      for (let y = -2; y <= 2; y++)
        for (let x = -2; x <= 2; x++) {
          if (u + x < 0 || u + x >= N || v + y < 0 || v + y >= N) continue
          const i = index(u + x, v + y)
          if (
            i !== a &&
            i !== end &&
            Math.hypot(world(u + x) - tank.pos.x, world(v + y) - tank.pos.z) < 4.65
          )
            state[i] = 2
        }
    }
    const ex = end % N,
      ez = Math.floor(end / N)
    let count = 1
    open[0] = a
    cost[a] = rank[a] = 0
    state[a] = 1
    while (count) {
      let best = 0
      for (let i = 1; i < count; i++) if (rank[open[i]] < rank[open[best]]) best = i
      const id = open[best]
      open[best] = open[--count]
      if (id === end) {
        const path = []
        for (let p = end; p !== a; p = parent[p])
          path.push({ x: world(p % N), z: world(Math.floor(p / N)) })
        return path.reverse()
      }
      state[id] = 2
      for (let j = 0; j < dirs.length; j++) {
        const k = id + dirs[j]
        if (k < 0 || k >= N * N || wall[k] || state[k] === 2 || Math.abs((id % N) - (k % N)) > 1) continue
        if (j >= 4 && (wall[index(id % N, Math.floor(k / N))] || wall[index(k % N, Math.floor(id / N))]))
          continue
        const price = cost[id] + (j >= 4 ? 1.414 : 1) + extra[k] + (this.shelter[k] ? 0 : 0.24)
        if (price >= cost[k]) continue
        cost[k] = price
        parent[k] = id
        rank[k] = price + Math.hypot((k % N) - ex, Math.floor(k / N) - ez)
        if (!state[k]) {
          open[count++] = k
          state[k] = 1
        }
      }
    }
    return []
  }
}
