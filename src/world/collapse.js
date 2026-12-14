import * as T from 'three'
import { clamp, rand, v3 } from '../core/math.js'
import { Slots } from './scenery.js'
import { collapse } from './structures.js'

const pivot = new T.Matrix4(),
  motion = new T.Matrix4(),
  turn = new T.Euler(),
  impact = v3(),
  axis = v3()
const invisible = new T.Matrix4().makeScale(0, 0, 0)
const result = new T.Matrix4()
const floors = new Set(['facade', 'gable', 'balcony'])

// The original facade, beams and slabs remain in their existing instanced
// batches. Only the matrices of the falling sections need to move.
function move(slots, transform, dirty) {
  if (!slots) return
  for (const ref of slots.refs) {
    const { mesh, i, mat } = ref
    mesh.setMatrixAt(i, transform ? result.multiplyMatrices(transform, mat) : invisible)
    const a = mesh.instanceMatrix
    if (!dirty.has(a)) {
      dirty.add(a)
      a.clearUpdateRanges()
      a.needsUpdate = true
    }
  }
}

export class Demolition {
  constructor(city) {
    this.city = city
    this.houses = []
    this.jobs = Array.from({ length: 256 }, () => ({ active: false, slots: [] }))
    this.dirty = new Set()
  }
  begin(frame, width, depth) {
    const house = { x: frame.x, z: frame.z, width, depth, frame, blocks: [], slabs: [], ruined: false }
    this.houses.push(house)
    this.city.house = house
  }
  floor(y, roof = false, x, z) {
    const b = this.city.house,
      slots = new Slots()
    b.slabs.push({ x: x ?? b.x, z: z ?? b.z, base: y, h: y + (roof ? 3 : 1), slots, roof })
    this.city.scenery.owner = slots
  }
  end() {
    this.city.scenery.owner = this.city.house = null
  }
  reset() {
    for (const job of this.jobs) {
      job.active = false
      job.slots.length = 0
    }
    for (const house of this.houses) {
      if (house.scars) house.scars.length = 0
      if (!house.ruined) continue
      house.ruined = false
      if (house.cables) for (const cable of house.cables) cable.show(true)
      for (const b of house.blocks) if (!b.breakable) b.active = true
      for (const slab of house.slabs) slab.slots.show(true)
    }
  }
  // Resolve the last visible transforms when the cutscene jumps past
  // the end of every pending collapse. Keep rubble and ruined buildings.
  settle() {
    this.shock = 0
    this.dirty.clear()
    for (const j of this.jobs) {
      if (!j.active) continue
      for (const slot of j.slots) move(slot, null, this.dirty)
      j.active = false
      j.slots.length = 0
    }
    this.dirty.clear()
  }
  topple(b, owner) {
    const j = this.jobs.find((job) => !job.active)
    if (!j) return
    const a = owner ? Math.atan2(b.x - owner.pos.x, b.z - owner.pos.z) : rand(0, Math.PI * 2)
    j.slots.length = 0
    j.slots.push(b.obj)
    Object.assign(j, {
      active: true,
      hinged: true,
      x: b.x,
      z: b.z,
      dx: Math.cos(a),
      dz: -Math.sin(a),
      age: 0,
      end: rand(0.69, 1.03),
      landed: false,
    })
  }
  // Keep sections intact for the first moments of the fall, including
  // decorative geometry. The ray and traffic volumes are released at once.
  drop(b, house, origin, ram = null) {
    const job = this.jobs.find((j) => !j.active)
    if (!job) return
    job.slots.length = 0
    if (b.slots) job.slots.push(b.slots)
    else if (!b.parts) job.slots.push(b.obj)
    else for (const a of b.parts) if (a.active) job.slots.push(a.obj)
    if (!job.slots.length) return
    const dx = b.x - house.x,
      dz = b.z - house.z,
      len = Math.max(1, Math.hypot(dx, dz))
    const directionX = b.slots ? (origin.x - house.x) / house.width : dx / len
    const directionZ = b.slots ? (origin.z - house.z) / house.width : dz / len
    const force = b.slots ? 0.29 : rand(1.06, 2.82)
    const tilt = b.slots ? (b.roof ? 0.41 : 0.19) : rand(0.47, 1.32)
    job.active = true
    job.hinged = false
    job.x = b.x
    job.z = b.z
    job.y = (b.base + b.h) * 0.5
    job.vx = directionX * force + rand(-0.41, 0.41)
    job.vz = directionZ * force + rand(-0.41, 0.41)
    job.vy = b.slots ? -0.7 : rand(-0.77, 1.21)
    job.rx = (directionZ + rand(-0.34, 0.34)) * tilt
    job.rz = (-directionX + rand(-0.34, 0.34)) * tilt
    job.ry = rand(-0.21, 0.21)
    job.age = -0.014 * Math.hypot(origin.x - b.x, origin.z - b.z) - b.base * 0.013
    if (ram) {
      job.age = 0
      job.vx = ram.velocity.x * 0.71 + rand(-1.8, 1.8)
      job.vz = ram.velocity.z * 0.71 + rand(-1.8, 1.8)
      job.vy = rand(0.82, 3.18)
      job.rx = rand(-2.7, 2.7)
      job.rz = rand(-2.7, 2.7)
    }
    job.end = (job.vy + Math.sqrt(job.vy * job.vy + 29 * job.y)) / 14.5
    job.slab = !!b.slots
    job.landed = false
  }
  blast(game, hit, source) {
    const house = hit?.house
    if (!house || house.ruined || !(source.player || (source.boss && hit.breakable))) return false
    house.ruined = true
    if (house.cables) for (const cable of house.cables) cable.show(false)
    if (hit.breakable) game.crush(hit, true, null, source)
    else
      game.audio.collapse(
        'facade',
        Math.hypot(game.player.pos.x - hit.x, game.player.pos.z - hit.z),
        true,
        hit,
      )
    // Remove the load-bearing bay, a connected run of lower shop fronts,
    // and the unsupported upper storeys. The cores stay drive-blocking.
    for (const b of house.blocks) {
      if (!b.active) continue
      if (!b.breakable) {
        if (b.base >= 3.28) b.active = false
        continue
      }
      const upper = b.base >= 3.28 || floors.has(b.type)
      if (!upper && b.type !== 'shop' && b.type !== 'masonry' && Math.hypot(b.x - hit.x, b.z - hit.z) > 9.8)
        continue
      this.drop(b, house, hit)
      collapse(this.city, b)
      game.stats.crushed++
      if (!upper) {
        if (source.player) game.assault.coverLost(b)
        game.fx.remains.leave(b, false, false)
      }
    }
    for (const slab of house.slabs) {
      this.drop(slab, house, hit)
      slab.slots.show(false)
    }
    game.fx.remains.ruin(house)
    for (const s of [-1, 1]) {
      const x = house.frame.X(s * house.width * 0.254, 0),
        z = house.frame.Z(s * house.width * 0.254, 0)
      impact.set(x, 1.91, z)
      this.city.veils.add(impact, 7.42, 5.94)
    }
    const distance = Math.hypot(game.player.pos.x - hit.x, game.player.pos.z - hit.z)
    game.trauma = Math.max(game.trauma, 0.92 * clamp(1 - distance / 65))
    game.audio.building(hit, distance)
    game.hud.notice('楼体坍塌')
    return true
  }
  update(dt, fx, focus) {
    this.shock = 0
    this.dirty.clear()
    for (const j of this.jobs)
      if (j.active) {
        j.age += dt
        if (j.hinged) {
          const t = Math.min(1, j.age / j.end),
            after = Math.max(0, j.age - j.end)
          const tilt =
            1.56 * t * (0.33 + 0.67 * t) - 0.17 * Math.abs(Math.sin(after * 12)) * Math.exp(-after * 6)
          motion.makeRotationAxis(axis.set(j.dx, 0, j.dz), tilt)
          motion.setPosition(j.x, -Math.max(0, after - 0.48) * 1.5, j.z)
          motion.multiply(pivot.makeTranslation(-j.x, 0, -j.z))
          if (t === 1 && !j.landed) {
            j.landed = true
            fx.emit('dust', j.x - j.dz * 3, 0.37, j.z + j.dx * 3, 0, 0.43, 0, 3.3, 1.41)
          }
          j.active = after < 1.31
          for (const slot of j.slots) move(slot, j.active ? motion : null, this.dirty)
          if (!j.active) j.slots.length = 0
          continue
        }
        const t = Math.max(0, Math.min(j.age, j.end))
        const x = j.x + j.vx * t,
          z = j.z + j.vz * t
        const y = j.y + j.vy * t - 7.25 * t * t
        const gone = j.age > j.end + 0.09
        if (!j.landed && j.age > j.end - 0.18) {
          j.landed = true
          if (j.slab) {
            const near = clamp(1 - Math.hypot(x - focus.x, z - focus.z) / 51)
            this.shock = Math.max(this.shock, near * 0.56)
            // A dust front rolls out from each landing and loses height.
            for (let k = 0; k < 11; k++) {
              const dx = Math.cos(k * 2.4),
                dz = Math.sin(k * 2.4)
              fx.emit(
                'dust',
                x + dx * 3,
                0.42,
                z + dz * 3,
                dx * rand(4, 14),
                rand(0.28, 1.67),
                dz * rand(4, 14),
                rand(3, 6),
                rand(1.25, 3.35),
              )
            }
          }
          fx.emit(
            'dust',
            x,
            0.74,
            z,
            rand(-3, 3),
            rand(1.9, 4.1),
            rand(-3, 3),
            j.slab ? 10.3 : 5.16,
            rand(2.41, 5.33),
          )
          if (j.slab || rand() < 0.17) {
            impact.set(x, 0.48, z)
            fx.chips(impact, j.slab ? 16 : 5, 3.7)
            fx.emit('wave', x, 0.11, z, 0, 0, 0, j.slab ? 12 : 4, 0.67)
          }
        }
        if (!gone) {
          const a = (t * t) / (j.end + 0.1)
          motion.makeRotationFromEuler(turn.set(j.rx * a, j.ry * t, j.rz * a))
          // Settle the lower edge into the permanent rubble instead of
          // shrinking the whole wall in the air.
          const crush = clamp((j.age - j.end + 0.09) / 0.18)
          motion.setPosition(x, y - crush * crush * 3.5, z)
          motion.multiply(pivot.makeTranslation(-j.x, -j.y, -j.z))
        }
        for (const slot of j.slots) move(slot, gone ? null : motion, this.dirty)
        j.active = !gone
        if (gone) j.slots.length = 0
      }
  }
}
